import type { AntaresComponentId } from './antares-lessons.js';
import type { AcceleratorConcept } from './antares-accelerator.js';
/** The reading introduces the mechanism before the numerical experiment. */
export const REACTOR_READING: Record<AntaresComponentId, readonly string[]> = {
  core: [
    'A reactor produces heat inside its fuel, but the equipment that converts this heat into work sits outside the fuel. Energy must therefore cross several materials before it reaches the power-conversion system. The temperature difference along this path is an engineering constraint, even when the heat source itself remains steady.',
    'TRISO is a coated fuel particle. Its coating layers retain fission products and accommodate changes in the fuel. Graphite provides a surrounding structure and affects neutron transport. These functions are distinct from thermal conductivity, which describes how readily a material carries heat under a temperature gradient.',
    'Fourier’s law connects heat flux to that gradient. For a uniform slab carrying a fixed heat flux, lower conductivity requires a larger temperature difference. The plot isolates this relation. Its slab thickness and heat flux are teaching assumptions; neither comes from a reconstructed fuel particle.',
    'An engineer must connect this temperature difference to a material limit. A material that retains fission products well can still impose a thermal penalty. Irradiation, defects, interfaces, and temperature can change conductivity, so a room-temperature property or one small simulation cannot establish operating margin.',
  ],
  drums: [
    'A fission chain reaction depends on the neutrons that remain available to cause later fissions. Some neutrons are absorbed without fission, and others escape. Control changes this balance rather than changing the energy released by an individual fission.',
    'A control drum changes the orientation of absorbing material relative to the core. The multiplication factor k summarizes the resulting neutron balance. A value above one gives population growth in the generation model; a value below one gives decay. At one, successive generations have the same population.',
    'Repeated multiplication gives an exponential dependence on generation count. This explains why a small change in k can matter after many generations. It does not establish how quickly the population changes in seconds, or which drum angle produces a particular k.',
    'A control-system analysis also needs delayed neutrons, temperature feedback, and transport calculations for the actual geometry. The plot separates the population argument from those additional models. It cannot establish a control response or shutdown margin.',
  ],
  pipes: [
    'A heat pipe moves energy through evaporation and condensation. Heat entering its hot region turns some liquid into vapor. The vapor travels to a colder region, where condensation releases the latent heat. Liquid then returns to complete the cycle.',
    'Latent heat is the energy transferred per unit mass during the phase change. Dividing heat-transfer rate by latent heat gives the vapor mass flow needed to carry that energy. The plot holds latent heat constant so that this energy balance is visible by itself.',
    'The required flow is not necessarily a flow that the pipe can supply. Liquid return depends on the wick, capillary pressure, and pressure losses. Startup and other operating conditions can also limit transfer before the simple energy balance becomes useful.',
    'The engineering choice therefore joins two questions: how much phase-change flow does the thermal load require, and can the pipe sustain it? Sodium identifies the working fluid here. The displayed latent heat is an assumption, not a temperature-dependent sodium property model.',
  ],
  exchanger: [
    'The heat exchanger connects two thermal systems without requiring their working materials to mix. Heat passes through walls and surface films before it reaches the gas. Each part of this path needs a temperature difference to carry a finite heat flow.',
    'Thermal resistance summarizes that temperature penalty. For a fixed heat flow Q, the total difference is QR. Resistances in series add because the same heat passes through each part while their temperature differences accumulate.',
    'A larger effective heat-transfer area can reduce resistance, but extra fins and narrower passages can also increase mass and gas pressure loss. More surface area therefore does not automatically produce a better plant. The gas-moving equipment must supply the associated pressure rise.',
    'The plot varies one equivalent resistance at a specified heat flow. It explains the temperature penalty, but does not calculate a fin layout or pressure drop. Those choices require flow conditions, material properties, and a heat-transfer model for the selected geometry.',
  ],
  cycle: [
    'Heat is energy transfer caused by a temperature difference. A power cycle converts part of that transfer into work and rejects the remainder to a colder environment. Continuous heat rejection is therefore part of power generation, not an incidental loss that can be removed entirely.',
    'In a closed Brayton cycle, the compressor raises gas pressure before the heater adds heat. The turbine then extracts work as the hot gas expands, and the cooler prepares the gas for compression again. The turbine must supply both compressor work and the useful shaft output. A recuperator transfers heat internally from the hot return stream to the colder compressed stream.',
    'The reversible efficiency bound follows from energy conservation and the entropy balance between two reservoirs. It depends on their absolute temperatures, not on the identity of the working gas. The graph shows this bound so that temperature has a clear physical meaning before a more detailed cycle is introduced.',
    'Raising the hot-side temperature increases the bound, but also raises demands on upstream materials. A real Brayton calculation must include pressure ratio, compressor and turbine efficiencies, recuperation, and pressure losses. The Carnot curve alone cannot predict the electrical output of that cycle.',
  ],
  power: [
    'The generator and electrical equipment receive energy that has already passed through the thermal cycle. Electrical conversion and distribution introduce another set of losses. Keeping these boundaries separate prevents a local conversion efficiency from being mistaken for net plant performance.',
    'Efficiency is the useful output divided by the input over the same interval. Multiplying the input power by this fraction gives delivered power. The remaining power must appear elsewhere in the energy balance, commonly as heat in electrical equipment.',
    'A high local efficiency can still produce a significant cooling load when input power is large. Equipment selection must also consider voltage, current, transient loads, and the ability to remove that heat. None of those quantities follows from efficiency alone.',
    'The plot starts with electrical input, not reactor thermal power. Net plant output requires a separate account of the generator, auxiliaries, and other internal loads. These quantities must use consistent boundaries before they can be combined.',
  ],
  shield: [
    'Neutrons leaving the core interact with surrounding material. A collision can change a neutron’s energy or direction, or remove it through absorption. Shielding analysis must distinguish these outcomes from the narrower question of whether a neutron has undergone any collision.',
    'For a uniform material and a specified neutron energy, the probability of a collision over a short distance is proportional to that distance. Applying the same removal rule along the path gives exponential attenuation of the uncollided population.',
    'The horizontal axis measures thickness in mean free paths. One mean free path leaves an uncollided fraction of exp(−1), about 0.368. It does not mean that all other neutrons have disappeared. Scattered particles can still reach locations outside the shield.',
    'An engineering shield assessment therefore needs energy-dependent transport, geometry, material composition, and a specified response such as dose. Streaming through openings and scattered-particle buildup can matter. This graph establishes only the first-collision argument; it is not a shield-design calculation.',
  ],
};
export const ACCELERATOR_READING: Record<AcceleratorConcept, readonly string[]> = {
  electric: [
    'An accelerator separates energy gain from beam transport. An electric field can transfer energy to a charged particle because its force can have a component along the particle’s velocity. The particle gains kinetic energy as its electric potential energy decreases.',
    'For a positive charge, define ΔV as the potential at entry minus the potential at exit. The gain is then qΔV. This sign convention matters: a particle moving toward higher potential instead loses kinetic energy under the same electrostatic assumptions.',
    'The plot divides energy by an arbitrary reference q₀V₀. Its numbers describe proportionality, not a specified machine voltage. A neutral particle has no electric-charge force in this model. Real acceleration also depends on field geometry and, for radiofrequency systems, the time at which a particle reaches each region.',
  ],
  vacuum: [
    'A vacuum system reduces collisions between the beam and residual gas. The relevant quantity in this lesson is the distance a particle travels compared with its collision mean free path. Their ratio is the optical depth τ.',
    'When collisions are independent and the mean free path is constant, each additional path segment removes the same fraction of the remaining uncollided particles. This gives exponential survival. Doubling optical depth therefore squares the survival fraction rather than halving it.',
    'A smaller collision probability does not follow from a pressure number alone. A physical estimate also needs gas composition, collision cross sections, particle energy, and path length. The plot supplies none of those machine specifications. It isolates the statistical argument and keeps it independent of the charge-state switch.',
  ],
  magnetic: [
    'A magnetic field changes the direction of motion through the electric-charge force qv × B. The cross product makes this force perpendicular to velocity. It can bend a trajectory without supplying the kinetic-energy gain produced by an electric field.',
    'For perpendicular velocity and field, the force magnitude is |q|vB. Dividing by reference values gives the normalized quantity in the plot. Speed is held fixed here, so the response changes in proportion to magnetic field and becomes zero for an electrically neutral test particle.',
    'This elementary force relation does not establish a focusing lattice or a complete trajectory. Those calculations need spatial field maps and the incoming particle distribution. Magnetic moments, collective beam effects, and alignment errors introduce further physics beyond the present charge-force model.',
  ],
};
export const MATERIALS_READING = [
  'A material enters a reactor calculation through properties such as conductivity, strength, and chemical stability. Those properties connect atomic structure to temperatures and operating limits. The connection is not direct: a result for one simulated cell must first be interpreted in the conditions of that calculation.',
  'Silicon carbide (SiC) provides a useful example because it is one layer of a generic TRISO coating. Molecular dynamics advances atom positions using forces from an interatomic potential. Density functional theory instead models the electronic system. The records here use classical molecular dynamics; their accuracy therefore depends partly on what the selected potential represents.',
  'In reservoir-driven transport, a hot region adds energy while a cold region removes it. The energy traces provide a transfer rate, and the spatial temperature profile provides a gradient. Fourier’s law connects these two observations to a finite-cell conductivity estimate. An animation of atom motion, by itself, supplies neither quantity.',
  'The argument proceeds from coating function to atomic structure, then from measured heat flow to a conductivity estimate. The later engineering example asks how an assumed conductivity range changes a temperature margin. This last step uses assumed properties, rather than treating an unqualified simulation result as a design input.',
];
export function readingParagraphs(paragraphs: readonly string[]) {
  return paragraphs.map((text) => `<p>${text}</p>`).join('');
}
