/** Generic steady slab and reversible heat-engine teaching model. */
export const THERMAL_ASSUMPTIONS = {
  heatW: 50_000,
  lengthM: 0.01,
  areaM2: 0.1,
  sinkK: 300,
  limitK: 1100,
} as const;

export function thermalCase(conductivity: number, hotK: number) {
  if (!Number.isFinite(conductivity) || conductivity < 10 || conductivity > 100)
    throw new RangeError('Conductivity must be 10–100 W/(m K).');
  if (!Number.isFinite(hotK) || hotK < 500 || hotK > 1100)
    throw new RangeError('Hot-side temperature must be 500–1100 K.');
  return calculateThermalCase(conductivity, hotK);
}

function calculateThermalCase(conductivity: number, hotK: number) {
  const a = THERMAL_ASSUMPTIONS,
    dropK = (a.heatW * a.lengthM) / (conductivity * a.areaM2);
  const fuelK = hotK + dropK,
    efficiencyBound = 1 - a.sinkK / hotK,
    workBoundW = a.heatW * efficiencyBound;
  return {
    dropK,
    fuelK,
    marginK: a.limitK - fuelK,
    efficiencyBound,
    workBoundW,
    rejectedMinimumW: a.heatW - workBoundW,
  };
}

/** Assumed range screening, not a confidence interval or delivered-work prediction. */
export const THERMAL_TARGETS = { workBoundW: 30_000, marginK: 100 } as const;
export function thermalRange(conductivity: number, hotK: number, spreadPercent: number) {
  const nominal = thermalCase(conductivity, hotK);
  if (!Number.isFinite(spreadPercent) || spreadPercent < 0 || spreadPercent > 30)
    throw new RangeError('Assumed spread must be 0–30 percent.');
  const lowK = conductivity * (1 - spreadPercent / 100),
    highK = conductivity * (1 + spreadPercent / 100);
  const worst = calculateThermalCase(lowK, hotK),
    best = calculateThermalCase(highK, hotK);
  return {
    nominal,
    lowK,
    highK,
    worst,
    best,
    marginPass: worst.marginK >= THERMAL_TARGETS.marginK,
    boundPass: nominal.workBoundW >= THERMAL_TARGETS.workBoundW,
  };
}
