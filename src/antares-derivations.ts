import katex from 'katex';
type Step = readonly [text: string, math: string];
type Derivation = {
  title: string;
  setting: string;
  steps: readonly Step[];
  interpretation: string;
  source: readonly [label: string, url: string];
};
const heat = ['LAMMPS: thermal conductivity', 'https://docs.lammps.org/Howto_kappa.html'] as const;
const engine = [
  'OpenStax: the Carnot cycle',
  'https://openstax.org/books/university-physics-volume-2/pages/4-5-the-carnot-cycle',
] as const;
const fields = [
  'CERN: how an accelerator works',
  'https://home.cern/science/accelerators/how-accelerator-works',
] as const;
const math = String.raw;
export const ANTARES_DERIVATIONS: Record<string, Derivation> = {
  'graduate-phonons': {
    title: 'From the potential curvature to crystal vibrations',
    setting:
      'Expand about a force-free reference lattice. Let u collect small atomic displacements, M contain atomic masses, and Φ denote the energy Hessian.',
    steps: [
      [
        'The linear term vanishes at equilibrium. Keep the quadratic term for harmonic motion.',
        math`U\approx U_0+\frac12\mathbf u^T\Phi\mathbf u,\quad\Phi_{ij}=\frac{\partial^2U}{\partial u_i\partial u_j}`,
      ],
      [
        'Differentiate the energy and apply Newton’s equation. Use mass-weighted displacement w.',
        math`M\ddot{\mathbf u}=-\Phi\mathbf u,\quad\mathbf w=M^{1/2}\mathbf u,\quad D=M^{-1/2}\Phi M^{-1/2}`,
      ],
      [
        'Insert an oscillatory solution. Periodicity permits a wave-vector representation D(q).',
        math`\mathbf w=\mathbf e e^{-i\omega t},\quad D(\mathbf q)\mathbf e=\omega^2\mathbf e,\quad\mathbf v_{\mathbf q s}=\nabla_{\mathbf q}\omega_{\mathbf q s}`,
      ],
    ],
    interpretation:
      'Eigenvalues give squared frequencies; eigenvectors give vibration patterns. Negative squared frequencies indicate a reference-state instability or numerical error. Harmonic curvature alone supplies no anharmonic scattering lifetime.',
    source: [
      'Phonopy: force constants and dynamical matrix',
      'https://phonopy.github.io/phonopy/formulation.html',
    ],
  },
  'graduate-bte': {
    title: 'Mode heat transport in the relaxation-time approximation',
    setting:
      'Assume a small, steady temperature gradient and well-defined phonon modes λ. Approximate collisions by relaxation toward local equilibrium over time τλ.',
    steps: [
      [
        'Linearize the steady Boltzmann equation around the local equilibrium occupation n⁰.',
        math`\mathbf v_\lambda\cdot\nabla T\frac{\partial n_\lambda^0}{\partial T}=-\frac{\delta n_\lambda}{\tau_\lambda}`,
      ],
      [
        'A mode carries energy ℏωλ at group velocity vλ. Sum its nonequilibrium contribution per volume.',
        math`\mathbf J=\frac1V\sum_\lambda\hbar\omega_\lambda\mathbf v_\lambda\delta n_\lambda`,
      ],
      [
        'Substitute the occupation change and compare with Fourier’s law. Cλ is mode heat capacity, in J/K.',
        math`\kappa_{\alpha\beta}=\frac1V\sum_\lambda C_\lambda v_{\lambda\alpha}v_{\lambda\beta}\tau_\lambda,\quad C_\lambda=\hbar\omega_\lambda\frac{\partial n_\lambda^0}{\partial T}`,
      ],
      [
        'An isotropic single-speed model uses the angular average vx² = v²/3 and mean free path ℓ = vτ.',
        math`\kappa\approx\frac13 C_Vv\ell`,
      ],
    ],
    interpretation:
      'CV is volumetric heat capacity. The relaxation-time approximation simplifies coupled collisions and can fail. This derivation explains size sensitivity; it does not extract lifetimes from the recorded MD data.',
    source: ['Li and colleagues: ShengBTE', 'https://doi.org/10.1016/j.cpc.2014.02.015'],
  },
  'graduate-continuity': {
    title: 'From energy conservation to heat diffusion',
    setting:
      'Use a stationary solid without internal heat generation. Assume local equilibrium and a scalar, constant conductivity.',
    steps: [
      [
        'Energy change in a fixed volume equals the negative outward heat flow.',
        math`\frac{d}{dt}\int_Vu\,dV=-\oint_{\partial V}\mathbf J\cdot\mathbf n\,dA`,
      ],
      [
        'Apply the divergence theorem. The volume is arbitrary, which gives the local balance.',
        math`\frac{\partial u}{\partial t}+\nabla\cdot\mathbf J=0`,
      ],
      [
        'Define volumetric heat capacity C and insert Fourier’s constitutive law.',
        math`C=\frac{\partial u}{\partial T},\quad\mathbf J=-\kappa\nabla T,\quad C\frac{\partial T}{\partial t}=\kappa\nabla^2T`,
      ],
    ],
    interpretation:
      'Conservation is a balance law. Fourier’s law adds a diffusive material assumption. Conservation alone cannot establish diffusion in a short simulation cell.',
    source: heat,
  },
  'graduate-green-kubo': {
    title: 'Equilibrium fluctuations and thermal conductivity',
    setting:
      'Use equilibrium at temperature T and volume V. Jx denotes the volume-averaged heat-flux density, in W/m². Assume a convergent correlation integral.',
    steps: [
      [
        'Define the equilibrium heat-flux autocorrelation. This is an average over stationary equilibrium histories.',
        math`C_{JJ}(t)=\langle J_x(0)J_x(t)\rangle_{\rm eq}`,
      ],
      [
        'Linear-response theory relates transport to the integrated equilibrium correlation. This physical theorem is an input, not a consequence of Fourier’s law alone.',
        math`\kappa_{xx}=\frac{V}{k_BT^2}\int_0^\infty C_{JJ}(t)\,dt`,
      ],
      [
        'Check the units. A total heat current Hx = VJx instead requires the prefactor 1/(VkBT²).',
        math`\frac{\mathrm{m^3}}{\mathrm{J\,K}}\frac{\mathrm{W^2}}{\mathrm{m^4}}\mathrm{s}=\frac{\mathrm W}{\mathrm{m\,K}}`,
      ],
    ],
    interpretation:
      'This states the linear-response relation and its conventions; it does not derive that theorem from microscopic dynamics. A stable integral and correct many-body heat current require separate tests.',
    source: ['LAMMPS: microscopic heat flux', 'https://docs.lammps.org/compute_heat_flux.html'],
  },
  'graduate-correlation': {
    title: 'Why correlated observations change the error of a mean',
    setting:
      'Use N equally spaced observations from a stationary scalar process. Let σ² be its variance and ρ(lag) its normalized autocorrelation.',
    steps: [
      [
        'Expand the variance of the sample mean into all pair covariances.',
        math`\operatorname{Var}(\bar X)=\frac{1}{N^2}\sum_{i,j}\operatorname{Cov}(X_i,X_j)`,
      ],
      [
        'Group pairs by lag. A lag l occurs N − l times in each direction.',
        math`\operatorname{Var}(\bar X)=\frac{\sigma^2}{N}\left[1+2\sum_{l=1}^{N-1}(1-l/N)\rho(l)\right]`,
      ],
      [
        'For a sufficiently long record with decaying correlations, define statistical inefficiency g and effective sample count.',
        math`g\approx1+2\sum_{l\geq1}\rho(l),\quad N_{\rm eff}\approx N/g,\quad\operatorname{SE}(\bar X)\approx\sigma/\sqrt{N_{\rm eff}}`,
      ],
    ],
    interpretation:
      'Estimating a long noisy correlation tail can make g unstable. Block averaging tests sensitivity to a correlation scale. Neither method repairs drift or model error.',
    source: ['Flyvbjerg and Petersen: correlated-data errors', 'https://doi.org/10.1063/1.457480'],
  },
  core: {
    title: 'Temperature difference across a slab',
    setting:
      'Consider steady, one-dimensional heat conduction through a slab of thickness L. Conductivity κ and heat flux q″ are constant. There is no internal heat generation in this slab.',
    steps: [
      [
        'Fourier’s law relates heat flux to the local temperature gradient. The minus sign gives heat flow from hot to cold.',
        math`q''=-\kappa\frac{dT}{dx}`,
      ],
      [
        'Integrate from the hot face at x = 0 to the cold face at x = L.',
        math`\int_{T_h}^{T_c}dT=-\frac{q''}{\kappa}\int_0^L dx`,
      ],
      [
        'Define the positive temperature drop as ΔT = Th − Tc and rearrange.',
        math`\Delta T=\frac{q''L}{\kappa}`,
      ],
    ],
    interpretation:
      'The units are (W/m²) × m ÷ [W/(m K)] = K. At fixed flux and thickness, halving conductivity doubles the drop. Internal fuel heating and layered spherical geometry need different boundary-value problems.',
    source: heat,
  },
  drums: {
    title: 'Neutron population over successive generations',
    setting:
      'Let Ng be the neutron population in generation g. Use a fixed multiplication factor k, with no feedback or time model.',
    steps: [
      ['Define k as the ratio between successive generations.', math`N_{g+1}=kN_g`],
      ['Apply the same rule repeatedly.', math`N_1=kN_0,\quad N_2=k^2N_0,\quad N_g=k^gN_0`],
      [
        'Divide by the initial population and use twenty generations for this plot.',
        math`\frac{N_{20}}{N_0}=k^{20}`,
      ],
    ],
    interpretation:
      'k and the population ratio are dimensionless. The recurrence explains growth and decay; it supplies neither a drum-angle relation nor elapsed time.',
    source: [
      'DOE: nuclear physics and reactor theory',
      'https://www.energy.gov/documents/doe-hdbk-1019-93vol2',
    ],
  },
  pipes: {
    title: 'Vapor flow from a phase-change energy balance',
    setting:
      'Let Q be the heat-transfer rate carried by evaporation. Use constant latent heat hfg and neglect sensible heat and other transfer paths.',
    steps: [
      [
        'Evaporating mass dm requires energy dE equal to mass times latent heat.',
        math`dE=h_{fg}\,dm`,
      ],
      [
        'Divide by elapsed time to obtain the transfer rate.',
        math`Q=\frac{dE}{dt}=h_{fg}\frac{dm}{dt}=h_{fg}\dot m`,
      ],
      ['Solve for the required mass flow.', math`\dot m=\frac{Q}{h_{fg}}`],
    ],
    interpretation:
      'W ÷ (J/kg) gives kg/s. The display multiplies by 10⁶ for mg/s. This is a required flow from an energy balance, not a capillary or boiling-limit prediction.',
    source: [
      'NASA: heat pipes',
      'https://www.nasa.gov/smallsat-institute/sst-soa/thermal-control/',
    ],
  },
  exchanger: {
    title: 'Equivalent thermal resistance',
    setting:
      'Represent the complete teaching element by a thermal resistance R. The same steady heat flow Q crosses each part of a series path.',
    steps: [
      [
        'Define resistance as temperature difference divided by heat flow.',
        math`R=\frac{\Delta T}{Q}`,
      ],
      [
        'For series elements, add the temperature differences at the common heat flow.',
        math`\Delta T=\sum_i\Delta T_i=Q\sum_i R_i`,
      ],
      [
        'Use the equivalent resistance to obtain the plotted drop.',
        math`R_{\rm total}=\sum_i R_i,\qquad\Delta T=QR_{\rm total}`,
      ],
    ],
    interpretation:
      'W × K/W gives K. For a uniform conducting slab, R = L/(κA). Convection and contact add other resistances; this plot does not calculate them from geometry.',
    source: heat,
  },
  cycle: {
    title: 'The reversible heat-engine bound',
    setting:
      'Consider a cyclic engine between reservoirs at absolute temperatures Th and Tc. Qh and Qc are positive heat amounts entering and leaving the engine per cycle.',
    steps: [
      [
        'The working substance returns to its initial state. Energy conservation therefore gives net work from the difference between the heat transfers.',
        math`W=Q_h-Q_c,\qquad\eta=\frac{W}{Q_h}=1-\frac{Q_c}{Q_h}`,
      ],
      [
        'For a reversible cycle, the total entropy change of the two reservoirs is zero.',
        math`-\frac{Q_h}{T_h}+\frac{Q_c}{T_c}=0\quad\Rightarrow\quad\frac{Q_c}{Q_h}=\frac{T_c}{T_h}`,
      ],
      [
        'Substitute this heat ratio into efficiency. Irreversibility produces entropy and lowers the attainable efficiency.',
        math`\eta\leq\eta_{\rm rev}=1-\frac{T_c}{T_h}`,
      ],
    ],
    interpretation:
      'Temperatures must use kelvin. With Tc = 300 K and Th = 900 K, the bound is 2/3. This result does not depend on nitrogen properties and is not a Brayton-cycle calculation.',
    source: engine,
  },
  power: {
    title: 'Electrical output and loss',
    setting:
      'Use electrical power entering and leaving the same equipment boundary over the same averaging interval.',
    steps: [
      [
        'Define efficiency as useful electrical output divided by electrical input.',
        math`\eta=\frac{P_{\rm out}}{P_{\rm in}}`,
      ],
      [
        'Rearrange and write the steady energy balance.',
        math`P_{\rm out}=\eta P_{\rm in},\qquad P_{\rm in}=P_{\rm out}+P_{\rm loss}`,
      ],
      [
        'The difference is the loss that must be accounted for outside useful output.',
        math`P_{\rm loss}=(1-\eta)P_{\rm in}`,
      ],
    ],
    interpretation:
      'Efficiency is a fraction. Divide the percentage slider by 100 before multiplying by the 1,000 W input. This boundary excludes the thermal cycle and other plant loads.',
    source: engine,
  },
  shield: {
    title: 'Exponential survival without a collision',
    setting:
      'Let I(s) count neutrons that have not collided after distance s. Use a constant macroscopic collision coefficient Σ, at one specified energy in a uniform material.',
    steps: [
      [
        'Over a short path ds, the collision probability is Σ ds. Remove only particles that have not already collided.',
        math`dI=-\Sigma I\,ds`,
      ],
      [
        'Separate variables and integrate from the incident population to depth s.',
        math`\int_{I_0}^{I(s)}\frac{dI}{I}=-\Sigma\int_0^s ds',\qquad\ln\frac{I(s)}{I_0}=-\Sigma s`,
      ],
      [
        'Define dimensionless thickness x = Σs = s/λ, where λ is mean free path.',
        math`\frac{I}{I_0}=e^{-x},\qquad\lambda=\frac{1}{\Sigma}`,
      ],
    ],
    interpretation:
      'This is the uncollided fraction, not total transmitted flux or dose. Scattered particles need a transport calculation.',
    source: [
      'DOE: nuclear physics and reactor theory',
      'https://www.energy.gov/documents/doe-hdbk-1019-93vol2',
    ],
  },
  electric: {
    title: 'Electric work and kinetic-energy gain',
    setting:
      'Use a constant charge q in an electrostatic field. Define ΔV = Ventry − Vexit, a potential drop. Neglect all other energy transfers.',
    steps: [
      [
        'Electric potential energy is charge times potential. Its change is the final value minus the initial value.',
        math`U=qV,\qquad\Delta U=q(V_{\rm exit}-V_{\rm entry})=-q\Delta V`,
      ],
      [
        'Conservation of mechanical energy transfers this decrease into kinetic energy.',
        math`\Delta K=-\Delta U=q\Delta V`,
      ],
      [
        'Divide by arbitrary reference scales to obtain the plotted response.',
        math`\frac{\Delta K}{q_0V_0}=\frac{q}{q_0}\frac{\Delta V}{V_0}`,
      ],
    ],
    interpretation:
      'Coulomb × volt gives joule. For q = 0 this charge-force model gives zero gain. The sign convention is a potential drop, not final potential minus initial potential.',
    source: fields,
  },
  vacuum: {
    title: 'Collision-free survival along a beam path',
    setting:
      'Let S(L) be the probability of no collision over distance L. Assume independent collisions and a constant mean free path λ.',
    steps: [
      [
        'The collision probability in a short segment dL is dL/λ. Apply it to the surviving population.',
        math`dS=-S\frac{dL}{\lambda}`,
      ],
      ['Integrate with the initial condition S(0) = 1.', math`\ln S=-\frac{L}{\lambda}`],
      ['Define optical depth τ and exponentiate.', math`\tau=\frac{L}{\lambda},\qquad S=e^{-\tau}`],
    ],
    interpretation:
      'Length divided by length is dimensionless. The graph varies optical depth directly. Gas pressure, cross section, and collision outcome remain unspecified.',
    source: fields,
  },
  magnetic: {
    title: 'Magnetic force without magnetic work',
    setting:
      'Use the electric-charge part of the Lorentz force. Hold speed at v₀ and take velocity perpendicular to the magnetic field.',
    steps: [
      [
        'The magnetic contribution to force is a cross product.',
        math`\mathbf F_B=q\mathbf v\times\mathbf B,\qquad |F_B|=|q|vB\sin\theta`,
      ],
      [
        'At a right angle, sin θ = 1. Normalize the force with the stated reference scales.',
        math`\frac{|F_B|}{q_0v_0B_0}=\frac{|q|}{q_0}\frac{B}{B_0}\quad(v=v_0)`,
      ],
      [
        'Power transferred by a force is its dot product with velocity. The perpendicular magnetic force gives zero.',
        math`\frac{dK}{dt}=\mathbf F_B\cdot\mathbf v=q(\mathbf v\times\mathbf B)\cdot\mathbf v=0`,
      ],
    ],
    interpretation:
      'The magnetic field can change direction without changing kinetic energy. The visible axis is illustrative and supplies no calculated trajectory or focusing solution.',
    source: fields,
  },
  transport: {
    title: 'Conductivity from reservoir energy and temperature',
    setting:
      'Use steady, symmetric transport through two periodic paths of cross-sectional area A. The reservoir traces in these records show transferred energy as positive magnitudes.',
    steps: [
      [
        'Fit the reservoir energy slopes. Average their magnitudes to estimate the transferred power.',
        math`P=\frac12\left(\left|\frac{dE_h}{dt}\right|+\left|\frac{dE_c}{dt}\right|\right)`,
      ],
      [
        'The periodic geometry gives two heat paths. With an equal split, divide total power by twice the cross-sectional area.',
        math`J=\frac{P}{2A}`,
      ],
      [
        'Fit the interior temperature gradient separately on each path. Apply the magnitude form of Fourier’s law.',
        math`\kappa_i=\frac{|J|}{|dT/dx|_i},\qquad\bar\kappa=\frac{\kappa_1+\kappa_2}{2}`,
      ],
    ],
    interpretation:
      'W/m² divided by K/m gives W/(m K). Averaging reservoir powers is meaningful only after checking their balance. The equal-path estimator does not repair failed stationarity, finite-size, or bath-sensitivity checks.',
    source: heat,
  },
  temperature: {
    title: 'Temperature from atomic kinetic energy',
    setting:
      'Use classical equipartition for f independent quadratic velocity degrees of freedom after removing any constrained or streaming motion.',
    steps: [
      [
        'Each independent quadratic degree of freedom contributes kB T/2 to the mean kinetic energy.',
        math`\langle E_{\rm kin}\rangle=\frac{f}{2}k_BT`,
      ],
      ['Solve for temperature.', math`T=\frac{2\langle E_{\rm kin}\rangle}{fk_B}`],
    ],
    interpretation:
      'The degree-of-freedom count depends on constraints and removed motion. A short recorded temperature series is a numerical diagnostic, not proof of equilibration or conductivity.',
    source: ['LAMMPS: temperature computation', 'https://docs.lammps.org/compute_temp.html'],
  },
  vacancy: {
    title: 'The energy cost of removing one atom',
    setting:
      'Compare matched perfect and defect cells with the same energy convention. The missing species is transferred to a chemical reservoir with chemical potential μ.',
    steps: [
      [
        'Write the initial and final total energies, including the atom transferred to the reservoir.',
        math`E_{\rm initial}=E_{\rm perfect}+E_{\rm reservoir},\qquad E_{\rm final}=E_{\rm defect}+E_{\rm reservoir}+\mu`,
      ],
      ['Subtract initial energy from final energy.', math`E_f=E_{\rm defect}-E_{\rm perfect}+\mu`],
    ],
    interpretation:
      'The chemical potential sets the energy reference for the removed atom. A classical-potential formation energy is not a DFT result, a vacancy concentration, or a conductivity prediction.',
    source: [
      'Erhart and Albe: SiC interatomic potential',
      'https://doi.org/10.1103/PhysRevB.71.035211',
    ],
  },
  thermal: {
    title: 'Connecting heat transport to a material limit',
    setting:
      'Use a steady slab of thickness L and area A carrying heat rate Q. Its cold face supplies an ideal engine at Th. The material limit Tlim is an assumed threshold.',
    steps: [
      [
        'Convert total heat rate to heat flux and apply the slab relation.',
        math`q''=\frac{Q}{A},\qquad\Delta T=\frac{QL}{\kappa A}`,
      ],
      [
        'The upstream material is hotter than the engine inlet. Subtract its temperature from the assumed limit to obtain margin.',
        math`T_m=T_h+\Delta T,\qquad M=T_{\rm lim}-T_m`,
      ],
      [
        'Bound useful work with the reservoir temperatures and account for rejected heat.',
        math`W_{\rm max}=Q\left(1-\frac{T_c}{T_h}\right),\qquad Q_{\rm reject,min}=Q-W_{\rm max}`,
      ],
    ],
    interpretation:
      'Here Q and W denote rates, in watts. Increasing Th raises the ideal work bound but lowers material margin at fixed Q and κ. The example uses assumed conductivity, not an automatically qualified MD property.',
    source: engine,
  },
};
const escape = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export function equationButton(id: string, text: string) {
  return `<button type="button" class="equation antares-equation" data-antares-derivation="${id}" aria-haspopup="dialog" title="Open derivation">${escape(text)}<span>Derivation ↗</span></button>`;
}
export function derivationMarkup(id: string) {
  const d = ANTARES_DERIVATIONS[id];
  return `<h2 id="antares-derivation-title">${d.title}</h2><p>${d.setting}</p><ol>${d.steps.map(([text, equation]) => `<li><p>${text}</p><div class="derivation-math" tabindex="0" role="region" aria-label="Derivation step">${katex.renderToString(equation, { displayMode: true, output: 'mathml', throwOnError: true, trust: false })}</div></li>`).join('')}</ol><p>${d.interpretation}</p><p class="derivation-source"><a href="${d.source[1]}" target="_blank" rel="noopener noreferrer">${d.source[0]}</a></p>`;
}
/** Delegation keeps equations connected when a slider or record replaces their text. */
export function mountAntaresDerivations(doc: Document) {
  const dialog = doc.createElement('dialog');
  dialog.className = 'antares-derivation';
  dialog.setAttribute('aria-labelledby', 'antares-derivation-title');
  dialog.innerHTML =
    '<button type="button" class="derivation-close" aria-label="Close derivation">Close ×</button><article></article>';
  doc.body.append(dialog);
  let source: HTMLButtonElement;
  doc.addEventListener('click', (event) => {
    const trigger = (event.target as Element).closest<HTMLButtonElement>(
      '[data-antares-derivation]',
    );
    if (!trigger) return;
    source = trigger;
    dialog.querySelector('article')!.innerHTML = derivationMarkup(
      trigger.dataset.antaresDerivation!,
    );
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  dialog.querySelector('button')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => source.focus({ preventScroll: true }));
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') event.stopPropagation();
  });
  return dialog;
}
