# Coupled native three-level populations

Date: 30 November 2026. Status: initial comparison campaign running.

## Gap and method

The fixed-population probe checks transport, but cannot establish a coupled native
population solution. The new separate `three_level_transfer.rs` solves the shared
three-state inventory and all three line fields together under the
[prospective protocol](PROTOCOL.md). The formal fields use the existing angular
sweep; the retained independent reference uses analytic cell-integral kernels and
SciPy least squares. Rust uses finite-difference Newton steps and a declared
residual-decreasing line search. No reference populations initialize the native
solve. Each continuation path starts from its own thin equilibrium and advances
only from a qualified native state.

The solver enforces positive normalized noninverted populations through log-gap
coordinates. It rejects undeclared inputs, failed iteration, bound-active states,
and unresolved energy or rate balance. Final diagnostics and populations are
printed before a final energy-qualification rejection, preserving that evidence.
The runner saves every attempted input, stdout, stderr/timing, and decision.
Requested comparisons are kept separate from intermediate steps.

## Initializer correction

The first thin-equilibrium test failed. Gaussian elimination with a normalization
row introduced cancellation in very small upper-state populations. In simple
terms, subtraction lost digits that the small population needed.
The initializer now uses the exact three-state stationary distribution: each
root weight is the sum of its three directed spanning-tree rate products.
All terms are positive. Normalizing these weights avoids subtraction and leaves
the original rates and test threshold unchanged. The all-level thin-balance test
passes for all four theta/q combinations. The Newton linear system still uses
partial-pivot elimination; its separate residual checks remain required.

## Checks

- `rustc --edition=2021 --test scientific/electron-applicability/three_level_transfer.rs -o /tmp/three-level-tests` and `/tmp/three-level-tests`: 11 pass, including inherited mesh, sweep, and linear controls plus the new thin/domain test.
- `python -m unittest discover -s scientific/electron-applicability -p 'test_three_level_native.py'`: 2 pass, covering low-depth energy, reflection symmetry, normalization, warm-state handoff, and invalid inputs.
- `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site`: pass. The existing large-chunk warning remains.

The existing two-level program is unchanged in this commit. There is no app
calculation, persisted schema, external-data permission, or network change.
This is a local synthetic scientific solver, not an admitted cooling model.

## Running campaign

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/electron-applicability/three_level_transfer.rs -o /tmp/three-level-transfer
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/check_three_level_native.py /tmp/three-level-transfer /Users/noahs/Developer/plasma-private-data/three-level-reference-continuation-20261130 docs/reviews/graduate-three-level-native-20261130/summary.json /Users/noahs/Developer/plasma-private-data/three-level-native-20261130
```

Use a fresh raw directory on repetition. Partial call logs do not establish whole
campaign completion. A complete summary and verified identities are required.
Even complete agreement leaves coupled quadrature and spatial convergence,
physical atomic-rate applicability, charge/energy feedback, cylindrical geometry,
physical validation, and app admission open.

## Prepared coupled quadrature check

Fixed-population transfer checks cannot bound the response of solved populations
to quadrature. The separate [quadrature protocol](QUADRATURE.md) and
`check_three_level_native_quadrature.py` now define that next test.
It verifies a complete accepted baseline, its executable and every raw manifest
entry before creating new outputs. It then solves each requested case at three
higher-order settings from the native baseline parameters, retaining independent
angular, frequency, and combined comparisons. No reference populations supply
starting states. Failed solves and comparisons remain failures.

This is the smallest extension that tests coupled quadrature: it reuses the
existing native executable and does not change the active baseline runner or
solver. The code is prepared; the campaign has not started because the baseline
is still running. That dependency is scientific evidence, not a user-approval step.

`python -m unittest discover -s scientific/electron-applicability -p 'test_three_level_native_quadrature.py'`
passes two tests. An incomplete baseline cannot create a new campaign directory;
truncated and nonfinite state outputs are rejected. Python compilation, both
project typechecks, build, and site check pass. The known chunk warning remains.

After a complete, verified baseline, run with fresh output and raw paths:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/check_three_level_native_quadrature.py /tmp/three-level-transfer docs/reviews/graduate-three-level-native-20261130/summary.json /Users/noahs/Developer/plasma-private-data/three-level-native-20261130 docs/reviews/graduate-three-level-native-20261130/quadrature-summary.json /Users/noahs/Developer/plasma-private-data/three-level-native-quadrature-20261130
```
