import { setupModelScope } from './model-scope-ui.js';
import { setupFusionLaboratory, type FusionLaboratoryOptions } from './fusion-ui.js';
import { setupTargetExposure } from './target-exposure-ui.js';
import { setupTargetLoading } from './target-loading-ui.js';
import { setupNeutronGeometry } from './neutron-geometry-ui.js';
import { setupCoupledTarget } from './coupled-target-ui.js';
import { setupNeutronTransport } from './neutron-transport-ui.js';
import implantationReference from '../web-assets/marathon-reference/implantation-v35.json' with { type: 'json' };
import finiteFilmReference from '../web-assets/marathon-reference/finite-film-v38.json' with { type: 'json' };
import { setupFiniteFilmReference } from './finite-film-ui.js';
import type { CoupledTargetOptions } from './coupled-target-ui.js';

export interface MarathonModelsOptions {
  active?: boolean;
  coalesceInputs?: boolean;
  onSource?: FusionLaboratoryOptions['onUpdate'];
  onState?: CoupledTargetOptions['onUpdate'];
  onStatus?: CoupledTargetOptions['onStatus'];
  transformPlots?: CoupledTargetOptions['transformPlots'];
  requestTarget?: CoupledTargetOptions['request'];
}

/** One source, one evolving target, and explicitly separate frozen references. */
export function setupMarathonModels({
  active = true,
  coalesceInputs = false,
  onState = () => {},
  onStatus = () => {},
  onSource = () => {},
  transformPlots,
  requestTarget,
}: MarathonModelsOptions = {}) {
  let currentSource: Parameters<NonNullable<FusionLaboratoryOptions['onUpdate']>>[0] = null;
  const node = (id: string) => document.getElementById(id)!;
  const geometry = setupNeutronGeometry(node('neutron-geometry'));
  const exposure = setupTargetExposure(node('target-exposure'), { active: false });
  const loading = setupTargetLoading(node('target-loading'), {
    active: false,
    deferWhenClosed: true,
  });
  const initial = document.createElement('details'),
    initialTitle = document.createElement('summary');
  initial.id = 'initial-source-reference';
  initial.className = 'fusion-model-notes';
  initialTitle.textContent = 'Initial source';
  node('neutron-geometry').before(initial);
  initial.append(initialTitle);
  for (const selector of [
    '.fusion-monitor',
    '#fusion-response',
    '#neutron-geometry',
    '.fusion-ledger',
  ])
    initial.append(document.querySelector(selector)!);
  const targetHost = document.createElement('div'),
    neutronHost = document.createElement('div');
  targetHost.id = 'coupled-target';
  neutronHost.id = 'neutron-transport';
  node('target-exposure').before(targetHost);
  initial.after(neutronHost);
  setupModelScope(targetHost);
  const neutrons = setupNeutronTransport(neutronHost, { active, deferWhenClosed: true });
  const target = setupCoupledTarget(targetHost, {
    active,
    deferReferences: true,
    request: requestTarget,
    implantationReference,
    transformPlots,
    onStatus(value) {
      neutrons.setPending?.(value.phase === 'pending');
      onStatus(value);
    },
    onMaterialMode() {
      const select = node('fusion-stopping-model') as HTMLSelectElement;
      select.value = 'geant4-bragg';
      select.dispatchEvent(
        new select.ownerDocument.defaultView!.Event('change', { bubbles: true }),
      );
    },
    onUpdate(value) {
      // An invalid material run must not leave its previous process animation visible.
      if (!value)
        onSource(currentSource?.config.stoppingModel === 'geant4-bragg' ? null : currentSource);
      neutrons.update(
        value
          ? {
              sourceRateS: value.state.neutronRateS,
              sourceEnergyMeV: value.state.neutronMeanEnergyMeV,
            }
          : null,
      );
      onState(value);
    },
  });
  target.referenceHost.append(node('target-exposure'), node('target-loading'));
  setupFiniteFilmReference(target.referenceHost, finiteFilmReference);
  const salamanderPanel = document.createElement('details'),
    salamanderTitle = document.createElement('summary');
  salamanderPanel.id = 'salamander-reference';
  salamanderPanel.className = 'finite-film-reference';
  salamanderTitle.textContent = 'SALAMANDER beam-target reference';
  salamanderPanel.append(salamanderTitle);
  target.referenceHost.append(salamanderPanel);
  const engineeringPanel = document.createElement('details'),
    engineeringTitle = document.createElement('summary');
  engineeringPanel.id = 'target-engineering-reference';
  engineeringPanel.className = 'finite-film-reference';
  engineeringTitle.textContent = 'Target engineering scenarios';
  engineeringPanel.append(engineeringTitle);
  target.referenceHost.append(engineeringPanel);
  let salamanderLoad: Promise<void> | null = null,
    engineeringLoad: Promise<void> | null = null;
  const ensureSalamander = () => {
    if (salamanderLoad) return salamanderLoad;
    salamanderLoad = Promise.all([
      import('./beam-target-reference-ui.js'),
      import('../web-assets/marathon-reference/salamander-beam-target.json', {
        with: { type: 'json' },
      }),
    ])
      .then(([{ setupBeamTargetReference }, { default: beamTargetReference }]) => {
        setupBeamTargetReference(target.referenceHost, beamTargetReference, salamanderPanel);
      })
      .catch(() => {
        salamanderLoad = null;
      });
    return salamanderLoad;
  };
  const ensureEngineering = () => {
    if (engineeringLoad) return engineeringLoad;
    engineeringLoad = Promise.all([
      import('./target-engineering-ui.js'),
      import('../web-assets/marathon-reference/target-engineering.json', {
        with: { type: 'json' },
      }),
    ])
      .then(([{ setupTargetEngineeringReference }, { default: targetEngineeringReference }]) => {
        setupTargetEngineeringReference(
          target.referenceHost,
          targetEngineeringReference,
          engineeringPanel,
        );
      })
      .catch(() => {
        engineeringLoad = null;
      });
    return engineeringLoad;
  };
  salamanderPanel.addEventListener('toggle', () => {
    if (salamanderPanel.open) void ensureSalamander();
  });
  engineeringPanel.addEventListener('toggle', () => {
    if (engineeringPanel.open) void ensureEngineering();
  });
  target.references.addEventListener('toggle', () => {
    exposure.setActive(active && target.references.open);
    loading.setActive(active && target.references.open);
    if (target.references.open) {
      void ensureSalamander();
      void ensureEngineering();
    }
  });
  const source = setupFusionLaboratory({
    active,
    coalesceInputs,
    exposureHost: target.durationHost,
    onUpdate(value) {
      currentSource = value;
      onSource(value);
      geometry.update(value);
      exposure.update(value);
      loading.update(value);
      target.update(value);
    },
  });
  return {
    source,
    target,
    neutrons,
    geometry,
    exposure,
    loading,
    setActive(value: boolean) {
      active = value;
      source.setActive(value);
      target.setActive(value);
      neutrons.setActive(value);
      exposure.setActive(active && target.references.open);
      loading.setActive(active && target.references.open);
    },
  };
}
