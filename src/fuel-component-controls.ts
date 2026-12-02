import type { FuelConfig } from './fuel-centrifuge.js';

export type NumericFuelControlKey = {
  [K in keyof FuelConfig]: FuelConfig[K] extends number ? K : never;
}[keyof FuelConfig];
export const FUEL_COMPONENT_CONTROLS: Readonly<Record<string, readonly NumericFuelControlKey[]>> =
  Object.freeze({
    coils: ['magneticT'],
    electrodes: ['currentA', 'driveInnerFraction'],
    supply: ['currentA'],
    pump: ['pumpSpeedM3S'],
    liner: ['linerK'],
    'light-outlet': ['cutFraction'],
    feed: ['conductanceM3S'],
  });
