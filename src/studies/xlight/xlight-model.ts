export type WavelengthNm = 13.5 | 6.7;
export type CavityTech = 'Nb' | 'Nb3Sn';
export type SubstrateKey = 'ULE' | 'Zerodur' | 'SiC' | 'CryoSi_123K';
export type StudySweepId = 'sweep_13p5_600W' | 'sweep_13p5_1200W' | 'sweep_6p7_600W';

export interface ExplorerRow {
  readonly erl_hw: readonly [number, number];
  readonly lpp_hw: number;
  readonly erl_MW: number;
  readonly lpp_MW: number;
  readonly source_kW: number;
  readonly cryo_MW: number;
  readonly strehl: number;
  readonly absorbed_W: number;
  readonly scanner_year_hours: number;
}

export interface ExplorerDataset {
  readonly schema: number;
  readonly sources: Readonly<Record<string, string>>;
  readonly years: number;
  readonly lpp_availability: number;
  readonly single_availability: number;
  readonly redundant_availability: number;
  readonly redundancy_threshold: number;
  readonly rows: Readonly<Record<string, ExplorerRow>>;
}

export interface MirrorSweepRow {
  readonly config: string;
  readonly grazing_deg: number;
  readonly substrate_key: SubstrateKey;
  readonly material: string;
  readonly P_abs_W: number;
  readonly dT_max_K: number;
  readonly bump_pv_nm: number;
  readonly uz_rms_nm: number;
  readonly opd_rms_nm: number;
  readonly strehl: number;
  readonly diffraction_limited: boolean;
}

export interface BeamlineScalingRow {
  readonly n_scanners: number;
  readonly n_grazing_mirrors: number;
  readonly r_grazing: number;
  readonly r_normal: number;
  readonly abs_first_mirror: number;
  readonly abs_normal_mirror: number;
  readonly eta_beamline: number;
}

export interface OpticsDataset {
  readonly verification: {
    readonly radial_conduction_rel_err: number;
    readonly linearity_rel_err: number;
    readonly cryo_si_bump_reduction_vs_sic: number;
    readonly passed: boolean;
  };
  readonly beamline_scaling: readonly BeamlineScalingRow[];
  readonly mirror_sweeps: readonly MirrorSweepRow[];
}

export interface StudyLppRecord {
  readonly n_scanners: number;
  readonly P_IF_total_kW: number;
  readonly wall_MW: number;
  readonly capex_musd: number;
  readonly elec_musd_yr: number;
  readonly om_musd_yr: number;
  readonly downtime_musd_yr: number;
  readonly tco_hw_ops_musd: number;
  readonly tco_total_musd: number;
}

export interface StudyErlRecord {
  readonly n_scanners: number;
  readonly wavelength_nm: number;
  readonly srf_key: string;
  readonly redundant_injector: boolean;
  readonly P_IF_total_kW: number;
  readonly eta_beamline: number;
  readonly P_source_req_kW: number;
  readonly f_rep_MHz: number;
  readonly I_avg_mA: number;
  readonly bbu_margin: number;
  readonly L_cryo_m: number;
  readonly L_sat_sase_m: number;
  readonly wall_MW: number;
  readonly P_cryo_wall_MW: number;
  readonly wall_plug_eff_IF_pct: number;
  readonly first_mirror_P_abs_W: number;
  readonly first_mirror_cryoSi_strehl: number;
  readonly first_mirror_cryoSi_bump_nm: number;
  readonly capex_breakdown_musd: {
    readonly injector: number;
    readonly cryomodules: number;
    readonly cryoplant: number;
    readonly undulator_arcs: number;
    readonly beamlines: number;
  };
  readonly capex_musd: number;
  readonly elec_musd_yr: number;
  readonly om_musd_yr: number;
  readonly downtime_musd_yr: number;
  readonly tco_hw_ops_musd: number;
  readonly tco_total_musd: number;
}

export interface StudySweepPoint {
  readonly n_scanners: number;
  readonly lpp: StudyLppRecord;
  readonly erl_nb?: StudyErlRecord;
  readonly erl_nb_red?: StudyErlRecord;
  readonly erl_sn_red: StudyErlRecord;
}

export interface StudyDataset {
  readonly verifications: {
    readonly fel: {
      readonly resonance_rel_err: number;
      readonly lg0_cubic_rel_err: number;
      readonly monotonic_3d_degradation: boolean;
      readonly nb3sn_vs_nb_carnot_ratio: number;
      readonly passed: boolean;
    };
    readonly optics: OpticsDataset['verification'];
  };
  readonly breakeven_scanners: {
    readonly euv_600W_hw_ops_nb: number | null;
    readonly euv_600W_total_nb: number | null;
    readonly euv_600W_total_nb_redundant: number | null;
    readonly euv_600W_total_nb3sn_redundant: number | null;
    readonly euv_1200W_total_nb3sn_redundant: number | null;
    readonly beuv_6p7_600W_total_nb3sn: number | null;
  };
  readonly sweep_13p5_600W: readonly StudySweepPoint[];
  readonly sweep_13p5_1200W: readonly StudySweepPoint[];
  readonly sweep_6p7_600W: readonly StudySweepPoint[];
  readonly optics_summary: readonly MirrorSweepRow[];
}

