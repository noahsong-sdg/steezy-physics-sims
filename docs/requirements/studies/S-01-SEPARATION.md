# S-01 protocol: drive, transport, and extraction

**Declared:** 29 November 2026, Pacific time.\
**State:** Protocol defined before new graduate-study execution.\
**Requirement basis:** [Graduate requirements](../GRADUATE-PROJECT.md), S-01 and G-01 through G-12.

## Question and decision

Determine whether electrical drive, neutral momentum transfer, radial transport, or extraction limits a declared separation scenario.
Compare interventions using delivered product composition and throughput, not equilibrium enrichment alone.
The study supports mechanism selection and conditional operating comparisons.
It cannot establish Marathon performance without applicable independent device observations.

Primary observables are optical neutral-rotation measurements and product isotope fractions with their sampling definitions.
Secondary outputs are current, bulk voltage, torque, species inventories, product rate, recovery, and energy flow.
A local velocity is not an optical centroid.
A volume composition is not an extracted product assay.

## Evidence and operating range

Start from the retained [1979 argon challenge](../../../EXPERIMENTAL-PROFILE-V79.md) and its source records.
The apparatus radius is 0.06 m and symmetric half-length is 0.24 m.
Use the original cathode and anode boundaries, 0.13 T, and one 100 A branch per half apparatus.
Retain viscosity 1.14e-4 Pa s, effective anisotropies 3 and 9, and bulk voltages 16.5, 18.5, and 20.5 V.
These are declared comparison cases, not measured uncertainty distributions.

The historical challenge already informed model development.
It is development evidence for any changed model; it cannot become a fresh experimental holdout.
The 1979 conference and journal records are not independent experiments.
Do not transfer argon transport coefficients to lithium isotope separation without an applicability assessment.

