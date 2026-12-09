# Plasma modeling

A useful plasma model connects a decision to a measurable prediction. For Marathon, the central separator question is: **how much specified product can an electrically driven, partly ionized gas deliver, at what power and operating lifetime?** Rotation and radial enrichment are intermediate results. The product stream is the result that matters.

This page is a reading route and a modeling map. Follow the derivations in the existing [rotation tutorial](/guide.html), [heat tutorial](/tutorial-03.html), and [collection tutorial](/tutorial-04.html) alongside it. Source links and company context were checked on December 3, 2026. Tool choices below are engineering recommendations, not a performance benchmark or a claim about Marathon's internal software.

## Read before the interview

Read the first three items closely for a separator or plasma-modeling interview. Then choose the nuclear or fuel-cycle branch that matches the role. Separate company-authored research, independent background, patents, and announcements.

### 1. The closest model of the centrifuge

**Shujian Cao and Marco Acciarri, [A multifluid model of hydrogen isotope separation in a partially ionized plasma centrifuge](https://arxiv.org/abs/2611.37058), November 27, 2026.** Marathon-affiliated preprint; use the versioned [full text](https://arxiv.org/html/2611.37058v1).

Read the model assumptions, equations, experimental comparison, limitations, and verification supplement. It evolves an axisymmetric discharge and neutral gas, including temperatures and ionization. The authors report separation-factor discrepancies within 26% across five historical H/D discharge currents. Their stated gaps include a rarefied core, omitted ion-density advection, and molecular processes. This is a comparison with historical experiments, not a public performance map of Marathon's present hardware.

**Bring this question:** which additional observation would distinguish an incorrect heating closure from incorrect circulation or molecular chemistry? Reproducing a separation factor alone may leave several explanations open. The paper says supporting data are available on reasonable request; that is different from a public runnable release.

### 2. Why selective pumping matters

**J. F. Parisi, S. Meschini, A. Rutkowski and A. Diallo, [Tritium-Lean Fusion Power Plants with Asymmetric Deuterium-Tritium Transport and Pumping](https://arxiv.org/abs/2410.05238).** First posted in 2024; the arXiv record has a January 2025 revision. This is Marathon-connected research through coauthor Adam Rutkowski, rather than a separator hardware demonstration.

Trace the particle balances from the plasma core through exhaust and pumping. Ask which effective pumping-speed ratios a separator must actually deliver, and how these depend on gas composition and pressure. Distinguish an imposed asymmetric transport coefficient from an engineered component that produces it. **Bring this question:** what measured separator characteristic would change the plant-level conclusion most?

### 3. The independent fuel-cycle foundation

**D. G. Whyte, R. Delaporte-Mathurin, S. E. Ferry and S. Meschini, [Tritium burn efficiency in deuterium–tritium magnetic fusion](https://doi.org/10.1088/1741-4326/acf3fb), Nuclear Fusion 63, 126019 (2023).** Independent background, not a Marathon paper.

Derive why helium ash dilution and the relative effective pumping speeds of ash and unburned fuel connect burn efficiency to fusion performance. Keep per-pass burn fraction, whole-system tritium burn efficiency, and recycling residence time distinct. **Bring this question:** how can improved selective exhaust reduce fuel-cycle burden while preserving the required power density?

### 4. The nuclear-products branch

**A. Rutkowski, J. Harter and J. Parisi, [Scalable Chrysopoeia via (n, 2n) Reactions Driven by Deuterium-Tritium Fusion Neutrons](https://arxiv.org/abs/2507.13461), 2025.** Marathon-authored preprint. Read the neutron balance, breeding constraint, activation chain, and sensitivity to blanket composition. Its production estimates are neutronics results under modeled plant conditions; separate them from subsequent experimental announcements. Ask how uncertainties in cross sections, neutron spectrum, cooling, irradiation history, and product separation affect recoverable output.

**J. F. Parisi and A. Rutkowski, [Scalable Terbium-149 Production from Highly Enriched Gadolinium-150 Targets](https://arxiv.org/abs/2609.25554), September 2026.** Marathon-authored preprint. Read this for a nuclear-products role: it separates precursor production from final isotope production. The abstract explicitly identifies the proposed Gd-150(p,2n) cross section as awaiting experimental measurement. Ask which experiment would most reduce the production uncertainty before designing the supply chain.

### 5. Context and older experiments

- [Lehnert, The partially ionized plasma centrifuge (1973)](https://doi.org/10.1088/0031-8949/7/3/002): the physical premise behind driving neutrals through charged particles.
- [Wijnakker, Granneman and Kistemaker, A study of a weakly ionized rotating plasma (1979)](https://doi.org/10.1515/zna-1979-0602): a historical model and the assumptions to inspect when comparing electrical drive with rotation. This is background, not Marathon research.
- [Korobtsev et al., Experimental study of element separation mechanisms in a rotating plasma (1984)](https://www.osti.gov/biblio/6791491): the experimental lineage for the recent H/D model. Read the measurement operator and geometry before transferring a result to lithium.
- [Partial ionization plasma centrifuge for fusion power, WO2026064411A1](https://patents.google.com/patent/WO2026064411A1/en): a Marathon patent publication. Use it to understand proposed architecture and terminology; a patent's embodiments are not independent evidence of achieved performance.
- [Plasma Arc Centrifuge for Low Capital Cost Water Plasmolysis](https://www.ispc-conference.org/files/boa/paper/306.pdf): a Marathon conference abstract. Useful early context for chemistry coupled to rotation; it is not a complete device-validation paper.
- [Parisi, Diallo and Schwartz, low-tritium spin-polarized fuel (2024)](https://arxiv.org/abs/2406.05970): optional background for the spin-polarization branch. Keep its assumptions about polarized fuel separate from demonstrated preservation of polarization through a real fuel cycle.

Finally, read Marathon's current [fuel-cycle](https://www.marathonfusion.com/fusion-energy/) and [beam-driven fusion](https://www.marathonfusion.com/beam-driven-fusion/) descriptions. They place the centrifuge and the deuterium-beam/lithium-tritide target in different systems. Company descriptions establish intended architecture; use measured data for quantitative validation. For a short interview preparation window, spend most of it on items 1–3 and a one-page diagram connecting their balances.

## Start with the physical question

For a centrifuge, connect supply voltage and current to current distribution, torque, ion rotation, neutral rotation, gas heating, isotope transport, and finally extraction. Each arrow requires an equation, a closure, or a measurement. A **closure** supplies information lost when a detailed distribution is replaced by a few variables: viscosity, heat flux, collision rates, or the electron energy distribution, for example.

For a beam target, the chain differs: source species and beam emittance → acceleration and beam loss → stopping and reaction yield → deposited heat → cooling and material response. A beautiful discharge simulation cannot supply a missing target alloy, contact resistance, or measured beam footprint.

Define the outputs before choosing a solver. For the separator, use delivered isotope fraction, recovery, molar throughput, electrical energy per product mole, and wall/electrode load. For a target, use neutron yield, spectrum and angular distribution, heat deposited by region, peak temperatures, stress/failure margins, and time-dependent degradation. Specify the averaging time, measurement location, and uncertainty for each.

## Choose a model from the regime

Use **local** gradients and species-specific collision processes. The vessel radius can be the wrong length scale near a sheath, hot core, inlet, or sharp composition front.

| Diagnostic | What to compare | Consequence for model choice |
| --- | --- | --- |
| Knudsen number, Kn = mean free path / gradient length | Neutral and charged-particle mean free paths separately | Small Kn supports a continuum closure; a rarefied region can require slip/jump corrections or kinetic treatment. There is no universal switch threshold for every output. |
| Hall parameter, h_s = cyclotron frequency / momentum-transfer collision frequency | Electrons and ions separately; include neutral collisions in a weakly ionized gas | Magnetized electrons and weakly magnetized ions require different transport responses. A scalar conductivity can lose current direction as well as magnitude. |
| Debye length / gradient length | Charge-separation scale versus the bulk scale | A quasineutral bulk model can be efficient while electrode sheaths still need boundary laws or local kinetic calculations. |
| Ionization fraction and reaction times | Ionization, recombination, dissociation, charge exchange, residence and rotation times | A small charged fraction can supply substantial neutral torque. A small population is not a small dynamical effect. |
| Energy-relaxation length / gradient length | Electron energy transport and heavy-particle equilibration | A local rate table or Maxwellian electron distribution needs justification. Electron, ion and neutral temperatures can differ. |
| Mach, Reynolds, magnetic Reynolds and diffusion/residence ratios | Compressibility, viscous transport, field induction, time available for separation | These select retained terms. A diffusion time shorter than a run is different from one shorter than the extracted stream's residence time. |

[PlasmaPy's formulary](https://docs.plasmapy.org/en/stable/formulary/index.html) is useful for independently checking scales and units. Its Coulomb-collision formulas do not replace electron-neutral or charge-exchange data. Treat regime estimates as part of the calculation, not a label attached to an entire machine.

### A model hierarchy, not a fidelity score

| Formulation | What it resolves | What its reduction removes |
| --- | --- | --- |
| Global/0D balance | Volume-integrated populations, power and residence times | Spatial gradients and actual electrode/outlet structure. Start here to test whether an operating point is plausible. |
| 1D radial transport | Radial species/temperature profiles and separation times | Axial circulation, end-wall layers and spatial extraction paths. |
| 2D axisymmetric multifluid | Radial–axial structure with distinct species velocities/energies as required | Azimuthal modes; unresolved distribution functions still need closures. This is the natural full-device reference step for our separator study. |
| 3D fluid or magnetohydrodynamic model | Non-axisymmetric flow and field dynamics within the retained fluid equations | Kinetic departures. A basic single-fluid MHD model merges velocities and cannot directly resolve ion–neutral slip or isotope transport without added equations. |
| Kinetic PIC/MCC or continuum kinetic | Particle trajectories or a distribution over position and velocity, coupled to fields and collisions | Physics excluded by the collision, geometry, boundary or field model. PIC uses weighted simulation particles and a field mesh; visible tracer dots are not evidence of a PIC field solve. |
| Hybrid/local kinetic treatment | A kinetic region or species coupled to a cheaper bulk model | Unresolved interface physics unless flux, momentum and energy transfer are matched. Check domain/interface convergence too. |

A gyrokinetic model averages rapid gyromotion under a small-gyroradius, low-frequency ordering; it can be excellent for a suitable magnetized turbulence problem and inappropriate for an unmagnetized species or an electrode sheath. Moving down this table is not automatically an improvement. A resolved mechanism earns its cost when it changes a prediction or its uncertainty.

## The equations that must connect

### Species and reactions

Start from particle conservation for each retained species. Here n is number density, u is a chosen mixture reference velocity, Γ is the species flux relative to that velocity, and S is net production per volume and time:

```math-static
\frac{\partial n_s}{\partial t}+\nabla\cdot(n_s\mathbf u+\boldsymbol\Gamma_s)=S_s.
```

The species mean velocity is u_s = u + Γ_s/n_s; do not add this diffusion twice. Reaction sources must conserve isotope nuclei and charge when summed with their stoichiometric weights. Hydrogen requires a justified treatment of atoms, molecules, molecular ions and wall recombination; lithium requires its own atomic and surface data. Changing only the particle mass does not transfer an H/D benchmark to lithium.

### Momentum and current

Use conservative momentum when reactions create or remove species. The balance for species s includes inertia, pressure, electromagnetic force, viscous stress and collisional/reactive transfer:

```math-static
\frac{\partial(m_sn_s\mathbf u_s)}{\partial t}+\nabla\cdot(m_sn_s\mathbf u_s\mathbf u_s)=-\nabla p_s+q_sn_s(\mathbf E+\mathbf u_s\times\mathbf B)+\nabla\cdot\boldsymbol\Pi_s+\sum_t\mathbf R_{st}+\mathbf M_s.
```

Here Π is the viscous stress, R is nonreactive collisional momentum transfer per volume and time, and M is reaction momentum transfer. Account for each process once and conserve total momentum across all retained reaction partners. In acceleration form the reaction term includes M_s − m_s S_s u_s; dropping it while retaining species production is inconsistent. Charge exchange transfers momentum even when it barely changes the total ion count. Summing charged-species equations gives the electromagnetic force density and exposes the current-closure assumptions. An ambipolar electric field can constrain species transport to maintain near-neutrality; independent charged-particle diffusion is generally inconsistent with that constraint.

For an ideal prescribed-current annulus with inward radial current, positive axial field, active length L, and inner/outer radii a and R:

```math-static
J_r=-\frac{I}{2\pi rL},\qquad f_\theta=-J_rB_z,\qquad \tau_z=\frac{IB_z}{2}(R^2-a^2).
```

Integrating torque gives an excellent verification case. It does not determine electrode attachment, discharge voltage, or the actual two-dimensional current path. In a spatial discharge calculation, solve current continuity with conductivity/mobility tensors, boundary conditions, and an external circuit consistent with whether voltage or current is controlled.

### Energy without double counting

Electrical work in the laboratory frame and electromagnetic energy transfer in the moving-fluid frame are different terms:

```math-static
\mathbf J\cdot\mathbf E=\mathbf J\cdot(\mathbf E+\mathbf u\times\mathbf B)+\mathbf u\cdot(\mathbf J\times\mathbf B).
```

This identity separates bulk mechanical work from the remaining electromagnetic energy transfer for a chosen fluid velocity. The first term on the right is not automatically a single positive scalar Joule-heating law in every multifluid closure: electron-pressure work and interspecies exchange must be treated consistently. Distinguish supply power, plasma-port power, electrode/sheath power and coil power. Adding J·E as heat and then adding the same magnetic mechanical work again creates energy.

Carry electron, ion and neutral energy where their equilibration times require it. Include inelastic reaction energy, elastic exchange, slip dissipation, conduction, radiation, wall heat and advected enthalpy. A lower gas temperature may improve centrifugal enrichment while changing ionization, current and cooling requirements.

### From radial enrichment to a delivered product

For an ideal isothermal, rigidly rotating, neutral binary gas at equilibrium, the radial isotope-ratio change obeys:

```math-static
\ln\!\frac{(n_h/n_l)(r_2)}{(n_h/n_l)(r_1)}=\frac{(m_h-m_l)\Omega^2(r_2^2-r_1^2)}{2k_BT}.
```

This is a limiting case to derive and recover numerically. Nonuniform temperature, circulation, finite residence time, ion coupling and extraction can change the result. Integrate the actual outlet fluxes instead of reading a product purity from the axis:

```math-static
\dot N_{s,p}=\int_{A_p}(n_s\mathbf u+\boldsymbol\Gamma_s)\cdot d\mathbf A,
\qquad x_p=\frac{\dot N_{l,p}}{\dot N_{l,p}+\dot N_{h,p}},
\qquad \mathcal R_l=\frac{\dot N_{l,p}}{\dot N_{l,f}}.
```

Use total light-isotope nuclei for molecular mixtures, not just light atoms. A cumulative batch recovery uses integrated inventories rather than instantaneous flow ratios. At zero product flow, report purity as undefined. Derive the companion waste-stream and accumulation balances before interpreting recovery above unity as separation.

## Tools and where they fit

There is no universal state-of-the-art plasma solver. Choose a formulation for the unresolved mechanism, then test its implementation and closures. These are representative established tools, not a ranked list.

| Tool or family | Useful work | Boundary of the result |
| --- | --- | --- |
| [LXCat](https://master.lxcat.net/home/index.php) + [BOLSIG+](https://www.bolsig.laplace.univ-tlse.fr/) | Obtain electron transport and reaction coefficients from specified collision data and an electron Boltzmann calculation. | Cross-section sets and distribution approximations matter. BOLSIG+'s usual homogeneous, two-term treatment is a closure calculation, not an electrode-resolved centrifuge simulation. Preserve dataset citations and download dates. |
| [COMSOL Plasma Module](https://doc.comsol.com/6.4/doc/com.comsol.help.plasma/plasma_ug_drift_diffusion.07.02.html) | Commercial drift-diffusion/electron-energy modeling and coupling to fields, gas flow and heat transfer. Useful for geometry and boundary-condition studies. | Local-field and local-energy approximations have different assumptions. Selecting an interface does not validate chemistry, tensor transport or wall coefficients. |
| [OpenFOAM](https://openfoam.org/) and a purpose-built multifluid implementation | Neutral circulation, compressible flow, heat transfer and independent fluid subproblem checks. | A standard CFD case does not supply plasma conductivity, reaction kinetics, sheaths or isotope diffusion. Custom plasma coupling is a substantial part of the work. |
| [WarpX](https://warpx.readthedocs.io/en/latest/theory/multiphysics/collisions.html) | Particle-in-cell fields and kinetic particles; collision models include kinetic–kinetic and background-gas processes. Useful for selected discharge or sheath studies. | A fixed-background MCC calculation does not evolve neutral spin-up. Resolve numerical particle noise, cell size, timestep and the chosen collision model. Its [capacitive-discharge benchmark](https://warpx.readthedocs.io/en/26.11/usage/examples/capacitive_discharge/README.html) is an entry test, not centrifuge validation. |
| [PICLas DSMC](https://piclas.readthedocs.io/en/latest/userguide/features-and-models/DSMC.html) | Rarefied neutral transport, collisions, internal-energy exchange and reactive flows; relevant when continuum neutral closures fail. | Collision and surface models remain inputs. Couple it conservatively to the plasma; neutral DSMC alone cannot determine discharge current. |
| [BOUT++](https://boutproject.github.io/) | A framework for reduced fluid plasma equations, geometry and time integration; useful for targeted transport/instability models. | An available fluid framework is not a ready-made centrifuge model. Derive the appropriate equations and boundary conditions first. |
| [Gkeyll](https://gkeyll.readthedocs.io/en/latest/) | Continuum kinetic and fluid methods for problems where distribution functions or phase-space dynamics matter. | Position–velocity resolution is expensive. A chosen gyrokinetic reduction requires ordering assumptions that must hold in the region being studied. |
| [PlasmaPy](https://docs.plasmapy.org/en/stable/formulary/index.html) | Units, particles, characteristic scales and independent formula checks. | It is a scientific toolkit, not a turnkey full-device discharge solver. Python is useful here even when production kernels use compiled languages. |

For this project, the best next external comparison is a reproducible, axisymmetric multifluid separator case with matching electrical and thermal boundaries. Use a small kinetic or rarefied-gas calculation to challenge a specific closure. A full-volume particle-in-cell rewrite should follow a demonstrated need, not precede the balances.

The [beam-target tutorial](/tutorial-07.html) needs another tool family: particle stopping, neutron/photon transport, depletion/activation, thermal flow and mechanics. OpenMC/SALAMANDER-type neutron/photon transport addresses the nuclear field and deposition. Incident deuteron stopping and fusion-source generation need a separate charged-particle/reaction model; thermal flow and mechanics need their own equations and material data. None replaces a discharge model. Avoid describing either stack as a complete fusion power-plant simulator.

## Why more detail can still be wrong

### Scale separation costs time and memory

A conventional explicit electrostatic PIC calculation often needs spatial resolution on the Debye scale and timesteps small relative to the electron plasma period, with sufficient particles for the diagnostic being estimated. For illustration, at electron density 10¹⁸ m⁻³ and electron temperature 3 eV, the Debye length is about 13 μm and the inverse electron plasma angular frequency is about 18 ps. A uniform 0.1 m cube with one cell per Debye length already has roughly 5 × 10¹¹ cells; one millisecond contains about 6 × 10⁷ inverse-frequency intervals. Stricter resolution can cost more.

These numbers explain why a brute-force full-device electron calculation is a poor default. Implicit methods, quasineutral/hybrid formulations, adaptive meshes and local kinetic domains can change the cost. Each changes what is resolved and what must be supplied as a closure. A six-dimensional continuum distribution also grows rapidly: 100 points on each of three position and three velocity coordinates require 10¹² values, or 8 TB for one double-precision scalar before auxiliary arrays.

### Missing inputs create ambiguity

Wall accommodation, secondary emission, cathode temperature, surface condition, impurity fraction and inflow composition can change a result as much as mesh refinement. An exact numerical solution with an unknown wall law is still conditional. Sparse voltage or enrichment measurements can leave temperature, transport and current-attachment parameters mutually compensating.

### Symmetry removes mechanisms

Axisymmetry permits radial–axial circulation but excludes azimuthal structures. A steady calculation excludes startup and transient attachment. A rigid-rotation closure excludes shear-driven mixing. A fluid energy equation replaces part of a velocity distribution. These are useful reductions when their excluded physics cannot change the decision; test that claim with stability analysis, measured fluctuations or a targeted richer model.

### Numerical agreement is only one gate

Conservation, analytic limits, mesh/time convergence and independent-code agreement establish numerical credibility for a stated model. Experimental validation additionally needs a matched observable and uncertainty budget. Reusing fitted voltage to score the same voltage is calibration. A more detailed solver does not remove that circularity.

## What this project should cover

The following is a recommended scope, not a statement that all items are implemented. A graduate project earns depth by deriving, reproducing, criticizing and testing a connected model; the number of simulated particles is not a qualification level.

| Priority | Work and learning outcome | Evidence required before claiming the gap is closed |
| --- | --- | --- |
| 1 · Deliverable separator study | Connect current/voltage, torque, separate species momenta, energy loss, outlet purity, recovery, throughput and power in one operating window. | Closed particle, charge, momentum and energy ledgers; defined outlet measurement; a sensitivity analysis showing which assumptions control a design conclusion. |
| 2 · Published device reproduction | Reproduce a historical H/D case and compare the recent multifluid paper's assumptions with our reduced model. | Documented input provenance and sampling operator; convergence of the actual scored outputs; public data access or an explicit reproducibility limit; observations withheld from tuning where possible. |
| 3 · Electron and molecular closure | Explain how the electron distribution controls conductivity and reaction rates; include the dominant molecular/surface pathways where needed. | Rate-data provenance and range checks; reaction and energy conservation; sensitivity to competing defensible datasets or closures. |
| 4 · Radial–axial discharge and neutral flow | Resolve current paths, non-rigid rotation, end losses and extraction-driven circulation when they affect performance. | Numerical reference cases and grid/time studies for integrated voltage, heat and delivered composition; a physical electrical boundary model. |
| 5 · Local kinetic and stability challenge | Test a rarefied-core, sheath or mixing closure in the region most influential to the study. | An observable difference larger than numerical noise, with a quantified effect on the separator conclusion. A visually richer animation is not this test. |
| 6 · Two-backing target study | Connect the delivered beam and target composition to reaction yield, charged-particle plus nuclear heating, cooling and operating limits for each backing. | Matched geometry/source/materials, transport and thermal convergence, energy accounting and sensitivity to contact/coolant/material inputs. Trace the neutron source and charge-state/neutral fractions. |

Keep an interactive reduced model in the browser. Run expensive reference cases offline and retain their inputs, result summaries, convergence evidence and provenance. Use Rust where profiling justifies it, and established solvers where they save scientific implementation work. The language choice does not repair an incorrect closure or an unidentified experiment.

## Investigations and assessment

### Run kinetic investigations in Rust

The native `scientific/rust-kinetic` suite now has two complementary study paths. The periodic PIC–DSMC cases include prescribed uniform electric and magnetic fields, a Boris velocity update, self-consistent electrostatic fields, and separate external work and impulse ledgers. The finite neutral-gas cases follow three-dimensional trajectories through an open cylinder, with local collision cells, rotating diffuse walls, feed, backflow, and product/waste apertures.

These answer different questions. The cylinder's mechanical wall supplies rotation; it is a rarefied transport experiment. The magnetized slab tests charged-particle dynamics and neutral momentum transfer. They are not yet a single electrode-driven, finite-geometry plasma separator.

From the repository root, run:

```sh
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- study runs/kinetic-study
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- summarize runs/kinetic-study
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- vessel-study runs/vessel-study
```

Use a new output directory for each campaign. The periodic campaign varies timestep, grid and particle count at fixed duration across five cases and three seeds. The cylinder campaign varies rotation and the same three numerical directions. Particle refinement changes arrival count and particle weight together to preserve physical incoming number flux.

**Predict before running:** can a nonrotating vessel appear to enrich the lighter species during startup because it arrives sooner? Compare cumulative product purity with the purity calculated from differences in outlet counts over a late time window. Close the inventory balance over that same window before interpreting recovery or claiming steady operation.

For the rotating wall, distinguish mechanical work from heat transferred into the gas:

```math-static
\Delta W_{\rm wall}=\Omega\Delta L_z,\qquad \Delta Q_{\rm wall}=\Delta E_{\rm wall}-\Omega\Delta L_z.
```

Check these against the exported ledger. Finite collision cells can introduce axial angular-momentum error even when collisions conserve energy and linear momentum. The runner records that error separately from wall torque; refine the cells and examine both the delivered output and this defect. A perfectly closed bookkeeping ledger does not prove that the defect is small.

The retained cylinder reference campaign still accumulates material at time 20. Its three-seed intervals do not establish a purity benefit from increased rotation, while product throughput falls. Treat that as a question about residence time, feed bypass and extraction, rather than evidence that rotation cannot separate isotopes. The remaining collision-cell error and sparse fine-grid populations also limit the conclusion. Reproduce the study and propose the next operating or geometry change that would distinguish these explanations.

In prescribed fields, compare particle-plus-field energy after subtracting external electrical work, and momentum after subtracting external impulse. Changes caused by a power source or imposed magnetic field are physical transfers, not conservation failures. In both studies, identify a measured quantity that the present idealized boundaries or constant collision cross sections cannot yet predict reliably.

Complete these as short technical reports. State a prediction first, derive it, perform a calculation, compare with evidence, and explain what would change your conclusion.

1. **Derive the ideal bound.** Starting from radial pressure balance for each neutral isotope, derive the equilibrium ratio above. Predict the effect of doubling rotation at fixed temperature, then of doubling temperature at fixed rotation. Use [equilibrium composition](/equilibrium.html) to check the limiting case. Explain why this does not predict extraction throughput.
2. **Audit a watt.** Given supply voltage, plasma-port voltage and current, partition power between supply/circuit losses, electrodes, bulk motion and thermal channels. Verify the J·E identity and explain why ion–neutral drag can both spin up the gas and dissipate energy. Use [heat and energy](/tutorial-03.html); label terms supplied by assumptions rather than measurements.
3. **Design an outlet.** Choose a product boundary, flow and feed composition. Compute purity and recovery from fluxes and close the waste/accumulation balance. Vary residence time and radial diffusivity together. Identify whether one measurement of purity can identify both parameters. Compare with [collection](/tutorial-04.html).
4. **Read a validation figure critically.** For the Cao–Acciarri comparison, identify the measured species, sample locations, time window, reported uncertainty and model approximations. Distinguish the plotted temporal variation from a statistical confidence interval. Propose one independent observable that could distinguish two explanations of a discrepancy. Do not invent a public dataset if the paper only offers data on request.
5. **Choose a solver before running one.** Estimate local mean free paths, Hall parameters, Debye length and energy-relaxation scale for a specified case. Defend a bulk fluid model and select one region for a kinetic check. State the closure being tested and the output that determines whether the extra cost is justified.
6. **Challenge a design conclusion.** For each target backing, identify the uncertain inputs most likely to reverse an operating-limit decision. Separate beam heat from nuclear heat, boundary uncertainty from mesh error, and a mathematical clamp-corner singularity from a finite instrument/material gauge volume.

**Assessment standard:** a strong answer gives units and sign conventions, closes the relevant balances, uses the same observable as the source, quantifies numerical error separately from input uncertainty, and names a plausible falsifying measurement. An answer that only repeats a plotted trend has not completed the investigation.

## Scope and evidence

The live centrifuge uses prescribed current/field geometry, reduced momentum and thermal coupling, and specified transport coefficients. The source code documents the ideal annular current in `fuel-drive.ts` and radial transport in `fuel-transport.ts`. These support conditional exploration; they are not an implementation of the November 2026 multifluid preprint.

The existing [evidence and accuracy page](/qualification.html) records historical electrical comparisons, inherited Hall calibration, missing physical electrode/sheath identification, and records removed from this repository. Retained numerical claims without their execution record are historical results, not a currently reproducible validation. Consult that page for the project's evidence status; this guide does not promote those claims to experimental qualification.

Unknown device geometry, surface laws and diagnostic corrections limit how closely a public-data model can identify Marathon's present machine. None prevents a rigorous graduate study of a declared public reference case. The useful deliverable is a defensible prediction with an uncertainty and a proposed discriminating experiment.