export interface PresentationCheck {
  readonly id: string;
  readonly status: string;
  readonly evidence?: Readonly<Record<string, unknown>>;
}

export interface PresentationGeometryRow {
  readonly nGrazingMirrors: number;
  readonly rGrazing: number;
  readonly rNormal: number;
  readonly etaBeamline: number;
}

export interface PresentationDataset {
  readonly schemaVersion: number;
  readonly geometry: Readonly<Record<string, PresentationGeometryRow>>;
  readonly checks: readonly PresentationCheck[];
}

export interface XLightDataset {
  readonly explorer: ExplorerDataset;
  readonly optics: OpticsDataset;
  readonly study: StudyDataset;
  readonly presentation: PresentationDataset;
}

let activeDataset: XLightDataset | null = null;
let loadPromise: Promise<XLightDataset> | null = null;
let cachedVerificationChecks: readonly VerificationCheck[] | null = null;

export function hasXLightDataset(): boolean {
  return activeDataset !== null;
}

export function setXLightDataset(dataset: XLightDataset): XLightDataset {
  activeDataset = dataset;
  cachedVerificationChecks = null;
  return dataset;
}

export function getXLightDataset(): XLightDataset {
  if (!activeDataset) {
    throw new Error('xLight dataset has not been loaded. Call loadXLightDataset() or setXLightDataset() first.');
  }
  return activeDataset;
}

export function getExplorerData(): ExplorerDataset {
  return getXLightDataset().explorer;
}

export function getOpticsData(): OpticsDataset {
  return getXLightDataset().optics;
}

