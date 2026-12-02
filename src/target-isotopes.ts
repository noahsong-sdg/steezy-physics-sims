/** Backward Euler for one site species, with a retained rounding remainder.
 * The represented population is values + roundoff. Sources are increments.
 * Faces are no-flux diffusion rates between adjacent cells, in s^-1.
 */
export function advanceTargetIsotope(
  values: readonly number[],
  roundoff: readonly number[],
  source: readonly number[],
  loss: readonly number[],
  faces: readonly number[],
  dt: number,
) {
  const n = values.length;
  // A constant reference has zero diffusion. Subtract it before the solve
  // to retain small reactions and losses in an almost unchanged population.
  const reference = Math.min(...values.map((v, i) => (v + source[i]) / (1 + dt * loss[i])));
  const pivot = loss.map((k) => 1 + dt * k),
    coupling = faces.map((g) => dt * g),
    fractions: number[] = [];
  const rhs = values.map(
    (v, i) => v - reference + roundoff[i] + source[i] - dt * loss[i] * reference,
  );
  if (![reference, ...pivot, ...rhs, ...coupling].every(Number.isFinite))
    throw new RangeError('Isotope transport step exceeds the finite numeric domain.');
  // Positive Schur form retains the time term for stiff diffusion.
  for (let i = 1; i < n; i++) {
    const denominator = pivot[i - 1] + coupling[i - 1];
    if (!Number.isFinite(denominator))
      throw new RangeError('Isotope transport solve exceeds the finite numeric domain.');
    fractions.push(coupling[i - 1] / denominator);
    pivot[i] += coupling[i - 1] * (pivot[i - 1] / denominator);
  }
  function solve(rhs: readonly number[]) {
    const out = [...rhs];
    for (let i = 1; i < n; i++) out[i] += fractions[i - 1] * out[i - 1];
    out[n - 1] /= pivot[n - 1];
    for (let i = n - 2; i >= 0; i--)
      out[i] = (out[i] + coupling[i] * out[i + 1]) / (pivot[i] + coupling[i]);
    return out;
  }
  const out = solve(rhs);
  // Refine the linear residual, including bits lost during RHS assembly.
  // Each shared face flux enters adjacent cells with opposite signs.
  const flux = coupling.map((g, i) => g * (out[i + 1] - out[i]));
  const residual = values.map((v, i) =>
    accurateSum([
      v - reference,
      roundoff[i],
      source[i],
      -dt * loss[i] * reference,
      -out[i],
      -dt * loss[i] * out[i],
      i < n - 1 ? flux[i] : 0,
      i > 0 ? -flux[i - 1] : 0,
    ]),
  );
  const correction = solve(residual);
  const next: number[] = [],
    remainder: number[] = [];
  for (let i = 0; i < n; i++) {
    // TwoSum retains the rounding remainder without projecting any population.
    const value = reference + out[i],
      part = value - reference;
    const low = reference - (value - part) + (out[i] - part) + correction[i];
    const corrected = value + low,
      lowPart = corrected - value;
    next.push(corrected);
    remainder.push(value - (corrected - lowPart) + (low - lowPart));
  }
  return { values: next, roundoff: remainder };
}

function accurateSum(terms: readonly number[]) {
  let value = 0,
    remainder = 0;
  for (const term of terms) {
    const next = value + term,
      part = next - value;
    remainder += value - (next - part) + (term - part);
    value = next;
  }
  return value + remainder;
}
