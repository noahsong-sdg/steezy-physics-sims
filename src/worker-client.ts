import { producingCode, type ProducingCodeIdentity } from './producing-code.js';
import type { SimulationRequest, SimulationResult } from './worker-types.js';
type WorkerFactory = () => Pick<Worker, 'onmessage' | 'onerror' | 'postMessage' | 'terminate'>;
const createSimulationWorker: WorkerFactory = () =>
  new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

/** Existing solver consumers keep their result-only contract. */
export function requestSimulation<R extends SimulationRequest>(
  request: R,
  signal?: AbortSignal,
  createWorker?: WorkerFactory,
): Promise<SimulationResult<R>>;
export function requestSimulation(
  request: Record<string, unknown>,
  signal?: AbortSignal,
  createWorker?: WorkerFactory,
): Promise<unknown>;
export function requestSimulation(
  request: Record<string, unknown>,
  signal?: AbortSignal,
  createWorker: WorkerFactory = createSimulationWorker,
): Promise<unknown> {
  return requestSimulationWithIdentity(request, signal, createWorker).then((reply) => reply.result);
}

/** One cancellable computation. Termination also settles the promise, so obsolete
 * UI requests cannot remain pending when live sliders supersede them. */
export function requestSimulationWithIdentity<R extends SimulationRequest>(
  request: R,
  signal?: AbortSignal,
  createWorker?: WorkerFactory,
): Promise<{ result: SimulationResult<R>; producingCode: ProducingCodeIdentity | null }>;
export function requestSimulationWithIdentity(
  request: Record<string, unknown>,
  signal?: AbortSignal,
  createWorker?: WorkerFactory,
): Promise<{ result: unknown; producingCode: ProducingCodeIdentity | null }>;
export function requestSimulationWithIdentity(
  request: Record<string, unknown>,
  signal?: AbortSignal,
  createWorker: WorkerFactory = createSimulationWorker,
): Promise<{ result: unknown; producingCode: ProducingCodeIdentity | null }> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Superseded', 'AbortError'));
      return;
    }
    const worker = createWorker();
    const cleanup = () => {
      worker.terminate();
      signal?.removeEventListener('abort', abort);
    };
    const abort = () => {
      cleanup();
      reject(new DOMException('Superseded', 'AbortError'));
    };
    signal?.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data: payload }: { data: unknown }) => {
      cleanup();
      const versioned = [
        'coupled-target',
        'fuel-centrifuge',
        'fuel-operating-map',
        'fuel-spatial-experiment',
      ].includes(String(request.kind));
      const unsupported = versioned
        ? `Unsupported ${String(request.kind)} worker response.`
        : 'Unsupported worker response.';
      if (!payload || typeof payload !== 'object' || !('result' in payload || 'error' in payload)) {
        reject(new Error(unsupported));
        return;
      }
      const data = payload as Record<string, unknown>;
      if (data.result === undefined && data.error === undefined) {
        reject(new Error(unsupported));
        return;
      }
      if (
        versioned &&
        (data?.id !== request.id || data?.kind !== request.kind || data?.schemaVersion !== 1)
      ) {
        reject(new Error(`Unsupported ${String(request.kind)} worker response.`));
        return;
      }
      if (data.error !== undefined) {
        reject(new Error(typeof data.error === 'string' ? data.error : 'Physics worker failed.'));
        return;
      }
      resolve({ result: data.result, producingCode: producingCode(data.producingCode) });
    };
    worker.onerror = () => {
      cleanup();
      reject(new Error('Physics worker failed.'));
    };
    try {
      worker.postMessage(request);
    } catch (error) {
      cleanup();
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  });
}