export function getStudyData(): StudyDataset {
  return getXLightDataset().study;
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch xLight dataset asset ${url} (HTTP ${response.status})`);
  }
  return (await response.json()) as T;
}

export function loadXLightDataset(baseUrl = '/xlight'): Promise<XLightDataset> {
  if (activeDataset) {
    return Promise.resolve(activeDataset);
  }
  if (loadPromise) {
    return loadPromise;
  }
  const prefix = baseUrl.replace(/\/+$/, '');
  loadPromise = Promise.all([
    fetchJson<ExplorerDataset>(`${prefix}/explorer_results.json`),
    fetchJson<OpticsDataset>(`${prefix}/optics_results.json`),
    fetchJson<StudyDataset>(`${prefix}/xlight_results.json`),
    fetchJson<PresentationDataset>(`${prefix}/presentation_results.json`),
  ])
    .then(([explorer, optics, study, presentation]) =>
      setXLightDataset({ explorer, optics, study, presentation }),
    )
    .catch((err: unknown) => {
      loadPromise = null;
      throw err;
    });
  return loadPromise;
}

export const SCANNER_COUNTS = Array.from({ length: 20 }, (_, i) => i + 1);
export const POWER_STEPS_W = Array.from({ length: 16 }, (_, i) => 300 + i * 100);
export const WAVELENGTHS_NM: readonly WavelengthNm[] = [13.5, 6.7];
export const CAVITIES: readonly CavityTech[] = ['Nb', 'Nb3Sn'];
export const STREHL_LIMIT = 0.8;
export const REDUNDANT_INJECTOR_CAPEX_MUSD = 27.5; // 1.25 BOP multiplier * $22M hot-spare injector

export interface XLightState {
  readonly nScanners: number;
  readonly powerW: number;
  readonly wavelengthNm: WavelengthNm;
  readonly cavity: CavityTech;
  readonly erlAvailabilityPct: number;
  readonly downtimePenaltyKUsdHr: number;
}

export const DEFAULT_XLIGHT_STATE: XLightState = {
  nScanners: 10,
  powerW: 600,
  wavelengthNm: 13.5,
  cavity: 'Nb',
  erlAvailabilityPct: 96.5,
  downtimePenaltyKUsdHr: 25,
};

export interface XLightPreset {
  readonly id: string;
  readonly label: string;
  readonly summary: string;
  readonly state: XLightState;
}

export const XLIGHT_PRESETS: readonly XLightPreset[] = [
  {
    id: 'baseline-redundant',
    label: 'N = 10 Redundant ERL',
    summary: 'Hot-spare injector lifts availability to 96.5%, turning N = 10 into a $1.80B win.',
    state: { nScanners: 10, powerW: 600, wavelengthNm: 13.5, cavity: 'Nb', erlAvailabilityPct: 96.5, downtimePenaltyKUsdHr: 25 },
  },
  {
    id: 'spof-trap',
    label: 'N = 10 Single ERL (SPOF)',
    summary: 'At 90% availability, common-mode outages erase hardware savings at every scanner count.',
    state: { nScanners: 10, powerW: 600, wavelengthNm: 13.5, cavity: 'Nb', erlAvailabilityPct: 90.0, downtimePenaltyKUsdHr: 25 },
  },
  {
    id: 'hw-crossover',
    label: 'N = 4 Hardware Crossover',
    summary: 'Equipment, power, and O&M alone break even against standalone Sn-LPP at 4 scanners.',
    state: { nScanners: 4, powerW: 600, wavelengthNm: 13.5, cavity: 'Nb', erlAvailabilityPct: 90.0, downtimePenaltyKUsdHr: 0 },
  },
  {
    id: 'optics-ceiling',
    label: 'N = 16 Optics Ceiling',
    summary: 'Above 12–16 scanners, even 123 K cryo-Si crosses below the 0.80 Maréchal Strehl limit.',
    state: { nScanners: 16, powerW: 600, wavelengthNm: 13.5, cavity: 'Nb3Sn', erlAvailabilityPct: 96.5, downtimePenaltyKUsdHr: 25 },
  },
  {
    id: 'beuv-6p7',
    label: '6.7 nm BEUV (4.2 K Nb₃Sn)',
    summary: 'Beyond-EUV doubles LPP penalties while 4.2 K Nb₃Sn trims cryoplant wall-plug power by 44–46%.',
    state: { nScanners: 8, powerW: 600, wavelengthNm: 6.7, cavity: 'Nb3Sn', erlAvailabilityPct: 96.5, downtimePenaltyKUsdHr: 25 },
  },
];

export interface SubstrateProperties {
  readonly key: SubstrateKey;
  readonly name: string;
  readonly tempK: number;
  readonly kWmK: number;
  readonly ctePpmK: number;
  readonly youngsGPa: number;
  readonly poisson: number;
  readonly note: string;
}

export const SUBSTRATE_PROPERTIES: readonly SubstrateProperties[] = [
  {
    key: 'ULE',
    name: 'ULE glass (295 K)',
    tempK: 295,
    kWmK: 1.31,
    ctePpmK: 0.03,
    youngsGPa: 67.6,
    poisson: 0.17,
    note: 'Near-zero room-temperature CTE, but very low conductivity traps kilowatt heat.',
  },
  {
    key: 'Zerodur',
    name: 'Zerodur (295 K)',
    tempK: 295,
    kWmK: 1.46,
    ctePpmK: 0.05,
    youngsGPa: 90.3,
    poisson: 0.24,
    note: 'Low-expansion glass-ceramic; thermal gradients exceed 1,000 K under multi-hundred-watt loads.',
  },
  {
    key: 'SiC',
    name: 'CVD SiC (295 K)',
    tempK: 295,
    kWmK: 300.0,
    ctePpmK: 2.4,
    youngsGPa: 460.0,
    poisson: 0.21,
    note: 'High conductivity keeps ΔT small, but 2.4 ppm/K expansion produces >250 nm bumps.',
  },
  {
    key: 'CryoSi_123K',
    name: 'Cryo-Si (123 K)',
    tempK: 123,
    kWmK: 600.0,
    ctePpmK: 0.02,
    youngsGPa: 130.0,
    poisson: 0.28,
    note: 'Combines silicon’s 123 K zero-CTE crossing with 600 W/(m·K) conductivity.',
  },
];

export interface CavityComparison {
  readonly nbWallMw: number;
  readonly nb3SnWallMw: number;
  readonly nbCryoMw: number;
  readonly nb3SnCryoMw: number;
  readonly cryoReductionPct: number;
  readonly nbTotalMusd: number;
  readonly nb3SnTotalMusd: number;
  readonly tcoDeltaMusd: number; // positive means Nb3Sn is more expensive than bulk Nb
}

export interface XLightEvaluation {
  readonly state: XLightState;
  readonly row: ExplorerRow;
  readonly redundantInjector: boolean;
  readonly lppHwMusd: number;
  readonly lppDowntimeMusd: number;
  readonly lppTotalMusd: number;
  readonly erlHwMusd: number;
  readonly erlSingleHwMusd: number;
  readonly erlRedundantHwMusd: number;
  readonly erlDowntimeMusd: number;
  readonly erlTotalMusd: number;
  readonly savingsMusd: number;
  readonly hwSavingsMusd: number;
  readonly lppWallMw: number;
  readonly erlWallMw: number;
  readonly powerReductionFactor: number;
  readonly sourcePowerKw: number;
  readonly ifTotalKw: number;
  readonly etaBeamline: number;
  readonly nGrazingMirrors: number;
  readonly cryoWallMw: number;
  readonly cryoSharePct: number;
  readonly strehl: number;
  readonly absorbedFirstMirrorW: number;
  readonly diffractionLimited: boolean;
  readonly erlDowntimeHrsYr: number;
  readonly lppDowntimeHrsYr: number;
  readonly cavityComparison: CavityComparison;
}

export interface ScannerSweepPoint {
  readonly nScanners: number;
  readonly lppHwMusd: number;
  readonly lppTotalMusd: number;
  readonly erlHwMusd: number;
  readonly erlTotalMusd: number;
  readonly erlSingleTotalMusd: number;
  readonly erlRedundantTotalMusd: number;
  readonly lppWallMw: number;
  readonly erlWallMw: number;
  readonly strehl: number;
  readonly absorbedFirstMirrorW: number;
  readonly sourcePowerKw: number;
}

export interface ScannerSweepSummary {
  readonly points: readonly ScannerSweepPoint[];
  readonly hwOpsBreakevenN: number | null;
  readonly totalBreakevenN: number | null;
  readonly opticsCeilingN: number | null; // highest N with Strehl >= 0.80
}

export interface MirrorResponseRow {
  readonly substrateKey: SubstrateKey;
  readonly material: string;
  readonly absorbedW: number;
  readonly grazingDeg: number;
  readonly wavelengthNm: WavelengthNm;
  readonly dTMaxK: number;
  readonly bumpPvNm: number;
  readonly uzRmsNm: number;
  readonly opdRmsNm: number;
  readonly strehl: number;
  readonly diffractionLimited: boolean;
}

export interface VerificationCheck {
  readonly id: string;
  readonly title: string;
  readonly module: string;
  readonly result: string;
  readonly status: 'Pass'|'Fail';
}

function checkStatus(presentation: PresentationDataset, id: string): 'Pass' | 'Fail' {
  const status = presentation.checks.find((check) => check.id === id)?.status;
  if (status !== 'Pass' && status !== 'Fail') throw new Error(`Missing admitted verification state: ${id}`);
  return status;
}

function checkMetric(presentation: PresentationDataset, id: string, key: string): number {
  const evidence = presentation.checks.find((check) => check.id === id)?.evidence;
  const value = evidence?.[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Missing admitted verification metric: ${id}/${key}`);
  }
  return value;
}

