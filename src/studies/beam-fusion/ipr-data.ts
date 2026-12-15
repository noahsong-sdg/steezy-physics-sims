/**
 * Digitized experimental measurements and published engineering specifications
 * from S. Vala et al., "Installation, commissioning and testing of a low energy
 * accelerator based 14-MeV neutron generator for lab scale fusion neutronics experiment,"
 * Fusion Engineering and Design 217 (2025) 115158.
 */

export interface XYPoint {
  readonly x: number;
  readonly y: number;
}

export interface NamedSeries {
  readonly label: string;
  readonly color: string;
  readonly points: readonly XYPoint[];
}

export interface EmittanceSummary {
  readonly plane: 'Horizontal (X–X′)' | 'Vertical (Y–Y′)';
  readonly extractKV: number;
  readonly currentMA: number;
  readonly slitDistanceMM: number;
  readonly eGeoPiMmMrad: number;
  readonly rmsEmitPiMmMrad: number;
  readonly eGeoNormPiMmMrad: number;
  readonly rmsNormEmitPiMmMrad: number;
  readonly alpha: number;
  readonly beta: number;
  readonly gamma: number;
}

export const IPR_SPECS = {
  citation: 'S. Vala et al., Fusion Engineering and Design 217 (2025) 115158',
  doi: 'https://doi.org/10.1016/j.fusengdes.2025.115158',
  facility: 'Institute for Plasma Research (IPR), Gandhinagar, India',
  hallDimensionsM: [15, 15, 9] as const,
  hvDeckDimensionsMM: [3584, 3784, 3857] as const,
  floorToDeckMM: 1205,
  midFlangePotentialKV: 150,
  deckPotentialKV: 300,
  beamlineHeightMM: 2818,
  alignmentAccuracyMM: 0.1,
  floorAnchorPoints: 29,
  groundResistanceOhmMax: 1.0,
  insulatorColumns: 7,
  coronaTubeODInches: 6,
  coronaTubeWallMM: 2,
  isolationTransformerKV: 350,
  isolationTransformerKVA: 30,
  conduitODInches: 4,
  hvpsMaxKV: 300,
  hvpsMaxMA: 50,
  ecrisFreqGHz: 2.45,
  ecrisMaxCurrentMA: 20,
  extractedMixedCurrentMA: 14,
  analyzedDPlusCurrentMA: 11,
  accelTubesCount: 4,
  accelTubeRatingKV: 75,
  tmpPumpingSpeedLs: 700,
  scrollPumpingSpeedM3h: 15,
  basePressureMbar: 1e-7,
  stabilityCurrentLeBtMA: 11,
  stabilityCurrentMeBtMA: 8,
  stabilityTolerancePct: 1,
  stabilityDurationHr: 8,
  designYieldNS: 5.0e12,
  continuousAvgYieldNS: 1.2e12,
  peakRotatingYieldNS: 1.4e12,
  peakStationaryYieldNS: 1.56e11,
  stationaryTargetCi: 48.6,
  stationaryTargetDiaMM: 40,
  rotatingTargetCi: 270,
  tritiumTiRatioMin: 1.5,
  aadDistanceCM: 200,
  aadAngleDeg: 150,
} as const;

