type Decision = {
  boundary: string;
  options: string;
  constraint: string;
  failure: string;
  evidence: string;
};
const decision = (
  boundary: string,
  options: string,
  constraint: string,
  failure: string,
  evidence: string,
): Decision => ({ boundary, options, constraint, failure, evidence });
const common: Record<string, Decision> = {
  vessel: decision(
    'Gas enters through the feed. Particles and heat reach the wall.',
    'Compare a larger vessel with a smaller vessel at the same pressure.',
    'A larger gas inventory also needs a larger vacuum boundary.',
    'A leak changes the pressure and collision rate.',
    'Obtain leak, pressure, wall-temperature, and structural-load measurements.',
  ),
  coils: decision(
    'Electrical input supplies a magnetic field. Resistive losses become heat.',
    'Compare a stronger field with a weaker field.',
    'Field benefit alone does not specify conductor current or cooling capacity.',
    'Excess winding temperature can damage insulation.',
    'Obtain a field map, conductor resistance, and cooling measurements.',
  ),
  source: decision(
    'Gas and electrical power enter. Charged and neutral particles leave.',
    'Compare higher ion production with lower source power.',
    'Ion fraction, molecular species, and heat load must meet the stated requirement.',
    'A changed source distribution can invalidate the assumed initial state.',
    'Measure species, energy distribution, ion current, and source heat.',
  ),
  electrodes: decision(
    'Current and potential act on charged gas. The surrounding structure must remain electrically isolated.',
    'Compare stronger drive with lower electrical loading.',
    'Required torque must remain inside current, voltage, and temperature limits.',
    'An arc or excessive electrode heat interrupts the drive.',
    'Measure current paths, voltage, electrode temperature, and breakdown behavior.',
  ),
  insulators: decision(
    'The insulator separates conductors while supporting the assembly.',
    'Compare larger electrical clearance with a more compact support.',
    'Electrical isolation and mechanical support must both remain adequate.',
    'Surface charging or breakdown can connect isolated conductors.',
    'Measure electrical withstand, surface condition, and mechanical loads.',
  ),
  collectors: decision(
    'Particles reach the collection plane. A selected fraction becomes the proposed product.',
    'Compare a narrow product cut with a wider cut.',
    'Purity and recovery must meet the requirement together.',
    'A high-purity cut can contain too little product.',
    'Measure product flow and composition. Inventory fractions alone do not establish extraction.',
  ),
  seals: decision(
    'The joint separates the vacuum from the environment.',
    'Compare a serviceable seal with a permanent joint.',
    'Leak rate, temperature, and chemical compatibility must meet the requirement.',
    'Permeation or seal damage changes the vacuum.',
    'Obtain leak and compatibility data at the required temperature.',
  ),
  fittings: decision(
    'The port connects a diagnostic or vacuum line to the vessel.',
    'Compare a larger port with a smaller opening.',
    'Measurement access competes with vacuum and structural requirements.',
    'A restricted inlet can limit effective pumping speed.',
    'Measure inlet conductance, leak rate, and instrument response.',
  ),
  supports: decision(
    'The support transfers weight, thermal expansion, and other loads to the mounting surface.',
    'Compare a rigid support with a compliant support.',
    'Alignment and permitted displacement must remain within specified limits.',
    'Thermal expansion can move the assembly or overload a joint.',
    'Obtain load cases, displacement measurements, and stress analysis.',
  ),
};
const fuel: Record<string, Decision> = {
  ...common,
  feed: decision(
    'Upstream gas crosses the inlet conductance into the chamber.',
    'Compare higher inlet conductance with a larger pump.',
    'Effective inlet speed depends on both conductance and pump speed.',
    'A narrow inlet can prevent a larger pump from increasing throughput.',
    'Measure pressure and flow at both sides of the inlet.',
  ),
  pump: decision(
    'The pump removes gas from the outer boundary.',
    'Compare larger pump speed with improved inlet conductance.',
    'Gas load and inlet conductance constrain effective speed.',
    'High rated pump speed cannot overcome an inlet bottleneck.',
    'Measure throughput and pressure. The pumping reference does not calculate rotor flow.',
  ),
  cooling: decision(
    'Heat crosses the wall and coolant boundary.',
    'Compare stronger cooling with reduced electrical drive.',
    'Heat removal must keep the wall within its stated temperature limit.',
    'Insufficient cooling raises wall and gas temperatures.',
    'Measure coolant flow, inlet temperature, heat transfer, and wall temperature.',
  ),
  liner: decision(
    'The liner receives gas heat and exchanges energy with its surroundings.',
    'Compare a hotter liner with greater heat removal.',
    'Vapor pressure, material temperature, and the thermal gradient constrain the choice.',
    'A large thermal gradient can damage the liner.',
    'Obtain temperature-dependent material data and spatial temperature measurements.',
  ),
  'light-outlet': common.collectors,
  'heavy-outlet': decision(
    'Outer gas passes toward the exhaust or next ideal stage.',
    'Compare greater recovery with a smaller outer-stream withdrawal.',
    'Both product composition and material balance must remain acceptable.',
    'Incorrect stream routing can reduce enrichment.',
    'Measure each stream flow and isotope fraction.',
  ),
  stages: decision(
    'Feed and returned streams connect adjacent ideal stages.',
    'Compare more stages with greater circulation.',
    'Purity benefit competes with recovery and internal flow requirements.',
    'An ideal routing result can exceed real separation or pumping capability.',
    'Measure stage separation, stream flows, and pressure losses.',
  ),
  profile: decision(
    'The display maps local isotope fraction against radius.',
    'Compare equilibrium composition with the finite-time result.',
    'The same time, species, temperature, and radius must define the comparison.',
    'A bright region can be mistaken for a high gas density.',
    'Compare fraction and density separately. Obtain an independent composition measurement.',
  ),
  motion: decision(
    'Weighted markers explain rotation. The transport solver supplies averaged quantities.',
    'Compare stronger drive with higher wall drag.',
    'Speed benefit must be checked against gas heat and the model regime.',
    'Marker motion can be mistaken for a resolved thermal trajectory.',
    'Examine ion and neutral speed histories, temperature, and angular-momentum balance.',
  ),
};
const fusion: Record<string, Decision> = {
  'rf-source': common.source,
  accelerator: decision(
    'Electrical input increases deuteron kinetic energy.',
    'Compare greater beam energy with increased current.',
    'Reaction probability, target heat, and electrical input must meet the requirement.',
    'An unsupported beam-optics or breakdown assumption can invalidate a hardware choice.',
    'Measure energy distribution, current, beam footprint, and electrical efficiency.',
  ),
  beam: decision(
    'Incident ions carry charge, energy, and particle flux to the target.',
    'Compare a wider footprint with a higher current density.',
    'Target temperature and integrated neutron output must meet the same operating-cycle requirements.',
    'A local hot spot can exceed the one-dimensional temperature estimate.',
    'Measure the beam profile and time-resolved target temperatures.',
  ),
  target: decision(
    'Deuterons enter the film. Heat and nuclear products leave. Target isotope loading changes.',
    'Compare continuous exposure with a lower duty fraction.',
    'Integrated neutrons, temperature, and remaining loading must meet stated limits together.',
    'Depletion or release can reduce output despite high initial reaction rate.',
    'Measure loading, stopping, diffusion, release, and regeneration over the complete cycle.',
  ),
  substrate: decision(
    'Heat crosses the target contact and backing into the cooling boundary.',
    'Compare better thermal contact with stronger backing cooling.',
    'Both contact resistance and coolant-side transfer can limit heat removal.',
    'A local contact defect can create an unmodeled hot spot.',
    'Measure contact resistance, coolant response, and spatial temperature.',
  ),
  beamline: common.vessel,
  support: common.supports,
  neutrons: decision(
    'Neutrons leave the reaction region and interact with surrounding material.',
    'Compare a thicker shield with a different material.',
    'Dose, access, mass, and streaming paths must meet the stated requirement.',
    'First-flight attenuation can miss scattered particles and openings.',
    'Use energy-dependent transport and independent dose measurements. Rays are illustrative.',
  ),
};
export function componentDecision(
  id: string,
  kind: 'separator' | 'fuel' | 'fusion',
): Decision | null {
  return (kind === 'fuel' ? fuel : kind === 'fusion' ? fusion : common)[id] ?? null;
}
/** These choices identify evidence needs. They are not hardware specifications. */
export function appendEngineeringDecision(
  host: HTMLElement,
  id: string,
  kind: 'separator' | 'fuel' | 'fusion',
) {
  host.querySelector('[data-engineering-decision]')?.remove();
  const record = componentDecision(id, kind);
  if (!record) return;
  const doc = host.ownerDocument,
    details = doc.createElement('details');
  details.dataset.engineeringDecision = id;
  const title = doc.createElement('summary');
  title.textContent = 'Engineering choice and evidence';
  details.append(title);
  for (const [name, key] of [
    ['Interfaces', 'boundary'],
    ['Options', 'options'],
    ['Constraint', 'constraint'],
    ['Failure', 'failure'],
    ['Required evidence', 'evidence'],
  ] as const) {
    const p = doc.createElement('p'),
      label = doc.createElement('strong'),
      reading = doc.createElement('span');
    label.textContent = `${name}: `;
    reading.textContent = record[key];
    p.append(label, reading);
    details.append(p);
  }
  const task = doc.createElement('p');
  task.textContent =
    'Choose one option for a stated requirement. Explain its benefit, active constraint, and necessary measurement.';
  details.append(task);
  host.append(details);
}
