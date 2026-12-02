import { equationButton } from './antares-derivations.js';
import { LESSON_MATH, lessonCalculation } from './antares-equations.js';
import { REACTOR_READING, ACCELERATOR_READING } from './antares-reading.js';
import { type AntaresComponentId } from './antares-lessons.js';
import { type AcceleratorConcept } from './antares-accelerator.js';
type Chapter = {
  mechanism: string;
  model: string;
  cases: readonly [number, number];
  interpretation: string;
  experiment: string;
  choice: string;
  caption: string;
};
export const REACTOR_CHAPTERS: Record<AntaresComponentId, Chapter> = {
  core: {
    mechanism: 'The fuel must retain fission products and release heat',
    model: 'Conductivity connects heat flux to a temperature difference',
    cases: [50, 25],
    interpretation:
      'Halving conductivity doubles the temperature difference, from 0.2 K to 0.4 K. These small values follow from the assumed slab and flux. They do not describe a fuel temperature.',
    experiment:
      'Set conductivity to 50, then 25 W/(m K). In Figure 2, follow the point toward the steeper part of the curve. Lower conductivity requires a larger temperature difference to carry the same heat flux.',
    choice: 'A coating must meet thermal and retention requirements',
    caption:
      'The curve shows the temperature difference across an assumed 1 mm slab at 10,000 W/m². The point follows the conductivity control. The curve becomes steeper at low conductivity.',
  },
  drums: {
    mechanism: 'Control changes the neutron balance',
    model: 'Successive generations multiply the same population ratio',
    cases: [1, 1.005],
    interpretation:
      'At k = 1, the population stays constant in this model. At k = 1.005, twenty generations give about 1.105 times the initial population. A small change accumulates through repeated multiplication.',
    experiment:
      'Compare k = 1 with k = 1.005. Figure 2 shows a population ratio after twenty generations, not power or a response time. The control changes an assumed k; it does not rotate a calculated drum.',
    choice: 'Population balance alone cannot establish control performance',
    caption:
      'The curve gives the neutron population ratio after twenty generations at fixed k. The point follows the assumed multiplication factor. Generation count supplies no elapsed time or drum-angle relation.',
  },
  pipes: {
    mechanism: 'Phase change carries energy between hot and cold regions',
    model: 'An energy balance gives the required vapor flow',
    cases: [500, 1000],
    interpretation:
      'Doubling the heat rate doubles the required flow, from 125 to 250 mg/s. This proportionality follows from constant latent heat. It does not show whether liquid can return fast enough.',
    experiment:
      'Compare 500 and 1,000 W. Figure 2 is a straight line because each kilogram carries the same assumed phase-change energy. The model calculates a requirement, rather than a transfer limit.',
    choice: 'The pipe must supply the flow that the load requires',
    caption:
      'Required vapor flow increases linearly with heat-transfer rate at an assumed latent heat of 4 MJ/kg. The point follows the thermal load. The curve contains no capillary, sonic, or boiling limit.',
  },
  exchanger: {
    mechanism: 'Heat crosses several resistances in series',
    model: 'Thermal resistance sets the temperature penalty',
    cases: [0.005, 0.01],
    interpretation:
      'Doubling resistance raises the drop from 5 to 10 K at the same 1,000 W heat rate. The hotter upstream side must supply this difference. Reducing it can preserve temperature for the power cycle.',
    experiment:
      'Compare 0.005 and 0.010 K/W. Figure 2 holds heat rate constant, so the temperature difference rises directly with resistance. Area and gas pressure loss remain outside this calculation.',
    choice: 'More heat-transfer area can increase other plant costs',
    caption:
      'The curve gives the temperature drop at a fixed 1,000 W heat rate. The point follows equivalent thermal resistance. It does not calculate that resistance from fins, flow, or geometry.',
  },
  cycle: {
    mechanism: 'The turbine must supply compressor work and useful output',
    model: 'Energy and entropy set an upper bound',
    cases: [900, 1200],
    interpretation:
      'With a 300 K sink, raising the hot reservoir from 900 to 1,200 K raises the bound from 66.67% to 75%. At 1,000 W of heat input, those bounds permit at most 666.7 and 750 W of mechanical power. A real cycle supplies less.',
    experiment:
      'Compare 900 and 1,200 K. Figure 2 rises more slowly at higher temperature. The additional temperature increases the ideal bound, while the hot equipment must withstand a more demanding environment.',
    choice: 'Higher temperature trades thermal margin for possible output',
    caption:
      'The curve shows the reversible efficiency bound with a 300 K cold reservoir. The point follows the hot temperature. It is an upper bound, not a nitrogen Brayton-cycle performance prediction.',
  },
  power: {
    mechanism: 'Electrical losses create a second heat-removal load',
    model: 'Keep input, output, and loss inside one boundary',
    cases: [90, 95],
    interpretation:
      'At 1,000 W input, 90% efficiency delivers 900 W and leaves 100 W of loss. At 95%, output reaches 950 W and loss falls to 50 W. Five percentage points halve this local heat load.',
    experiment:
      'Compare 90% and 95%. Figure 2 shows useful electrical output. Subtract that output from the fixed 1,000 W input to find the local loss. Reactor thermal power is outside this boundary.',
    choice: 'Local efficiency is one part of net plant performance',
    caption:
      'Delivered electrical power rises with assumed efficiency at a fixed 1,000 W electrical input. The point follows the control. The difference from input is local loss, not the whole plant heat rejection.',
  },
  shield: {
    mechanism: 'A collision removes a particle from the uncollided population',
    model: 'Constant collision probability gives exponential survival',
    cases: [1, 2],
    interpretation:
      'One mean free path leaves about 36.8% without a collision. Two leave about 13.5%. Doubling thickness squares the survival fraction. It does not halve it or establish a transmitted dose.',
    experiment:
      'Compare one and two mean free paths. Figure 2 counts only particles without collisions. Some scattered particles can still reach the far side, so this curve cannot establish shield adequacy.',
    choice: 'Shield assessment needs the scattered population too',
    caption:
      'The curve gives the fraction without a collision against thickness in mean free paths. The point follows the control. Scattered particles and their contribution to dose are not included.',
  },
};
const section = (title: string, body: string) =>
  `<section class="chapter-section"><h3>${title}</h3>${body}</section>`;
