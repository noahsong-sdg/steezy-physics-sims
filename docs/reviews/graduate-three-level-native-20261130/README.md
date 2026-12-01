# Coupled native three-level populations

Date: 30 November 2026. Status: initial independent and coupled quadrature comparisons complete; spatial qualification open.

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
solver. The verified baseline is now complete and the coupled quadrature campaign is
running in its fresh declared directory. No quadrature acceptance decision is yet available.

`python -m unittest discover -s scientific/electron-applicability -p 'test_three_level_native_quadrature.py'`
passes two tests. An incomplete baseline cannot create a new campaign directory;
truncated and nonfinite state outputs are rejected. Python compilation, both
project typechecks, build, and site check pass. The known chunk warning remains.

After a complete, verified baseline, run with fresh output and raw paths:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/check_three_level_native_quadrature.py /tmp/three-level-transfer docs/reviews/graduate-three-level-native-20261130/summary.json /Users/noahs/Developer/plasma-private-data/three-level-native-20261130 docs/reviews/graduate-three-level-native-20261130/quadrature-summary.json /Users/noahs/Developer/plasma-private-data/three-level-native-quadrature-20261130
```

## Complete initial native comparison

All 108 continuation steps pass native qualification. All sixteen requested
comparisons pass against the retained analytic-kernel reference; see the
[initial native summary](summary.json). The largest absolute cell-population
difference is 5.95973e-10 (limit 1e-6), and the largest relative escaped-power
difference is 2.67786e-10 (limit 1e-5).
Maximum native residual is 9.33324e-13. Maximum relative energy discrepancy
is 2.57771e-10. All population, opacity, normalization, and bound checks pass.

All 325 raw identities (108 input/output/timing triplets plus the call log),
the manifest, sixteen reference identities, six source identities, and executable
hash are verified. Exact source copies remain with the private raw campaign.
Peak native per-call RSS is 1,933,312 bytes (1.84 MiB); summed measured call
duration is 372.62 seconds. These are campaign observations, not a controlled
language speed comparison. The Python reference was not timed under the same
protocol, so these values establish no Rust speedup over Python.

This establishes initial independent discrete-method agreement for the synthetic
eight-cell model. It does not establish coupled quadrature or spatial convergence,
real rates, physical device cooling, or app admission. The declared coupled
quadrature campaign has started after verification of the complete baseline.

## Completed coupled quadrature result

All sixteen cases and 48 re-solves pass the unchanged criteria. See the
[quadrature summary](quadrature-summary.json). Maximum population changes are
5.94122e-10 for combined/angular refinement and 1.01253e-13 for frequency
refinement, against the 1e-6 limit. Maximum relative escaped-power changes are
7.40714e-10 combined, 2.67925e-10 angular, and 7.41344e-10 frequency, against
1e-5. Every native population and energy qualification also passes.

All 145 raw identities, the manifest, five source identities, executable hash,
and baseline summary/manifest identities are verified. Exact source copies
remain with the private quadrature campaign. The [spatial protocol](SPATIAL.md)
defines the next independent convergence requirement. These results qualify
coupled quadrature for the declared eight-cell cases only, not spatial accuracy,
real-device cooling, or app admission.

## Spatial implementation and active campaign

The original solver fixed eight rate/population rows and sixteen Newton unknowns.
Those fixed sizes prevented the declared mesh comparison. The extension derives
these sizes from the mesh while retaining the same equations and arithmetic order.
The old five-value header and its sixteen-value initial vector still select eight
cells. A six-value header adds an explicit cell count of 8, 16, or 32, followed
optionally by exactly twice that count of initial log gaps. Other sizes are rejected
before the solve. The existing two-level program remains unchanged.

The spatial runner verifies both preceding campaigns and their archived sources.
It first repeats all 108 original native inputs and requires byte-identical output.
Only then does it split each accepted cell into two children and solve 16 and 32
cells. Nested physical fractions preserve each level's inventory. Mean population
and local volume-weighted L1 differences are checked separately, so opposite local
errors cannot hide behind a conserved mean. Both final-grid quadrature checks
re-solve populations. Failed steps remain unresolved without alternate starts.

Twelve Rust tests pass (including inherited controls). Three native Python tests
and two spatial Python tests pass. They include explicit-eight versus legacy
output identity, a sixteen-cell solve, declared sizes, old initial-vector handling,
invalid inputs, conservative splitting, noninversion, and equal-mean/local-error
discrimination. Both typechecks, build, and site check pass; the known chunk
warning remains. Git diff checks pass. No app or saved-run schema changes.

The full compatibility/spatial campaign is running:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/check_three_level_spatial.py /tmp/three-level-spatial docs/reviews/graduate-three-level-native-20261130/summary.json /Users/noahs/Developer/plasma-private-data/three-level-native-20261130 docs/reviews/graduate-three-level-native-20261130/quadrature-summary.json /Users/noahs/Developer/plasma-private-data/three-level-native-quadrature-20261130 docs/reviews/graduate-three-level-native-20261130/spatial-summary.json /Users/noahs/Developer/plasma-private-data/three-level-native-spatial-20261130
```

The source and runner remain fixed during this campaign. Neither partial outputs
nor a compatibility pass establish spatial acceptance. A complete result and
verified manifest remain required before any resolution claim.

## Mesh-extension compatibility result

The [compatibility summary](spatial-compatibility-summary.json) records 108/108
retained native outputs as byte-identical after the variable-mesh extension.
An independent file comparison checked each retained CSV against its new raw
output. This establishes compatibility of the old input path; it does not
establish spatial convergence. The declared 16/32-cell and final-grid quadrature
campaign remains active. No active solver source was changed for this record.

## Completed 16/32-cell campaign

The [spatial summary](spatial-summary.json) records sixteen cases and 64 native
solves. All solves pass the original balance criteria; all sixteen cases pass
final-grid angular and frequency refinement. Seven cases pass the complete
spatial criteria; nine fail. The process exits 1 as required for these failures.
The maximum relative escaped-power change is 0.0883192043 (8.83%).
The tau=1, theta=1, q=0.1 case passes power refinement but fails the local
population criterion (5.54e-4 against 1e-4). This demonstrates why both
profile and integrated-output checks remain required.

Verification checked all 409 raw manifest entries, six source identities, the
executable, and both prior-summary identities. Exact sources were then archived
beside the raw results. No criterion was changed. The completed compatibility
gate remains 108/108 byte-identical outputs. Further spatial refinement, physical
validation, and app admission remain open. The separately archived direct-sweep
candidate is now being compared with these exact 64 retained inputs.

## Completed extended spatial campaign

The [1024/2048-cell results](EXTENDED-RESULT.md) pass three of five cases after independent verification.
One spatial failure and one linear-solver failure remain open.
Physical validation and app admission remain closed.

## Preserved budget replay and study priority

The [244-input larger-budget replay](GMRES-BUDGET-REPLAY-RESULT.md) completed and passed independent verification.
Its raw data, fixed executable, sources, helpers, console, and test log remain preserved.
The prepared extended replay is deferred while end-to-end separator and target studies take priority.
The default solver, unresolved spatial limits, physical qualification, and app admission remain unchanged.
