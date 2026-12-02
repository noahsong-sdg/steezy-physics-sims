import type { AntaresComponentId } from './antares-lessons.js';
export type ProcessLesson = {
  path: readonly [string, string, string];
  steps: readonly [string, string, string];
  prediction: string;
  cases: readonly [number, number];
  comparison: string;
  source: string;
  sourceName: string;
};
const nuclear = 'https://www.energy.gov/documents/doe-hdbk-1019-93vol2';
const conduction =
  'https://web.mit.edu/course/16/16.unified/www/FALL/thermodynamics/notes/node117.html';
const cycle = 'https://web.mit.edu/16.unified/www/FALL/thermodynamics/notes/node28.html';
/** These process descriptions give generic physics, not company performance. */
export const ANTARES_PROCESSES: Record<AntaresComponentId, ProcessLesson> = {
  shield: {
    path: [
      'Radiation from the core',
      'Interactions in shield material',
      'Transmitted and scattered radiation',
    ],
    steps: [
      'A mean free path is the average distance between interactions. The model counts particles that pass through without an interaction.',
      'More thickness decreases the uncollided fraction, but adds mass. Material selection also changes absorption, scattering, secondary radiation, and transport requirements.',
      'A collision does not necessarily remove a particle. Energy-dependent transport calculations, penetration analysis, and dose calculations are necessary before a shield decision.',
    ],
    prediction:
      'Predict the transmitted fraction at one and three mean free paths. Keep the material and radiation energy constant.',
    cases: [1, 3],
    comparison:
      'Three mean free paths give a smaller uncollided fraction than one mean free path. The two results are not dose calculations.',
    source: nuclear,
    sourceName: 'DOE nuclear physics handbook',
  },
  drums: {
    path: [
      'Neutrons from fission',
      'Absorption and neutron leakage',
      'Neutrons available for the next generation',
    ],
    steps: [
      'The multiplication factor k compares successive neutron generations. Absorption and leakage decrease neutron multiplication. Rotation changes the absorber position.',
      'An absorber removes neutrons that could cause fission. Control authority must be sufficient, but sufficient neutron multiplication is also necessary during normal operation.',
      'Generation count is not elapsed time. Delayed neutrons and temperature feedback change the response. This control sets k directly, not drum angle.',
    ],
    prediction:
      'Predict whether each case gives growth or decay. Compare the population after the same 20 generations.',
    cases: [0.995, 1.005],
    comparison:
      'With k less than one, the population decreases. With k more than one, it increases. Both cases use 20 generations.',
    source: nuclear,
    sourceName: 'DOE reactor control handbook',
  },
  core: {
    path: [
      'Fission energy in fuel',
      'Heat conduction through solids',
      'Heat at the heat-removal boundary',
    ],
    steps: [
      'TRISO particles have several coating layers. The silicon carbide layer gives a barrier to fission products. Heat must also pass through surrounding solids.',
      'For constant heat flux and thickness, a larger temperature difference is necessary at lower conductivity. Separate evidence is necessary for coating integrity and heat conduction.',
      'This uniform slab has no internal heat source. Particle geometry, heat generation, interfaces, and properties that change with irradiation are necessary for a fuel calculation.',
    ],
    prediction:
      'Predict the temperature difference when conductivity increases four times. Keep heat flux and slab thickness constant.',
    cases: [25, 100],
    comparison:
      'Four times the conductivity gives one quarter of the temperature difference at the same heat flux and thickness.',
    source: 'https://art.inl.gov/programs/triso-fuel-qualification/',
    sourceName: 'INL TRISO qualification',
  },
  pipes: {
    path: [
      'Heat at the evaporator',
      'Evaporation, vapor transport, and condensation',
      'Heat at the condenser and liquid return',
    ],
    steps: [
      'Evaporation changes liquid to vapor and takes in heat. Condensation changes vapor to liquid and releases heat at the colder end. Latent heat is the energy per unit mass for a phase change. At liquid-vapor equilibrium, vapor pressure increases with temperature. Thus, the warmer evaporator has higher vapor pressure than the colder condenser. This pressure difference moves vapor to the condenser.',
      'Surface tension in small wick pores causes capillary pressure. This pressure moves condensed liquid through the wick to the evaporator. It must be sufficient for the pressure losses. More vapor flow is necessary for more heat transfer.',
      'Liquid return can become insufficient and the evaporator can dry. This energy balance has no capillary, sonic, or boiling limit. Antares wick details are not specified.',
    ],
    prediction:
      'Predict the vapor flow when heat transfer increases four times. Keep the assumed latent heat constant.',
    cases: [250, 1000],
    comparison:
      'Four times the heat transfer gives four times the necessary vapor flow. This does not calculate the heat-pipe capacity.',
    source:
      'https://ntrs.nasa.gov/api/citations/20190001795/downloads/20190001795.pdf?attachment=true',
    sourceName: 'NASA heat-pipe process and limits, section 8.3',
  },
  exchanger: {
    path: [
      'Heat from the heat pipes',
      'Conduction and convection through the exchanger',
      'Heat in the nitrogen stream',
    ],
    steps: [
      'Conduction carries heat through solid walls. Convection transfers heat between a wall and moving gas. This model uses one thermal resistance for these effects.',
      'More heat-transfer area can decrease resistance. An engineer must also compare mass, available space, gas pressure loss, and compressor work.',
      'The constant heat flow is an assumption. A real exchanger calculation has connected temperatures, gas flow, area, and pressure loss. This slider does not calculate fin dimensions.',
    ],
    prediction:
      'Predict the temperature difference when resistance increases five times. Keep transferred heat at 1,000 W.',
    cases: [0.002, 0.01],
    comparison:
      'Five times the resistance gives five times the temperature difference at the same heat flow.',
    source: conduction,
    sourceName: 'MIT conduction and thermal resistance',
  },
  cycle: {
    path: [
      'Heat into nitrogen',
      'Compression, heating, expansion, and cooling',
      'Net shaft work and rejected heat',
    ],
    steps: [
      'The compressor uses work to increase gas pressure. Heat then increases the gas temperature before turbine expansion. This ideal-gas example uses reversible compression and expansion with the same pressure ratio. If the turbine-inlet temperature is more than the compressor-outlet temperature, expansion supplies more work than compression uses. The difference is net shaft work. The cooler rejects the remaining heat before the gas goes back to the compressor.',
      'A recuperator transfers heat from turbine exhaust to compressed gas. This can decrease external heat demand, but heat-transfer area is necessary. The recuperator also causes pressure loss.',
      'Carnot efficiency is a reversible upper bound between two reservoirs. Pressure ratio, component efficiencies, recuperation, and pressure losses are necessary for a Brayton efficiency calculation.',
    ],
    prediction:
      'Predict the efficiency bound at both temperatures. Keep the cold reservoir at 300 K. Do not use this bound as plant output.',
    cases: [600, 1000],
    comparison:
      'The bound increases from 50% to 70%, a difference of 20 percentage points. These values are not Brayton efficiencies.',
    source:
      'https://ntrs.nasa.gov/api/citations/20220002047/downloads/NETS_2022_Brayton_Cycle_Power_Conversion_Model_Reviewed_Updated.pdf',
    sourceName: 'NASA Brayton model: compressor, turbine, and recuperator',
  },
  power: {
    path: [
      'Electrical power from the generator',
      'Electrical conversion and distribution',
      'Delivered electrical power and losses',
    ],
    steps: [
      'From energy conservation, input power is the sum of delivered power and losses. The model keeps electrical input at 1,000 W.',
      'Higher efficiency gives more delivered power and less equipment heat. An engineer also compares voltage, fault protection, cooling, mass, and reliability.',
      'This is the electrical equipment efficiency. Net plant power must also subtract internal loads. This model does not calculate grid response or faults.',
    ],
    prediction:
      'Predict delivered power and loss at each efficiency. Subtract delivered power from 1,000 W to calculate the loss.',
    cases: [80, 95],
    comparison:
      'At 80% efficiency, equipment loss is 200 W. At 95%, it is 50 W. These losses do not include power for other plant equipment.',
    source: cycle,
    sourceName: 'MIT cycle energy balance. Electrical ledger: assumed',
  },
};