const p = (text: string) =>
  `<p>${text.replace(/Figure ([1-4])/g, '<a href="#study-figure-$1">Figure $1</a>')}</p>`;
const paragraphs = (texts: readonly string[]) => texts.map(p).join('');
export function reactorChapter(id: AntaresComponentId) {
  const c = REACTOR_CHAPTERS[id],
    r = REACTOR_READING[id];
  return (
    p(r[0]) +
    p(
      'Figure 1 locates the selected component in the illustrative assembly. Figure 2 isolates one physical relation; the surrounding equipment remains outside that calculation.',
    ) +
    section(c.mechanism, (id === 'cycle' ? '' : p(r[1])) + '<div data-chapter-parts></div>') +
    section(
      c.model,
      p(r[2]) +
        (id === 'cycle'
          ? p(
              'Over one cycle, energy conservation gives W = Qh − Qc. Efficiency is W/Qh. For heat Q transferred reversibly at fixed temperature T, the entropy transfer is Q/T. A reversible cycle requires Qh/Th = Qc/Tc. Substitution gives the temperature bound below.',
            )
          : '') +
        equationButton(id, LESSON_MATH[id].equation) +
        p(LESSON_MATH[id].terms),
    ) +
    section(
      'A worked example',
      c.cases.map((x) => p(lessonCalculation(id, x))).join('') + p(c.interpretation),
    ) +
    section('Test the relation', p(c.experiment))
  );
}
export function reactorChoice(id: AntaresComponentId) {
  return section(REACTOR_CHAPTERS[id].choice, p(REACTOR_READING[id][3]));
}
const ACCELERATOR_CHAPTERS: Record<
  AcceleratorConcept,
  {
    title: string;
    equation: string;
    terms: string;
    example: string;
    interpretation: string;
    experiment: string;
    choice: string;
    caption: string;
  }
