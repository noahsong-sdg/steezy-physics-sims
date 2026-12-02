import { simulate } from './physics.js';
import { solveEquilibrium } from './equilibrium-model.js';
import { geometry } from './geometries.js';
import { transport } from './transport.js';
import { simulateDoublewell, validateDoublewell } from './doublewell-dynamics.js';
import { simulateCoupledTarget } from './coupled-target.js';
import { simulateCoupledTargetWasm } from './rust-coupled-target.js';
import { workerProducingCode } from './worker-identity.js';
import { simulateFuelCentrifuge } from './fuel-centrifuge.js';
import { simulateFuelTransport } from './fuel-transport.js';
import { simulateFuelOperation, validateFuelOperation } from './fuel-operation.js';
import {
  createRustFuelTransportKernel,
  type FuelTransportExports,
  type RustFuelTransportKernel,
} from './rust-fuel-transport.js';
import { computeFuelOperatingMap } from './fuel-experiments.js';
import { simulateFuelSpatialExperiment } from './fuel-spatial-experiment.js';
import type { ParticleExports } from './rust-coulomb.js';
import type { SimulationRequest as Request } from './worker-types.js';
const wasmAssetUrl = new URL(
  '../scientific/rust-particles/browser/mass_particles.wasm',
  import.meta.url,
);
const canFetchWasm = wasmAssetUrl.protocol !== 'file:';
let cachedSolverExports: Promise<ParticleExports | null> | undefined;
let cachedFuelKernel: RustFuelTransportKernel | null = null;
function getSolverExports(): Promise<ParticleExports | null> {
  if (!cachedSolverExports) {
    cachedSolverExports = Promise.all([import('./browser-particles.js'), fetch(wasmAssetUrl)])
      .then(([module, response]) => module.loadBrowserWasmExports(response))
      .catch(() => {
        cachedSolverExports = undefined;
        cachedFuelKernel = null;
        return null;
      });
  }
  return cachedSolverExports;
}
self.onmessage = async (event: MessageEvent<Request>) => {
  const request = event.data;
  try {
    let result;
    let execution:
      | { backend: string; initializationMS: number; simulationMS: number; wasmMemoryBytes: number }
      | undefined;
    switch (request.kind) {
      case 'orbit':
        result = simulate(request.config);
        break;
      case 'centrifuge':
        result = solveEquilibrium(request.config);
        break;
      case 'geometry':
        result = geometry(request.model, request.config);
        break;
      case 'transport':
        result = transport(request.model, request.config);
        break;
      case 'doublewell-dynamics': {
        validateDoublewell(request.config);
        if (
          request.backend !== undefined &&
          !['typescript-reference', 'rust-resident'].includes(request.backend)
        )
          throw new Error('Unknown particle backend.');
        const native =
            request.backend === 'rust-resident' || (request.backend === undefined && canFetchWasm),
          start = performance.now();
        const kernel = native
          ? await Promise.all([import('./browser-particles.js'), fetch(wasmAssetUrl)]).then(
              ([module, response]) => module.loadBrowserParticles(response),
            )
          : undefined;
        try {
          const initialized = performance.now();
          result = simulateDoublewell(request.config, 'interactive', kernel);
          execution = {
            backend: kernel?.provenance.backend ?? 'typescript-reference',
            initializationMS: initialized - start,
            simulationMS: performance.now() - initialized,
            wasmMemoryBytes: kernel?.resident?.statistics.wasmMemoryBytes ?? 0,
          };
        } finally {
          kernel?.dispose();
        }
        break;
      }
      case 'fuel-centrifuge':
        if (request.schemaVersion !== 1 || !Number.isSafeInteger(request.id) || request.id < 0)
          throw new RangeError('Unsupported fuel-centrifuge worker protocol.');
        {
          if (request.includeTransport && request.operation)
            validateFuelOperation(request.operation, request.config.durationS);
          const rotor = simulateFuelCentrifuge(
            request.config,
            request.includeTransport ? request.operation?.events : undefined,
          );
          if (request.includeTransport) {
            const exports = canFetchWasm ? await getSolverExports() : null;
            if (exports && !cachedFuelKernel)
              cachedFuelKernel = createRustFuelTransportKernel(
                exports as unknown as FuelTransportExports,
              );
            const fuelKernel = exports ? cachedFuelKernel : null;
            result = {
              ...rotor,
              transport: request.operation
                ? fuelKernel
                  ? fuelKernel.simulateOperation(rotor, request.operation, {}, request.resume)
                  : simulateFuelOperation(rotor, request.operation, {}, request.resume)
                : fuelKernel
                  ? fuelKernel.simulateTransport(rotor)
                  : simulateFuelTransport(rotor),
            };
          } else {
            result = rotor;
          }
        }
        break;
      case 'fuel-operating-map':
        if (request.schemaVersion !== 1 || !Number.isSafeInteger(request.id) || request.id < 0)
          throw new RangeError('Unsupported fuel-operating-map worker protocol.');
        result = computeFuelOperatingMap(request.config, request.options);
        break;
      case 'fuel-spatial-experiment':
        if (request.schemaVersion !== 1 || !Number.isSafeInteger(request.id) || request.id < 0)
          throw new RangeError('Unsupported fuel-spatial-experiment worker protocol.');
        result = simulateFuelSpatialExperiment(request.config);
        break;
      case 'coupled-target':
        if (request.schemaVersion !== 1 || !Number.isSafeInteger(request.id) || request.id < 0)
          throw new RangeError('Unsupported coupled-target worker protocol.');
        {
          const exports = canFetchWasm ? await getSolverExports() : null;
          result = exports
            ? simulateCoupledTargetWasm(exports, request.beam, request.config)
            : simulateCoupledTarget(request.beam, request.config);
        }
        break;
      default:
        throw new Error('Unknown simulation kind.');
    }
    self.postMessage({
      id: request.id,
      kind: request.kind,
      result,
      ...(execution ? { execution } : {}),
      producingCode: workerProducingCode,
      ...([
        'coupled-target',
        'fuel-centrifuge',
        'fuel-operating-map',
        'fuel-spatial-experiment',
      ].includes(request.kind)
        ? { schemaVersion: 1 }
        : {}),
    });
  } catch (error) {
    self.postMessage({
      id: request.id,
      error: error instanceof Error ? error.message : String(error),
      ...([
        'coupled-target',
        'fuel-centrifuge',
        'fuel-operating-map',
        'fuel-spatial-experiment',
      ].includes(request.kind)
        ? { kind: request.kind, schemaVersion: 1 }
        : {}),
    });
  }
};
