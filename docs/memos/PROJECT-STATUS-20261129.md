# Epistemic scope of the physics workbench

**Date:** 29 November 2026, Pacific time.\
**Purpose:** Assess what the project explains, calculates, and establishes about physical systems.\
**Basis:** Local source, retained calculation records, scope reports, and selected official solver documentation.

## Overall assessment

The project covers a broad chain from charged-particle motion to component heating and material response.
Its strongest areas are bounded numerical models, conservation accounting, numerical comparisons, and explicit limits on interpretation.
Its weakest areas are device-specific inputs, experimental agreement, complete physics coupling, and component lifetime prediction.

The teaching content mainly spans undergraduate physics and engineering.
Several implemented methods require graduate-level numerical and physical understanding.
Some verification studies involve research-level judgment, but the project does not establish a new research result or postdoctoral mastery.

The project can teach how to formulate and interrogate a simulation problem.
It cannot yet establish how a particular company device will perform.
A reader can understand important mechanisms behind Marathon’s work without possessing Marathon’s complete engineering knowledge.

These depth judgments are assessments, not measured learning outcomes or formal academic equivalences.
The project’s simplified writing rules apply; complete ASD-STE100 compliance has not been independently established.

## How to read the depth assessment

**Undergraduate depth** means explaining the main equations, deriving useful limits, and solving bounded examples.
**Graduate depth** means choosing approximations, discretizing coupled equations, and testing numerical and physical validity.
**Research depth** means resolving an open discrepancy or establishing a defensible result through independent evidence.

A topic can have graduate-level code and only introductory teaching coverage.
A professional solver can also produce a low-fidelity answer when its inputs or assumptions are poor.
Academic depth, numerical sophistication, and predictive authority are separate properties.

## Physics and engineering coverage

| Topic | Present coverage and depth | Boundary of the present knowledge |
| --- | --- | --- |
| Charged-particle mechanics | Lorentz forces, orbit integration, magnetic effects, energy, and canonical angular momentum. Undergraduate foundations; graduate numerical treatment through Boris stepping, event handling, and invariant checks. | Selected prescribed-field trajectories have independent numerical comparisons. This does not establish the fields or transport of an operating device. |
| Rotating equilibrium and isotope separation | Centrifugal density profiles, mass-dependent redistribution, potential wells, and equilibrium versus finite-time behavior. Strong undergraduate foundations with selected graduate statistical-mechanics and transport content. | Equilibrium separation does not determine throughput, extraction performance, stability, or the time required in an actual centrifuge. |
| Coulomb collisions and kinetic transport | Takizuka–Abe scattering, particle populations, local collision cells, relaxation, and statistical diagnostics. Graduate computational plasma physics in selected methods. | Agreement between our Rust and TypeScript implementations does not independently validate the collision law. Finite-time distribution and spatial transport claims require their own evidence. |
| Partially ionized gas rotation | Current-driven torque, ion/neutral momentum exchange, neutral shear, radial species redistribution, and gas heat accounting. Undergraduate mechanism with graduate reduced-model numerics. | Prescribed mobilities, transport properties, and symmetry restrictions replace parts of the real discharge. The radial gas model is overdamped, not a general compressible-flow solver. |
| Electrical drive | Axisymmetric charge continuity with prescribed magnetized conductivity and rotation-dependent electromotive force. Graduate numerical boundary-value work built on undergraduate electromagnetism. | This is not a complete discharge, ionization, sheath, electron-energy, or electromagnetic instability calculation. Solving current continuity does not close those missing equations. |
| Collection and fuel processing | Purity, recovery, inventories, stages, pumping, and conditional fuel-cycle balances. Mainly undergraduate process engineering and systems accounting. | These models do not establish a working cascade, plant tritium balance, separation economics, or measured product assay. |
| Beam delivery | A paraxial round-beam envelope with focusing, emittance, space charge, aperture interception, and prescribed gas attenuation. Advanced undergraduate to graduate accelerator modeling. | The envelope is a reduced beam model. It does not resolve the source plasma, complete particle distributions, molecular ions, or neutral-product energy deposition. |
| Beam-target fusion | D–T cross sections, energy conversion, stopping assumptions, reaction probability, neutron production, and separate heat/power terms. Advanced undergraduate nuclear physics with graduate modeling considerations. | Linear stopping and the optional compound approximation do not establish measured lithium-tritide stopping. Assumed composition and source conditions limit device predictions. |
| Neutron and photon transport | Browser first-flight attenuation plus offline OpenMC transport through the selected target geometry and backing materials. Undergraduate attenuation concepts; graduate Monte Carlo methods offline. | The browser model leaves scattered particles unresolved. Native transport is more complete, but detector precision and benchmark discrepancies remain open. Neither path establishes a complete plant radiation field. |
| Target heat transfer | Live depth conduction and offline axisymmetric solid conduction coupled to a coolant channel. Undergraduate heat transfer with graduate conservative discretization and refinement work. | Delivered-source radial/time cases now pass the declared 0.05 K criterion. Source/depth resolution, assumed properties, and channel mapping still limit hardware interpretation. |
| Coolant behavior | Channel energy transport, laminar/turbulent correlations, pressure drop, and pump power within declared domains. Undergraduate thermal hydraulics with selected numerical coupling. | This is a reduced single-phase channel model. It is not resolved three-dimensional turbulence, boiling, critical heat flux, or a complete coolant network. |
| Structural response | Axisymmetric finite elements, thermal strain, elastic stress, support springs, and incremental J2 plasticity. Undergraduate solid mechanics; graduate nonlinear computational mechanics. | Actual mounting conditions and applicable material data are missing. Creep, fracture, fatigue, and irradiation effects are not established by the plastic equilibrium model. |
| Activation and shutdown heating | Reaction production, decay networks, inventories, decay sources, and offline heating studies. Advanced undergraduate nuclear engineering with graduate data and coupling issues. | Production coverage and omitted-heating bounds remain incomplete. The studies do not establish shutdown dose, waste classification, or safe maintenance times. |
| Atomistic materials | SiC potential checks, vacancy configurations, atomic trajectories, and nonequilibrium heat transport using LAMMPS. Graduate computational materials methods in a narrow problem. | Finite cells, bath choices, sampling, potential accuracy, and bulk extrapolation remain important. No new density-functional calculation or irradiation-dose law is established. |
| Plant integration | Connections among source power, heat removal, neutron output, fuel inventory, and conditional plant balances. Broad undergraduate systems understanding. | There is no complete, validated plant model covering power conversion, processing, control, maintenance, availability, and safety. |

