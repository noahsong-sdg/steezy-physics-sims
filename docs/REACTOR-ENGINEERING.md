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
