# Reactor engineering implementation

These are engineering scenarios, not a validated device or a complete power plant simulator.
The app shows the recorded copper and stainless steel cases in Target → References → Target engineering scenarios. They stay separate from live source controls.

## Implemented and checked

- The heat-field export now uses the solver's quadratic backing mesh. It previously divided backing thickness into equal widths. This understated flux and misplaced boundaries. Reusing the solver configuration removes the duplicate geometry assumption. Regression tests check a known constant gradient on 64 backing cells.
- Coupled reaction markers now use the selected calculation's reaction-depth rates. They disappear after beam shutdown. The old source-only distribution did not describe the evolving target.
- Animation schema v2 rejects stale v1 heat fields. Re-export the run rather than silently relabel old data.
- Each accepted target sample exports deposited power by depth, including charged-particle and prompt nuclear heat once.
- An offline axisymmetric finite-volume solid model resolves radial heat spreading and depth conduction. It couples wall heat transfer to an upwind coolant channel. This replaces the fixed cold boundary only in the separate engineering scenarios.
- Coolant calculations include pressure drop, pump work, laminar or Gnielinski heat transfer, and coolant warming. Unsupported transition flow is rejected. Zero flow is an explicit adiabatic bound, not a stationary-fluid prediction.
- An axisymmetric Q4 elastic model calculates thermal displacement and stress with specified support conditions. It does not infer a failure stress from temperature alone.
- Electrical and target-isotope ledgers separate accelerator input, pump work, coolant heat, possible heat recovery and consumed tritium.
- A KV beam-envelope screen includes space charge, emittance, solenoid focusing, apertures and charge-exchange attenuation. It does not yet replace the target source footprint.
- Native OpenMC assembly scenarios include holder, electrodes, coolant, vessel and shielding. They calculate component heating, damage-energy tallies, leakage and void-annulus dose. These are assumed CSG layouts, not measured hardware CAD.

## Study: derive the solid–coolant balance

Use this study with [S-02](requirements/studies/S-02-TARGET.md).
The equations below describe the implemented constant-property scenario.
They do not establish the actual channel geometry or material properties.

### Start with conservation

A solid cell has heat capacity $C_i=\rho_i c_i V_i$, in J/K.
Integrate the heat equation over that cell:

$$C_i\frac{dT_i}{dt}=P_i+\sum_j G_{ij}(T_j-T_i).$$

Here, $P_i$ is deposited power in W, and $G_{ij}$ is thermal conductance in W/K.
Each internal link contributes equal and opposite power to its two cells.
Summing all cell equations therefore cancels internal heat transfer.
This cancellation is the basis of the energy-ledger test.

For adjacent depth cells, Fourier conduction gives:

$$G_{ij}=\frac{A}{\Delta z_i/(2k_i)+R_c''+\Delta z_j/(2k_j)}.$$

Use the contact resistance $R_c''$, in m² K/W, only at the film–backing interface.
The two half-cell resistances remain present even when contact resistance is zero.
For adjacent radial cells, the implemented conductance is $2\pi r_f\Delta z\,k/\Delta r_c$.
Here, $r_f$ is the face radius and $\Delta r_c$ is the distance between cell centres.

### Add coolant storage and transport

For coolant cell $j$, use heat capacity $C_{c,j}=\rho_c A_c\Delta x\,c_p$:

$$C_{c,j}\frac{dT_{c,j}}{dt}=\dot m c_p(T_{c,j-1}-T_{c,j})+\sum_iG_{ic,j}(T_i-T_{c,j}).$$

The first coolant cell receives the prescribed inlet temperature.
The first term moves enthalpy downstream; it does not create heat.
The wall-link resistance includes the solid half-cell resistance and the convection resistance $1/h$.
The current model shares each backing-ring area equally among coolant cells.
This is an assumed channel-to-wall mapping, not resolved channel routing.

Sum the solid and coolant equations:

