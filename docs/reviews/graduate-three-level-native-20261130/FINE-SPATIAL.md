# Multilevel finer-mesh study

Declared before larger-mesh implementation or solves, 30 November 2026.

## Question and retained failure

Nine of sixteen cases fail the 16-to-32-cell spatial criteria. All sixteen pass
final-grid quadrature; all 64 solves pass balance. The next study asks whether
finer physical cells resolve the failed outputs under the same synthetic model.
It does not change rates, geometry, boundaries, or any acceptance threshold.

## Prerequisites and compatibility

Require complete verified direct-sweep comparisons (108 baseline and 64 spatial
calls), complete 172-input byte-identical quadrature-reuse qualification, and the
paired dense/direct timing record before adopting the direct evaluator. Archive
all source versions and binaries. Extend the declared cell-size domain in a
separate change. Require the extended program to reproduce all 172 retained
reuse outputs byte for byte before larger-mesh acceptance runs. No historical
raw artifact or executable may be overwritten.

## Refinement sequence

For each of the nine failed cases, begin with its retained balanced 32-cell
state. Use the same nested logarithmic physical mesh. Split each cell's log-gap
coordinates into two identical children, verify physical-width nesting and each
level's volume inventory at 1e-12, then solve 64 and 128 cells. A balanced state
can initialize a finer solve even if its spatial resolution is unresolved.
Do not initialize from a failed balance, alter Newton controls, or substitute a
new fitted state. Retain every failed solve and stop its refinement path.

Assess 64-to-128 changes against the original criteria: each volume-mean
population absolute change <=1e-4, each volume-weighted local L1 population
change <=1e-4, and relative escaped-power change <=1e-3. Record 32-to-64
changes separately. A pass needs all three, not only power or mean agreement.
A failed criterion remains open; inspect cost and convergence before a later,
separately declared 256/512-cell extension. This first finer study does not
establish an error bound or assume an asymptotic order from two meshes.

At 128 cells re-solve with 128/128 and 64/256 quadrature from the balanced
64/128 state. Require maximum cell-population change <=1e-6 and relative escaped
power change <=1e-5. Every solve must meet the unchanged residual, normalization,
bound-distance, and energy criteria. Retain these quadrature results even when
spatial criteria fail. Run new scientific calls sequentially and save peak RSS,
elapsed time, exact inputs, outputs, hashes, source copies, and rejected cases.

## Scope

The seven previously passing cases keep their original bounded evidence; this
study cannot strengthen them without new calculations. The nine unresolved cases
are not removed from the campaign denominator. Any reported combined result
must identify the different final meshes. Physical validation, atomic-rate
applicability, charge/energy coupling, and app admission remain open.

## Preparation checks

The conservative initialization helper now accepts 32- and 64-cell coarse
states, as needed for the declared 64/128 sequence. Its equations are unchanged.
The original source copy remains archived with the completed 16/32 study.
`python -m unittest discover -s scientific/electron-applicability -p
test_three_level_spatial.py` passes both tests; inventory and noninversion checks
now cover coarse sizes 8/16/32/64. Existing local-error cancellation and changed
mesh rejection controls also pass. The Rust domain extension and acceptance
runs remain pending; this preparation does not claim larger-mesh convergence.

## Solver extension and cost fix

The separate three-level solver now uses the qualified direct field evaluation
with frequency-node reuse. The previous path built each full transport matrix
only to multiply it by the current source. A scalar intensity sweep computes
that same field with less work and storage; the verified coupled comparisons
justify this replacement. It avoids changing Newton's method, physical rates,
line profiles, or boundary conditions.

The input/population domain now also accepts 64 and 128 physical cells, with
exactly two log-gap unknowns per cell. Invalid counts and mismatched vectors
remain rejected before solving. Thin stationary populations, finite-difference
steps, line search, and all acceptance criteria are unchanged. A separate
executable and archived source set preserve the dense historical calculation.
The 172-input compatibility campaign runs before any larger-mesh acceptance
calls. Implementation tests include the maximum declared population size,
actual low-depth 64/128-cell balance and reflection checks, the legacy header,
and rejection beyond the declared mesh domain.

## Execution and current gate

The extended solver passes 23 Rust tests and four native integration tests,
including actual 64/128-cell balance, reflection, and input-domain controls.
Both TypeScript typechecks, build, and site checks pass. The complete original
paired timing study and quadrature-reuse replay are verified. The extended
executable's own 172-output compatibility gate is complete: all outputs match
byte for byte. Verification checks 517 raw entries, archived and current source
identities, the executable, runner, and both prior summaries. No 64/128 acceptance
result is claimed from these implementation tests.

After that gate is complete and verified, run:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/check_three_level_fine_spatial.py /tmp/three-level-fine docs/reviews/graduate-three-level-native-20261130/spatial-summary.json /Users/noahs/Developer/plasma-private-data/three-level-native-spatial-20261130 docs/reviews/graduate-three-level-native-20261130/fine-compatibility-summary.json docs/reviews/graduate-three-level-native-20261130/fine-spatial-summary.json /Users/noahs/Developer/plasma-private-data/three-level-fine-spatial-20261130
```

The runner verifies the complete retained raw manifest and compatible source
identities before new solves. It uses a fresh raw directory, saves every
attempted call, and records a final manifest and summary. It checks source
identities again before completion. Freeze its scientific source dependencies
until the campaign is terminal. A nonzero final exit for failed criteria is a
retained scientific result, not permission to change those criteria.

The [compatibility summary](fine-compatibility-summary.json) is retained.
The declared nine-case 64/128-cell acceptance campaign is complete and verified.
[All nine cases retain spatial failures](FINE-RESULT.md); all 36 solves and final-grid quadrature checks pass.
