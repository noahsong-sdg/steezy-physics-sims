# Electron-timescale applicability screen

## Question and decision

The coupled lithium pilot passes its numerical tests but assumes thermal electrons.
This screen asks whether Coulomb collisions provide a clear timescale justification for that assumption.
It evaluates 18 initial state/forcing combinations and 54 finest-run endpoints.
The 18 initial combinations contain six distinct initial plasma states under three heating choices.
These 72 evaluations are diagnostic snapshots, not independent experiments or a bound over complete trajectories.

**Decision:** Keep the pilot as numerical evidence. Its Maxwellian-rate applicability remains unestablished.
At 42 snapshots, the faster local temperature/charge change is quicker than the approximate electron collision time.
Only 18 snapshots have a change time at least ten times that proxy.
The factor ten is descriptive. No physical acceptance threshold was declared.
These counts do not establish a measured non-Maxwellian distribution.

## Definition and source

Use the [2009 NRL Plasma Formulary](https://www.govinfo.gov/content/pkg/GOVPUB-D210-PURL-LPS118567/pdf/GOVPUB-D210-PURL-LPS118567.pdf), printed pages 34 and 37–38.
Its electron–electron Coulomb logarithm uses temperature in eV and density in cm^-3.
Combine that logarithm with the basic electron collision-time prefactor `3.44e5 Te^1.5/(ne lnLambda)` seconds.
Call the result a collision-time proxy. It is not an exact distribution-relaxation time.
The approximation already assumes thermal, weakly coupled Coulomb physics; its use is a consistency check.
The source also gives restrictions on collisional transport and magnetic scales.
Do not replace electron–neutral cross sections with its generic neutral estimate for this lithium calculation.

Use electron-only Debye length from SI constants and electrons per Debye sphere.
Use angular frequencies consistently for plasma and cyclotron diagnostics.
The thermal gyroradius uses perpendicular speed `sqrt(2 e Te/me)`.
Magnetic diagnostics use 0.5 T conditionally; the uniform pilot itself has no magnetic transport equation.
These estimates do not establish magnetized transport coefficients.

## State-change calculation

Calculate mean-charge rate from the adjacent reaction fluxes.
Calculate potential-energy rate from those fluxes and the ground-state ionization energies.
The coupled energy equation then gives:

`dTe/dt = (H - R - dPotential/dt - 1.5 Te dMeanCharge/dt)/(1.5 MeanCharge)`.

Use `Te/abs(dTe/dt)` and `MeanCharge/abs(dMeanCharge/dt)` where defined.
A zero derivative has no finite local change time; no denominator floor is used.
Compare the shorter available time with the collision proxy.
The shared restricted rate data determine the change rates; the Coulomb diagnostic is a separate Rust calculation.
A Python calculation independently checks all eight Rust outputs at every snapshot.

## Findings and limits

The thermalization screen changes the next physical task.
An electron-distribution calculation or an applicable independent distribution measurement is needed before admitting this closure for a device.
It must assess inelastic energy loss and electron collisions under the relevant forcing and magnetic conditions.
Electron–neutral elastic scattering alone must not be treated as proof of energy-distribution equilibration.
Excited-state response, photon escape, and wall assumptions also remain open.

The plasma-frequency diagnostic describes a faster charge-response scale than the local evolution at these snapshots.
That does not establish quasineutrality near walls or across unresolved spatial gradients.
The magnetic and weak-coupling estimates are finite; a finite estimate is not a physical qualification.
Detailed ranges and all state-dependent values remain with the local restricted-data evidence.
No results enter the app and no existing acceptance criterion changes.

## Evidence and reproduction

Three Rust tests passed: density/unit scaling, magnetic-frequency identity, and invalid-domain rejection.
All 72 independent formula comparisons passed within 1e-11 relative difference.
Local evidence is in `/Users/noahs/Developer/plasma-private-data/open-adas`.
Files include `electron-regime.csv`, `audit-regime.py`, `regime-evidence.json`, and the retained NRL source PDF.
The audit verifies the upstream atomic-data hashes through the coupled-pilot reference.
The [OPEN-ADAS terms](https://open.adas.ac.uk/terms-and-conditions) continue to govern restricted input data.

From the repository root, run:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/electron-applicability/electron_regime.rs -o /tmp/electron-regime-tests
/tmp/electron-regime-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/electron-applicability/electron_regime.rs -o /tmp/electron-regime
/Users/noahs/Developer/salamander-env/envs/moose/bin/python /Users/noahs/Developer/plasma-private-data/open-adas/audit-regime.py
```

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
`git diff --check` passed. The existing bundle-size warning remains.
No browser behavior changed. No browser runtime check was run.
