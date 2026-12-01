# Finite-window electrical response affected by a negative distribution

Date: 30 November 2026. Protocol commit: `b44cc862`.

## Question and cause

The preceding power screen found a first-order distribution that becomes negative somewhere in each case.
A pointwise maximum does not show how much of the response integral uses those energies.
In simple terms, one extreme value cannot show whether most calculated heating depends on the inconsistent approximation.

The new diagnostic measures this contribution without changing the preceding fields, collision data, or atomic calculations.
Its [protocol](../../requirements/studies/S-01-ELECTRICAL-EXPOSURE.md) was committed before execution.
This is preferable to adding an untested nonlinear closure or an assumed collision-data tail.
It answers the missing diagnostic question while preserving the failed physical screen.

## Calculation

For each retained state, write the assumed angular distribution as f0 times (1 + A cos(theta)).
The negative angular mass relative to the isotropic shell population is (A - 1) squared divided by (4 A) when A > 1.
It is zero otherwise.
The diagnostic integrates this signed approximation; it does not replace it with a clipped or normalized distribution.

The Rust calculation reports window probability, affected window-probability fraction, affected dissipative-response fraction, and negative mass per window population.
The response fraction uses the parallel or perpendicular dissipative coefficient under the unchanged electrical boundary condition.
Hall current supplies no heating under that condition.

The calculation splits each log-log cross-section segment at its analytic stationary point and unit-amplitude crossings.
It finds crossings by bisection and integrates each smooth piece with composite Simpson quadrature.
Refinement uses 128, 256, and 512 intervals per piece.
Independent Python calculations use numerical segment optimization, Brent root finding, and adaptive quadrature.
An incomplete-gamma integral separately checks full-Maxwellian probability within the supplied window.

## Result

All 108 rows pass the declared numerical comparison across 36 cases and three resolutions.
The largest finest/independent absolute difference is 7.217e-15, below 1e-6.
The largest finest/refined absolute difference is 6.817e-14, below 1e-6.
In all 36 cases, more than half of the finite-window dissipative response comes from energies where A > 1.
The inconsistency therefore affects a substantial part of this conditional response integral.

This is not an error bound for current, heating, or device performance.
The result uses the existing fields calculated from a partial conductivity contribution.
Missing energy ranges and collision operators can change those fields and the response.
No actual electron distribution or Marathon operating condition was measured.
Complete collision data and a justified distribution calculation remain necessary for physical electrical coupling.

## Reproduction and checks

Use the scientific Python environment and run:

```sh
python scientific/electron-applicability/run_electrical_exposure.py ELASTIC_DIRECTORY RETAINED_POWER_DIRECTORY NEW_PRIVATE_OUTPUT_DIRECTORY
```

The retained power directory is `/Users/noahs/Developer/plasma-private-data/open-adas/electrical-power-20261130`.
The new run is `/Users/noahs/Developer/plasma-private-data/open-adas/electrical-exposure-20261130`.
The runner verifies the preceding run and audit identities before execution.
It rejects existing output directories and preserves failed outputs.
Raw state-dependent values remain private.
The [public summary](../../../output/graduate-electrical-exposure-20261130/evidence-summary.json) records aggregate checks and artifact identities.

The native calculation took 0.260 seconds with peak resident memory of 1,835,008 bytes.
This excludes compilation and independent audit cost and is not a language performance comparison.

Checks completed:

- `rustc --edition=2021 --test scientific/electron-applicability/electrical_exposure.rs`: builds; execution passes nine tests, including three new controls.
- `python -m unittest test_electrical_exposure` from the scientific source directory: four tests pass.
- The Python tests check analytic angular integration, all/none/zero response, nine malformed persisted-data variants, and stale source/output identities.
- The Rust tests also check an interior super-unit interval with two crossings.
- Native run and independent audit: all 108 rows pass.
- `npm run typecheck`: pass.
- `npm run typecheck:infrastructure`: pass.
- `npm run build`: pass, with the existing large-chunk warning.
- `npm run check:site`: pass.
- `git diff --check`: pass.

No interface or persisted app format changes.
No physical app integration or deployment occurs.
This adds partial G-03 and G-05 evidence; it does not close S-01 or graduate acceptance.
