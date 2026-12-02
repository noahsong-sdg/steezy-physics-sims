/** Reduced teaching equations. No function predicts company hardware performance. */
export const COURSE_EDITION = 'marathon-2026-11-28-v1';
export const COURSE_KEY = 'mass-spinner.marathon-course';
export const evidence = {
  architecture: {
    title: 'Marathon: systems and interfaces',
    url: 'https://www.marathonfusion.com/',
    kind: 'Company statement',
    location: 'Ion Beam; Tritium Target; Blanket; Fuel Cycle',
    supports: 'Company-described system roles.',
    limit:
      'This page does not supply complete dimensions, input data, or independent performance measurements.',
  },
  beam: {
    title: 'Marathon: beam-driven fusion',
    url: 'https://www.marathonfusion.com/beam-driven-fusion/',
    kind: 'Company statement',
    location: 'Ion source; Accelerator; Fusion target',
    supports: 'Deuterium ions strike a cooled lithium-tritide target.',
    limit: 'The page does not validate our beam profile or thermal properties.',
  },
  fuel: {
    title: 'Marathon: fusion fuel cycle',
    url: 'https://www.marathonfusion.com/fusion-energy/',
    kind: 'Company statement',
    location: 'How the fuel cycle works',
    supports:
      'Lithium enrichment, blanket breeding, extraction, and fuel recycling have separate roles.',
    limit: 'Listed company milestones are not independent validation of this simulator.',
  },
  separation: {
    title: 'Zweben, Gueroult and Fisch: Plasma mass separation (2018)',
    url: 'https://w3.pppl.gov/~fisch/fischpapers/2018/Zweben_PMF_POP18.pdf',
    kind: 'Published physics tutorial',
    location: 'Section II C; Sections III and IV',
    supports: 'Rotating-plasma separation principles and practical limitations.',
    limit:
      'The review emphasizes broad mass separation. It is not a Marathon isotope-device measurement.',
  },
  blanket: {
    title: 'Rutkowski, Harter and Parisi: Scalable Chrysopoeia',
    url: 'https://www.marathonfusion.com/alchemy.pdf#page=11',
    kind: 'Company-authored simulation study',
    location: 'Sections 4.1, 4.1.1 and 4.1.2; Figures 4–6',
    supports: 'An example blanket study uses OpenMC transport and depletion.',
    limit:
      'A representative simulated blanket is not an operating plant or our beam-target geometry.',
  },
  endf: {
    title: 'NNDC: ENDF-102 data formats and procedures (2023)',
    url: 'https://www.nndc.bnl.gov/endfdocs/ENDF-102-2023.pdf#page=213',
    kind: 'Nuclear data format standard',
    location: 'Section 10.3.1',
    supports:
      'MF10 records final-state production cross sections. MF3 MT16 records the total (n,2n) cross section.',
    limit:
      'A data format does not establish the accuracy of an evaluation or complete activation coverage.',
  },
} as const;
export type SourceId = keyof typeof evidence;
export interface Lesson {
  id: string;
  title: string;
  goal: string;
  role: string;
  steps: string[];
  symbols: string;
  example: string;
  limit: string;
  prediction: { prompt: string; options: string[]; answer: number; why: string };
  calculation: { prompt: string; answer: number; unit: string; why: string };
  lab: { href: string; title: string; steps: string[] };
  sources: SourceId[];
}
export const lessons: Lesson[] = [
  {
    id: 'systems',
    title: '1. Separate the systems',
    goal: 'Trace fuel, neutron, heat, and product paths.',
    role: 'The centrifuge separates species. The beam target produces neutrons. A blanket can breed tritium. Recycling returns unburned fuel.',
    steps: [
      'Define burn fraction f as burned fuel divided by injected fuel.',
      'For burn rate B, injected rate is F = B/f.',
      'If all unburned fuel returns, recycle rate is F − B. Processing inventory is approximately M = Fτ.',
    ],
    symbols:
      'B and F: mass flow, g/s. f: dimensionless burn fraction. τ: processing time, s. M: held mass, g.',
    example: 'Assume B = 1 g/s, f = 0.05, and τ = 10 s. Then F = 20 g/s and M = 200 g.',
    limit:
      'This steady estimate excludes reserves, decay, losses, and time-dependent processing. Enrichment separates existing isotopes; breeding changes nuclei.',
    prediction: {
      prompt: 'At fixed burn rate and processing time, what happens when burn fraction halves?',
      options: [
        'Processing inventory doubles.',
        'Processing inventory halves.',
        'Processing inventory stays fixed.',
      ],
      answer: 0,
      why: 'F = B/f. Half the burn fraction requires twice the injected flow and approximate processing inventory.',
    },
    calculation: {
      prompt: 'Assume B = 0.2 g/s, f = 0.02, and τ = 30 s. Calculate M.',
      answer: 300,
      unit: 'g',
      why: 'F = 0.2/0.02 = 10 g/s. M = 10 × 30 = 300 g. This is an assumed exercise.',
    },
    lab: {
      href: '/start.html',
      title: 'Open the fusion and fuel tutorial',
      steps: [
        'Trace lithium enrichment to the blanket.',
        'Identify where tritium extraction and recycling occur.',
        'Explain why separation alone does not breed tritium.',
      ],
    },
    sources: ['architecture', 'fuel'],
  },
  {
    id: 'rotation',
    title: '2. Derive the separation bias',
    goal: 'Explain the rotation and temperature dependence without confusing bias with purity.',
    role: 'An ideal rotating mixture can develop a radial composition gradient. Real collection also needs transport and extraction.',
    steps: [
      'Assume rigid rotation, equal ion charge, and uniform temperature T. Radial force balance gives kBT d(ln nᵢ)/dr = mᵢΩ²r − q dφ/dr.',
      'Subtract the two species equations. Equal charge cancels the electric-potential term.',
      'Integrate from the axis: ln α = Δm Ω²r²/(2kBT), where α = (nheavy/nlight)r/(nheavy/nlight)0.',
    ],
    symbols:
      'nᵢ: number density. mᵢ: ion mass. q: charge. φ: electric potential. Ω: angular speed, rad/s. kB: Boltzmann constant. T: kelvin.',
    example:
      'If ln α = 0.1, twice Ω gives ln α = 0.4. Thus α changes from exp(0.1) to exp(0.4). Purity does not quadruple.',
    limit:
      'This derivation excludes unequal charge states, finite relaxation, nonuniform temperature, open flow, and instability. It does not predict Marathon output.',
    prediction: {
      prompt: 'At fixed temperature and radius, twice Ω gives what change?',
      options: ['Four times ln α.', 'Four times product purity.', 'Twice ln α.'],
      answer: 0,
      why: 'The exponent contains Ω². Converting a density ratio to a collected product fraction requires more information.',
    },
    calculation: {
      prompt:
        'An assumed equilibrium has ln α = 0.2. Double T at fixed Ω and r. Calculate the new ln α.',
      answer: 0.1,
      unit: 'dimensionless',
      why: 'The exponent is inversely proportional to T: 0.2/2 = 0.1.',
    },
    lab: {
      href: '/guide.html',
      title: 'Open rotation and separation',
      steps: [
        'Compare two rotation speeds at fixed temperature.',
        'Compare local fraction with cumulative inventory.',
        'Keep the model branch and composition boundary unchanged.',
      ],
    },
    sources: ['separation', 'fuel'],
  },
  {
    id: 'drive',
    title: '3. Explain the drive and its losses',
    goal: 'Separate magnetic guidance, applied torque, collision transfer, and resistive power.',
    role: 'The app uses an assumed drive model. It does not reconstruct Marathon’s private electrode geometry or complete discharge.',
    steps: [
      'A current density J across magnetic field B gives force density J × B. Radial current and axial field give a tangential force.',
      'Collisions transfer angular momentum between ions and neutral gas. Internal transfer gives opposite torques; it does not create total angular momentum.',
      'For fixed geometry, drive torque scales with IB. At fixed required torque, doubling B halves I. If resistance stays fixed, resistive power I²R falls by four.',
    ],
    symbols:
      'J: current density, A/m². B: magnetic field, T. I: current, A. R: electrical resistance, ohm. Torque changes angular momentum.',
    example:
      'A field can guide charged particles without supplying mechanical work. Magnetic force q(v × B) is perpendicular to velocity, so its instantaneous power is zero.',
    limit:
      'The fixed-resistance comparison excludes changing ionization, electrode losses, instabilities, and discharge voltage. Drive current is not beam current.',
    prediction: {
      prompt:
        'Can collisions alone create net angular momentum in an isolated ion-neutral mixture?',
      options: [
        'No. Internal transfers cancel in the total balance.',
        'Yes. Collisions create a new external torque.',
        'Yes. If the ions turn faster.',
      ],
      answer: 0,
      why: 'One population gains the angular momentum that the other loses. External drive and wall forces change the total.',
    },
    calculation: {
      prompt:
        'At fixed torque and resistance, double B. Initial resistive power is 80 W. Calculate the new resistive power.',
      answer: 20,
      unit: 'W',
      why: 'Current halves. I²R becomes one quarter of 80 W, or 20 W. This is a controlled model comparison.',
    },
    lab: {
      href: '/guide.html',
      title: 'Open rotation and separation',
      steps: [
        'Compare zero current with a driven case from rest.',
        'Compare ion and neutral speeds at the same time.',
        'Read the momentum and energy balances before interpreting the animation.',
      ],
    },
    sources: ['separation'],
  },
  {
    id: 'collection',
    title: '4. Connect separation to useful product',
    goal: 'Distinguish local composition, product purity, recovery, and throughput.',
    role: 'A useful separator must deliver a product stream. A radial inventory cut alone does not extract material.',
    steps: [
      'For cylindrical symmetry, species inventory inside cut radius c is Nᵢ(c) = ∫₀ᶜ 2πrL nᵢ(r) dr.',
      'Light purity is x = Nlight/(Nlight + Nheavy). Light recovery is R = Nlight(c)/Nlight(a).',
      'A finite-time diffusion scale is tD ≈ a²/D. This scale alone does not determine product throughput.',
    ],
    symbols:
      'L: cylinder length, m. a: vessel radius, m. c: cut radius, m. D: diffusivity, m²/s. Nᵢ: atom count.',
    example:
      'An assumed cut contains 30 light and 10 heavy units. Purity is 75%. If the vessel holds 60 light units, recovery is 50%.',
    limit:
      'The inventory model does not calculate collector flow or a complete cascade. A cascade connects multiple separation stages.',
    prediction: {
      prompt: 'A cut has 90% purity. Does this establish high recovery or high throughput?',
      options: [
        'No. Both need separate quantities.',
        'Yes. Purity determines both.',
        'Yes. If the image shows a collector.',
      ],
      answer: 0,
      why: 'Purity measures composition. Recovery measures retained feed. Throughput measures product or feed per unit time.',
    },
    calculation: {
      prompt: 'A cut contains 12 light and 8 heavy units. Calculate light purity as a percentage.',
      answer: 60,
      unit: '%',
      why: '100 × 12/(12 + 8) = 60%. These counts are an exercise, not extracted device output.',
    },
    lab: {
      href: '/guide.html#views',
      title: 'Open the controls and plot reference',
      steps: [
        'Compare two cuts at the same physical time.',
        'Record purity and recovery separately.',
        'Name the missing measurements needed to infer throughput.',
      ],
    },
    sources: ['separation', 'fuel'],
  },
  {
    id: 'beam',
    title: '5. Calculate beam power and reaction rate',
    goal: 'Connect current to particle rate, power, and a thin-target reaction estimate.',
    role: 'Marathon describes an ion source, an accelerator, and a cooled lithium-tritide target. These parts have different functions. A useful neutron source need not produce net electricity.',
    steps: [
      'For singly charged D+, incident particle rate is Ṅ = I/e. Electrical acceleration through V gives energy eV per ion.',
      'Multiply energy by rate: Pbeam = (I/e)(eV) = IV.',
      'For small reaction probability p, p ≈ NT σ and Yn ≈ (I/e)p. If ions slow, use p ≈ ∫nT(z)σ(E(z)) dz instead.',
    ],
    symbols:
      'I: charged current, A. e: elementary charge, C. V: accelerating voltage, V. NT: tritium column, m⁻². σ: reaction cross section, m². Yn: neutron rate, s⁻¹.',
    example:
      'An assumed 10 mA D+ beam at 100 kV carries 1,000 W. This is incident beam power, not net electric output.',
    limit:
      'Stopping changes reaction energy along depth. Neutral products, molecular ions, beam loss, and target depletion can change delivery and yield.',
    prediction: {
      prompt:
        'At fixed voltage, target state, and small reaction probability, double current. What doubles?',
      options: [
        'Incident power and approximate reaction rate.',
        'Energy per ion only.',
        'Net electric efficiency necessarily.',
      ],
      answer: 0,
      why: 'Both IV and (I/e)p are linear in I under these assumptions. Heating can invalidate a fixed target state.',
    },
    calculation: {
      prompt: 'A D+ beam has current 3 mA and voltage 200 kV. Calculate incident power.',
      answer: 600,
      unit: 'W',
      why: '0.003 A × 200,000 V = 600 W. The unit prefixes must be converted first.',
    },
    lab: {
      href: '/?level=2',
      title: 'Open the simulator',
      steps: [
        'Select Reactor.',
        'Compare incident beam power with fusion output.',
        'State which target assumptions must remain fixed for a current comparison.',
      ],
    },
    sources: ['beam'],
  },
  {
    id: 'heat',
    title: '6. Derive a thermal constraint',
    goal: 'Explain why footprint and thermal resistance matter even at the same total power.',
    role: 'The target must transfer deposited heat into a backing and coolant. A realistic render does not establish this heat path.',
    steps: [
      'For uniform deposited power over a disk, q″ = Pdep/(πr²).',
      'For steady one-dimensional conduction, Fourier’s law gives q″ = −κ dT/dz. Integrate across thickness L: ΔTsolid = q″L/κ.',
      'With contact resistance Rc and prescribed convection h, ΔT ≈ q″(L/κ + Rc + 1/h).',
    ],
    symbols:
      'q″: heat flux, W/m². κ: conductivity, W/(m K). Rc: area-specific contact resistance, m²K/W. h: convection coefficient, W/(m²K).',
    example:
      'At q″ = 100,000 W/m², L = 0.001 m, and κ = 100 W/(m K), the solid-only temperature rise is 1 K.',
    limit:
      'This steady slab excludes radial spreading, source depth, transient storage, boiling, changing properties, and failure. Recorded delivered-beam convergence remains open.',
    prediction: {
      prompt:
        'Keep deposited power fixed. Halve the uniform beam radius. What happens to heat flux?',
      options: ['It increases by four.', 'It increases by two.', 'It stays fixed.'],
      answer: 0,
      why: 'Area scales with r². Half the radius gives one quarter of the area.',
    },
    calculation: {
      prompt: 'Use q″ = 200,000 W/m², L = 0.002 m, and κ = 20 W/(m K). Calculate solid-only ΔT.',
      answer: 20,
      unit: 'K',
      why: 'ΔT = 200,000 × 0.002/20 = 20 K. Contact and coolant temperature rises are additional.',
    },
    lab: {
      href: '/?level=2',
      title: 'Open the simulator',
      steps: [
        'Select Reactor. Then select Target.',
        'Compare the live case with a recorded reference.',
        'Read the assumptions before comparing copper and steel.',
      ],
    },
    sources: ['beam'],
  },
  {
    id: 'neutrons',
    title: '7. Separate attenuation from transport',
    goal: 'Distinguish uncollided transmission from total response and breeding.',
    role: 'A blanket must manage leakage, absorption, multiplication, heat, and breeding. One attenuation curve cannot establish all these quantities.',
    steps: [
      'For a uniform one-speed material, uncollided intensity obeys dJ/dx = −ΣtJ.',
      'Integrate: J(x)/J(0) = exp(−Σtx). The dimensionless optical depth is τ = Σtx.',
      'A reaction rate instead needs the spectrum: R = ∫V∫E n(r)σ(E)φ(E,r) dE dV. Scattered neutrons can contribute.',
    ],
    symbols:
      'Σt: total macroscopic cross section, m⁻¹. φ: scalar neutron flux per energy. n: reacting atom density. σ: reaction cross section.',
    example:
      'At optical depth 1, uncollided transmission is about 0.368. Doubling thickness gives exp(−2), about 0.135.',
    limit:
      'This attenuation estimate excludes scattering buildup and geometry effects. The company blanket study uses a representative geometry, not our beam-target disk.',
    prediction: {
      prompt:
        'Does removing a neutron from the uncollided beam prove that it deposited all its energy locally?',
      options: [
        'No. Scattering can redirect it and transfer only part of its energy.',
        'Yes. Removal equals local heating.',
        'Yes. If transmission is small.',
      ],
      answer: 0,
      why: 'Collision, absorption, energy transfer, and leakage are different events. Full transport tracks these distinctions.',
    },
    calculation: {
      prompt:
        'At τ = ln(2), uncollided transmission is 0.5. Double thickness. Calculate the new transmission.',
      answer: 0.25,
      unit: 'fraction',
      why: 'exp(−2 ln 2) = (1/2)² = 0.25. This is not a dose or total-flux estimate.',
    },
    lab: {
      href: '/?level=2',
      title: 'Open the simulator',
      steps: [
        'Select Reactor.',
        'Compare the attenuation model with its recorded transport references.',
        'State why an H-1 reference cannot validate deep steel detectors.',
      ],
    },
    sources: ['blanket'],
  },
  {
    id: 'blanket',
    title: '8. Close a neutron and fuel budget',
    goal: 'Explain how breeding and transmutation compete for a finite neutron source.',
    role: 'Marathon’s blanket study examines mercury multiplication and gold production alongside tritium breeding. This is separate from the compact beam-target source.',
    steps: [
      'Define TBR as tritium atoms produced divided by tritium atoms burned. The reaction ⁶Li + n → ⁴He + T produces one tritium atom.',
      'A fast-neutron pathway is ¹⁹⁸Hg(n,2n)¹⁹⁷Hg. The mercury product can decay to ¹⁹⁷Au. The emitted neutrons can undergo further transport.',
      'For burn rate B, extracted tritium supply is approximately η × TBR × B. A steady fuel balance needs η × TBR ≥ 1, before reserves and other losses.',
    ],
    symbols:
      'TBR: tritium breeding ratio. η: extracted fraction of produced tritium. B: tritium burn rate, atoms/s. T: tritium nucleus in the reaction.',
    example:
      'If TBR = 1.2 and η = 0.8, available supply is 0.96 times burn. The simple balance still has a deficit.',
    limit:
      'This teaching balance excludes startup stocks, decay, extraction delay, availability, and parasitic losses. Multiplication does not guarantee sufficient breeding, useful gold, or net electricity.',
    prediction: {
      prompt:
        'A simulation gives TBR above one. Does this alone establish a self-sufficient operating fuel cycle?',
      options: [
        'No. Extraction, losses, delay, and reserve needs also matter.',
        'Yes. Every produced atom reaches the plasma immediately.',
        'Yes. Neutron multiplication establishes net electric power.',
      ],
      answer: 0,
      why: 'TBR counts production. The operating plant needs usable fuel at the required time, with enough margin for losses and reserves.',
    },
    calculation: {
      prompt:
        'Assume TBR = 1.1 and extraction fraction η = 0.9. Calculate extracted supply divided by burn.',
      answer: 0.99,
      unit: 'fraction',
      why: '1.1 × 0.9 = 0.99. This assumed system has a one-percent deficit before other losses.',
    },
    lab: {
      href: '/systems.html',
      title: 'Open the system overview',
      steps: [
        'Distinguish the beam source from the power-reactor reference.',
        'Read Sections 4.1 and 4.1.1 of the linked blanket study.',
        'List the geometry, isotope mixture, extraction, and operating assumptions needed to transfer its result.',
      ],
    },
    sources: ['blanket', 'fuel'],
  },
  {
    id: 'activation',
    title: '9. Follow material after shutdown',
    goal: 'Derive a single-product inventory and distinguish activity from deposited decay heat.',
    role: 'Nuclear reactions change material inventories. Some products remain radioactive after the beam stops.',
    steps: [
      'For constant production R and decay constant λ, dN/dt = R − λN. With N(0) = 0, N(t) = R[1 − exp(−λt)]/λ.',
      'After shutdown at t0, N(t0 + s) = N(t0)exp(−λs). Activity is A = λN.',
      'Half-life is t½ = ln(2)/λ. Emitted decay power is A times mean emitted energy. Deposited heat also needs radiation transport.',
    ],
    symbols:
      'N: product atom count. R: production, atoms/s. λ: decay constant, s⁻¹. A: activity, decays/s. s: time after shutdown.',
    example:
      'After two half-lives without further production, one quarter of a single product remains. Other products can have different half-lives.',
    limit:
      'Chains, isomers, branching, depletion, and escaping radiation require more calculations. Our activation completeness check remains open.',
    prediction: {
      prompt: 'The beam stops. Must radioactive decay heat immediately become zero?',
      options: [
        'No. Existing radioactive products can continue to decay.',
        'Yes. All production and decay stop together.',
        'Yes. If the target cools.',
      ],
      answer: 0,
      why: 'Source production can stop while the existing inventory decays. Temperature alone does not remove radioactive products.',
    },
    calculation: {
      prompt:
        'Activity starts at 80 Bq for one isolated product. After three half-lives, calculate activity.',
      answer: 10,
      unit: 'Bq',
      why: '80 × (1/2)³ = 10 Bq. One becquerel is one decay per second.',
    },
    lab: {
      href: '/tutorial-07.html#activation-data-closure',
      title: 'Check activation production data',
      steps: [
        'Compare original total and final-state production rates.',
        'Explain why normalization cannot establish which nuclear data are correct.',
        'Separate matching material composition from matching source and geometry.',
      ],
    },
    sources: ['blanket', 'endf'],
  },
  {
    id: 'evidence',
    title: '10. Decide what a result establishes',
    goal: 'Build an error budget and a test that could reject a claim.',
    role: 'A design decision needs a stated quantity, applicable data, numerical resolution, and a comparison that can fail.',
    steps: [
      'Define error sources separately: mesh, time step, source approximation, sampling, input data, and model discrepancy.',
      'For independent random estimates, variance adds. A factor four in independent histories reduces standard error by about two.',
      'Compare refinement differences with a limit declared before the run. A small energy residual alone does not establish convergence or experimental agreement.',
    ],
    symbols:
      'Standard error: estimated random uncertainty of a sampled mean. Model discrepancy: difference caused by an inadequate physical description.',
    example:
      'An earlier delivered copper spatial difference was 0.0558 K. An earlier steel time difference was 0.0624 K. Both exceeded the 0.05 K limit. Keep these historical failures separate from later refinement results.',
    limit:
      'A later numerical pass applies to its declared cases and comparison. It does not establish an operating limit or validate Marathon hardware. Small sampling errors do not cover missing physics or systematic input errors.',
    prediction: {
      prompt:
        'Energy conservation passes, but a relevant mesh check fails. Can the result establish component survival?',
      options: [
        'No. Numerical resolution and failure evidence are still required.',
        'Yes. Conservation proves accuracy.',
        'Yes. If the image looks realistic.',
      ],
      answer: 0,
      why: 'A conservative calculation can still resolve a temperature or stress field poorly. Survival also needs actual supports and material limits.',
    },
    calculation: {
      prompt:
        'For independent sampling, a standard error is 8%. Multiply histories by four. Estimate the new error.',
      answer: 4,
      unit: '%',
      why: 'Error scales approximately as 1/√N: 8/√4 = 4%. Rare unsampled paths can invalidate this estimate.',
    },
    lab: {
      href: '/qualification.html',
      title: 'Open experimental evidence and accuracy limits',
      steps: [
        'Select a measured observable.',
        'Match source, geometry, material, and detector response.',
        'Write a failure criterion before reading the calculated answer.',
      ],
    },
    sources: ['separation', 'blanket'],
  },
];
export const reviewPrompts = [
  {
    id: 'architecture',
    prompt:
      'Trace one lithium atom and one tritium atom through the proposed systems. Where do their nuclei change?',
    rubric:
      'Separate enrichment from breeding. Include blanket extraction, fuel injection, burn, and recycling. Name the interfaces that need measurements.',
  },
  {
    id: 'decision',
    prompt:
      'You lead a target design review. Can you select copper or steel from our current delivered-beam cases?',
    rubric:
      'Separate historical failed checks from later refinement results. State which cases meet each declared criterion. Require applicable source, material properties, coolant conditions, and supports. Separate stress from survival.',
  },
  {
    id: 'claim',
    prompt:
      'Choose one published Marathon claim. What evidence supports it, and what result could reject your interpretation?',
    rubric:
      'Cite a specific source section. Classify it as a statement, calculation, or measurement. Name assumptions, missing data, an observable, and a predeclared test limit.',
  },
];
export interface CourseState {
  edition: string;
  answers: Record<string, { choice?: number; value?: string }>;
  notes: Record<string, string>;
}
export function emptyState(): CourseState {
  return { edition: COURSE_EDITION, answers: {}, notes: {} };
}
export function restoreState(raw: string | null): { state: CourseState; message: string } {
  if (!raw) return { state: emptyState(), message: '' };
  try {
    const v: unknown = JSON.parse(raw);
    const record = (value: unknown): value is Record<string, unknown> =>
      typeof value === 'object' && value !== null;
    if (!record(v) || v.edition !== COURSE_EDITION) throw Error();
    const answers = record(v.answers) ? v.answers : {},
      notes = record(v.notes) ? v.notes : {};
    const state = emptyState();
    for (const lesson of lessons) {
      const a = answers[lesson.id];
      if (!a) continue;
      state.answers[lesson.id] = {};
      if (
        record(a) &&
        typeof a.choice === 'number' &&
        Number.isInteger(a.choice) &&
        a.choice >= 0 &&
        a.choice < lesson.prediction.options.length
      )
        state.answers[lesson.id].choice = a.choice;
      if (record(a) && typeof a.value === 'string' && a.value.length <= 80)
        state.answers[lesson.id].value = a.value;
    }
    for (const p of reviewPrompts) {
      const note = notes[p.id];
      if (typeof note === 'string') state.notes[p.id] = note.slice(0, 10000);
    }
    return { state, message: 'Saved answers restored. Checks use this course edition.' };
  } catch {
    return {
      state: emptyState(),
      message:
        'The saved course record is unreadable or from another edition. This edition starts with blank answers.',
    };
  }
}
export function calculationPass(lesson: Lesson, value: string | undefined) {
  if (!value?.trim()) return false;
  const n = Number(value);
  return (
    Number.isFinite(n) &&
    Math.abs(n - lesson.calculation.answer) <=
      Math.max(1e-9, Math.abs(lesson.calculation.answer) * 0.005)
  );
}
export function lessonPass(lesson: Lesson, state: CourseState) {
  const a = state.answers[lesson.id];
  return a?.choice === lesson.prediction.answer && calculationPass(lesson, a.value);
}

/** Keep each practice topic in its existing tutorial. */
export const tutorialPractice = [
  { path: '/start.html', ids: ['systems'] },
  { path: '/guide.html', ids: ['rotation', 'drive'] },
  { path: '/tutorial-03.html', ids: ['heat'] },
  { path: '/tutorial-04.html', ids: ['collection'] },
  { path: '/tutorial-05.html', ids: ['blanket'] },
  { path: '/tutorial-06.html', ids: ['evidence', 'review'] },
  { path: '/tutorial-07.html', ids: ['beam', 'neutrons', 'activation'] },
];
export function practiceDestination(id: string) {
  const topic = tutorialPractice.find((t) => t.ids.includes(id));
  return (topic ?? tutorialPractice[0]).path + '#practice-' + (topic ? id : 'systems');
}