export function getVerificationChecks(): readonly VerificationCheck[] {
  if (cachedVerificationChecks) {
    return cachedVerificationChecks;
  }
  const { study, optics, presentation } = getXLightDataset();
  cachedVerificationChecks = [
    {
      id: 'X1',
      title: 'Planar undulator resonance',
      module: 'fel_physics.py',
      result: `Relative error ${study.verifications.fel.resonance_rel_err.toExponential(2)}`,
      status: checkStatus(presentation, 'X1'),
    },
    {
      id: 'X2',
      title: '1D Pierce gain length vs. cubic dispersion root solver',
      module: 'fel_physics.py',
      result: `Relative error ${study.verifications.fel.lg0_cubic_rel_err.toExponential(2)}`,
      status: checkStatus(presentation, 'X2'),
    },
    {
      id: 'X3',
      title: 'Ming Xie (2000) 3D degradation monotonicity',
      module: 'fel_physics.py',
      result:
        checkStatus(presentation, 'X3') === 'Pass'
          ? 'Gain length increases strictly with emittance and energy spread'
          : 'The admitted monotonicity check failed',
      status: checkStatus(presentation, 'X3'),
    },
    {
      id: 'X4',
      title: 'Hofstaetter–Bazarov dipole BBU threshold',
      module: 'fel_physics.py',
      result: `${checkMetric(presentation, 'X4', 'threshold_mA_min').toFixed(2)}–${checkMetric(presentation, 'X4', 'threshold_mA_max').toFixed(2)} mA across the admitted 13.5 nm sweep; minimum margin ${checkMetric(presentation, 'X4', 'margin_min').toFixed(1)}×`,
      status: checkStatus(presentation, 'X4'),
    },
    {
      id: 'X5',
      title: '2D axisymmetric radial heat conduction FE vs. exact log profile',
      module: 'optics_fe.py',
      result: `Max relative error ${optics.verification.radial_conduction_rel_err.toExponential(2)} (limit < 1e-5)`,
      status: checkStatus(presentation, 'X5'),
    },
    {
      id: 'X6',
      title: 'Coupled thermo-elastic linearity in absorbed power',
      module: 'optics_fe.py',
      result: `Relative error ${optics.verification.linearity_rel_err.toExponential(2)}`,
      status: checkStatus(presentation, 'X6'),
    },
    {
      id: 'X7',
      title: `Cryo-Si (123 K) vs. room-temp CVD SiC thermal-bump ratio (${checkMetric(presentation, 'X7', 'absorbed_W')} W)`,
      module: 'optics_fe.py',
      result: `${checkMetric(presentation, 'X7', 'reduction_ratio').toFixed(1)}× reduction at equal absorbed power`,
      status: checkStatus(presentation, 'X7'),
    },
    {
      id: 'X8',
      title: 'Fab TCO crossover and SPOF downtime ordering',
      module: 'fab_economics.py',
      result:
        checkStatus(presentation, 'X8') === 'Pass'
          ? 'LPP wins hw+ops at N = 1, ERL wins by N = 4; 90% single ERL loses all N, 96.5% redundant ERL wins by N = 2'
          : 'The admitted canonical cost-ordering checks failed',
      status: checkStatus(presentation, 'X8'),
    },
  ];
  return cachedVerificationChecks;
}

export function explorerRowKey(
  nScanners: number,
  powerW: number,
  wavelengthNm: WavelengthNm,
  cavity: CavityTech,
): string {
  return `${nScanners}/${powerW}/${wavelengthNm}/${cavity}`;
}

export function lookupExplorerRow(
  nScanners: number,
  powerW: number,
  wavelengthNm: WavelengthNm,
  cavity: CavityTech,
): ExplorerRow {
  const key = explorerRowKey(nScanners, powerW, wavelengthNm, cavity);
  const row = getExplorerData().rows[key];
  if (!row) {
    throw new RangeError(`Unsupported xLight physical grid point: ${key}`);
  }
  return row;
}

export function isRedundantInjector(erlAvailabilityPct: number): boolean {
  return erlAvailabilityPct / 100 > getExplorerData().redundancy_threshold;
}