$$\frac{dU}{dt}=P_{\rm deposited}-\dot m c_p(T_{\rm outlet}-T_{\rm inlet}).$$

The implementation records pump electricity separately.
It does not add that electricity to the target heat source.
The transient outlet heat rate need not equal deposited power because the assembly stores energy.

### Relate flow to heat transfer and pump demand

Use $A_c=\pi D^2/4$, $u=\dot m/(\rho_c A_c)$, $Re=\rho_c uD/\mu$, and $Pr=c_p\mu/k_c$.
The implemented correlation supplies Nusselt number $Nu$, then $h=Nu\,k_c/D$.
For admitted fully developed laminar flow, the model uses $Nu=4.36$ and Darcy friction factor $f=64/Re$.
For admitted turbulent flow, it uses the Gnielinski relation in `coolant.py`.
A correlation is an empirical closure, not a consequence of conservation alone.

Pressure loss and pump electricity follow:

$$\Delta p=f\frac{L}{D}\frac{\rho_c u^2}{2},\qquad P_{\rm pump}=\frac{\Delta p\,\dot m}{\rho_c\eta}.$$

The implementation rejects transition flow, unsupported turbulent parameters, and insufficient development length.
Its zero-flow case sets wall heat transfer to zero as an adiabatic bound.
It does not model natural convection, boiling, or a stationary coolant heat-transfer coefficient.
A declared coolant temperature limit does not calculate critical heat flux or a pressure-dependent boiling margin.

### Verify a separate steady limit

Consider uniform radial heating, one perfectly mixed coolant cell, and all power $P$ deposited at the first film-cell centre.
At steady state, every downstream layer carries the same heat rate $P$.
The coolant balance gives $T_c=T_{in}+P/(\dot m c_p)$.
Add the thermal resistances from the heated centre to the coolant:

$$T_{first}=T_c+\frac{P}{A}\left[\frac{t_f(1-1/(2N_f))}{k_f}+R_c''+\frac{t_b}{k_b}+\frac{1}{h}\right].$$

Here, $N_f$ is the number of equal-width film cells; $t_f$ and $t_b$ are film and backing thicknesses.
The missing half-cell distance matters because this source is at the cell centre, not at the physical surface.
This is a discrete point-source limit; a distributed film source requires its own spatial integral.
The new series-resistance test checks both backing conductivities, nonzero contact resistance, coolant warming, and the energy balance.
It compares the transient solver's late state with this independent steady expression.
It does not establish the actual beam deposition profile or the channel mapping.

### Predict, derive, and diagnose

1. Predict the outlet temperature rise at steady state for a fixed deposited power and doubled mass flow.
2. Derive why equal and opposite wall-link terms are necessary for the combined energy balance.
3. Explain why finer solid cells cannot correct an incorrect channel-to-wall mapping.
4. Predict the effect of larger contact resistance on film temperature and steady outlet heat rate.
5. Identify which measurements would test the predicted peak film temperature.

Check your reasoning before reading the answers.

<details>
<summary>Reasoning checks</summary>

1. With unchanged heat capture and constant $c_p$, the steady outlet rise halves. Peak solid temperature also depends on $h$.
2. An unmatched wall term creates or removes energy when the solid and coolant equations are summed.
3. Refinement reduces discretization error within the assumed geometry. It does not supply missing geometry.
4. Film temperature generally rises. At steady state, unchanged captured power still leaves through the outlet if no other loss exists.
5. Required inputs include deposited power, footprint, film properties, contact resistance, coolant conditions, and the actual channel mapping.

</details>

Trace the implementation in `scientific/reactor-engineering/thermal.py`, `coolant.py`, and `scientific/rust-engineering/src/thermal.rs`.
Run the analytic and conservation checks before interpreting a conditional operating margin.
Actual learner answers and independent review remain separate acceptance evidence.

## Retained evidence

