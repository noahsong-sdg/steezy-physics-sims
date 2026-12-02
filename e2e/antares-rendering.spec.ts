import { openAntaresComponent } from './antares-course.js';
import { test, expect, type Page } from '@playwright/test';

async function trackDraws(page: Page) {
  await page.addInitScript(() => {
    const state = window as unknown as {
      antaresGpuCalls: number;
      antaresCaptureFrame?: boolean;
      antaresFrame?: { width: number; height: number; pixels: Uint8Array; calls: number };
    };
    state.antaresGpuCalls = 0;
    let captureQueued = false;
    const prototype = WebGL2RenderingContext.prototype as unknown as Record<
      string,
      (...args: number[]) => unknown
    >;
    for (const method of [
      'clear',
      'drawArrays',
      'drawElements',
      'drawArraysInstanced',
      'drawElementsInstanced',
    ]) {
      const original = prototype[method]!;
      prototype[method] = function (this: WebGL2RenderingContext, ...args: number[]) {
        if (this.canvas instanceof HTMLCanvasElement && this.canvas.id === 'antares-scene') {
          state.antaresGpuCalls++;
          if (
            state.antaresCaptureFrame &&
            !captureQueued &&
            method !== 'clear' &&
            this.getParameter(this.DRAW_FRAMEBUFFER_BINDING) === null
          ) {
            captureQueued = true;
            // Read the completed frame before the compositor discards the drawing buffer.
            queueMicrotask(() => {
              captureQueued = false;
              if (this.isContextLost() || this.getParameter(this.READ_FRAMEBUFFER_BINDING) !== null)
                return;
              const width = this.drawingBufferWidth,
                height = this.drawingBufferHeight,
                pixels = new Uint8Array(width * height * 4);
              this.readPixels(0, 0, width, height, this.RGBA, this.UNSIGNED_BYTE, pixels);
              state.antaresFrame = { width, height, pixels, calls: state.antaresGpuCalls };
            });
          }
        }
        return original.apply(this, args);
      };
    }
  });
}

async function framebuffer(page: Page) {
  return page.evaluate(() => {
    const frame = (
      window as unknown as {
        antaresFrame?: { width: number; height: number; pixels: Uint8Array; calls: number };
      }
    ).antaresFrame;
    if (!frame) throw new Error('No completed Antares framebuffer was captured');
    let binary = '';
    for (let offset = 0; offset < frame.pixels.length; offset += 8192)
      binary += String.fromCharCode(...frame.pixels.subarray(offset, offset + 8192));
    const colors = new Set<number>(),
      view = new DataView(frame.pixels.buffer);
    for (let offset = 0; offset < frame.pixels.length && colors.size <= 20; offset += 4)
      colors.add(view.getUint32(offset));
    return {
      width: frame.width,
      height: frame.height,
      bytes: btoa(binary),
      colors: colors.size,
      calls: frame.calls,
    };
  });
}

async function draws(page: Page) {
  return page.evaluate(() => (window as unknown as { antaresGpuCalls: number }).antaresGpuCalls);
}
async function expectPlaybackDraw(page: Page, button: string, position: string) {
  const sample = () =>
    page.evaluate(
      ({ button, position }) => ({
        calls: (window as unknown as { antaresGpuCalls: number }).antaresGpuCalls,
        playing: document.querySelector(button)!.getAttribute('aria-pressed') === 'true',
        position: Number(document.querySelector<HTMLInputElement>(position)!.value),
      }),
      { button, position },
    );
  const before = await sample();
  expect(before.playing).toBe(true);
  // Software rendering can take more than 400 ms between animation frames.
  await expect
    .poll(
      async () => {
        const current = await sample();
        return {
          playing: current.playing,
          drawn: current.calls > before.calls,
          advanced: current.position > before.position,
        };
      },
      { timeout: 15000 },
    )
    .toEqual({ playing: true, drawn: true, advanced: true });
}
async function expectIdle(page: Page) {
  await page.evaluate(async () => {
    const calls = () => (window as unknown as { antaresGpuCalls: number }).antaresGpuCalls;
    const observe = (settling: boolean) =>
      new Promise<void>((resolve, reject) => {
        let previous = calls(),
          quietSince = performance.now(),
          quietFrames = 0;
        const timeout = setTimeout(() => {
          cancelAnimationFrame(frame);
          reject(new Error('The main Antares canvas did not become idle across animation frames'));
        }, 15000);
        let frame = requestAnimationFrame(function sample(now) {
          const current = calls();
          if (current !== previous) {
            if (!settling) {
              clearTimeout(timeout);
              reject(new Error('The idle Antares canvas resumed GPU drawing'));
              return;
            }
            previous = current;
            quietSince = now;
            quietFrames = 0;
          } else quietFrames++;
          if (current > 0 && quietFrames >= 6 && now - quietSince >= 600) {
            clearTimeout(timeout);
            resolve();
            return;
          }
          frame = requestAnimationFrame(sample);
        });
      });
    // Wall time alone can pass while a busy browser has not serviced the pending draw.
    await observe(true);
    await observe(false);
  });
}