export function projectTotalTcoMusd(
  hwOpsMusd: number,
  scannerYearHours: number,
  availabilityFrac: number,
  downtimePenaltyKUsdHr: number,
): number {
  return hwOpsMusd + getExplorerData().years * (scannerYearHours * (1 - availabilityFrac) * (downtimePenaltyKUsdHr / 1000));
}

export function beamlineGeometry(nScanners: number, wavelengthNm: WavelengthNm): {
  readonly nGrazingMirrors: number;
  readonly rGrazing: number;
  readonly rNormal: number;
  readonly etaBeamline: number;
} {
  const row = getXLightDataset().presentation.geometry[`${nScanners}/${wavelengthNm}`];
  if (!row) throw new RangeError(`Unsupported admitted beamline geometry: ${nScanners}/${wavelengthNm}`);
  return { ...row };
}

export function evaluateXLightState(state: XLightState): XLightEvaluation {
  const explorer = getExplorerData();
  const row = lookupExplorerRow(state.nScanners, state.powerW, state.wavelengthNm, state.cavity);
  const avFrac = state.erlAvailabilityPct / 100;
  const redundantInjector = isRedundantInjector(state.erlAvailabilityPct);
  const erlHwMusd = row.erl_hw[redundantInjector ? 1 : 0];
  const lppTotalMusd = projectTotalTcoMusd(
    row.lpp_hw,
    row.scanner_year_hours,
    explorer.lpp_availability,
    state.downtimePenaltyKUsdHr,
  );
  const erlTotalMusd = projectTotalTcoMusd(
    erlHwMusd,
    row.scanner_year_hours,
    avFrac,
    state.downtimePenaltyKUsdHr,
  );

  const nbRow = lookupExplorerRow(state.nScanners, state.powerW, state.wavelengthNm, 'Nb');
  const snRow = lookupExplorerRow(state.nScanners, state.powerW, state.wavelengthNm, 'Nb3Sn');
  const nbTotalMusd = projectTotalTcoMusd(
    nbRow.erl_hw[redundantInjector ? 1 : 0],
    nbRow.scanner_year_hours,
    avFrac,
    state.downtimePenaltyKUsdHr,
  );
  const nb3SnTotalMusd = projectTotalTcoMusd(
    snRow.erl_hw[redundantInjector ? 1 : 0],
    snRow.scanner_year_hours,
    avFrac,
    state.downtimePenaltyKUsdHr,
  );

  const bl = beamlineGeometry(state.nScanners, state.wavelengthNm);
  const ifTotalKw = (state.nScanners * state.powerW) / 1000;

  return {
    state,
    row,
    redundantInjector,
    lppHwMusd: row.lpp_hw,
    lppDowntimeMusd: lppTotalMusd - row.lpp_hw,
    lppTotalMusd,
    erlHwMusd,
    erlSingleHwMusd: row.erl_hw[0],
    erlRedundantHwMusd: row.erl_hw[1],
    erlDowntimeMusd: erlTotalMusd - erlHwMusd,
    erlTotalMusd,
    savingsMusd: lppTotalMusd - erlTotalMusd,
    hwSavingsMusd: row.lpp_hw - erlHwMusd,
    lppWallMw: row.lpp_MW,
    erlWallMw: row.erl_MW,
    powerReductionFactor: row.lpp_MW / row.erl_MW,
    sourcePowerKw: row.source_kW,
    ifTotalKw,
    etaBeamline: bl.etaBeamline,
    nGrazingMirrors: bl.nGrazingMirrors,
    cryoWallMw: row.cryo_MW,
    cryoSharePct: (100 * row.cryo_MW) / row.erl_MW,
    strehl: row.strehl,
    absorbedFirstMirrorW: row.absorbed_W,
    diffractionLimited: row.strehl >= STREHL_LIMIT,
    erlDowntimeHrsYr: row.scanner_year_hours * (1 - avFrac),
    lppDowntimeHrsYr: row.scanner_year_hours * (1 - explorer.lpp_availability),
    cavityComparison: {
      nbWallMw: nbRow.erl_MW,
      nb3SnWallMw: snRow.erl_MW,
      nbCryoMw: nbRow.cryo_MW,
      nb3SnCryoMw: snRow.cryo_MW,
      cryoReductionPct: 100 * (1 - snRow.cryo_MW / nbRow.cryo_MW),
      nbTotalMusd,
      nb3SnTotalMusd,
      tcoDeltaMusd: nb3SnTotalMusd - nbTotalMusd,
    },
  };
}

