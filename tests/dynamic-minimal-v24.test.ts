import test from 'node:test';
import assert from 'node:assert/strict';
import { setupFusionLaboratory } from '../src/fusion-ui.js';
import { setupTargetExposure } from '../src/target-exposure-ui.js';
import { setupNeutronGeometry } from '../src/neutron-geometry-ui.js';

// Source-unit DOM: production event handlers and plots, not browser/GPU verification.
class El {
  dataset: Record<string, string> = {};
  parentElement: El | null = null;
  private identifier = '';
  value: string | number = '';
  type = '';
  checked = false;
  disabled = false;
  hidden = false;
  open = false;
  textContent = '';
  className = '';
  min: string | number = '';
  max: string | number = '';
  step: string | number = '';
  htmlFor = '';
  children: El[] = [];
  attributes: Record<string, string> = {};
  events = new Map<string, () => void>();
  constructor(
    readonly tag: string,
    private registry: Map<string, El>,
  ) {}
  set id(id: string) {
    this.identifier = id;
    this.registry.set(id, this);
  }
  get id() {
    return this.identifier;
  }
  append(...children: El[]) {
    for (const child of children) {
      child.remove();
      child.parentElement = this;
      this.children.push(child);
    }
  }
  replaceChildren(...children: El[]) {
    for (const child of this.children) child.parentElement = null;
    this.children = [];
    this.append(...children);
  }
  remove() {
    if (this.parentElement) {
      const siblings = this.parentElement.children;
      siblings.splice(siblings.indexOf(this), 1);
      this.parentElement = null;
    }
  }
  insertBefore(child: El, before: El | null) {
    child.remove();
    const index = before ? this.children.indexOf(before) : this.children.length;
    if (index < 0) throw new Error('Reference node is not a child.');
    this.children.splice(index, 0, child);
    child.parentElement = this;
    return child;
  }
  setAttribute(k: string, v: string) {
    this.attributes[k] = v;
  }
  addEventListener(k: string, fn: () => void) {
    this.events.set(k, fn);
  }
  fire(k: string) {
    this.events.get(k)!();
  }
}
const descendants = (e: El): El[] => [e, ...e.children.flatMap(descendants)];
const text = (e: El): string => e.textContent + e.children.map(text).join(' ');
const info = (host: El) =>
  descendants(host).filter(
    (e) => e.tag === 'details' && e.children[0]?.textContent === 'Model info',
  );
function dom(t: { after: (fn: () => void) => void }) {
  const registry = new Map<string, El>(),
    previous = (globalThis as unknown as { document?: unknown }).document;
  for (const id of [
    'fusion-controls',
    'fusion-assumption-controls',
    'fusion-readouts',
    'fusion-spot',
    'fusion-spot-size',
    'fusion-current-label',
    'fusion-beam',
    'fusion-neutrons',
    'fusion-beam-enabled',
    'fusion-target-enabled',
    'marathon-energy-plots',
    'fusion-plots',
    'fusion-metrics',
    'fusion-notes',
    'fusion-status',
    'fusion-energy-label',
    'fusion-target-label',
    'export-fusion',
  ]) {
    const e = new El('div', registry);
    e.id = id;
  }
  (globalThis as unknown as { document: unknown }).document = {
    getElementById: (id: string) => registry.get(id),
    createElement: (tag: string) => new El(tag, registry),
    createElementNS: (_: string, tag: string) => new El(tag, registry),
    createTextNode: (value: string) =>
      Object.assign(new El('#text', registry), { textContent: value }),
  };
  t.after(() => {
    (globalThis as unknown as { document?: unknown }).document = previous;
  });
  const get = (id: string) => registry.get(id)!;
  return {
    get,
    change: (id: string, value: string | number, event = 'input') => {
      get(id).value = value;
      get(id).fire(event);
    },
    host: () => new El('div', registry),
  };
}
const status = (host: El) => descendants(host).find((e) => e.attributes.role === 'status')!;
const plots = (host: El) => descendants(host).filter((e) => e.className === 'live-plots');

