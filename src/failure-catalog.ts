/** Section III is an inventory of coupled physics problems, not eleven
 * calibrated efficiency penalties. Status describes the C/D solvers, not
 * whether this reference text or an independent estimate is displayed. */
export interface Section3Issue {
  subsection: string;
  title: string;
  status: 'partial' | 'diagnostic' | 'omitted';
  mechanism: string;
  iic: string;
  iid: string;
  currentEvidence: string[];
  nextRequirement: string;
}
export const section3Coverage: Section3Issue[] = [
  {
    subsection: 'III A',
    title: 'Charge state',
    status: 'partial',
    mechanism:
      'Charge states change electromagnetic response and equilibrium. Different or changing charges can give overlapping transport and mass-to-charge cutoffs.',
    iic: 'Fixed positive charge states change equilibrium profiles. The Gaussian model requires equal charges.',
    iid: 'Fixed positive charge states change orbit stability, effective wells and Coulomb scattering.',
    currentEvidence: [
      'centrifuge.ts: quasineutral equilibrium with fixed Z',
      'physics.ts: cutoff proportional to Z',
      'doublewell-dynamics.ts: fixed two-species charges',
    ],
    nextRequirement:
      'Ionization and recombination rates for each species, evolving charge-state populations, and a measured electron distribution.',
  },
  {
    subsection: 'III B',
    title: 'Neutrals',
    status: 'partial',
    mechanism:
      'Unseparated neutrals can dilute collected streams and exchange momentum. Walls can return neutrals to the gas.',
    iic: 'The equilibrium has no neutral transport or neutral contribution to the collected material.',
    iid: 'The rotating orbit mode includes elastic scattering against a specified cold neutral bath. The kinetic double-well mode has no neutrals.',
    currentEvidence: [
      'physics.ts + collisions.ts: elastic ion–neutral scattering and bath energy ledger',
    ],
    nextRequirement:
      'Neutral transport in position and velocity, pumping and recycling boundaries, heating, and a collector model with separate neutral and ion fluxes.',
  },
  {
    subsection: 'III C',
    title: 'Molecules',
    status: 'omitted',
    mechanism:
      'Molecular masses, dissociation, negative ions and internal states add processes beyond atomic mass separation.',
    iic: 'A manually set positive mass and charge do not give a molecular reaction network.',
    iid: 'Two fixed positive species cannot represent evolving molecular fragments or negative ions.',
    currentEvidence: [
      'No molecular population, internal-state or reaction evolution in the C/D paths',
    ],
    nextRequirement:
      'A specified chemical feed, reaction network and energy-dependent rates. Product records must conserve charge, elements and energy.',
  },
  {
    subsection: 'III D',
    title: 'Charge exchange and recombination',
    status: 'omitted',
    mechanism:
      'Before separation, ions can become neutrals or change charge. This changes their confinement and destination.',
    iic: 'Fixed-charge equilibrium cannot predict charge-changing depletion or neutral contamination.',
    iid: 'Elastic neutral collisions keep the ion charge unchanged. Coulomb scattering also keeps species identity unchanged.',
    currentEvidence: ['Neither collision operator changes charge or creates a neutral marker'],
    nextRequirement:
      'Reaction cross sections, rates and kinematics, with evolving charged and neutral products. Energy accounts must include ionization and recombination.',
  },
  {
    subsection: 'III E',
    title: 'Droplets, dust, and nanoparticles',
    status: 'omitted',
    mechanism:
      'Large particles have much smaller charge per atom. They can bypass the intended atomic-ion separation.',
    iic: 'The model has no particle-size distribution, grain charge or incomplete vaporization.',
    iid: 'The atomic-ion model uses positive integer charges. It has no dust charging, drag or surface deposition.',
    currentEvidence: ['No size, grain-surface, evaporation or dust state in C/D configurations'],
    nextRequirement:
      'A measured size and composition distribution, grain charging and evaporation, and a surface and collision model. A separate account must include bypass mass.',
  },
  {
    subsection: 'III F',
    title: 'Collisions',
    status: 'partial',
    mechanism:
      'Scattering mixes species, slows escape and exchanges energy and angular momentum. Double-well redistribution also needs scattering.',
    iic: 'The equilibrium uses common rotation and temperature. It does not calculate relaxation, frictional spreading or the drive torque.',
    iid: 'Rotating orbits include cold-neutral elastic scattering. The kinetic double-well adds local ion–ion Coulomb scattering. Convergence is not established.',
    currentEvidence: [
      'coulomb.ts: conservative pair map and independent SI rate tests',
      'doublewell-dynamics.ts: torque/local-regime diagnostics; spatial convergence unestablished',
    ],
    nextRequirement:
      'Joint spatial, particle, timestep and seed convergence, with separate finite-time kinetic benchmarks. Electron–ion and inelastic processes are also necessary where applicable.',
  },
  {
    subsection: 'III G',
    title: 'Electric fields and rotation',
    status: 'partial',
    mechanism:
      'Conductivity, sheaths and current paths can prevent the intended bulk electric field or rotation.',
    iic: 'The coupled magnetic Gaussian branch calculates radial Bz, Jθ and φ with an axis or wall magnetic boundary. Density and ion rotation are inputs. The electron-inertia ratio shows the neglected force scale.',
    iid: 'The quadratic or quartic bulk potential is an input. The model does not calculate it from electrode voltages and discharge currents.',
    currentEvidence: [
      'magnetic-centrifuge.ts: Ampère/force/quasineutral radial closure and no-regular-equilibrium boundary',
      'gaussian-centrifuge.ts: original imposed-B current/self-field/inertia diagnostics',
      'doublewell-orbits.ts: prescribed quartic laboratory E and uniform B',
    ],
    nextRequirement:
      'Specified field and current boundaries, a source circuit, electron response, and sheath and conductivity models. Comparisons must use measured bulk profiles.',
  },
  {
    subsection: 'III H',
    title: 'Plasma fluctuations',
    status: 'omitted',
    mechanism:
      'Electrostatic and magnetic fluctuations can mix radial populations or change escape during separation.',
    iic: 'The model does not calculate drift-wave or magnetohydrodynamic eigenmodes, evolving perturbations or turbulent transport.',
    iid: 'The static fields do not include unstable collective response. Numerical particle noise does not describe plasma turbulence.',
    currentEvidence: ['No evolving perturbation field or turbulence closure in the C/D paths'],
    nextRequirement:
      'A specified equilibrium and a validated instability and transport model, with measured spectra or a supported closure. The calculation must resolve relevant wavelengths.',
  },
  {
    subsection: 'III I',
    title: 'Atomic radiation',
    status: 'omitted',
    mechanism:
      'Line radiation depends on species. It can cool the plasma and increase the heating needed for high-mass mixtures.',
    iic: 'Temperatures remain inputs. Collisional-radiative cooling does not change the equilibrium.',
    iid: 'No radiation loss or electron-energy equation changes the orbit or collision evolution.',
    currentEvidence: [
      'No atomic level populations, line emission or radiation-energy ledger in C/D',
    ],
    nextRequirement:
      'Radiation rates for each species and charge state at the specified electron distribution. The model must specify opacity and close the heating and energy accounts.',
  },
  {
    subsection: 'III J',
    title: 'Plasma energy loss',
    status: 'diagnostic',
    mechanism:
      'Sheath losses and wall or electrode heat loads can exceed the heating or cooling capacity.',
    iic: 'The stationary profiles have no axial loss, wall thermal response or electrical power balance.',
    iid: 'Orbit impacts record ion kinetic energy. The kinetic double-well exports signed ion Hamiltonian flux. Neither includes complete plasma and wall heat transfer.',
    currentEvidence: [
      'physics.ts: ion impact kinetic energy and neutral-bath exchange',
      'doublewell-dynamics.ts: ion H and Pθ boundary flux',
    ],
    nextRequirement:
      'Electron and sheath energy fluxes, surface and secondary-emission models, biased-electrode work, and time-dependent heating and cooling. Wall areas must be specified.',
  },
  {
    subsection: 'III K',
    title: 'Ion throughput',
    status: 'diagnostic',
    mechanism:
      'Source limits, collisional confinement, extraction and heating limit usable mass flow and recovery.',
    iic: 'Cylindrical inventories and ideal radial cuts do not give flowing products.',
    iid: 'Finite-pulse destination counts and residence times do not give continuous-feed mass flow.',
    currentEvidence: [
      'centrifuge-diagnostics.ts: static inventory/cuts',
      'physics.ts and doublewell-dynamics.ts: finite initial populations and absorber destinations',
    ],
    nextRequirement:
      'A calibrated continuous source, physical particle weights, collector acceptance, and current, mass and energy accounts. Measurements must include steady or pulsed extraction.',
  },
];
