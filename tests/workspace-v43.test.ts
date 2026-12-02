import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import * as THREE from 'three';
import { setupWorkspace } from '../src/workspace-ui.js';
import { setupApparatus } from '../src/apparatus-ui.js';
import { setupComponentInspectors } from '../src/component-inspector.js';
import { setupExperience } from '../src/experience-ui.js';
import { buildEngineeringGeometry } from '../src/engineering-geometry.js';
import { fusionComponents } from '../src/component-catalog.ts';
import { workspaceLayoutKey } from '../src/workspace-layout.js';

function fixture(t: any, mobile = false, stored: string | null = null) {
  const dom = new JSDOM(readFileSync('index.html', 'utf8'), {
      url: 'https://example.org/?level=1',
    }),
    { window } = dom,
    doc = window.document;
  const globals = {
    document: doc,
    location: window.location,
    history: window.history,
    IntersectionObserver: class {
      constructor(private callback: any) {}
      observe() {
        this.callback([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  };
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  t.after(() => window.close());
  const observers: Array<() => void> = [];
  Object.defineProperty(window, 'ResizeObserver', {
    value: class {
      constructor(callback: () => void) {
        observers.push(callback);
      }
      observe() {}
      disconnect() {}
    },
  });
  const media = { matches: mobile, addEventListener() {} };
  let workspace: any, fusion: any, pick: any;
  const inspectors = setupComponentInspectors({
    document: doc,
    THREE,
    canvas: doc.getElementById('scene'),
    getHardware: () => null,
    getCamera: () => null,
    canPick: () => false,
    onFusionSelect: (id: string) => fusion?.syncSelection(id),
    onInspect: () => workspace?.open('inspect'),
  });
  fusion = setupApparatus(doc.getElementById('fusion-apparatus'), {
    components: fusionComponents,
    onSelect: (id: string) => inspectors.fusion.select(id, false),
    onInspect: () => workspace?.open('inspect'),
    viewerModuleLoader: async () => ({
      createApparatusViewer(_frame: any, options: any) {
        pick = options.onSelect;
        return { async load() {}, select() {} };
      },
    }),
  });
  fusion.show('beam-target');
  const originalMain = doc.querySelector('main'),
    heading = doc.getElementById('level-title'),
    system = doc.getElementById('system');
  workspace = setupWorkspace({
    document: doc,
    matchMedia: () => media,
    storage: {
      getItem(key: string) {
        assert.equal(key, workspaceLayoutKey);
        return stored;
      },
    },
  });
  return {
    doc,
    window,
    workspace,
    fusion,
    inspectors,
    originalMain,
    heading,
    system,
    observers,
    pick: (...args: any[]) => pick(...args),
  };
}

for (const mobile of [false, true])
  test(`physical beam-part readout stays primary after real workspace relocation (${mobile ? 'mobile' : 'desktop'})`, async (t) => {
    const f = fixture(t, mobile);
    f.workspace.setLevel('2');
    const apparatus = f.doc.getElementById('marathon-apparatus') as HTMLSelectElement;
    apparatus.value = 'source';
    apparatus.dispatchEvent(new f.window.Event('change'));
    await new Promise((resolve) => setImmediate(resolve));
    const geometry = buildEngineeringGeometry({
      mode: 'beam-target',
      beamAreaM2: 1e-4,
      filmThicknessM: 1e-6,
      backingThicknessM: 1e-3,
    });
    t.after(() => geometry.dispose());
    const readout = f.fusion.readout;
    assert.equal(readout.closest('#window-inspect')?.id, 'window-inspect');
    assert.equal(f.doc.querySelector('#fusion-apparatus .component-description'), null);
    for (const name of [
      'Extraction electrode',
      'RF induction winding',
      'Vacuum flange',
      'LiT film',
      'Target backing',
    ]) {
      const part = geometry.group.getObjectByName(name)!;
      f.pick(part.userData.componentId, part.userData, part.name);
      assert.equal(f.doc.getElementById('window-inspect')!.hidden, false);
      assert.equal(readout.querySelector('h3')!.textContent, name);
      assert.ok(readout.textContent!.includes(part.userData.materialBasis));
      assert.ok(readout.textContent!.includes(part.userData.geometryBasis));
      assert.equal(
        readout.closest('details'),
        null,
        'clicked physical metadata is visible without opening generic context',
      );
      const role = f.doc.querySelector<HTMLDetailsElement>('.world-component-role')!;
      assert.equal(role.open, false);
      assert.ok(role.contains(f.doc.getElementById('fusion-inspector')));
    }
    const choice = f.doc.querySelector<HTMLSelectElement>(
      '#window-inspect .apparatus-toolbar select',
    )!;
    choice.value = 'accelerator';
    choice.dispatchEvent(new f.window.Event('change'));
    assert.equal(
      readout.querySelector('h3')!.textContent,
      fusionComponents.find((c) => c.id === 'accelerator')!.name,
    );
    assert.doesNotMatch(
      readout.textContent!,
      /Target backing/,
      'generic keyboard/dropdown selection replaces the last precise part',
    );
    assert.equal(f.fusion.readout, readout);
  });

test('the live workspace exposes one current named main landmark and reuses the existing playground heading', (t) => {
  const f = fixture(t);
  const shell = f.doc.querySelector('.sim-workspace')!;
  assert.equal(
    shell.firstChild,
    f.heading,
    'startup captures the h1 before its learning-path parent is detached',
  );
  assert.deepEqual(
    [...shell.childNodes].filter(
      (node) => node.nodeType === f.window.Node.TEXT_NODE && node.textContent!.trim(),
    ),
    [],
    'append never stringifies an absent document query as null',
  );
  setupExperience({
    selectMode() {},
    invalidate() {},
    showView() {},
    onLevelChange: (level) => f.workspace.setLevel(level),
  });
  for (const [level, title] of [
    ['1', 'Single-particle mass filter'],
    ['2', 'Marathon centrifuge'],
  ]) {
    const machine = f.doc.querySelector<HTMLSelectElement>('.machine-selector')!;
    machine.value = level === '2' ? 'centrifuge' : level;
    machine.dispatchEvent(new f.window.Event('change'));
    const mains = [...f.doc.querySelectorAll('main')].filter((main) => !main.closest('[hidden]'));
    assert.equal(mains.length, 1);
    assert.ok(mains[0].classList.contains('sim-workspace'));
    assert.equal(mains[0].getAttribute('aria-labelledby'), 'level-title');
    assert.equal(f.doc.querySelectorAll('h1').length, 1);
    assert.equal(f.doc.getElementById('level-title'), f.heading);
    assert.equal(f.heading!.closest('[hidden]'), null);
    assert.ok(mains[0].contains(f.heading));
    assert.equal(f.heading!.textContent, title);
    assert.equal(mains[0].firstChild, f.heading);
    assert.deepEqual(
      [...mains[0].childNodes].filter(
        (node) => node.nodeType === f.window.Node.TEXT_NODE && node.textContent!.trim(),
      ),
      [],
    );
    assert.equal(f.originalMain!.hidden, true);
    assert.ok(
      [...f.doc.querySelectorAll('.world-window-bar>h2')].every(
        (heading) => heading.tagName === 'H2',
      ),
    );
  }
});

test('dock footprint is measured after button/context changes and ignores stale persisted layout fields', (t) => {
  const f = fixture(
    t,
    false,
    JSON.stringify({ version: 0, left: 900, right: 900, split: 900, dockHeight: 9999 }),
  );
  const dock = f.doc.querySelector<HTMLElement>('.world-dock')!,
    shell = f.doc.querySelector<HTMLElement>('.sim-workspace')!;
  let height = 52;
  dock.getBoundingClientRect = () => ({ height }) as DOMRect;
  const computed = f.window.getComputedStyle.bind(f.window);
  f.window.getComputedStyle = ((node: Element) =>
    node === dock ? { bottom: '12px' } : computed(node)) as typeof f.window.getComputedStyle;
  f.workspace.setLevel('1');
  assert.equal(shell.style.getPropertyValue('--world-bottom'), '76px');
  height = 104;
  f.observers.forEach((callback) => callback());
  assert.equal(shell.style.getPropertyValue('--world-bottom'), '128px');
  f.workspace.open('controls');
  f.workspace.close('controls');
  assert.equal(shell.style.getPropertyValue('--world-bottom'), '128px');
  height = 44;
  f.workspace.setLevel('2');
  assert.equal(shell.style.getPropertyValue('--world-bottom'), '68px');
  assert.equal(shell.style.getPropertyValue('--world-left-reserve'), '0px');
});
