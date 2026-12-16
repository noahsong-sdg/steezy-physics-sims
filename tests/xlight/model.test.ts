import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  CAVITIES,
  DEFAULT_XLIGHT_STATE,
  POWER_STEPS_W,
  SCANNER_COUNTS,
  STREHL_LIMIT,
  WAVELENGTHS_NM,
  beamlineGeometry,
  buildXLightExportPayload,
  evaluateMirrorSubstrates,
  evaluateScannerSweep,
  evaluateXLightState,
  getExplorerData,
  getOpticsData,
  getStudyData,
  getVerificationChecks,
  isRedundantInjector,
  lookupExplorerRow,
  projectTotalTcoMusd,
  setXLightDataset,
  type ExplorerDataset,
  type OpticsDataset,
  type PresentationDataset,
  type StudyDataset,
} from '../../src/studies/xlight/xlight-model.js';
import { STUDY_CATALOG } from '../../src/platform/shell/catalog.js';
import { STUDIES } from '../../src/platform/shell/shell.js';

const loadJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
setXLightDataset({
  explorer: loadJson<ExplorerDataset>('web-assets/xlight/explorer_results.json'),
  optics: loadJson<OpticsDataset>('web-assets/xlight/optics_results.json'),
  study: loadJson<StudyDataset>('web-assets/xlight/xlight_results.json'),
  presentation: loadJson<PresentationDataset>('web-assets/xlight/presentation_results.json'),
});
const EXPLORER_DATA = getExplorerData();
const OPTICS_DATA = getOpticsData();
const STUDY_DATA = getStudyData();
const VERIFICATION_CHECKS = getVerificationChecks();

