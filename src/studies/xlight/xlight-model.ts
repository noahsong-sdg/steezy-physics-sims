import presentationRaw from '../../../web-assets/xlight/presentation_results.json' with { type: 'json' };
import explorerRaw from '../../../web-assets/xlight/explorer_results.json' with { type: 'json' };
import opticsRaw from '../../../web-assets/xlight/optics_results.json' with { type: 'json' };
import studyRaw from '../../../web-assets/xlight/xlight_results.json' with { type: 'json' };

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

export const EXPLORER_DATA = explorerRaw as unknown as ExplorerDataset;
export const OPTICS_DATA = opticsRaw as unknown as OpticsDataset;
export const STUDY_DATA = studyRaw as unknown as StudyDataset;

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

function checkStatus(id:string): 'Pass'|'Fail' {
  const status=presentationRaw.checks.find(check=>check.id===id)?.status;
  if(status!=='Pass'&&status!=='Fail')throw new Error(`Missing admitted verification state: ${id}`);
  return status;
}
function checkMetric(id:string,key:string):number {
  const evidence=presentationRaw.checks.find(check=>check.id===id)?.evidence as Record<string,unknown>|undefined;
  const value=evidence?.[key];
  if(typeof value!=='number'||!Number.isFinite(value))throw new Error(`Missing admitted verification metric: ${id}/${key}`);
  return value;
}

export const VERIFICATION_CHECKS: readonly VerificationCheck[] = [
  {
    id: 'X1',
    title: 'Planar undulator resonance',
    module: 'fel_physics.py',
    result: `Relative error ${STUDY_DATA.verifications.fel.resonance_rel_err.toExponential(2)}`,
    status: checkStatus('X1'),
  },
  {
    id: 'X2',
    title: '1D Pierce gain length vs. cubic dispersion root solver',
    module: 'fel_physics.py',
    result: `Relative error ${STUDY_DATA.verifications.fel.lg0_cubic_rel_err.toExponential(2)}`,
    status: checkStatus('X2'),
  },
  {
    id: 'X3',
    title: 'Ming Xie (2000) 3D degradation monotonicity',
    module: 'fel_physics.py',
    result: checkStatus('X3')==='Pass'?'Gain length increases strictly with emittance and energy spread':'The admitted monotonicity check failed',
    status: checkStatus('X3'),
  },
  {
    id: 'X4',
    title: 'Hofstaetter–Bazarov dipole BBU threshold',
    module: 'fel_physics.py',
    result: `${checkMetric('X4','threshold_mA_min').toFixed(2)}–${checkMetric('X4','threshold_mA_max').toFixed(2)} mA across the admitted 13.5 nm sweep; minimum margin ${checkMetric('X4','margin_min').toFixed(1)}×`,
    status: checkStatus('X4'),
  },
  {
    id: 'X5',
    title: '2D axisymmetric radial heat conduction FE vs. exact log profile',
    module: 'optics_fe.py',
    result: `Max relative error ${OPTICS_DATA.verification.radial_conduction_rel_err.toExponential(2)} (limit < 1e-5)`,
    status: checkStatus('X5'),
  },
  {
    id: 'X6',
    title: 'Coupled thermo-elastic linearity in absorbed power',
    module: 'optics_fe.py',
    result: `Relative error ${OPTICS_DATA.verification.linearity_rel_err.toExponential(2)}`,
    status: checkStatus('X6'),
  },
  {
    id: 'X7',
    title: `Cryo-Si (123 K) vs. room-temp CVD SiC thermal-bump ratio (${checkMetric('X7','absorbed_W')} W)`,
    module: 'optics_fe.py',
    result: `${checkMetric('X7','reduction_ratio').toFixed(1)}× reduction at equal absorbed power`,
    status: checkStatus('X7'),
  },
  {
    id: 'X8',
    title: 'Fab TCO crossover and SPOF downtime ordering',
    module: 'fab_economics.py',
    result: checkStatus('X8')==='Pass'?'LPP wins hw+ops at N = 1, ERL wins by N = 4; 90% single ERL loses all N, 96.5% redundant ERL wins by N = 2':'The admitted canonical cost-ordering checks failed',
    status: checkStatus('X8'),
  },
];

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
  const row = EXPLORER_DATA.rows[key];
  if (!row) {
    throw new RangeError(`Unsupported xLight physical grid point: ${key}`);
  }
  return row;
}

export function isRedundantInjector(erlAvailabilityPct: number): boolean {
  return erlAvailabilityPct / 100 > EXPLORER_DATA.redundancy_threshold;
}

export function projectTotalTcoMusd(
  hwOpsMusd: number,
  scannerYearHours: number,
  availabilityFrac: number,
  downtimePenaltyKUsdHr: number,
): number {
  return hwOpsMusd + EXPLORER_DATA.years * (scannerYearHours * (1 - availabilityFrac) * (downtimePenaltyKUsdHr / 1000));
}

export function beamlineGeometry(nScanners: number, wavelengthNm: WavelengthNm): {
  readonly nGrazingMirrors: number;
  readonly rGrazing: number;
  readonly rNormal: number;
  readonly etaBeamline: number;
} {
  const geometry=presentationRaw.geometry as Record<string,{nGrazingMirrors:number;rGrazing:number;rNormal:number;etaBeamline:number}>;
  const row=geometry[`${nScanners}/${wavelengthNm}`];
  if(!row)throw new RangeError(`Unsupported admitted beamline geometry: ${nScanners}/${wavelengthNm}`);
  return {...row};
}

export function evaluateXLightState(state: XLightState): XLightEvaluation {
  const row = lookupExplorerRow(state.nScanners, state.powerW, state.wavelengthNm, state.cavity);
  const avFrac = state.erlAvailabilityPct / 100;
  const redundantInjector = isRedundantInjector(state.erlAvailabilityPct);
  const erlHwMusd = row.erl_hw[redundantInjector ? 1 : 0];
  const lppTotalMusd = projectTotalTcoMusd(
    row.lpp_hw,
    row.scanner_year_hours,
    EXPLORER_DATA.lpp_availability,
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
    lppDowntimeHrsYr: row.scanner_year_hours * (1 - EXPLORER_DATA.lpp_availability),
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
      EXPLORER_DATA.lpp_availability,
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
      EXPLORER_DATA.single_availability,
      downtimePenaltyKUsdHr,
    );
    const erlRedundantTotalMusd = projectTotalTcoMusd(
      row.erl_hw[1],
      row.scanner_year_hours,
      EXPLORER_DATA.redundant_availability,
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
  const sinTheta = Math.sin((grazingDeg * Math.PI) / 180);
  return SUBSTRATE_PROPERTIES.map((sub) => {
    const ref = OPTICS_DATA.mirror_sweeps.find(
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

export function buildXLightExportPayload(state: XLightState) {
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
    schema: EXPLORER_DATA.schema,
    study: 'xlight-euv-fel',
    exportedAt: new Date().toISOString(),
    provenance: {
      sourceHashesSha256: EXPLORER_DATA.sources,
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
