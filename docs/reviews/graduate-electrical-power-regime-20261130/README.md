# Electrical power demand and first-harmonic consistency

**Date:** 30 November 2026.\
**Decision:** Numerical comparison passes. All 36 declared combinations fail the pointwise first-harmonic positivity screen within the supplied window.

## Missing physical check

The new reaction/thermal pilot still prescribes heating.
The existing electrical tensor assumes a small response about an isotropic Maxwellian distribution.
An accurate tensor integral does not establish that assumption at the field needed to supply the heating.
In simple terms, a model for a small disturbance can become inconsistent when asked to supply a larger power.

The [prospective protocol](../../requirements/studies/S-01-ELECTRICAL-POWER-REGIME.md) was committed as `c5d4dfff` before execution.
The new offline Rust driver reuses unchanged atomic and elastic kernels.
It reads exact retained tensor rows without energy, temperature, density, or magnetic-field interpolation of that response table.
It does not connect a heating law to the app or alter the existing pilots.
This screen tests a prerequisite before adding an unsupported constitutive relation to the evolving model.

## Two distinct power demands

Let m be mean charge and P be potential energy per lithium nucleus.
Electron-plus-potential energy is Ue = 1.5 m Te + P, with temperature in eV.
Its balance is dUe/dt = H - R - Q.
Here R is radiation and Q is elastic transfer to heavy particles.

Instantaneous constant Ue requires H_U = R + Q.
Instantaneous constant Te requires H_T = R + Q + Pdot + 1.5 Te mdot.
Holding stored energy does not hold temperature when reactions change electron number and potential storage.
Neither condition holds the entire reacting state stationary.
The calculation preserves all signs; negative demand would require cooling rather than positive resistive heating.

With conductivity per electron density s, power per nucleus is H = m s Eprime squared/e.
Use the parallel coefficient for a parallel field.
Use the perpendicular dissipative coefficient when the transverse electric field is zero.
The latter condition permits transverse current; it is not the blocked-current boundary condition.
Hall current contributes no work against Eprime.
The study assumes stationary heavy particles and does not solve an electrode boundary-value problem.

## Perturbation calculation

The [retained tensor derivation](../../requirements/studies/S-01-ELECTRON-TENSOR-WINDOW.md) gives the first angular harmonic.
Its amplitude relative to the isotropic distribution is Eprime v/(Te nu) for parallel forcing.
For perpendicular forcing it is Eprime v/(Te sqrt(nu squared + omega squared)).
Here nu is the neutral momentum-transfer frequency and omega is electron gyrofrequency.
The Rust calculation finds the maximum throughout each log-log cross-section segment.
It tests endpoints and every analytic interior stationary point.
The independent Python calculation uses bounded scalar optimization in logarithmic energy on every segment, plus endpoints.
A synthetic cross section verifies an interior maximum, rather than only node sampling.

If amplitude exceeds one, some directions give a negative first-order angular distribution at that energy.
This is a pointwise consistency failure of this approximation.
It does not measure the actual distribution or quantify error in integrated current or heating.
A maximum below one would not establish linear-response accuracy or complete collision physics.

## Result and limits

All 36 temperature, field, orientation, and power-definition combinations exceed unit amplitude within 0.05–15 eV.
The largest relative numerical difference between implementations is 8.395e-15, below the declared 1e-6 criterion.
The magnetic-field and orientation combinations include exact symmetry-related cases; they are not independent physical observations.
State-dependent fields, demands, amplitudes, and energies remain in the private evidence directory.

The required fields use only the retained finite-window conductivity contribution.
They are not predictions from a complete physical conductivity model.
Missing energy ranges and collision operators can change the required field and the distribution response.
No conclusion about actual Marathon operating fields or measured non-Maxwellian electrons follows.
This study does not assign a smallness threshold or estimate an experimental error bar.

The result identifies an open consistency requirement for the proposed coupling.
Complete collision data and a justified electron-distribution calculation are needed before a physical heating law can be admitted.
An assessment of integrated observable error may also be necessary; the pointwise maximum does not provide that bound.
Electrical boundaries, walls, and device observations remain separate requirements.
Keep discharge and app acceptance open.

## Execution and evidence

The native screen completed in 0.196 seconds with peak RSS of 1,982,464 bytes.
These short-run measurements exclude compilation and independent audit cost.
They do not establish a language speed comparison.
The [public summary](../../../output/graduate-electrical-power-regime-20261130/evidence-summary.json) records numerical summaries and private evidence identities.

Private outputs are under `/Users/noahs/Developer/plasma-private-data/open-adas/electrical-power-20261130`.
Raw atomic and momentum-transfer data remain in their existing private directories.
No restricted numerical table or state-dependent result enters Git or the app.
The runner verifies source hashes and rejects an existing output directory.

The first runner preflight expected the generic status `PASS`.
The retained response evidence uses `TENSOR_WINDOW_PASS`.
It stopped before creating the output directory or running the native screen.
The corrected check requires the exact retained status, all 108 rows, and an empty failure list.
Two regression tests cover the actual record and stale/incomplete alternatives.
No scientific criterion changed.

Reproduce with the scientific Python environment:

1. Run `run_electrical_power.py` with atomic, elastic, and new private output directories.
2. Run `audit_electrical_power.py` with those directories.

The runner builds `electrical_power_regime.rs` with `rustc --edition=2021 -O`.
Checks completed:

- Build the Rust driver with `--test`, then execute it: 30 tests pass, including three new analytic/domain controls.
- `python -m unittest test_run_electrical_power`: two regression tests pass.
- Independent audit: all 36 numerical comparisons pass; five malformed persisted-output controls reject their inputs.
- `npm run typecheck`: pass.
- `npm run typecheck:infrastructure`: pass.
- `npm run build`: pass, with the existing large JavaScript chunk warning.
- `npm run check:site`: pass.
- `git diff --check`: pass.

These checks add evidence for S-01.02/S-01.03 and regime judgment under G-03.
They do not close the complete requirements or establish experimental validation.
