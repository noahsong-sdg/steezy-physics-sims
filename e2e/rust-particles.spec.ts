import { test, expect, type Page } from '@playwright/test';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  DEFAULT_DOUBLEWELL,
  type DoublewellConfig,
  type simulateDoublewell,
} from '../src/doublewell-dynamics.js';
import type { ProducingCodeIdentity } from '../src/producing-code.js';

type Backend = 'typescript-reference' | 'rust-resident';
type Result = ReturnType<typeof simulateDoublewell>;
type Reply = {
  id: number;
  kind?: string;
  result?: Result;
  error?: string;
  producingCode?: ProducingCodeIdentity;
  execution?: {
    backend: string;
    initializationMS: number;
    simulationMS: number;
    wasmMemoryBytes: number;
  };
};
const wasmPattern = /\.wasm(?:\?.*)?$/;
const small = { ...DEFAULT_DOUBLEWELL, particlesPerSpecies: 16, duration: 1e-5 };
async function workerPath() {
  const names = (await readdir('release/assets')).filter((name) =>
    /^worker-[\w-]+\.js$/.test(name),
  );
  expect(names).toHaveLength(1);
  return '/assets/' + names[0];
}
async function run(page: Page, config: DoublewellConfig, backend?: Backend) {
  return page.evaluate(
    async ({ path, config, backend }) => {
      const worker = new Worker(path, { type: 'module' });
      try {
        return await new Promise<Reply>((resolve, reject) => {
          worker.onmessage = (event) => resolve(event.data as Reply);
          worker.onerror = (event) => reject(new Error(event.message));
          worker.postMessage({
            id: 700,
            kind: 'doublewell-dynamics',
            config,
            ...(backend ? { backend } : {}),
          });
        });
      } finally {
        worker.terminate();
      }
    },
    { path: await workerPath(), config, backend },
  );
}
function compare(a: unknown, b: unknown, path = 'result') {
  if (typeof a === 'number' && typeof b === 'number') {
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      expect(Object.is(a, b), path).toBe(true);
      return;
    }
    expect(Math.abs(a - b), path).toBeLessThanOrEqual(
      1e-12 + 1e-10 * Math.max(Math.abs(a), Math.abs(b)),
    );
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    expect(a.length, path).toBe(b.length);
    a.forEach((v, i) => compare(v, b[i], `${path}.${i}`));
    return;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    expect(Object.keys(a), path).toEqual(Object.keys(b));
    for (const key of Object.keys(a))
      compare(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
        `${path}.${key}`,
      );
    return;
  }
  expect(a, path).toEqual(b);
}
function matching(native: Reply, reference: Reply) {
  expect(native.error).toBeUndefined();
  expect(reference.error).toBeUndefined();
  expect(native.id).toBe(700);
  expect(native.kind).toBe('doublewell-dynamics');
  expect(native.result).toBeDefined();
  expect(reference.result).toBeDefined();
  const { collisionBackend: _, ...a } = native.result!,
    { collisionBackend: __, ...b } = reference.result!;
  compare(a, b);
  const inventory = (r: Result) =>
    r.species.map((s) => [s.injected, s.active, s.wall, s.end, s.source]);
  expect(inventory(native.result!)).toEqual(inventory(reference.result!));
  for (const key of ['pairs', 'largeAnglePairs', 'unpairedIonSteps', 'activeIonSteps'] as const)
    expect(native.result!.collisions[key]).toBe(reference.result!.collisions[key]);
}

