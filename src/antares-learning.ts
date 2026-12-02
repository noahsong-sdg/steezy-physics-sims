import type { AntaresComponentId } from './antares-lessons.js';
/** The sequence teaches connections. It does not specify startup procedures. */
export const ANTARES_LEARNING_PATH: readonly AntaresComponentId[] = [
  'core',
  'drums',
  'pipes',
  'exchanger',
  'cycle',
  'power',
  'shield',
];
export const ANTARES_FLOW = [
  {
    id: 'core',
    name: 'Release heat',
    reading:
      'Fission releases energy in the fuel. The coatings contain fission products. Heat passes through the surrounding material.',
  },
  {
    id: 'pipes',
    name: 'Move heat',
    reading:
      'Sodium evaporates at the hot end. Vapor moves toward the cooler end. Condensation transfers heat to the exchanger.',
  },
  {
    id: 'exchanger',
    name: 'Heat the nitrogen',
    reading:
      'Heat passes through the exchanger wall. Nitrogen carries this energy into the power-conversion loop.',
  },
  {
    id: 'cycle',
    name: 'Convert some heat to work',
    reading:
      'The turbine produces work. The compressor uses part of this work. The cycle must also reject heat.',
  },
  {
    id: 'power',
    name: 'Supply the electrical load',
    reading:
      'The generator and electrical equipment supply the load. Electrical losses become heat. The reactor also requires auxiliary power.',
  },
] as const;
export const TRISO_LAYERS = [
  {
    id: 'kernel',
    name: 'Fuel kernel',
    color: '#bd8655',
    purpose:
      'Fission occurs in the uranium-bearing fuel. This generic drawing does not specify Antares’ kernel composition.',
  },
  {
    id: 'buffer',
    name: 'Porous carbon buffer',
    color: '#777b7a',
    purpose: 'The porous buffer provides space for fuel expansion and fission gases.',
  },
  {
    id: 'inner',
    name: 'Inner pyrolytic carbon',
    color: '#424f52',
    purpose:
      'Pyrolytic carbon is deposited carbon. This inner coating supports the surrounding silicon-carbide layer.',
  },
  {
    id: 'sic',
    name: 'Silicon carbide',
    color: '#c5b781',
    purpose:
      'The silicon-carbide coating supplies structural support and a barrier to fission-product release. Defects can change its material properties.',
  },
  {
    id: 'outer',
    name: 'Outer pyrolytic carbon',
    color: '#627369',
    purpose:
      'The outer carbon coating protects the silicon-carbide layer and contributes to particle integrity.',
  },
] as const;
export type TrisoLayerId = (typeof TRISO_LAYERS)[number]['id'];
export function flowFrame(progress: number) {
  if (!Number.isFinite(progress) || progress < 0 || progress > 1)
    throw new RangeError('Flow position must be between zero and one.');
  const index = Math.min(ANTARES_FLOW.length - 1, Math.floor(progress * ANTARES_FLOW.length));
  return {
    ...ANTARES_FLOW[index],
    index,
    local: progress === 1 ? 1 : progress * ANTARES_FLOW.length - index,
  };
}
export function learningNeighbor(
  id: AntaresComponentId,
  direction: -1 | 1,
): AntaresComponentId | null {
  const index = ANTARES_LEARNING_PATH.indexOf(id) + direction;
  return ANTARES_LEARNING_PATH[index] ?? null;
}

export const ANTARES_LABELS: Record<AntaresComponentId, { x: number; y: number }> = {
  shield: { x: 0.15, y: 0.17 },
  drums: { x: 0.15, y: 0.37 },
  core: { x: 0.15, y: 0.57 },
  pipes: { x: 0.15, y: 0.77 },
  exchanger: { x: 0.85, y: 0.24 },
  cycle: { x: 0.85, y: 0.5 },
  power: { x: 0.85, y: 0.76 },
};
