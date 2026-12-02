export type AcceleratorConcept = 'electric' | 'vacuum' | 'magnetic';
export const ACCELERATOR_CONCEPTS = [
  {
    id: 'electric',
    name: 'Electric fields',
    control: 'Potential drop / V₀',
    output: 'Energy gain / (q₀V₀)',
    question: 'Predict the energy gain when the potential drop doubles.',
    reading:
      'An electric field does work on a charged particle. For a positive charge, a potential drop gives ΔK = qΔV. A neutral particle has no electric-charge force in this model.',
    limit:
      'The charge scale q₀ and voltage scale V₀ are arbitrary. This model excludes relativistic motion, collective beam effects, and radiofrequency timing.',
  },
  {
    id: 'vacuum',
    name: 'Vacuum',
    control: 'Gas collision optical depth / dimensionless',
    output: 'Uncollided fraction',
    question:
      'Predict how the uncollided fraction changes when the gas collision optical depth increases.',
    reading:
      'Residual gas can cause collisions. In a model of independent collisions, the uncollided fraction is exp(−τ). The optical depth τ is the path length divided by a collision mean free path.',
    limit:
      'This model supplies no gas pressure, cross section, or accelerator length. It does not predict the outcome of a collision. Charge state does not change its assumed optical depth.',
  },
  {
    id: 'magnetic',
    name: 'Magnets',
    control: 'Magnetic field / B₀',
    output: 'Force magnitude / (q₀v₀B₀)',
    question: 'Predict what happens to the charge force when the test particle becomes neutral.',
    reading:
      'A magnetic field exerts the charge force F = qv × B. Here the velocity is perpendicular to the field, with v = v₀. This force changes direction without doing work.',
    limit:
      'Only the electric-charge force is included. Magnetic moments and polarization require other models. The drawn bend is illustrative; it is not a calculated trajectory.',
  },
] as const;
export function acceleratorValue(concept: AcceleratorConcept, input: number, neutral: boolean) {
  if (!Number.isFinite(input) || input < 0 || input > 4)
    throw new RangeError('Use a normalized input between zero and four.');
  return concept === 'vacuum' ? Math.exp(-input) : neutral ? 0 : input;
}