Both `output/engineering-copper-v2/summary.json` and `output/engineering-steel-v2/summary.json` pass the declared 0.05 K radial/time refinement gate. Peak temperatures are 310.604 K and 317.070 K. Sampled elastic stress peaks are 14.877 MPa and 46.640 MPa. These numbers depend on assumed film elasticity, support and channel routing. They are not allowable loads or proof of hardware success.

Earlier v1 runs failed the time refinement gate. They remain in output. The gate was unchanged; the time steps were reduced. Neither source-depth nor stress convergence is established by this temperature check. Stress is evaluated at three selected times, not a certified maximum over continuous time.

The assembly runs use seeds 101 and 202 with 10,000 and 40,000 histories for each backing. Geometry-debug transport completed. Two populations do not establish general transport convergence. These results stay offline and unqualified.

## Run locally

Use the existing native environment; Docker is not required. Run scientific cases serially.

```sh
node_modules/.bin/tsx scripts/export-engineering-run.ts \
 /Users/noahs/Developer/fusion-framework-benchmark/film-thermal-source.json \
 output/fresh-copper-source.json scientific/reactor-engineering/copper.json

/Users/noahs/Developer/salamander-env/envs/moose/bin/python \
 scientific/reactor-engineering/run.py output/fresh-copper-source.json \
 scientific/reactor-engineering/copper.json output/fresh-copper

/Users/noahs/Developer/salamander-env/envs/moose/bin/python \
 -m unittest discover -s scientific/reactor-engineering -p test_engineering.py
```

Use stainless316.json for the second case. Full thermal and stress fields stay local. The app asset contains compact histories and provenance. Producers refuse existing output paths.

## Without private measurements

Continue with three distinct claims: equation verification, published-experiment validation, and conditional design prediction. None substitutes for another.

1. Use analytic heat conduction, free expansion, pipe-flow and free beam-drift solutions to test the equations and units. The local suite includes these checks.
2. Reproduce a published experiment with its own materials, geometry, source and uncertainty. Do not tune our device to match a different experiment. IAEA FENDL and OECD NEA SINBAD provide fusion-neutronics benchmark references. Data access and completeness must be checked before adopting an individual benchmark.
3. Assign documented ranges to unknown film conductivity, contact resistance, beam width, flow and support. Run sensitivity sweeps. These ranges are scenarios until evidence supports probability distributions. Report envelopes, not invented confidence intervals.
4. Prefer designs whose ranking survives those ranges. If the ranking reverses, identify the measurement that would resolve it. Treat literature values as transferable only within their temperature, material and irradiation conditions.
5. Validate full hardware only when representative measurements exist. A code-to-code match does not supply them.