/** Fig. 5: Beam current (mA) vs. solenoid current (A) at extraction voltages 25–38 kV. */
export const FIG5_SOLENOID_SWEEP: readonly NamedSeries[] = [
  {
    label: '25 kV',
    color: '#94a3b8',
    points: [
      {x: 180, y: 2.7}, {x: 185, y: 3.8}, {x: 190, y: 4.9}, {x: 195, y: 6.0},
      {x: 200, y: 7.1}, {x: 205, y: 8.2}, {x: 210, y: 7.8}, {x: 215, y: 7.0},
      {x: 220, y: 5.7}, {x: 225, y: 4.6}, {x: 230, y: 3.6}, {x: 235, y: 3.1},
    ],
  },
  {
    label: '30 kV',
    color: '#f87171',
    points: [
      {x: 180, y: 2.2}, {x: 185, y: 2.9}, {x: 190, y: 3.6}, {x: 195, y: 4.7},
      {x: 200, y: 6.2}, {x: 205, y: 8.1}, {x: 210, y: 9.7}, {x: 215, y: 11.1},
      {x: 220, y: 12.2}, {x: 225, y: 12.6}, {x: 230, y: 12.0}, {x: 235, y: 11.4},
    ],
  },
  {
    label: '35 kV',
    color: '#38bdf8',
    points: [
      {x: 180, y: 1.9}, {x: 185, y: 2.5}, {x: 190, y: 3.1}, {x: 195, y: 3.8},
      {x: 200, y: 4.6}, {x: 205, y: 5.5}, {x: 210, y: 6.3}, {x: 215, y: 7.1},
      {x: 220, y: 9.4}, {x: 225, y: 11.9}, {x: 230, y: 14.0}, {x: 235, y: 14.0},
    ],
  },
  {
    label: '38 kV',
    color: '#e879f9',
    points: [
      {x: 180, y: 1.8}, {x: 185, y: 2.2}, {x: 190, y: 2.8}, {x: 195, y: 3.4},
      {x: 200, y: 4.2}, {x: 205, y: 5.0}, {x: 210, y: 5.8}, {x: 215, y: 6.5},
      {x: 220, y: 7.9}, {x: 225, y: 10.6}, {x: 230, y: 12.6}, {x: 235, y: 15.0},
    ],
  },
];

/** Fig. 6: Analyzed D+ beam current (mA) vs. extraction voltage (kV) at 100–400 W MW power. */
export const FIG6_MW_POWER_SWEEP: readonly NamedSeries[] = [
  {label: '100 W', color: '#94a3b8', points: [{x: 15, y: 0.0}, {x: 20, y: 1.9}, {x: 25, y: 2.0}, {x: 30, y: 2.6}, {x: 35, y: 3.4}]},
  {label: '200 W', color: '#f87171', points: [{x: 15, y: 0.0}, {x: 20, y: 1.2}, {x: 25, y: 2.2}, {x: 30, y: 4.5}, {x: 35, y: 6.4}, {x: 38, y: 6.4}]},
  {label: '300 W', color: '#38bdf8', points: [{x: 15, y: 0.0}, {x: 20, y: 1.1}, {x: 25, y: 2.1}, {x: 30, y: 5.6}, {x: 35, y: 8.5}, {x: 38, y: 10.0}]},
  {label: '400 W', color: '#e879f9', points: [{x: 15, y: 0.0}, {x: 20, y: 1.0}, {x: 25, y: 2.2}, {x: 30, y: 5.1}, {x: 35, y: 8.1}, {x: 38, y: 10.0}]},
];

/** Fig. 7: Analyzed D+ beam current (mA) vs. extraction voltage (kV) at 9–15 sccm D2 gas flow. */
export const FIG7_GAS_FLOW_SWEEP: readonly NamedSeries[] = [
  {label: '9 sccm', color: '#94a3b8', points: [{x: 15, y: 0.6}, {x: 20, y: 1.1}, {x: 25, y: 3.4}, {x: 30, y: 8.2}, {x: 35, y: 7.2}, {x: 38, y: 5.2}]},
  {label: '11 sccm', color: '#f87171', points: [{x: 15, y: 0.7}, {x: 20, y: 1.1}, {x: 25, y: 3.9}, {x: 30, y: 11.7}, {x: 35, y: 11.6}, {x: 38, y: 8.7}]},
  {label: '13 sccm', color: '#38bdf8', points: [{x: 15, y: 0.8}, {x: 20, y: 1.2}, {x: 25, y: 3.2}, {x: 30, y: 12.4}, {x: 35, y: 12.5}, {x: 38, y: 10.0}]},
  {label: '15 sccm', color: '#e879f9', points: [{x: 15, y: 0.9}, {x: 20, y: 1.2}, {x: 25, y: 2.8}, {x: 30, y: 14.3}, {x: 35, y: 14.6}, {x: 38, y: 11.7}]},
];