export function evaluateScannerSweep(
  powerW: number,
  wavelengthNm: WavelengthNm,
  cavity: CavityTech,
  erlAvailabilityPct: number,
  downtimePenaltyKUsdHr: number,
): ScannerSweepSummary {
  const explorer = getExplorerData();
  const avFrac = erlAvailabilityPct / 100;
  const redundant = isRedundantInjector(erlAvailabilityPct);
  let hwOpsBreakevenN: number | null = null;
  let totalBreakevenN: number | null = null;
  let opticsCeilingN: number | null = null;

  const points: ScannerSweepPoint[] = SCANNER_COUNTS.map((nScanners) => {
    const row = lookupExplorerRow(nScanners, powerW, wavelengthNm, cavity);
    const erlHwMusd = row.erl_hw[redundant ? 1 : 0];
    const lppTotalMusd = projectTotalTcoMusd(
      row.lpp_hw,
      row.scanner_year_hours,
      explorer.lpp_availability,
      downtimePenaltyKUsdHr,
    );
    const erlTotalMusd = projectTotalTcoMusd(
      erlHwMusd,
      row.scanner_year_hours,
      avFrac,
      downtimePenaltyKUsdHr,
    );
    const erlSingleTotalMusd = projectTotalTcoMusd(
      row.erl_hw[0],
      row.scanner_year_hours,
      explorer.single_availability,
      downtimePenaltyKUsdHr,
    );
    const erlRedundantTotalMusd = projectTotalTcoMusd(
      row.erl_hw[1],
      row.scanner_year_hours,
      explorer.redundant_availability,
      downtimePenaltyKUsdHr,
    );

    if (hwOpsBreakevenN === null && erlHwMusd < row.lpp_hw) hwOpsBreakevenN = nScanners;
    if (totalBreakevenN === null && erlTotalMusd < lppTotalMusd) totalBreakevenN = nScanners;
    if (row.strehl >= STREHL_LIMIT) opticsCeilingN = nScanners;

    return {
      nScanners,
      lppHwMusd: row.lpp_hw,
      lppTotalMusd,
      erlHwMusd,
      erlTotalMusd,
      erlSingleTotalMusd,
      erlRedundantTotalMusd,
      lppWallMw: row.lpp_MW,
      erlWallMw: row.erl_MW,
      strehl: row.strehl,
      absorbedFirstMirrorW: row.absorbed_W,
      sourcePowerKw: row.source_kW,
    };
  });

  return { points, hwOpsBreakevenN, totalBreakevenN, opticsCeilingN };
}

/**
 * Computes exact FE-matched substrate thermo-elastic response for all four mirror materials
 * by linear scaling from the 100 W grazing_10deg_splitter finite-element reference in
 * optics_results.json (thermo-elastic linearity verified to 1.11e-15 in check X6).
 */
export function evaluateMirrorSubstrates(
  absorbedW: number,
  grazingDeg: number,
  wavelengthNm: WavelengthNm,
): readonly MirrorResponseRow[] {
  const optics = getOpticsData();
  const sinTheta = Math.sin((grazingDeg * Math.PI) / 180);
  return SUBSTRATE_PROPERTIES.map((sub) => {
    const ref = optics.mirror_sweeps.find(
      (row) => row.config === 'grazing_10deg_splitter' && row.P_abs_W === 100 && row.substrate_key === sub.key,
    );
    if (!ref) {
      throw new Error(`Missing FE reference row for substrate ${sub.key}`);
    }
    const scale = absorbedW / ref.P_abs_W;
    const dTMaxK = ref.dT_max_K * scale;
    const bumpPvNm = ref.bump_pv_nm * scale;
    const uzRmsNm = ref.uz_rms_nm * scale;
    const opdRmsNm = 2 * uzRmsNm * sinTheta;
    const strehl = Math.exp(-(((2 * Math.PI * opdRmsNm) / wavelengthNm) ** 2));
    return {
      substrateKey: sub.key,
      material: ref.material,
      absorbedW,
      grazingDeg,
      wavelengthNm,
      dTMaxK,
      bumpPvNm,
      uzRmsNm,
      opdRmsNm,
      strehl,
      diffractionLimited: strehl >= STREHL_LIMIT,
    };
  });
}

export interface LiveFelPerturbationInput {
  readonly beamEnergyGeV: number;
  readonly undulatorPeriodMm: number;
  readonly undulatorK: number;
  readonly normEmittanceUm: number;
  readonly peakCurrentA: number;
  readonly energySpreadPct: number;
  readonly srfQ0_1e10: number;
  readonly srfGradientMVm: number;
  readonly cryoTempK: number;
}

export interface LiveFelPerturbationResult {
  readonly input: LiveFelPerturbationInput;
  readonly gamma: number;
  readonly couplingJJ: number;
  readonly sigmaXUm: number;
  readonly resonanceWavelengthNm: number;
  readonly detuningFrom13p5Nm: number;
  readonly detuningFrom13p5Pct: number;
  readonly pierceRho: number;
  readonly gainLength1dM: number;
  readonly etaD: number;
  readonly etaE: number;
  readonly etaG: number;
  readonly mingXieLambda: number;
  readonly gainLength3dM: number;
  readonly saturationLengthM: number;
  readonly beamPeakPowerGW: number;
  readonly saturationPeakPowerGW: number;
  readonly linacVoltageMV: number;
  readonly activeLinacLengthM: number;
  readonly srfDynamicDissW: number;
  readonly cryoCarnotWPerW: number;
  /** SRF RF-dissipation cryogenic wall-plug power in MW (strictly proportional to 1 / Q_0). */
  readonly srfCryoWallMW: number;
  readonly srfStaticHeatW: number;
  /** Total cryomodule cryogenic wall-plug power including static heat leak (MW). */
  readonly srfTotalCryoWallMW: number;
}