test('Antares GPU drawing stops when idle and follows selection, camera, flow, snapshots and context restoration', async ({
  page,
}) => {
  await trackDraws(page);
  await page.goto('/antares-reactor.html');
  await expect(page.locator('#graphics-status')).toHaveText('Drag to orbit · select a component');
  await expectIdle(page);
  let before = await draws(page);
  await openAntaresComponent(page, 'pipes');
  await expect.poll(() => draws(page)).toBeGreaterThan(before);
  await expectIdle(page);
  before = await draws(page);
  await page.locator('#antares-scene').focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => draws(page)).toBeGreaterThan(before);
  await expectIdle(page);
  before = await draws(page);
  await page.locator('#reactor-sequence>summary').click();
  await page.locator('#flow-play').click();
  await expect
    .poll(async () => Number(await page.locator('#flow-position').inputValue()))
    .toBeGreaterThan(0.02);
  await expect.poll(() => draws(page)).toBeGreaterThan(before);
  await expectPlaybackDraw(page, '#flow-play', '#flow-position');
  await page.locator('#flow-play').click();
  await expectIdle(page);
  await page.goto('/antares-materials.html');
  await expect(page.locator('#open-atoms')).toBeEnabled();
  await page.locator('#open-atoms').click();
  await expectIdle(page);
  await page.locator('#atomic-position').fill('0');
  await page.locator('#atomic-position').dispatchEvent('input');
  before = await draws(page);
  await page.locator('#atomic-play').click();
  await expect
    .poll(async () => Number(await page.locator('#atomic-position').inputValue()))
    .toBeGreaterThan(1);
  await expect.poll(() => draws(page)).toBeGreaterThan(before);
  await expectPlaybackDraw(page, '#atomic-play', '#atomic-position');
  await page.locator('#atomic-play').click();
  await expectIdle(page);
  // Compare restoration from a fresh, stationary camera, independent of the orbit checks.
  await page.addInitScript(() => {
    (window as unknown as { antaresCaptureFrame: boolean }).antaresCaptureFrame = true;
  });
  await page.reload();
  await expect(page.locator('#graphics-status')).toHaveText('Drag to orbit · select a component');
  await expect(page.locator('#open-atoms')).toBeEnabled();
  await expectIdle(page);
  const canvas = page.locator('#antares-scene'),
    imageBefore = await canvas.screenshot(),
    frameBefore = await framebuffer(page);
  before = await draws(page);
  await canvas.evaluate(async (element) => {
    const gl = (element as HTMLCanvasElement).getContext('webgl2')!;
    const extension = gl.getExtension('WEBGL_lose_context');
    if (!extension) throw new Error('WEBGL_lose_context is required for this regression');
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('WebGL context did not restore')), 15000);
      element.addEventListener(
        'webglcontextrestored',
        () => {
          clearTimeout(timeout);
          resolve();
        },
        { once: true },
      );
      element.addEventListener(
        'webglcontextlost',
        () => setTimeout(() => extension.restoreContext(), 1000),
        { once: true },
      );
      extension.loseContext();
    });
  });
  await expect.poll(() => draws(page)).toBeGreaterThan(before);
  await expectIdle(page);
  const imageAfter = await canvas.screenshot();
  await test.info().attach('before-context-loss', { body: imageBefore, contentType: 'image/png' });
  await test
    .info()
    .attach('after-context-restoration', { body: imageAfter, contentType: 'image/png' });
  const frameAfter = await framebuffer(page);
  expect(
    frameAfter.calls,
    'Restoration must capture a new default-framebuffer draw',
  ).toBeGreaterThan(before);
  expect(
    frameBefore.colors,
    'The initial framebuffer must contain rendered geometry',
  ).toBeGreaterThan(20);
  expect(
    frameAfter.colors,
    'The restored framebuffer must contain rendered geometry',
  ).toBeGreaterThan(20);
  expect(frameBefore.width).toBeGreaterThan(0);
  expect(frameBefore.height).toBeGreaterThan(0);
  expect(Buffer.from(frameBefore.bytes, 'base64')).toHaveLength(
    frameBefore.width * frameBefore.height * 4,
  );
  expect(Buffer.from(frameAfter.bytes, 'base64')).toHaveLength(
    frameAfter.width * frameAfter.height * 4,
  );
  expect([frameAfter.width, frameAfter.height]).toEqual([frameBefore.width, frameBefore.height]);
  // Fractional CSS canvas scaling can change compositor PNG rounding after restoration.
  // Compare every actual GPU color byte instead, with no pixel tolerance.
  expect(
    Buffer.from(frameAfter.bytes, 'base64').equals(Buffer.from(frameBefore.bytes, 'base64')),
    'Restored studio framebuffer must match every pre-loss color byte',
  ).toBe(true);
});