/** Figs. 10–11: Optimized 9.6 mA Gaussian beam profile parameters. */
export const FIGS10_11_BEAM_PROFILE = {
  currentMA: 9.6,
  x: {area: 32.828, sigmaMM: 2.29787, fwhmMM: 5.41106, height: 5.69941, reportedWidthMM: 10.8, offsetMM: -2.0},
  y: {area: 33.25305, sigmaMM: 2.93309, fwhmMM: 6.90691, height: 4.52288, reportedWidthMM: 7.4, offsetMM: -1.0},
} as const;

/** Figs. 12–13: Measured Slit-Wire Emittance & Twiss parameters at 9 mA, 37 kV extraction. */
export const FIGS12_13_EMITTANCE: readonly EmittanceSummary[] = [
  {
    plane: 'Horizontal (X–X′)',
    extractKV: 37,
    currentMA: 9.0,
    slitDistanceMM: 167,
    eGeoPiMmMrad: 57.83,
    rmsEmitPiMmMrad: 43.04,
    eGeoNormPiMmMrad: 0.36,
    rmsNormEmitPiMmMrad: 0.27,
    alpha: -1.63,
    beta: 0.53,
    gamma: 6.90,
  },
  {
    plane: 'Vertical (Y–Y′)',
    extractKV: 37,
    currentMA: 9.0,
    slitDistanceMM: 198,
    eGeoPiMmMrad: 63.68,
    rmsEmitPiMmMrad: 50.49,
    eGeoNormPiMmMrad: 0.40,
    rmsNormEmitPiMmMrad: 0.32,
    alpha: -2.12,
    beta: 0.62,
    gamma: 8.82,
  },
];

/** Fig. 15: Stationary 48.6 Ci TiT neutron yield (n/s) vs. beam energy (keV) at I = 0.75 mA (AAD). */
export const FIG15_STATIONARY_ENERGY: readonly XYPoint[] = [
  {x: 100, y: 5.55e9},
  {x: 125, y: 8.65e9},
  {x: 150, y: 1.21e10},
];

/** Fig. 16: Stationary 48.6 Ci TiT neutron yield (n/s) vs. beam current (mA) at E = 200 keV (AAD). */
export const FIG16_STATIONARY_CURRENT: readonly XYPoint[] = [
  {x: 1.75, y: 7.7e10},
  {x: 2.25, y: 9.6e10},
  {x: 3.0, y: 1.44e11},
];

/** Fig. 19: Rotating 270 Ci TiT neutron yield (n/s) vs. beam energy (keV) at 4, 6, 8 mA (He-3). */
export const FIG19_ROTATING_ENERGY: readonly NamedSeries[] = [
  {label: '~4 mA', color: '#94a3b8', points: [{x: 125, y: 1.3e11}, {x: 150, y: 2.2e11}, {x: 175, y: 2.5e11}, {x: 200, y: 3.2e11}, {x: 225, y: 3.9e11}]},
  {label: '~6 mA', color: '#f87171', points: [{x: 125, y: 1.6e11}, {x: 150, y: 3.0e11}, {x: 175, y: 3.5e11}, {x: 200, y: 4.3e11}, {x: 225, y: 5.4e11}]},
  {label: '~8 mA', color: '#38bdf8', points: [{x: 125, y: 2.2e11}, {x: 150, y: 3.8e11}, {x: 175, y: 5.1e11}, {x: 200, y: 6.2e11}, {x: 225, y: 7.5e11}]},
];

/** Fig. 20: Rotating 270 Ci TiT neutron yield (n/s) vs. beam current (mA) at E = 250 keV (He-3). */
export const FIG20_ROTATING_CURRENT: readonly XYPoint[] = [
  {x: 1, y: 1.8e11},
  {x: 2, y: 3.4e11},
  {x: 3, y: 5.4e11},
  {x: 4, y: 7.8e11},
  {x: 5, y: 9.8e11},
  {x: 6, y: 1.08e12},
  {x: 7, y: 1.26e12},
  {x: 8, y: 1.44e12},
];