const MC2_GEV = 0.00051099895;
const IA_ALFVEN_A = 17045.09;
const TARGET_EUV_NM = 13.5;
const UNDULATOR_BETA_M = 5.0;
const TESLA_R_OVER_Q_OHM_PER_M = 1036.0;
const ERL_INJ_ENERGY_GEV = 0.01;
const ERL_PASSES = 2;
const ERL_ACTIVE_FRAC = 0.68;
const ERL_STATIC_W_PER_M = 1.5;
const CRYO_CARNOT_FRAC = 0.1987; // (300 - 2) / (2 * 0.1987) ≈ 750 W/W at 2.0 K

// Ming Xie (1995 / 2000, NIM A 445, 59–66) 19 empirical fitting coefficients
const MING_XIE_COEFFS = [
  0.45, 0.57, 0.55, 1.6, 3.0, 2.0, 0.35, 2.9, 2.4, 51.0,
  0.95, 3.0, 5.4, 0.7, 1.9, 1140.0, 2.2, 2.9, 3.2,
] as const;

/** Exact power series for J_0(x) and J_1(x); converges to <1e-16 for |x| < 0.5. */
function besselJ0(x: number): number {
  const halfSq = (0.5 * x) ** 2;
  let term = 1;
  let sum = 1;
  for (let m = 1; m <= 14; m++) {
    term *= -halfSq / (m * m);
    sum += term;
  }
  return sum;
}

function besselJ1(x: number): number {
  const half = 0.5 * x;
  const halfSq = half * half;
  let term = half;
  let sum = half;
  for (let m = 1; m <= 14; m++) {
    term *= -halfSq / (m * (m + 1));
    sum += term;
  }
  return sum;
}

function planarUndulatorJJ(K: number): number {
  const xi = (K * K) / (4 + 2 * K * K);
  return besselJ0(xi) - besselJ1(xi);
}

function mingXieLambda(etaD: number, etaE: number, etaG: number): number {
  const a = MING_XIE_COEFFS;
  return (
    a[0] * etaD ** a[1] +
    a[2] * etaE ** a[3] +
    a[4] * etaG ** a[5] +
    a[6] * etaE ** a[7] * etaG ** a[8] +
    a[9] * etaD ** a[10] * etaG ** a[11] +
    a[12] * etaD ** a[13] * etaE ** a[14] +
    a[15] * etaD ** a[16] * etaE ** a[17] * etaG ** a[18]
  );
}

/** Exact canonical 13.5 nm EUV operating point (λ_u = 20 mm, K = 1.4, 2.0 K bulk Nb). */
export const DEFAULT_LIVE_FEL_INPUT: LiveFelPerturbationInput = {
  beamEnergyGeV: 0.61885046,
  undulatorPeriodMm: 20,
  undulatorK: 1.4,
  normEmittanceUm: 0.4,
  peakCurrentA: 400,
  energySpreadPct: 0.02424,
  srfQ0_1e10: 2.5,
  srfGradientMVm: 18,
  cryoTempK: 2.0,
};

export function liveFelInputForGridState(
  wavelengthNm: WavelengthNm,
  cavity: CavityTech,
): LiveFelPerturbationInput {
  const lambdaUm = 0.02;
  const K = 1.4;
  const gamma = Math.sqrt((lambdaUm * (1 + 0.5 * K * K)) / (2 * wavelengthNm * 1e-9));
  const beamEnergyGeV = gamma * MC2_GEV;
  return {
    ...DEFAULT_LIVE_FEL_INPUT,
    beamEnergyGeV,
    energySpreadPct: (0.00015 / beamEnergyGeV) * 100,
    srfQ0_1e10: cavity === 'Nb3Sn' ? 1.5 : 2.5,
    srfGradientMVm: cavity === 'Nb3Sn' ? 15 : 18,
    cryoTempK: cavity === 'Nb3Sn' ? 4.2 : 2.0,
  };
}

/**
 * Pure analytical 3D Ming Xie (1995/2000) FEL & CW SRF cryogenic perturbation model.
 * Enables continuous off-grid exploration alongside the hash-pinned 1,280-point solver dataset.
 */
