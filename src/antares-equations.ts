import { lessonValue, type AntaresComponentId } from './antares-lessons.js';
export const LESSON_GOALS: Record<AntaresComponentId, string> = {
  core: 'Calculate the temperature difference across a material',
  drums: 'Compare neutron growth and decay',
  pipes: 'Calculate the vapor flow needed to carry heat',
  exchanger: 'Calculate the temperature drop across a heat exchanger',
  cycle: 'Find the upper bound on heat-to-work conversion',
  power: 'Calculate electrical output and losses',
  shield: 'Calculate the fraction of neutrons without collisions',
};
export const CYCLE_PARTS = [
  { id: 'compressor', name: 'A compressor', color: '#88c7c1' },
  { id: 'heater', name: 'heater', color: '#edb568' },
  { id: 'turbine', name: 'turbine', color: '#b5a5e0' },
  { id: 'cooler', name: 'cooler', color: '#e999a9' },
] as const;
export type CyclePart = (typeof CYCLE_PARTS)[number]['id'];
export const LESSON_MATH: Record<
  AntaresComponentId,
  { equation: string; terms: string; substitute: (x: number) => string }
> = {
  core: {
    equation: 'q″ = −κ dT/dx → ΔT = q″L/κ',
    terms:
      'Fourier’s law relates heat flux q″ to conductivity κ and temperature gradient. For a uniform slab, use the magnitude: q″ = 10,000 W/m² and L = 0.001 m. Hold both constant.',
    substitute: (x) => `10,000 W/m² × 0.001 m ÷ ${x} W/(m K)`,
  },
  drums: {
    equation: 'N(g + 1) = kN(g) → N(20)/N(0) = k²⁰',
    terms:
      'k is the next neutron population divided by the current population. Apply the same factor for 20 generations. Generation count is not elapsed time.',
    substitute: (x) => `${x}²⁰`,
  },
  pipes: {
    equation: 'Q = ṁhfg → ṁ = Q/hfg',
    terms:
      'Q is heat transfer in W. ṁ is vapor mass flow. The assumed latent heat hfg is 4,000,000 J/kg. Multiply kg/s by 1,000,000 for mg/s.',
    substitute: (x) => `${x} W ÷ 4,000,000 J/kg × 1,000,000 mg/kg`,
  },
  exchanger: {
    equation: 'R = ΔT/Q → ΔT = QR',
    terms:
      'Thermal resistance R gives temperature difference per unit heat transfer. Hold Q at 1,000 W. This resistance represents the whole teaching element.',
    substitute: (x) => `1,000 W × ${x} K/W`,
  },
  cycle: {
    equation: 'η ≤ ηrev = 1 − Tc/Th',
    terms:
      'Temperatures must use kelvin. Hold the cold reservoir Tc at 300 K. Th is the hot reservoir. The graph shows the reversible bound, not Brayton-cycle efficiency.',
    substitute: (x) => `100 × (1 − 300 K ÷ ${x} K)`,
  },
  power: {
    equation: 'Pout = ηPin; Ploss = Pin − Pout',
    terms:
      'Use η as a fraction. Electrical input Pin is fixed at 1,000 W. The graph shows delivered power. The difference becomes loss.',
    substitute: (x) => `(${x}/100) × 1,000 W`,
  },
  shield: {
    equation: 'dI/dx = −I → I/I₀ = exp(−x)',
    terms:
      'x = Σt is dimensionless thickness: physical thickness t times macroscopic collision coefficient Σ. I₀ is incident intensity. I counts only particles without collisions.',
    substitute: (x) => `exp(−${x})`,
  },
};
export function lessonCalculation(id: AntaresComponentId, input: number) {
  const value = lessonValue(id, input).toLocaleString('en-US', { maximumSignificantDigits: 4 });
  const unit =
    id === 'cycle'
      ? '%'
      : id === 'core' || id === 'exchanger'
        ? 'K'
        : id === 'pipes'
          ? 'mg/s'
          : id === 'power'
            ? 'W'
            : 'dimensionless';
  return `${LESSON_MATH[id].substitute(input)} = ${value} ${unit}.`;
}