The broad interface does not mean that every topic receives the same mathematical treatment.
The most developed teaching sequence concerns rotation, separation, heating, collection, fuel inventory, model accuracy, and the beam-driven source.
The deeper native and atomistic studies require reading source, protocols, and retained evidence beyond the tutorial pages.

## What our technical methods amount to

### Plasma simulation

The kinetic work goes beyond animated particles or equilibrium formulas.
It implements published orbit and collision methods, handles boundaries, and checks numerical invariants and statistical behavior.
Independent orbit and formulary comparisons provide evidence for selected components.

However, a full device calculation would need applicable fields, species populations, boundary conditions, and transport processes.
The current models do not jointly resolve discharge formation, electron kinetics, ionization, sheaths, turbulence, and extraction in the actual apparatus.
The separate kinetic and reduced gas models are not one fully closed plasma model.

The historical external-code comparison also retains unresolved finite-time collision agreement.
Executing WarpX or PETSc examples does not close every matched-reference requirement.
The latest Rust comparisons principally check implementation consistency, speed, and memory.

### Nuclear and thermal engineering

OpenMC transport uses the same class of Monte Carlo method used for serious nuclear calculations.
It samples particle histories using material data, geometry, and reaction probabilities.
This is substantially deeper than exponential attenuation alone. See the [OpenMC method description](https://docs.openmc.org/en/stable/methods/introduction.html).

SALAMANDER is a professional multiphysics framework with interfaces to other simulation applications.
Our use covers selected cases and connections, not its complete available physics.
Using the framework does not transfer its full capability or quality assurance status to our model. See the [SALAMANDER description](https://salamander.inl.gov/).

Our target work includes legitimate numerical engineering methods: finite volumes, finite elements, conservative source accounting, and explicit convergence criteria.
An engineer could use such reduced models for early design screening and to identify required experiments.
Our present results remain conditional because important inputs are assumed and some numerical requirements fail.

For example, coolant correlations can estimate heat-transfer coefficients and pump demand within their admitted flow regimes.
They cannot establish a local boiling margin in an unresolved cooling passage.
Likewise, calculated stress under an assumed support cannot establish the life of an unknown mount.

### Atomistic materials

The Antares work performs actual molecular dynamics, not only atomic visualization.
It calculates trajectories, reservoir energy exchange, temperature profiles, and finite-cell conductivity.
LAMMPS documents this reservoir-driven method alongside other conductivity methods. See its [thermal conductivity guide](https://docs.lammps.org/Howto_kappa.html).

The completed perfect/vacancy comparison passes its declared local numerical screens.
It has one trajectory per cell, separate equilibrium volumes, and no declared significance threshold.
It therefore does not establish an independent physical vacancy effect.

The large difference from published bulk conductivity remains unresolved.
An atomistic method can be technically appropriate while its material prediction remains unqualified.
There is no demonstrated chain from these cells to an Antares component lifetime or reactor operating limit.

## Where the project reaches research depth

The research-level work lies mainly in testing whether a proposed inference is justified.
Examples include separating collision-cell error from particle sampling, distinguishing source power from deposited heat, and identifying unclosed activation paths.
Other examples include checking support-dependent stress peaks and separating finite-cell transport from bulk material behavior.

These questions require judgment beyond substituting values into a textbook equation.
They can form useful graduate projects or the beginning of a research study.
They become defensible research results only when the relevant discrepancies, uncertainty, and alternative explanations are resolved.

The project currently establishes several bounded implementation and consistency results.
It does not establish novel plasma physics, a new material law, or company-device performance.
The number of tests and the complexity of the solver do not change that distinction.

## How a real engineering team could use the work

At present, the strongest use is problem formulation and conditional analysis.
A team could examine energy and inventory balances, test a proposed mechanism, compare idealized operating cases, and identify dominant assumptions.
The project also provides a useful structure for retaining evidence and rejecting incomplete calculations.

It could support an early design discussion if every result retained its stated assumptions.
It could not presently authorize a shielding thickness, component life, tritium inventory limit, or guaranteed enrichment throughput.
Those decisions require evidence tied to the actual design and its operating conditions.

| Decision at the company | Useful present calculation | Additional evidence needed for a physical decision |
| --- | --- | --- |
| Will the centrifuge deliver the required product? | Rotation, redistribution, purity/recovery, and conditional inventory studies. | Measured discharge and species behavior, extraction geometry, throughput, stability, and independent product assays. |
| Will the beam reach the target? | Envelope, aperture, attenuation, and delivered charged-current estimates. | Measured beam profiles, emittance, energy/angle distributions, charge states, neutral products, and beamline geometry. |
| Will the target survive? | Heat deposition, temperature fields, coolant estimates, stress, and assumed plastic response. | Converged source/thermal cases, applicable film properties, actual channels and supports, and failure/life data. |
| What radiation follows operation and shutdown? | Selected prompt transport, detector studies, production rates, and decay calculations. | Closed benchmarks, adequate deep-detector sampling, complete activation coverage, and applicable shutdown measurements. |
| Does the material change improve the reactor? | Finite-cell perfect/vacancy transport comparisons. | Independent sampling, resolved bulk discrepancy, applicable defects and temperature, and a component-scale connection. |

This table describes a gap in decision authority, not merely a list of missing software features.
More code cannot substitute for measured inputs, applicable constitutive laws, or independent experiments.

## The principal limits on fidelity

**Physical completeness:** important processes are absent or represented through prescribed coefficients.
**Geometric fidelity:** the native target preserves its numerical geometry, but displayed company hardware remains illustrative.
**Material fidelity:** several properties and support conditions are assumptions rather than device-specific measurements.
**Numerical resolution:** selected calculations pass checks, while source/depth resolution and deep-detector precision remain open.
**Experimental validity:** component comparisons do not establish device-wide agreement.
**Coupling:** an offline, one-way source connection does not capture every feedback among beam, target, radiation, coolant, and material state.

The strongest next improvement is a narrower, better-supported prediction.
The [delivered-target follow-up](../reviews/graduate-target-20261129/README.md) closes the copper radial and steel time checks without changing the 0.05 K limit.
Then resolve detector statistics, matched benchmark discrepancies, activation coverage, and support/material applicability.
For plasma separation, prioritize representative experimental observables and the missing discharge/extraction conditions.

For the materials study, prioritize independent sampling and the finite-cell-to-bulk discrepancy before adding more defect types.
For learning, test whether a reader can derive the mechanism, choose an approximation, and explain which measurement could reject the prediction.
Those outcomes would demonstrate depth more directly than completing interface exercises.

## Evidence checked and limits of this assessment

This assessment inspected the source paths for current continuity, gas transport, beam delivery, first-flight neutrons, thermal transport, plasticity, decay networks, and molecular dynamics.
It also read the acceptance registry, retained external comparisons, latest Rust review, Antares audit, and cleanup review.
Official OpenMC, SALAMANDER, and LAMMPS documentation supplied context for the external numerical methods.

The initial memo involved no new simulations or experiments.
A later numerical follow-up on the same date updated the target radial/time statements above.
Its linked report records the new calculations and their limited scope.
Historical benchmark reports remain evidence for their stated cases, not proof that all later model changes share their validation.
The academic-level labels are the author’s reasoned assessment of the inspected scope.

Local evidence:

- [Project acceptance criteria](../PROJECT-ACCEPTANCE.md) and [current model-scope registry](../../web-assets/marathon-reference/model-scope.json).
- [Executed external component references](../EXTERNAL-REFERENCE-RESULTS-V11.md).
- [Latest Rust implementation comparison](../reviews/rust-fixed-scan-20261128/README.md).
- [Antares evidence and scientific limits](../ANTARES-COMPLETION-AUDIT.md).
- [Cleanup verification](../reviews/pause-20261129/README.md) and [physical acceptance record](../../output/pause-20261129/physical-acceptance.json).
- [Restart instructions](RESTART-20261129.md), kept separate from this assessment of intellectual scope.