export function evaluateLiveFelPerturbation(
  input: LiveFelPerturbationInput,
): LiveFelPerturbationResult {
  const positiveFields: readonly [string, number][] = [
    ['beamEnergyGeV', input.beamEnergyGeV],
    ['undulatorPeriodMm', input.undulatorPeriodMm],
    ['undulatorK', input.undulatorK],
    ['normEmittanceUm', input.normEmittanceUm],
    ['peakCurrentA', input.peakCurrentA],
    ['srfQ0_1e10', input.srfQ0_1e10],
    ['srfGradientMVm', input.srfGradientMVm],
    ['cryoTempK', input.cryoTempK],
  ];
  for (const [name, value] of positiveFields) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError(`${name} must be positive and finite`);
    }
  }
  if (!Number.isFinite(input.energySpreadPct) || input.energySpreadPct < 0) {
    throw new RangeError('energySpreadPct must be nonnegative and finite');
  }
  if (input.cryoTempK >= 300) {
    throw new RangeError('cryoTempK must be below 300 K ambient');
  }

  const gamma = input.beamEnergyGeV / MC2_GEV;
  const lambdaUm = input.undulatorPeriodMm * 1e-3;
  const resonanceWavelengthM = (lambdaUm / (2 * gamma * gamma)) * (1 + 0.5 * input.undulatorK ** 2);
  const resonanceWavelengthNm = resonanceWavelengthM * 1e9;
  const detuningFrom13p5Nm = resonanceWavelengthNm - TARGET_EUV_NM;
  const detuningFrom13p5Pct = (detuningFrom13p5Nm / TARGET_EUV_NM) * 100;

  const couplingJJ = planarUndulatorJJ(input.undulatorK);
  const emitNM = input.normEmittanceUm * 1e-6;
  const sigmaXM = Math.sqrt((emitNM * UNDULATOR_BETA_M) / gamma);
  const sigmaGammaRel = input.energySpreadPct / 100;

  // 1D Pierce parameter rho and 1D power gain length L_G0 = lambda_u / (4 pi sqrt(3) rho)
  const pierceRho = Math.cbrt(
    (1 / (16 * Math.PI)) *
      (input.peakCurrentA / IA_ALFVEN_A) *
      (input.undulatorK * couplingJJ) ** 2 *
      (lambdaUm / sigmaXM) ** 2 /
      gamma ** 3,
  );
  const gainLength1dM = lambdaUm / (4 * Math.PI * Math.sqrt(3) * pierceRho);

  // Ming Xie 3D scaled diffraction, emittance, and energy-spread parameters
  const etaD = (gainLength1dM * resonanceWavelengthM) / (4 * Math.PI * sigmaXM * sigmaXM);
  const etaE = (gainLength1dM / UNDULATOR_BETA_M) * ((4 * Math.PI * (emitNM / gamma)) / resonanceWavelengthM);
  const etaG = 4 * Math.PI * (gainLength1dM / lambdaUm) * sigmaGammaRel;
  const lambda3d = mingXieLambda(etaD, etaE, etaG);
  const gainLength3dM = gainLength1dM * (1 + lambda3d);
  const saturationLengthM = 20 * gainLength3dM;

  const beamPeakPowerGW = input.beamEnergyGeV * input.peakCurrentA;
  const saturationPeakPowerGW = 1.6 * pierceRho * (gainLength1dM / gainLength3dM) ** 2 * beamPeakPowerGW;

  // 2-pass CW SRF linac cavity loss: P_diss = V^2 / ((R/Q) Q_0) = E_acc^2 L_act / ((R/Q)_m Q_0)
  const linacVoltageMV = Math.max(10, ((input.beamEnergyGeV - ERL_INJ_ENERGY_GEV) * 1e3) / ERL_PASSES);
  const activeLinacLengthM = linacVoltageMV / input.srfGradientMVm;
  const eAccVm = input.srfGradientMVm * 1e6;
  const q0 = input.srfQ0_1e10 * 1e10;
  const srfDynamicDissW = ((eAccVm * eAccVm) / (TESLA_R_OVER_Q_OHM_PER_M * q0)) * activeLinacLengthM;
  const cryoCarnotWPerW = ((300 - input.cryoTempK) / input.cryoTempK) / CRYO_CARNOT_FRAC;
  const srfCryoWallMW = (srfDynamicDissW * cryoCarnotWPerW) / 1e6;
  const srfStaticHeatW = ERL_STATIC_W_PER_M * (activeLinacLengthM / ERL_ACTIVE_FRAC);
  const srfTotalCryoWallMW = ((srfDynamicDissW + srfStaticHeatW) * cryoCarnotWPerW) / 1e6;

  return {
    input,
    gamma,
    couplingJJ,
    sigmaXUm: sigmaXM * 1e6,
    resonanceWavelengthNm,
    detuningFrom13p5Nm,
    detuningFrom13p5Pct,
    pierceRho,
    gainLength1dM,
    etaD,
    etaE,
    etaG,
    mingXieLambda: lambda3d,
    gainLength3dM,
    saturationLengthM,
    beamPeakPowerGW,
    saturationPeakPowerGW,
    linacVoltageMV,
    activeLinacLengthM,
    srfDynamicDissW,
    cryoCarnotWPerW,
    srfCryoWallMW,
    srfStaticHeatW,
    srfTotalCryoWallMW,
  };
}

export function buildXLightExportPayload(state: XLightState) {
  const explorer = getExplorerData();
  const evaluation = evaluateXLightState(state);
  const sweep = evaluateScannerSweep(
    state.powerW,
    state.wavelengthNm,
    state.cavity,
    state.erlAvailabilityPct,
    state.downtimePenaltyKUsdHr,
  );
  const mirrors = evaluateMirrorSubstrates(evaluation.absorbedFirstMirrorW, 10, state.wavelengthNm);
  return {
    schema: explorer.schema,
    study: 'xlight-euv-fel',
    exportedAt: new Date().toISOString(),
    provenance: {
      sourceHashesSha256: explorer.sources,
      canonicalAssets: [
        '/xlight/explorer_results.json',
        '/xlight/xlight_results.json',
        '/xlight/optics_results.json',
      ],
    },
    inputs: state,
    evaluation,
    mirrorsAtFirstSplitter: mirrors,
    breakeven: {
      hwOpsBreakevenN: sweep.hwOpsBreakevenN,
      totalBreakevenN: sweep.totalBreakevenN,
      opticsCeilingN: sweep.opticsCeilingN,
    },
  };
}