test('source success is quiet while fit exclusions and invalid-source errors remain visible', (t) => {
  const { get, change } = dom(t);
  let source: any;
  setupFusionLaboratory({
    onUpdate: (r: any) => {
      source = r;
    },
  });
  assert.ok(source.neutronRateS > 0);
  assert.equal(get('fusion-status').textContent, '');
  assert.ok(get('marathon-energy-plots').children.length > 0);
  change('fusion-stopping-model', 'geant4-bragg', 'change');
  assert.ok(source.neutronRateS > 0);
  assert.match(text(get('fusion-notes')), /fixed|Bragg|additivity/i);
  // A thick high-energy material slab is valid, but some scan energies leave the fit domain.
  change('fusion-beamEnergyKeV', 500);
  change('fusion-materialColumnM2', 23);
  assert.ok(source);
  assert.match(
    get('fusion-status').textContent,
    /The scan does not include .* energies beyond the fit limits/,
  );
  assert.ok(get('marathon-energy-plots').children.length > 0);
  change('fusion-beamEnergyKeV', 20);
  assert.equal(source, null);
  assert.match(get('fusion-status').textContent, /exits the D–T fit domain/);
  assert.equal(get('export-fusion').disabled, true);
  assert.equal(get('marathon-energy-plots').children.length, 0);
  change('fusion-materialColumnM2', 21);
  assert.ok(source);
  assert.equal(get('export-fusion').disabled, false);
});

test('exposure keeps units, live results and local errors with scientific scope behind Model info', (t) => {
  const { host, get, change } = dom(t),
    h = host(),
    thermal = setupTargetExposure(h);
  let source: any;
  setupFusionLaboratory({
    exposureHost: thermal.durationHost,
    onUpdate: (r: any) => {
      source = r;
      thermal.update(r);
    },
  });
  const exportButton = descendants(h).find(
    (e) => e.textContent === 'Export exposure calculation ↓',
  )!;
  assert.equal(status(h).textContent, '');
  assert.ok(plots(h)[0].children.length > 0);
  const modelInfo = info(h);
  assert.equal(modelInfo.length, 1);
  assert.equal(modelInfo[0].open, false);
  assert.match(text(modelInfo[0]), /fixed source yield/);
  assert.match(text(modelInfo[0]), /Cₐ/);
  assert.match(text(modelInfo[0]), /lifetime/i);
  assert.ok(descendants(modelInfo[0]).some((e) => e.tag === 'a'));
  assert.equal(descendants(h).find((e) => e.tag === 'h3')!.textContent, 'Exposure');
  assert.match(get('target-arealHeatCapacityJm2K').attributes['aria-valuetext'], /J m⁻² K⁻¹/);
  const previousPlot = plots(h)[0].children[0];
  change('fusion-exposureS', 25);
  assert.equal(source.config.exposureS, 25);
  assert.ok(
    plots(h)[0].children[0] !== previousPlot,
    'A new exposure calculation replaces the explicitly cleared chart.',
  );
  assert.equal(status(h).textContent, '');
  assert.equal(exportButton.disabled, false);
  change('target-coolantK', -274);
  assert.match(status(h).textContent, /positive heat capacity\/absolute temperatures/);
  assert.equal(plots(h)[0].children.length, 0);
  assert.equal(exportButton.disabled, true);
  change('target-coolantK', 20);
  assert.equal(status(h).textContent, '');
  assert.ok(plots(h)[0].children.length > 0);
  assert.equal(exportButton.disabled, false);
});

test('sample geometry stays quiet only inside its declared point-source regime', (t) => {
  const { host, change } = dom(t),
    h = host(),
    geometry = setupNeutronGeometry(h);
  setupFusionLaboratory({ onUpdate: (r: any) => geometry.update(r) });
  assert.match(status(h).textContent, /Spot radius \/ distance > 0\.1/);
  change('neutron-sample-distance', 1);
  assert.equal(status(h).textContent, '');
  assert.ok(plots(h)[0].children.length > 0);
  const modelInfo = info(h);
  assert.equal(modelInfo.length, 1);
  assert.equal(modelInfo[0].open, false);
  assert.match(text(modelInfo[0]), /does not include the D–T angular spectrum/);
  assert.match(text(h), /n\/m²\/s/);
  change('neutron-sample-distance', 0.1);
  assert.match(
    status(h).textContent,
    /point-source approximation does not include the finite source size/,
  );
  change('neutron-sample-distance', -1);
  assert.match(status(h).textContent, /nonnegative source rate and distance/);
  assert.equal(plots(h)[0].children.length, 0);
  change('neutron-sample-distance', 1);
  assert.equal(status(h).textContent, '');
  assert.ok(plots(h)[0].children.length > 0);
});