test('emitted worker uses Rust for supported cells and retains reference results and identity', async ({
  page,
}) => {
  await page.goto('/learn.html');
  for (const settings of [
    { collisionMethod: 'fixed' },
    { collisionMethod: 'adaptive' },
    { boundary: 'closed' },
    { collisions: false },
  ] as Partial<DoublewellConfig>[]) {
    const config = { ...small, ...settings },
      native = await run(page, config),
      reference = await run(page, config, 'typescript-reference');
    matching(native, reference);
    expect(native.execution?.backend).toMatch(/^rust/);
    expect(reference.execution?.backend).toBe('typescript-reference');
    expect(native.execution!.wasmMemoryBytes).toBeGreaterThan(0);
    expect(Number.isSafeInteger(native.execution!.wasmMemoryBytes)).toBe(true);
    expect(Number.isFinite(native.execution!.initializationMS)).toBe(true);
    expect(native.execution!.initializationMS).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(native.execution!.simulationMS)).toBe(true);
    expect(native.execution!.simulationMS).toBeGreaterThanOrEqual(0);
    const binary = 'scientific/rust-particles/browser/mass_particles.wasm',
      digest = createHash('sha256')
        .update(await readFile(binary))
        .digest('hex');
    expect(native.producingCode?.sourceFiles[binary]).toBe(digest);
    expect(native.result?.collisionBackend?.binarySHA256).toBe(digest);
    for (const file of (await readdir('scientific/rust-particles/src')).filter(
      (file) => file.endsWith('.rs') && !file.endsWith('_test.rs'),
    )) {
      const path = 'scientific/rust-particles/src/' + file;
      expect(native.producingCode?.sourceFiles[path]).toBe(
        createHash('sha256')
          .update(await readFile(path))
          .digest('hex'),
      );
    }
  }
  const legacy = { ...small };
  delete legacy.randomSource;
  delete legacy.collisionScattering;
  delete legacy.collisionMethod;
  matching(await run(page, legacy), await run(page, legacy, 'typescript-reference'));
});

test('emitted worker runs axisymmetric and Nanbu modes in Rust and reports invalid requests', async ({
  page,
}) => {
  await page.goto('/learn.html');
  for (const settings of [
    { collisionMethod: 'axisymmetric' },
    { collisionScattering: 'nanbu' },
    { collisionMethod: 'axisymmetric', collisionScattering: 'nanbu' },
  ] as Partial<DoublewellConfig>[]) {
    const config = { ...small, ...settings },
      actual = await run(page, config),
      reference = await run(page, config, 'typescript-reference');
    matching(actual, reference);
    expect(actual.execution?.backend).toMatch(/^rust/);
    expect(reference.execution?.backend).toBe('typescript-reference');
  }
  const invalid = await run(page, { ...small, dt: NaN });
  expect(invalid.result).toBeUndefined();
  expect(invalid.error).toBeTruthy();
  const unknown = await run(page, small, 'unknown-backend' as 'rust-resident');
  expect(unknown.result).toBeUndefined();
  expect(unknown.error).toMatch(/Unknown particle backend/i);
});

test('missing or corrupt WASM fails without returning a TypeScript result', async ({ page }) => {
  await page.goto('/learn.html');
  for (const status of [404, 200]) {
    let requests = 0;
    await page.route(wasmPattern, async (route) => {
      requests++;
      await route.fulfill({
        status,
        contentType: 'application/wasm',
        body: Buffer.from('invalid WASM'),
      });
    });
    try {
      const reply = await run(page, small);
      expect(requests).toBe(1);
      expect(reply.result).toBeUndefined();
      expect(reply.error).toBeTruthy();
      if (status === 404) expect(reply.error).toMatch(/404|fetch|load/i);
      else expect(reply.error).toMatch(/hash|digest|binary|WebAssembly|compile|magic|stale/i);
    } finally {
      await page.unroute(wasmPattern);
    }
  }
  const recovered = await run(page, small);
  expect(recovered.error).toBeUndefined();
  expect(recovered.execution?.backend).toMatch(/^rust/);
});

