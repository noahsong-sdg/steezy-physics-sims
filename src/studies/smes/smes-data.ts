/** Reviewed historical public edition; current private model prices are not substituted. */
import data from '../../../web-assets/smes/public-study.json' with {type:'json'};
export type SvgFamily = 'toroid' | 'solenoid' | 'shielded-pair' | 'modular' | 'iron-gap' | 'force-balanced' | 'ni-pancake';
/** Null means the page does not publish that specification; never infer a design from its TCO. */
export interface MagnetArchitecture {
  id: string; family: string; label: string; kind: 'costed' | 'feasibility';
  centralM: number | null; ercotM: number | null; builtMedianM: number | null;
  fieldT: number | null; tempK: number | null; energyMJ: number | null;
  fieldRangeT: readonly [number, number] | null; conductor: string;
  attraction: string; whyItLost: string; svgFamily: SvgFamily;
}
export const CORNER_ROWS = data.CORNER_ROWS;
export const TAPE_PRICE_STOPS = data.TAPE_PRICE_STOPS;
export const MAGNET_ARCHITECTURES: readonly MagnetArchitecture[] = data.MAGNET_ARCHITECTURES as readonly MagnetArchitecture[];
export const BUILT_MAGNET_ROWS = data.BUILT_MAGNET_ROWS;
export const FIELD_SCALING_ROWS = data.FIELD_SCALING_ROWS;
export const NI_TAU_ROWS = data.NI_TAU_ROWS;
export const FRONTIER_600 = data.FRONTIER_600;
export const DECISION_MEASUREMENTS = data.DECISION_MEASUREMENTS;
export const NBTI_MINUS_SUPERCAP = data.NBTI_MINUS_SUPERCAP;
export const LOAD_SEGMENTS: readonly (readonly [number, number])[] = data.LOAD_SEGMENTS as [number, number][];
export const SOURCE_RACK_HZ = data.SOURCE_RACK_HZ;
export const GRID_BAND_SOS = data.GRID_BAND_SOS;
export const GRID_BAND_ZI = data.GRID_BAND_ZI;
