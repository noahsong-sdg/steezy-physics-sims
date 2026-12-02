/** Independent energy-coordinate quadrature for the fixed-composition deposition model. */
export interface CellReferenceInput {
  energyKeV: number;
  columnM2: number;
  tritiumFraction: number;
  intervals: number;
  minimumEnergyKeV: number;
  stopping: (energyKeV: number) => number;
  crossSection: (energyKeV: number) => number;
}

function simpson(values: readonly number[], width: number) {
  const n = values.length - 1;
  let total = values[0] + values[n];
  for (let i = 1; i < n; i++) total += (i % 2 ? 4 : 2) * values[i];
  return (total * width) / (3 * n);
}

export function depositionCell(input: CellReferenceInput) {
  const {
    energyKeV: enter,
    columnM2: column,
    tritiumFraction: t,
    intervals: n,
    minimumEnergyKeV: minimum,
    stopping,
    crossSection,
  } = input;
  // Production retains raw isotope populations within its 32-cell packing roundoff limit.
  if (
    ![enter, column, t, minimum].every(Number.isFinite) ||
    minimum < 0 ||
    enter <= minimum ||
    column <= 0 ||
    t < 0 ||
    t > 1 + 64 * Number.EPSILON * 32 ||
    n < 2 ||
    n > 1024 ||
    !Number.isInteger(n) ||
    n % 2
  )
    throw new RangeError(
      'The reference needs a positive column, valid energies and fraction, and even quadrature intervals.',
    );
  const inverseStopping = (e: number) => {
    const s = stopping(e);
    if (!Number.isFinite(s) || s <= 0)
      throw new RangeError('The reference needs finite positive stopping.');
    return 1 / s;
  };
  const columnTo = (exit: number) =>
    simpson(
      Array.from({ length: n + 1 }, (_, i) => inverseStopping(exit + ((enter - exit) * i) / n)),
      enter - exit,
    );
  if (columnTo(minimum) < column)
    throw new RangeError('The reference trajectory leaves the admitted stopping domain.');
  let low = minimum,
    high = enter;
  for (let i = 0; i < 64; i++) {
    const mid = (low + high) / 2;
    if (mid === low || mid === high) break;
    if (columnTo(mid) > column) low = mid;
    else high = mid;
  }
  const exit = (low + high) / 2,
    width = enter - exit;
  // Two subintervals per outer sample give a Simpson hazard on every outer point.
  const hazardDensity = Array.from({ length: 2 * n + 1 }, (_, i) => {
    const e = exit + (width * i) / (2 * n),
      sigma = crossSection(e);
    if (!Number.isFinite(sigma) || sigma < 0)
      throw new RangeError('The reference needs finite nonnegative cross sections.');
    return t * sigma * inverseStopping(e);
  });
  const hazard = Array<number>(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--)
    hazard[i] =
      hazard[i + 1] +
      (width / (6 * n)) *
        (hazardDensity[2 * i] + 4 * hazardDensity[2 * i + 1] + hazardDensity[2 * i + 2]);
  const survival = hazard.map((h) => Math.exp(-h));
  const reacted = -Math.expm1(-hazard[0]);
  const reactedEnergy = simpson(
    survival.map((s, i) => (exit + (width * i) / n) * s * hazardDensity[2 * i]),
    width,
  );
  const stoppingHeat = simpson(survival, width);
  return {
    exitEnergyKeV: exit,
    survivingFraction: survival[0],
    reactionProbability: reacted,
    stoppingHeatKeV: stoppingHeat,
    reactionEnergyKeV: reactedEnergy,
    beamEnergyResidualKeV: enter - exit * survival[0] - stoppingHeat - reactedEnergy,
  };
}