const close = (actual: number, expected: number, relTol = 1e-10, label = '') => {
  const tol = relTol * Math.max(1, Math.abs(expected));
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)} > ${tol})`,
  );
};

test('explorer dataset schema, availability parameters, and all 1,280 physical grid points are complete and finite', () => {
  assert.equal(EXPLORER_DATA.schema, 1);
  assert.equal(EXPLORER_DATA.years, 15);
  assert.equal(EXPLORER_DATA.lpp_availability, 0.93);
  assert.equal(EXPLORER_DATA.single_availability, 0.9);
  assert.equal(EXPLORER_DATA.redundant_availability, 0.965);
  assert.equal(EXPLORER_DATA.redundancy_threshold, EXPLORER_DATA.lpp_availability);
  assert.deepEqual(
    Object.keys(EXPLORER_DATA.sources).sort(),
    ['export_explorer.py', 'fab_economics.py', 'fel_physics.py', 'optics_fe.py'],
  );

  let count = 0;
  for (const n of SCANNER_COUNTS) {
    for (const p of POWER_STEPS_W) {
      for (const wl of WAVELENGTHS_NM) {
        for (const cavity of CAVITIES) {
          const row = lookupExplorerRow(n, p, wl, cavity);
          assert.equal(row.erl_hw.length, 2);
          for (const value of [
            row.erl_hw[0],
            row.erl_hw[1],
            row.lpp_hw,
            row.erl_MW,
            row.lpp_MW,
            row.source_kW,
            row.cryo_MW,
            row.strehl,
            row.absorbed_W,
            row.scanner_year_hours,
          ]) {
            assert.ok(Number.isFinite(value), `Non-finite value at ${n}/${p}/${wl}/${cavity}`);
          }
          assert.ok(row.erl_hw[1] > row.erl_hw[0], 'Redundant injector must add hardware+ops cost');
          assert.equal(row.scanner_year_hours, n * 8760);
          count++;
        }
      }
    }
  }
  assert.equal(count, 1280);
});

test('evaluateXLightState matches xlight_results.json across all canonical study sweeps to < 1e-10', () => {
  const sweeps = [
    ['sweep_13p5_600W', 600, 13.5],
    ['sweep_13p5_1200W', 1200, 13.5],
    ['sweep_6p7_600W', 600, 6.7],
  ] as const;

  for (const [studyKey, powerW, wavelengthNm] of sweeps) {
    for (const point of STUDY_DATA[studyKey]) {
      const configs = [
        ['erl_nb', 'Nb', false, EXPLORER_DATA.single_availability * 100],
        ['erl_nb_red', 'Nb', true, EXPLORER_DATA.redundant_availability * 100],
        ['erl_sn_red', 'Nb3Sn', true, EXPLORER_DATA.redundant_availability * 100],
      ] as const;

      for (const [field, cavity, redundant, availPct] of configs) {
        const saved = point[field];
        if (!saved) continue;
        const ev = evaluateXLightState({
          nScanners: point.n_scanners,
          powerW,
          wavelengthNm,
          cavity,
          erlAvailabilityPct: availPct,
          downtimePenaltyKUsdHr: 25,
        });
        assert.equal(ev.redundantInjector, redundant);
        close(ev.erlWallMw, saved.wall_MW, 1e-10, `${studyKey}/${field}/wall_MW`);
        close(ev.cryoWallMw, saved.P_cryo_wall_MW, 1e-10, `${studyKey}/${field}/cryo_MW`);
        close(ev.sourcePowerKw, saved.P_source_req_kW, 1e-10, `${studyKey}/${field}/source_kW`);
        close(ev.strehl, saved.first_mirror_cryoSi_strehl, 1e-10, `${studyKey}/${field}/strehl`);
        close(ev.erlHwMusd, saved.tco_hw_ops_musd, 1e-10, `${studyKey}/${field}/tco_hw_ops`);
        close(ev.erlTotalMusd, saved.tco_total_musd, 1e-10, `${studyKey}/${field}/tco_total`);
        close(ev.lppHwMusd, point.lpp.tco_hw_ops_musd, 1e-10, `${studyKey}/lpp/tco_hw_ops`);
        close(ev.lppTotalMusd, point.lpp.tco_total_musd, 1e-10, `${studyKey}/lpp/tco_total`);
        close(ev.lppWallMw, point.lpp.wall_MW, 1e-10, `${studyKey}/lpp/wall_MW`);
      }
    }
  }
});

test('boundary economics reproduce N=1 LPP win, N=4 hw+ops crossover, N=10 SPOF flip, power reduction, and Nb3Sn cryo savings', () => {
  // N = 1: LPP wins hardware + ops ($95M vs $181M)
  const n1 = evaluateXLightState({
    nScanners: 1,
    powerW: 600,
    wavelengthNm: 13.5,
    cavity: 'Nb',
    erlAvailabilityPct: 90.0,
    downtimePenaltyKUsdHr: 25,
  });
  assert.ok(n1.lppHwMusd < n1.erlHwMusd);
  assert.equal(Math.round(n1.lppHwMusd), 95);
  assert.equal(Math.round(n1.erlHwMusd), 181);

  // Dense 1..20 grid crosses over on hardware + ops at N = 3 (LPP still leads at N = 2);
  // coarse canonical sweep (1, 2, 4, 6, ...) reports N = 4 ($208M vs $379M).
  assert.equal(STUDY_DATA.breakeven_scanners.euv_600W_hw_ops_nb, 4);
  const sweepSingle = evaluateScannerSweep(600, 13.5, 'Nb', 90.0, 25);
  assert.equal(sweepSingle.hwOpsBreakevenN, 3);
  assert.equal(sweepSingle.totalBreakevenN, null, '90% single ERL loses total TCO at every scanner count');
  const n2 = evaluateXLightState({
    nScanners: 2,
    powerW: 600,
    wavelengthNm: 13.5,
    cavity: 'Nb',
    erlAvailabilityPct: 90.0,
    downtimePenaltyKUsdHr: 25,
  });
  assert.ok(n2.lppHwMusd < n2.erlHwMusd);
  const n4 = evaluateXLightState({
    nScanners: 4,
    powerW: 600,
    wavelengthNm: 13.5,
    cavity: 'Nb',
    erlAvailabilityPct: 90.0,
    downtimePenaltyKUsdHr: 25,
  });
  assert.equal(Math.round(n4.erlHwMusd), 208);
  assert.equal(Math.round(n4.lppHwMusd), 379);

  // N = 10 SPOF comparison: 90.0% single ERL (+$299M loss) vs 96.5% redundant ERL (-$1.80B win)
  const n10Single = evaluateXLightState({
    nScanners: 10,
    powerW: 600,
    wavelengthNm: 13.5,
    cavity: 'Nb',
    erlAvailabilityPct: 90.0,
    downtimePenaltyKUsdHr: 25,
  });
  const n10Redundant = evaluateXLightState(DEFAULT_XLIGHT_STATE);
  assert.equal(Math.round(n10Single.erlTotalMusd - n10Single.lppTotalMusd), 299);
  assert.equal(Math.round(n10Redundant.lppTotalMusd - n10Redundant.erlTotalMusd), 1795);
  assert.equal(Math.round(n10Redundant.erlTotalMusd), 1452);
  assert.equal(Math.round(n10Redundant.lppTotalMusd), 3247);

  // Redundancy threshold boundary: <= 93.0% is single, > 93.0% activates hot-spare injector
  assert.equal(isRedundantInjector(93.0), false);
  assert.equal(isRedundantInjector(93.5), true);
  const at93 = evaluateXLightState({ ...DEFAULT_XLIGHT_STATE, erlAvailabilityPct: 93.0 });
  const at935 = evaluateXLightState({ ...DEFAULT_XLIGHT_STATE, erlAvailabilityPct: 93.5 });
  assert.equal(at93.redundantInjector, false);
  assert.equal(at935.redundantInjector, true);
  assert.ok(at935.erlHwMusd > at93.erlHwMusd);
  close(
    at935.erlTotalMusd,
    projectTotalTcoMusd(at935.erlHwMusd, at935.row.scanner_year_hours, 0.935, 25),
    1e-12,
  );

  // Redundant ERL breaks even by N = 2 at 13.5 nm, and N = 1 at 6.7 nm BEUV
  const sweepRed = evaluateScannerSweep(600, 13.5, 'Nb', 96.5, 25);
  assert.equal(sweepRed.totalBreakevenN, 2);
  const sweepBeuv = evaluateScannerSweep(600, 6.7, 'Nb3Sn', 96.5, 25);
  assert.equal(sweepBeuv.totalBreakevenN, 1);

  // Wall-plug power reduction 10x-18x at N = 10..20
  const n20 = evaluateXLightState({ ...DEFAULT_XLIGHT_STATE, nScanners: 20, cavity: 'Nb3Sn' });
  assert.ok(n10Redundant.powerReductionFactor >= 9.5 && n10Redundant.powerReductionFactor <= 11.0);
  assert.ok(n20.powerReductionFactor >= 16.5 && n20.powerReductionFactor <= 19.0);

  // 4.2 K Nb3Sn cuts cryoplant wall-plug power by 44-48% while cryoplant is ~16% of total wall-plug
  assert.ok(
    n10Redundant.cavityComparison.cryoReductionPct >= 44 &&
      n10Redundant.cavityComparison.cryoReductionPct <= 48,
  );
  assert.ok(
    n20.cavityComparison.cryoReductionPct >= 44 &&
      n20.cavityComparison.cryoReductionPct <= 47,
  );
  assert.ok(n10Redundant.cryoSharePct > 12 && n10Redundant.cryoSharePct < 19);
});

test('thermo-elastic FE mirror scaling reproduces all 24 optics_results.json rows and all 1,280 explorer Strehl values', () => {
  // Verify exact parity against all 24 FE rows in optics_results.json
  for (const saved of OPTICS_DATA.mirror_sweeps) {
    const computed = evaluateMirrorSubstrates(saved.P_abs_W, saved.grazing_deg, 13.5).find(
      (m) => m.substrateKey === saved.substrate_key,
    );
    assert.ok(computed, `Missing substrate ${saved.substrate_key}`);
    close(computed.dTMaxK, saved.dT_max_K, 1e-11, `dT ${saved.config}/${saved.substrate_key}`);
    close(computed.bumpPvNm, saved.bump_pv_nm, 1e-11, `bump ${saved.config}/${saved.substrate_key}`);
    close(computed.uzRmsNm, saved.uz_rms_nm, 1e-11, `uz ${saved.config}/${saved.substrate_key}`);
    close(computed.opdRmsNm, saved.opd_rms_nm, 1e-11, `opd ${saved.config}/${saved.substrate_key}`);
    close(computed.strehl, saved.strehl, 1e-11, `strehl ${saved.config}/${saved.substrate_key}`);
    assert.equal(computed.diffractionLimited, saved.diffraction_limited);
  }

  // 123 K Cryo-Si vs room-temp CVD SiC achieves 208.7x bump reduction at 150 W normal Mo/Si
  const normal150 = evaluateMirrorSubstrates(150, 90, 13.5);
  const sic = normal150.find((m) => m.substrateKey === 'SiC')!;
  const cryo = normal150.find((m) => m.substrateKey === 'CryoSi_123K')!;
  const ratio = sic.bumpPvNm / cryo.bumpPvNm;
  close(ratio, OPTICS_DATA.verification.cryo_si_bump_reduction_vs_sic, 1e-11, '209x bump reduction');
  assert.ok(ratio > 208 && ratio < 209);
  assert.ok(cryo.strehl > 0.97 && cryo.diffractionLimited);
  assert.equal(sic.diffractionLimited, false);

  // Verify exact parity with every single explorer_results.json Cryo-Si Strehl across all 1,280 states
  for (const n of SCANNER_COUNTS) {
    for (const p of POWER_STEPS_W) {
      for (const wl of WAVELENGTHS_NM) {
        for (const cavity of CAVITIES) {
          const row = lookupExplorerRow(n, p, wl, cavity);
          const cryoRow = evaluateMirrorSubstrates(row.absorbed_W, 10, wl).find(
            (m) => m.substrateKey === 'CryoSi_123K',
          )!;
          close(cryoRow.strehl, row.strehl, 1e-11, `explorer strehl ${n}/${p}/${wl}/${cavity}`);
        }
      }
    }
  }

  // Verify modular ceiling: at 13.5 nm, 600 W/scanner IF, Cryo-Si drops below Strehl 0.80 around N=12-16
  const sweep600 = evaluateScannerSweep(600, 13.5, 'Nb', 96.5, 25);
  assert.ok(sweep600.opticsCeilingN !== null && sweep600.opticsCeilingN >= 12 && sweep600.opticsCeilingN <= 16);
  assert.ok(sweep600.points[sweep600.opticsCeilingN - 1].strehl >= STREHL_LIMIT);
  assert.ok(sweep600.points[sweep600.opticsCeilingN].strehl < STREHL_LIMIT);
});

test('beamline scaling, verification registry, export provenance, and site/navigation wiring stay consistent', () => {
  for (const row of OPTICS_DATA.beamline_scaling) {
    const bl = beamlineGeometry(row.n_scanners, 13.5);
    assert.equal(bl.nGrazingMirrors, row.n_grazing_mirrors);
    close(bl.etaBeamline, row.eta_beamline, 1e-12, `beamline N=${row.n_scanners}`);
  }

  assert.equal(VERIFICATION_CHECKS.length, 8);
  assert.deepEqual(
    VERIFICATION_CHECKS.map((c) => c.id),
    ['X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7', 'X8'],
  );

  const exported = buildXLightExportPayload(DEFAULT_XLIGHT_STATE);
  assert.equal(exported.schema, 1);
  assert.deepEqual(exported.provenance.sourceHashesSha256, EXPLORER_DATA.sources);
  close(exported.evaluation.erlTotalMusd, evaluateXLightState(DEFAULT_XLIGHT_STATE).erlTotalMusd, 1e-12);

  // Navigation & asset wiring
  assert.equal(STUDIES.xlight.href, '/xlight.html');
  assert.ok(STUDY_CATALOG.some((m) => m.id === 'xlight' && m.href === '/xlight.html'));
  for (const path of [
    STUDIES.xlight.template!,
    'web-assets/renders/xlight.svg',
    'web-assets/xlight/explorer_results.json',
    'web-assets/xlight/xlight_results.json',
    'web-assets/xlight/optics_results.json',
  ]) {
    assert.ok(existsSync(path), `Missing xLight asset: ${path}`);
  }

  // Verify gallery index links xlight and typography uses only Atom Planetarium tokens
  assert.equal(STUDIES.xlight.image, '/renders/xlight.svg');
  const xlightCss = readFileSync('src/studies/xlight/xlight.css', 'utf8');
  assert.doesNotMatch(xlightCss, /\b(?:Literata|Commissioner|Inter|JetBrains|googleapis)\b/i);
});