The [1980 follow-up paper](https://www.degruyterbrill.com/document/doi/10.1515/zna-1980-0815/pdf) also informed earlier project reviews.
See the [diagnostic review](../../reviews/benchmark-diagnostics-20261116.md) and [model-readiness review](../../reviews/benchmark-model-readiness-20261116.md).
Do not classify this paper as an unseen confirmation source.
A proposed independent condition needs a record of prior use, selected inputs, and reserved observations before fitting.
Different publication dates alone do not establish independent experiments or unused observations.

Use a separate synthetic isotope scenario for extraction verification.
Use the current lithium scenario: radius 0.12 m, length 0.8 m, 500 K, and neutral pressure 10 Pa.
Use light-isotope fraction 0.0759, ion fraction 0.01, magnetic field 0.5 T, and radial diffusivity 0.02 m²/s.
Start both populations at rest with uniform composition.
Use collision frequency 1e4 Hz, drag frequency 2 Hz, conductivity 1 S/m, and drive inner-radius fraction 0.3.
Compare currents 0 and 0.03 A, durations 0.5, 1, and 2 s, and cut fractions 0.35 and 0.65.
This first control is a batch with no injection or untracked loss.
Calculate initial inventory from neutral pressure, volume, temperature, and the stated ion fraction.
At the declared duration, partition the remaining inventory into explicit product and tails collections.
A batch yield divided by duration is an average batch rate, not a continuous-flow throughput.
Continuous feed and residence-time calculations require a separate declared protocol before their acceptance run.
Do not fit extraction inputs to produce a desired enrichment.
Its numerical controls cannot substitute for product-assay measurements.

## Model and observation chain

Derive charge continuity with the declared conductivity tensor and electrical boundaries.
Derive azimuthal momentum with electrical torque, neutral exchange, viscosity, and wall losses.
Derive species and energy conservation, including feed, products, tails, and unresolved losses.
List every prescribed coefficient and the equation or measurement that would determine it.

Use the retained uniform-local-emissivity centroid only within its declared optical assumptions.
Assess brightness and spectral-estimator alternatives from independent source evidence.
Do not select an observation operator using the smallest rotation residual.
A new discharge closure must use independently sourced reaction/transport data and explicit electron/neutral balances.

Test symmetry and stability through applicable timescale and dimensionless estimates.
Identify whether omitted meridional flow or nonaxisymmetric behavior can exceed the observable budget.
Add those equations only when this assessment demonstrates the need.

## Acceptance budgets and controls

Retain the historical charge, torque, and power residual limit below 1e-8 of their stated positive scales.
Retain its finest-mesh relative-change limit below 5% for chord velocity, normalization, and power.
Retain its experimental limit of 20% per admitted resolved signal and extraction contribution below 5% of that signal.
The numerical allowance is therefore at most one quarter of the experimental error criterion for the inherited comparison.
Retain original masks, unresolved points, and reported extraction intervals.
Do not interpret extraction bounds as Gaussian measurement uncertainty.

For new extraction algebra controls, require normalized species-balance residuals below 1e-10 per complete calculation.
Use total initial plus injected inventory as the scale; treat an empty closed system separately.
Require refined purity, recovery, and rate differences below 1% of their declared nonzero reference scales.
This numerical allowance targets conditional process comparisons at a 10% output-change scale.
If the observed signal is too small, report the unresolved response instead of dividing by a convenient floor.
These are prospective numerical criteria, not an established product accuracy claim.

Controls must include zero drive, reversed forcing, no extraction, no separation, equal species masses, and closed inventory.
Refine space, time, collision cells, and particle sampling separately where those dimensions apply.
Compare independent algorithms at matching physical inputs; conservation alone cannot verify a distribution law.

## Uncertainty and confirmation

Separate optical mapping, digitization, transport properties, geometry assumptions, numerical error, and particle sampling.
Test whether different parameter combinations reproduce the same observable.
Recommend the measurement that distinguishes the remaining explanations.
Do not infer all transport coefficients from one optical profile.

Before fitting a new model, reserve a separate applicable operating condition for confirmation.
Record prior source exposure, fit inputs, and the held-out condition.
If no usable independent condition exists, leave experimental confirmation open.
A synthetic unseen case can assess learner judgment and numerical generalization only.

## Required evidence

Retain model revision, source/data hashes, full predictions, residuals, uncertainty assumptions, failed cases, and reproduction commands.
The final report must separate the electrical/rotation comparison from the isotope/extraction scenario.
Review each S-01 deliverable and G-01 through G-12 individually in the [evidence record](../GRADUATE-EVIDENCE.md).

## Declared prescribed-coefficient sensitivity screen

Declare `output/graduate-drive-closure-20261129` before execution.
Use the synthetic lithium scenario above at 0.03 A, 1 s, and cut fraction 0.65.
Change conductivity, ion fraction, and collision frequency separately by factors 0.5 and 2.
Keep all other inputs fixed. Include the unchanged baseline, giving seven cases.
These factors define an exploratory range. They are not measured uncertainty distributions.
Use 64 cells and 512 steps, then 128 cells and 1,024 steps for every case.
Record neutral angular speed, product purity, recovery, average batch product rate, and reference Ohmic power.
Calculate total inventory from the stated neutral pressure and ion fraction.
The average batch product rate is collected inventory divided by run duration, not continuous throughput.
Record species, angular-momentum, and energy residuals separately from changes in the outputs.
Retain the 1% numerical comparison criterion and 1e-10 normalized species balance criterion above.
This joint screen cannot replace separate space and time convergence studies.

Check a structural prediction independently: conductivity cannot change fixed-temperature mechanics in this model.
It changes reference Ohmic power inversely because current is prescribed.
This prediction tests the actual dependency path. It does not establish a physically closed discharge.
Do not use rotation alone to infer conductivity from this model.
Do not integrate new physical claims into the app from this exploratory screen.

Collection clarification before execution: the radial transport model describes neutral species.
Report the average neutral-product batch rate from neutral inventory only.
Keep the prescribed ion inventory in a separate retained compartment with the feed isotope fraction.
Do not apply the neutral radial distribution to ion extraction.
Check total species balance across neutral product, neutral tails, and retained ions.

## Declared separate refinement of collision-rate contrasts

Declare `output/graduate-drive-resolution-20261129` before execution.
Use the retained baseline and collision-frequency factors 0.5 and 2 from the preceding screen.
For each case, use 64, 128, and 256 radial cells at 32,768 time steps.
Then use 8,192, 16,384, and 32,768 steps at 256 cells.
Reuse the common 256-cell/32,768-step result within the analysis, giving fifteen distinct runs.
Keep every physical input fixed within each refinement sequence.

The contrast for output Q is `(Q_changed - Q_baseline) / Q_baseline` at matching resolution.
Assess neutral speed, purity, recovery, and neutral batch product rate separately.
Require the finest adjacent space and time contrast changes each below 25% of the finest absolute contrast.
Also retain the 1% absolute-output refinement and 1e-10 normalized species-balance screens.
A zero finest contrast has no relative effect-resolution decision; retain its absolute differences instead.
These screens test a numerical contrast, not experimental sensitivity or a closed discharge.
Retain failures and report whether the changes decrease along each refinement sequence.
Do not add the space and time differences as a proven bound on continuum error.

## Declared Maxwellian lithium rate reference

Declare `output/graduate-lithium-rates-20261129` before execution.
Use the retained Younger ground-state 2s and 1s fits separately.
Assume Maxwellian electron temperatures of 0.5, 1, 2, 5, 10, 20, and 50 eV.
These values are study inputs, not measured electron temperatures.
Integrate `sigma(E) E exp(-E/Te)` with the SI Maxwellian speed prefactor.
Split the integration at 5.393, 10, and 64.9 eV.
Use composite Simpson quadrature with 256, 512, and 1,024 intervals per nonempty segment.
Compare upper energies of 1,000 and 2,000 eV separately from interval refinement.
Require finest rate changes below 0.1% for each positive subshell rate.
Report any numerical underflow or unresolved zero explicitly.
Report the fraction of the 2s rate from below 10 eV.
Do not infer a physical error bound from that fraction or the cutoff comparison.
Verify quadrature with cubic polynomials and a finite-interval constant-cross-section Maxwellian integral.
Keep subshell rates separate; they do not establish net charge-state production or a steady ion fraction.

## Declared threshold-scaled lithium rate follow-up

Declare `output/graduate-lithium-rates-scaled-20261129` before execution.
Preserve the earlier uniform-energy-grid results and default CLI behavior.
Use `x = (E - I) / Te` for each subshell threshold I.
Factor `exp(-I/Te)` out of the quadrature and restore it in the final rate.
Split x at 1, 5, 20, and 50 where these points lie within the requested energy range.
Keep the same seven temperatures, two upper energies, and 256/512/1,024 intervals per segment.
Retain the 0.1% finest-refinement and cutoff-comparison screens for each positive subshell rate.
Require agreement within 0.1% with the retained threshold-scaled adaptive reference.
Test a finite-interval constant cross section at the low-temperature inner-shell threshold.
Reject a positive integral that underflows to a zero final rate.
Report the below-10-eV valence contribution separately.
This numerical change does not change the cross sections, physical data limits, or discharge claim boundaries.

## Declared independent lithium rate comparison

Compare the retained Younger 2s Maxwellian rate with OPEN-ADAS `szd02#li_li0.dat`, ISEL 1.
This transition connects neutral lithium ground state to the lithium-ion ground state.
Use native data nodes at 0.5, 1, 2, 5, 10, 20, and 50 eV without interpolation.
Use threshold-scaled quadrature, a 2,000 eV upper energy, and 1,024 intervals per segment.
Report signed relative differences without an invented physical acceptance threshold.
This is a comparison of theoretical data families, not experimental validation.
Do not compare the Younger inner-shell rate with this ground-to-ground transition.
Do not compare effective recombination coefficients with a ground-state ionization rate.

Keep downloaded OPEN-ADAS data and numerical comparison tables outside the repository.
The [OPEN-ADAS terms](https://open.adas.ac.uk/terms-and-conditions) restrict redistribution and website incorporation.
Retain source URLs, download hashes, commands, and local output hashes for personal analysis.
Use synthetic data for parser tests.
This comparison does not authorize app integration or establish discharge closure.

## Declared effective charge-state balance reference

Use the unresolved lithium `acd96_li.dat` and `scd96_li.dat` files from OPEN-ADAS.
Record each source URL and SHA-256 hash outside the repository before analysis.
Read all three adjacent charge transitions at every shared native density and temperature node.
Do not interpolate or extrapolate. Require identical grids and complete charge coverage.
Keep density and electron temperature prescribed; do not impose quasineutrality or energy balance in this reference.

For each node, solve adjacent equilibrium balances `f[z] S[z] = f[z+1] A[z+1]` and normalize all four lithium fractions.
Use logarithmic ratios to avoid overflow when charge fractions differ greatly.
Require finite nonnegative fractions, normalization residual below 1e-12, and normalized balance residual below 1e-12.
Compare each node with a separate four-by-four linear-system solution.
Require the maximum absolute fraction difference below 1e-10.
Use synthetic equal-rate, unequal-rate, and extreme-ratio controls before the data run.

Preserve the distinction between effective coefficients and state-resolved direct ionization.
This is an equilibrium reference at prescribed conditions, not a transient discharge model or a device prediction.
Retain restricted input data and numerical tables outside the repository under the OPEN-ADAS terms.
No app integration follows from these numerical checks.

## Declared transient effective-rate reference

Use the same hash-verified ACD96 and SCD96 lithium files as the equilibrium reference.
Keep electron density and temperature fixed at each of the 400 shared native nodes.
Solve `df/dt = Q f` for adjacent charge transitions with rates `ne S` and `ne A`.
Electron density in cm^-3 and rate coefficients in cm³/s give transition rates in s^-1.
Use backward Euler with a four-state tridiagonal solve. Do not clip or renormalize the result.

Start separately from all-neutral and fully stripped lithium.
Use durations 0.1, 1, and 10 divided by the largest outgoing transition rate.
These durations probe the fast reaction scale; they do not establish relaxation to equilibrium.
Use 256, 512, and 1,024 equal steps for each duration and initial state.
Require finite nonnegative fractions and inventory residual below 1e-10 throughout each calculation.
Compare all endpoints with an independent matrix exponential of the same generator.
Require finest maximum absolute fraction error below 1e-3 and decreasing error across the three levels.
Treat errors below 1e-12 as numerically indistinguishable.
Test zero rates, two-state analytic relaxation, and equilibrium preservation with synthetic inputs.

This reference assumes effective excited-state elimination remains applicable during the transient.
It does not test that assumption. It does not solve electron balance, quasineutrality, energy balance, or wall losses.
Keep all restricted input and numerical data outside the repository. Do not connect these results to the app.

## Declared reaction-energy ledger

Add PLT96 and PRB96 lithium power coefficients to the fixed-condition transient reference.
Require all four files to have identical native grids and complete charge coverage.
Keep excitation radiation, recombination radiation, and net ionization-potential change separate.
PLT coefficients multiply the lower charge population. PRB coefficients multiply the higher charge population.
Power coefficients use W cm³; multiplication by electron density in cm^-3 gives power per lithium nucleus.
Use NIST ground-state ionization energies of 5.391714996, 75.6400970, and 122.45435913 eV.
These are ledger inputs, not replacements for the historical Younger fit thresholds.

At each implicit reaction step, integrate radiation with the new population.
Calculate potential-energy transfer from the same new-population reaction fluxes.
Check that integrated potential transfer equals the population-derived potential-energy change.
Define required electron-bath energy as radiation plus net potential transfer.
Preserve its sign. Recombination can release potential energy.
Do not add all emitted photon energy and gross ionization energy without subtracting recombination potential release.

Use all 400 native nodes, both initial states, and all three durations from the transient protocol.
Refine through 512, 1,024, and 2,048 steps.
Compare integrated radiation with an independent augmented matrix exponential.
Require finest relative radiation error below 0.5% and decreasing errors, with a 1e-12 indifference allowance.
Require finest potential-energy error below 1e-3 of the fully stripped ground-state potential energy.
Require the potential-transfer identity residual below 1e-10 of total absolute integrated transfer plus that potential-energy scale.
Test zero radiation, constant radiation, and opposite ionization/recombination potential signs with synthetic inputs.

This ledger describes the signed energy needed by a fixed electron bath.
It does not calculate electron temperature, external power delivery, wall heat, or radiation reabsorption.
Keep restricted tables and numerical results outside the repository. No app integration follows from this campaign.

## Declared closed-volume electron-energy pilot

Use a spatially uniform lithium population with fixed total nuclear density and no particle flux through its boundary.
Set `ne = nLi sum(z f[z])` by quasineutrality. This assumes lithium supplies all free electrons.
Use the synthetic scenario's total nuclear density `10/(kB 500 (1 - 0.01))` in m^-3.
The 10 Pa input describes the initial reference neutral population, not a constant pressure during heating.

Track energy per lithium nucleus in eV: `U = 1.5 mean_charge Te + sum(f[z] cumulative_I[z])`.
Solve `dU/dt = prescribed_heating - radiated_power` with charge transitions from the effective coefficients.
Recalculate electron temperature from U and the new charge fractions after every step.
Do not prescribe electron density or clamp temperature, density, or fractions to table bounds.
Use bilinear interpolation of logarithmic coefficients in logarithmic electron density and temperature.
Reject states outside the supplied tables. Numerical interpolation checks do not bound physical interpolation error.

Use initial electron temperatures 1, 5, and 20 eV and initial singly ionized fractions 0.01 and 0.1.
Keep all other lithium initially neutral.
Use constant heating equal to 0, 1, or 2 times each initial state's radiation loss.
These are synthetic forcing cases, not a model of electrical power delivery.
Define the initial energy timescale as electron thermal energy divided by radiation plus absolute potential-transfer power plus `1.5 Te abs(dmean_charge/dt)`.
Use durations 0.1, 0.5, and 1 times this initial scale, giving 54 cases.
Refine each case through 512, 1,024, and 2,048 fixed steps.
Freeze coefficients at each step's old state; use the conservative implicit reaction step and new-population radiation.

Compare endpoints with an independent adaptive ODE calculation using separately implemented interpolation.
Require finest relative temperature and density errors below 0.1%, and absolute fraction errors below 1e-4.
Require errors to decrease across refinement, with a 1e-10 numerical-indifference allowance.
Require inventory residual below 1e-10 and normalized total-energy residual below 1e-10 throughout each run.
Retain failures and domain exits without extrapolation or replacement inputs.
Test interpolation at native nodes, in logarithmic cells, and outside both domain boundaries.

This pilot omits electron–heavy-particle energy exchange, walls, flow, electrical closure, and photon reabsorption.
It assumes Maxwellian electrons, effective excited-state elimination, and ground-state potential storage.
It cannot establish a steady discharge, device performance, or app admission.

## Declared electron-timescale applicability screen

Assess the six initial states under all three heating choices and the 54 finest coupled-pilot endpoints before adding wall closure.
At each state, calculate the instantaneous temperature and mean-charge rates from the same differential equations.
Use `tau_T = Te/abs(dTe/dt)` and `tau_m = mean_charge/abs(dmean_charge/dt)` when their denominators are nonzero.
A zero derivative has no finite local change time. Do not insert a denominator floor.
Compare the shorter available change time with an approximate Coulomb electron collision time.

Use the NRL 2009 thermal electron–electron Coulomb logarithm and basic electron collision-time prefactor.
Call this combination a collision-time proxy, not an exact electron-distribution relaxation time.
Record its dependence on the already-assumed thermal distribution and weak-coupling approximation.
Also record Debye length, electrons per Debye sphere, plasma-frequency times change time, and magnetic scale ratios at 0.5 T.
The uniform pilot has no magnetic transport equation; these magnetic quantities describe a conditional scenario only.

Report ratios without assigning an experimental acceptance threshold.
A short collision-time proxy cannot establish a Maxwellian distribution.
A long collision-time proxy identifies an unresolved thermalization requirement; it does not prove a measured non-Maxwellian distribution.
Check the formulas independently and test their units and magnetic-frequency identity.
Keep detailed state-dependent results outside the repository with the restricted-data evidence.

## Declared equal-mean electron-distribution sensitivity

Compare the retained Younger 2s rate for one Maxwellian with a mixture of two Maxwellians.
For mean-temperature parameter T, use component temperatures T/2 and 5T with weights 8/9 and 1/9.
Both distributions have mean energy 3T/2. The mixture is an assumed distribution, not a solved electron population.
Use T values 0.5, 1, 2, 5, 10, and 20 eV.
Evaluate each component with threshold-scaled quadrature at 512, 1,024, and 2,048 intervals per segment.
Compare upper energies 2,000 and 4,000 eV.
Require finest refinement and cutoff differences below 0.1% for each positive baseline and mixture rate.
Check the weighted mean analytically and verify the mixture integral with independent adaptive quadrature.
Require independent relative rate agreement below 0.1%.
Report rate ratios without interpreting the difference as measured uncertainty or a bound on possible electron distributions.
Use the converged result only as a clearly labeled theoretical tutorial example.
The Younger physical-data limitations remain unchanged. This does not admit the device discharge closure.