Sources: [IAEA fusion benchmark assessment](https://nds.iaea.org/publications/indc/indc-nds-0631.pdf), [SINBAD stainless-steel shield benchmark](https://www.oecd-nea.org/science/wprs/shielding/sinbad/FNG_SS/FNGSS_A.HTM), [MOOSE analytic heat-conduction example](https://mooseframework.inl.gov/getting_started/examples_and_tutorials/tutorial03_verification/step03_analytical_solution.html).

## Remaining audit requirements

The full audit is not complete. Priority work remains:

- Couple beam delivery to the accepted source; add measured or benchmarked angular/energy distributions, scattering and molecular-ion fractions.
- Refine source depth, contact effects, radial geometry and mechanics independently. Resolve material-property uncertainty before assigning failure margins.
- Add phase change, sputtering, chemistry, diffusion, desorption, irradiation damage and feedback only with applicable material data or explicitly bounded scenarios.
- Finish activation branch coverage, excitation/cutoff energy accounting and delayed-heat convergence before any delayed results enter the thermal app.
- Validate assembly transport against independent benchmarks; add nuclear-data sensitivity and an explicit energy ledger. Damage energy alone is not lifetime prediction.
- Add boiling or resolved CFD where the channel model fails; plasticity, fatigue, creep and bond/contact mechanics where linear elasticity fails.
- Complete blanket breeding, tritium processing, power-cycle, controls and availability balances. Current target inventory and Carnot-limited estimates are not a plant model.
- Validate centrifuge discharge, extraction and separation against external voltage/current and assay data. The target solvers do not establish centrifuge performance.

Reviewable change groups are mesh/export correction, thermal/coolant kernels, elastic/balance kernels, beam/assembly transport, and reference UI. Keep these separate in future PRs. Preserve the original audit as historical evidence.

## Published benchmark and sensitivity campaign

See [the campaign report](reviews/physics-benchmarks-20261127/README.md) for measured-spectrum comparisons, both backing sweeps, combined cases and additional mesh checks.
Use `output/benchmark-sensitivity-report-v5/` for the corrected photon alignment and energy-band integration.
The earlier v4 report is historical.
The experiments show disagreement. They do not qualify the device. The recorded app reference remains unchanged.

## Offline follow-up

See [benchmark, plasticity and delayed-heating checks](reviews/physics-validation-next-20261127/README.md).
This adds the FNG AISI316 pilot, incremental J2 equilibrium, known-isomer excitation accounting and frozen delayed-snapshot thermal checks.
The follow-up records unresolved benchmark discrepancies, detector precision, clamp-corner peak divergence and activation-energy gates explicitly. These results remain outside the app.

See [the corrected benchmark and convergence follow-up](reviews/physics-validation-followup-20261127/README.md).
It adds official FNG streaming comparisons, compliant-mount checks and time-dependent delayed-only thermal verification.
Its numerical checks do not close the device qualification gates.

See [the remaining-gate checks](reviews/physics-validation-remaining-20261127/README.md) for the newer sampling and activation sensitivity trials.
They include independent seeds, separate support refinements, and explicit unsuccessful sampling records.
No new app reference is published.

## Independent source-resolution export

For a fresh calculation, the export command accepts an optional fourth path after the engineering case.
That JSON file can specify `depthCells`, `backingCells`, and `samples`.
The target solver checks their admitted ranges.
Without this path, the exporter retains 32 backing cells and 160 output intervals.
A retained completed run keeps its original mesh and history; it cannot accept a resolution change.
The export records the resolution-file hash when supplied.

```sh
node_modules/.bin/tsx scripts/export-engineering-run.ts \
 output/delivered-input.json output/fresh-source.json \
 output/engineering-case.json output/resolution.json
```

Example resolution input:

```json
{"depthCells":16,"backingCells":32,"samples":160}
```

Use the [declared follow-up](requirements/studies/S-02-TARGET.md#follow-up-depth-sampling-and-coolant-refinement) before running the full refinement campaign.

```sh
env OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 \
 /Users/noahs/Developer/salamander-env/envs/moose/bin/python \
 scripts/run-target-resolution.py output/graduate-target-refinement-20261129 \
 output/fresh-target-resolution
```

The campaign keeps radial and thermal time resolution fixed while varying each new dimension separately.
Each case retains its source, thermal field, input hashes, and independent energy audit.
A passing result applies only to the stated comparison and source history.

## Bound source-forcing error before another thermal solve

This check applies to two source exports on the same thermal grid with identical retained times.
Keep thermal properties, initial temperature, inlet, and flow history unchanged.
The source-integrator tolerances can differ; the thermal timesteps must remain identical.
This restriction matters because the bound measures changed forcing, not changed discretization or material physics.

Let C be the diagonal matrix of positive cell heat capacities.
Let K contain the conduction, wall-transfer, and upwind coolant terms.
One implicit thermal step has matrix A = C + Δt K.
Its off-diagonal entries are nonpositive, and its row sums are at least the corresponding heat capacities.
For this positive transport system, the inverse of A is nonnegative.
Thus a uniform temperature-error barrier cannot grow without changed forcing.

For temperature-error vector e and power-error vector δP:

```math
A e^{n+1}=C e^n+\Delta t\,\delta P^n,
\qquad A^{-1}C\mathbf{1}\leq\mathbf{1}.
```

Define μ as the largest absolute power difference divided by its cell heat capacity, in K/s.
Then the next maximum absolute temperature error is bounded by the previous error plus Δt μ:

```math
\|e^{n+1}\|_\infty\leq\|e^n\|_\infty+\Delta t\max_i\frac{|\delta P_i^n|}{C_i}.
```

Start with zero error when the initial states match.
Sum the increments over the left-held source intervals.
A source interval can contain many identical thermal substeps; their durations sum to that source interval.
The implemented bound includes radial beam weights and each depth cell's heat capacity.
The coolant receives no changed direct source in this comparison.

The new tests compare this bound with actual changed-forcing thermal solves for both backing conductivities and cooling-trip histories.
They also test zero difference, incompatible grids, changed beams, different times, and invalid powers or capacities.
These tests support the implementation; the positivity argument explains why the bound applies.
The bound can be conservative because it discards heat-transfer cancellation.
It does not estimate nuclear-data error, missing feedback, material uncertainty, or the exact continuous-source solution.

Before using this result, explain why a temperature-dependent conductivity or a changed inlet would require a different analysis.

## Independent deposition integration at a fixed composition

The [declared study](requirements/studies/S-02-TARGET.md#independent-deposition-integration-follow-up) separates beam integration from thermal-grid refinement.
The production beam path uses four substeps per film cell.
Changing the number of film cells changes both beam integration and thermal resolution.
The independent reference holds the cells and retained composition fixed.

Let \(N\) be material column in m⁻² and \(S(E)>0\) the stopping cross section in keV m².
Let \(f_T\) be the cell's fixed tritium fraction and \(\sigma(0.6E)\) the reaction cross section.
The projectile energy is \(E\), in keV. The factor 0.6 converts to the existing D–T centre-of-mass energy convention.
The exit energy satisfies

\[
N_{\rm cell}=\int_{E_{\rm out}}^{E_{\rm in}}\frac{dE}{S(E)}.
\]

Define accumulated reaction hazard and survival by

\[
H(E)=f_T\int_E^{E_{\rm in}}\frac{\sigma(0.6u)}{S(u)}\,du,
\qquad p(E)=\exp[-H(E)].
\]

The cell reaction probability is \(1-p(E_{\rm out})\).
Stopping heat and reaction-weighted projectile energy, per entering particle, are

\[
q_{\rm stop}=\int_{E_{\rm out}}^{E_{\rm in}}p(E)\,dE,
\qquad
k_{\rm reaction}=f_T\int_{E_{\rm out}}^{E_{\rm in}}E\,p(E)\frac{\sigma(0.6E)}{S(E)}\,dE.
\]

Integration of \(d[Ep(E)]/dE\) gives the independent beam-energy check:

\[
E_{\rm in}=E_{\rm out}p(E_{\rm out})+q_{\rm stop}+k_{\rm reaction}.
\]

Multiply these cell contributions by survival through the preceding cells.
Apply the existing reaction-energy partition and specified alpha deposition fraction.
Retain the existing massless interface absorption convention for the transmitted beam.
These choices isolate integration error without changing the physical model.

The reference uses composite Simpson quadrature and bisection for the exit energy.
Its analytic tests cover constant stopping, exponential attenuation, variable stopping, and the complete energy balance.
The output contains recalculated powers at retained compositions. It is not a new time-evolved target solution.
The reference shares physical stopping and reaction functions with production code.
Stopping uses composition normalized only within the admitted packing roundoff limit; reaction hazard retains the raw isotope population.
Agreement therefore cannot validate compound stopping, reaction data, straggling, or neutron/photon transport.

**Prediction question:** If the reaction cross section is zero, where must every unit of incident beam energy go?
Derive the stopping and transmitted terms before running the analytic control.
Then explain why energy conservation alone cannot establish the correct deposition profile.