> = {
  electric: {
    title: 'Electric potential becomes kinetic energy',
    equation: 'ΔK = qΔV',
    terms:
      'ΔK is kinetic-energy gain. q is charge. ΔV = Ventry − Vexit is a potential drop. Charge q₀ and voltage V₀ set arbitrary reference scales.',
    example:
      'For q = q₀ and ΔV = V₀, ΔK/(q₀V₀) = 1 × 1 = 1. At ΔV = 2V₀, the normalized gain becomes 2.',
    interpretation:
      'Doubling the potential drop doubles energy gain at fixed charge. These dimensionless values specify no operating voltage. A neutral particle gives zero in this charge-force model.',
    experiment:
      'Set the potential drop to 1, then 2. Compare the point on Figure 2. Select the neutral particle to test which part of the equation supplied the energy gain.',
    choice: 'Field strength and particle timing require separate models',
    caption:
      'Normalized kinetic-energy gain against potential drop. The point follows the control. A neutral particle has zero gain in this electrostatic charge-force model.',
  },
  vacuum: {
    title: 'Residual gas limits collision-free transport',
    equation: 'S = exp(−τ); τ = L/λ',
    terms:
      'S is the probability of no collision. L is path length. λ is collision mean free path. Their ratio τ is dimensionless optical depth.',
    example: 'At τ = 1, S = exp(−1) = 0.3679. At τ = 2, S = exp(−2) = 0.1353.',
    interpretation:
      'The second path segment removes the same fraction of the remaining uncollided particles. It does not remove the same number. Doubling optical depth therefore squares survival.',
    experiment:
      'Compare optical depths 1 and 2 in Figure 2. The curve follows the surviving population. Charge state is disabled because this model specifies optical depth independently of charge.',
    choice: 'A pressure target needs collision data and a path length',
    caption:
      'Collision-free survival against optical depth. The point follows path length divided by mean free path. The curve contains no pressure specification or prediction of collision outcomes.',
  },
  magnetic: {
    title: 'A magnetic force bends motion without adding energy',
    equation: 'F = qv × B; FB · v = 0',
    terms:
      'F is force, q is charge, v is velocity, and B is magnetic field. The cross product gives a force perpendicular to velocity. Its dot product with velocity is zero power.',
    example:
      'At |q| = q₀, v = v₀, and B = B₀, |F|/(q₀v₀B₀) = 1. At B = 2B₀, the normalized magnitude is 2.',
    interpretation:
      'Doubling field doubles the perpendicular force at fixed speed. The direction can change, while kinetic energy stays constant. The force magnitude alone does not give a beam trajectory.',
    experiment:
      'Compare field values 1 and 2 in Figure 2, then select a neutral particle. The force falls to zero. The drawn beam axis remains an illustration, rather than a numerical orbit.',
    choice: 'Beam transport needs spatial fields and an incoming distribution',
    caption:
      'Normalized perpendicular magnetic-force magnitude at fixed speed. The point follows field strength. The plotted force supplies no kinetic-energy gain or calculated beam trajectory.',
  },
};
export function acceleratorChapter(id: AcceleratorConcept) {
  const c = ACCELERATOR_CHAPTERS[id],
    r = ACCELERATOR_READING[id];
  return (
    p(r[0]) +
    p(
      'Figure 1 identifies the selected field or vacuum region. Figure 2 shows the idealized response. The three regions explain separate functions, rather than a specified accelerator layout.',
    ) +
    section(c.title, p(r[1])) +
    section('The governing relation', equationButton(id, c.equation) + p(c.terms)) +
    section('A worked example', p(c.example) + p(c.interpretation)) +
    section('Test the relation', p(c.experiment))
  );
}
export function acceleratorChoice(id: AcceleratorConcept) {
  const c = ACCELERATOR_CHAPTERS[id];
  return section(c.choice, p(ACCELERATOR_READING[id][2]));
}
export function acceleratorCaption(id: AcceleratorConcept, neutral: boolean) {
  return `Figure 2. ${ACCELERATOR_CHAPTERS[id].caption} Current state: ${id === 'vacuum' ? 'charge-independent collision model' : neutral ? 'neutral particle' : 'positive particle'}.`;
}
export function materialsIntroduction() {
  return (
    '<h2>How atomic structure enters a heat-removal calculation</h2>' +
    paragraphs([
      'A fuel coating must retain fission products while heat crosses it. These requirements connect atomic structure to an engineering temperature limit. The central question is how much evidence a simulation must supply before its conductivity can enter that calculation.',
      'Thermal conductivity describes how readily a material carries heat under a temperature gradient. This chapter follows that evidence in order: coating function, atomic motion, measured heat flow, conductivity, and temperature margin. Figure 1 shows the selected particle or atomic record. Figure 2 and Figure 3 show the transport observations; Figure 4 belongs to the separate atomic snapshot record.',
    ])
  );
}
export function materialsTransportReading() {
  return (
    section(
      'From reservoir energy to conductivity',
      paragraphs([
        'Molecular dynamics calculates atomic motion from forces supplied by an interatomic potential. A hot reservoir adds energy to some atoms. A cold reservoir removes energy elsewhere. The reservoir-energy slopes measure power; they do not measure conductivity directly.',
        'Figure 3 shows these transferred energies against time. Comparable hot and cold slopes support energy balance. Figure 2 supplies the other observation: the interior temperature gradient. A steeper gradient at the same heat flux corresponds to lower conductivity.',
      ]) +
        equationButton(
          'transport',
          'P = ½(|dEhot/dt| + |dEcold/dt|); J = P/(2A); κ = |J|/|dT/dx|',
        ) +
        p(
          'P is total transferred power in watts. A is one path’s cross-sectional area in square metres. J is heat flux in W/m². The periodic cell has two equal heat paths.',
        ) +
        p(
          'dT/dx is the interior temperature change per unit distance, in K/m. κ is conductivity in W/(m K). Fit each path separately, then average the two conductivity estimates. Average gradients can give a different result.',
        ),
    ) +
    section(
      'A worked example with stated assumptions',
      paragraphs([
        'Consider a teaching cell with P = 10⁻⁸ W, A = 10⁻¹⁷ m², and equal gradient magnitudes of 10⁸ K/m. These are assumed values, not the selected record.',
        'Each path carries J = 10⁻⁸/(2 × 10⁻¹⁷) = 5 × 10⁸ W/m². Thus κ = (5 × 10⁸)/(10⁸) = 5 W/(m K).',
        'A gradient twice as steep gives 2.5 W/(m K) at the same power and area. This arithmetic does not establish steady transport. The record must first pass its sampling and energy-balance checks.',
      ]),
    ) +
    section(
      'Test the estimate against the recorded evidence',
      p(
        'Compare the full temperature average with individual measurement windows. Read Figures 2 and 3 together. A changing profile can produce an unstable conductivity estimate even when reservoir energy appears nearly linear.',
      ),
    )
  );
}
export function materialsEngineeringReading() {
  return section(
    'From conductivity to a temperature margin',
    p(
      'A finite-cell estimate becomes useful to engineering only after its model and uncertainty fit the intended conditions. Passing local checks does not establish bulk conductivity. Size, bath coupling, independent samples, and material evidence still matter.',
    ) +
      equationButton('thermal', 'ΔT = QL/(κA); Tmaterial = Th + ΔT; margin = Tlimit − Tmaterial') +
      p(
        'Here Q is heat rate, L is slab thickness, and A is area. Th is the downstream hot-side temperature. Tlimit is an assumed material threshold. The upstream material must be hotter by ΔT.',
      ) +
      p(
        'At Q = 100 W, L = 0.001 m, A = 0.01 m², and κ = 10 W/(m K), the drop is 1 K. Halving κ raises it to 2 K and removes 1 K of margin. These are teaching assumptions.',
      ) +
      p(
        'Use the controls below to compare conductivity and hot-side temperature. Raising temperature can improve the reversible work bound while reducing material margin. The engineering choice needs both results, plus evidence for the conductivity input.',
      ),
  );
}