test('inspection survives resize and scale context follows the displayed record', async ({
  page,
}) => {
  await trackDraws(page);
  await page.goto('/antares-reactor.html');
  const canvas = page.locator('#antares-scene'),
    viewport = page.viewportSize()!;
  await expect(canvas).toHaveAttribute('aria-describedby', 'scale-note');
  await canvas.focus();
  await page.keyboard.press('ArrowLeft');
  await expectIdle(page);
  const orbited = await canvas.screenshot(),
    leaders = await page.locator('#label-leaders').innerHTML();
  await page.setViewportSize({ ...viewport, width: viewport.width + 40 });
  await expectIdle(page);
  await page.setViewportSize(viewport);
  await expectIdle(page);
  expect(
    await page.locator('#label-leaders').innerHTML(),
    'Resize must keep all projected component anchors',
  ).toBe(leaders);
  await test.info().attach('orbited-before-resize', { body: orbited, contentType: 'image/png' });
  await test
    .info()
    .attach('orbited-after-resize', { body: await canvas.screenshot(), contentType: 'image/png' });
  await page.locator('#home').click();
  await expectIdle(page);
  expect(
    await page.locator('#label-leaders').innerHTML(),
    'Reset must still restore a different fitted camera',
  ).not.toBe(leaders);
  await page.locator('#cutaway').uncheck();
  await expect(page.locator('[data-label="pipes"]')).toHaveClass(/is-internal/);
  await page.locator('#cutaway').check();
  await expect(page.locator('[data-label="pipes"]')).not.toHaveClass(/is-internal/);
  await page.locator('#reactor-sequence>summary').click();
  await page.locator('#flow-position').fill('1');
  await page.locator('#flow-position').dispatchEvent('input');
  await expect(page.locator('#onboarding-earned')).toHaveCount(0);

  await page.goto('/antares-materials.html');
  await expect(page.locator('#open-atoms')).toBeEnabled();
  await page.locator('#view-selected-layer').click();
  await expect(canvas).toHaveAttribute('aria-label', /^Generic TRISO fuel particle/);
  await page.locator('#open-atoms').click();
  await expect(canvas).toHaveAttribute('aria-label', /^Recorded SiC atoms/);
  await expect(canvas).toHaveAttribute(
    'aria-describedby',
    'scale-note atomic-context atomic-dimensions',
  );
  const record = (await (await page.request.get('/data/antares-sic-pilot.json')).json()) as {
    boundsA: number[][];
  };
  for (const [low, high] of record.boundsA)
    await expect(page.locator('#atomic-dimensions')).toContainText(
      (high - low).toLocaleString('en-US', { maximumSignificantDigits: 4 }),
    );
  await page.locator('[data-atomic-record="prepared075"]').click();
  await expect(page.locator('[data-atomic-record="prepared0375"]')).toBeEnabled();
  await page.locator('[data-atomic-record="prepared0375"]').click();
  await expect(page.locator('#atomic-dimensions')).toContainText(
    'Volume / previous prepared record: 1.',
  );
  const previousDimensions = await page.locator('#atomic-dimensions').textContent();
  await page.route('**/data/antares-sic-prepared-0075.json', (route) =>
    route.fulfill({ status: 500, body: 'Unavailable' }),
  );
  await page.locator('[data-atomic-record="prepared075"]').click();
  await expect(page.locator('#atomic-status')).toContainText(
    'The previous record remains displayed.',
  );
  await expect(page.locator('[data-atomic-record="prepared0375"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('#atomic-dimensions')).toHaveText(previousDimensions!);
  await page.goto('/antares-reactor.html');
  await expect(canvas).toBeVisible();
  if (viewport.width <= 800) {
    const label = page.locator('[data-label]:visible');
    expect((await label.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});