test('termination during WASM loading closes the worker and permits a new run', async ({
  page,
}) => {
  await page.goto('/learn.html');
  let requested!: () => void;
  const pendingFetch = new Promise<void>((resolve) => {
    requested = resolve;
  });
  await page.route(wasmPattern, () => {
    requested();
  });
  try {
    const created = page.waitForEvent('worker');
    await page.evaluate(
      ({ path, config }) => {
        const worker = new Worker(path, { type: 'module' }),
          messages: unknown[] = [];
        (
          window as unknown as { pendingRust: { worker: Worker; messages: unknown[] } }
        ).pendingRust = { worker, messages };
        worker.onmessage = (event) => messages.push(event.data);
        worker.postMessage({ id: 701, kind: 'doublewell-dynamics', config });
      },
      { path: await workerPath(), config: small },
    );
    const worker = await created;
    await pendingFetch;
    const closed = new Promise<void>((resolve) => worker.once('close', () => resolve()));
    await page.evaluate(() => {
      (window as unknown as { pendingRust: { worker: Worker } }).pendingRust.worker.terminate();
    });
    await closed;
    expect(
      await page.evaluate(
        () => (window as unknown as { pendingRust: { messages: unknown[] } }).pendingRust.messages,
      ),
    ).toEqual([]);
  } finally {
    await page.unroute(wasmPattern);
  }
  const reply = await run(page, small);
  expect(reply.error).toBeUndefined();
  expect(reply.execution?.backend).toMatch(/^rust/);
});

test('WASM fetch starts while the resident loader module is still pending', async ({ page }) => {
  await page.goto('/learn.html');
  let release!: () => void, seenModule!: () => void, seenBinary!: () => void;
  const held = new Promise<void>((resolve) => {
      release = resolve;
    }),
    moduleRequested = new Promise<void>((resolve) => {
      seenModule = resolve;
    }),
    binaryRequested = new Promise<void>((resolve) => {
      seenBinary = resolve;
    });
  const loaderPattern = '**/assets/browser-particles-*.js';
  await page.route(loaderPattern, async (route) => {
    seenModule();
    await held;
    await route.continue();
  });
  await page.route(wasmPattern, async (route) => {
    seenBinary();
    await route.continue();
  });
  const pending = run(page, small);
  try {
    await moduleRequested;
    await Promise.race([
      binaryRequested,
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('WASM fetch waited for the loader module.')), 3000);
      }),
    ]);
    release();
    const reply = await pending;
    expect(reply.error).toBeUndefined();
    expect(reply.execution?.backend).toMatch(/^rust/);
  } finally {
    release();
    await pending;
    await page.unroute(loaderPattern);
    await page.unroute(wasmPattern);
  }
});

test('parallel fetch is limited to valid supported Rust requests', async ({ page }) => {
  await page.goto('/learn.html');
  let requests = 0;
  await page.route(wasmPattern, async (route) => {
    requests++;
    await route.abort();
  });
  try {
    const reference = await run(page, small, 'typescript-reference');
    expect(reference.error).toBeUndefined();
    expect(reference.execution?.backend).toBe('typescript-reference');
    const invalid = await run(page, { ...small, dt: NaN });
    expect(invalid.error).toBeTruthy();
    const unknown = await run(page, small, 'unknown-backend' as 'rust-resident');
    expect(unknown.error).toBeTruthy();
    expect(requests).toBe(0);
  } finally {
    await page.unroute(wasmPattern);
  }
});

test('loader-module failure returns an error and permits a new request', async ({ page }) => {
  await page.goto('/learn.html');
  const loaderPattern = '**/assets/browser-particles-*.js';
  await page.route(loaderPattern, (route) =>
    route.fulfill({ status: 404, contentType: 'text/javascript', body: '' }),
  );
  try {
    const reply = await run(page, small);
    expect(reply.result).toBeUndefined();
    expect(reply.error).toBeTruthy();
  } finally {
    await page.unroute(loaderPattern);
  }
  const recovered = await run(page, small);
  expect(recovered.error).toBeUndefined();
  expect(recovered.execution?.backend).toMatch(/^rust/);
});
