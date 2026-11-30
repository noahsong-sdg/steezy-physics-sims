# Coupled direct-sweep comparison protocol

Declared before candidate solves, 30 November 2026.

Keep the active spatial campaign sources and executable unchanged. Build a
separate archived candidate from the current sources, replacing only the
matrix/source contraction in the three-level evaluator with the checked direct
field and boundary flux. Retain the same initializers, Newton settings, input
domain, physical equations, and diagnostics. No larger mesh is introduced here.

Repeat all 108 retained eight-cell inputs, including their exact initial vectors.
Each candidate solve must independently pass the existing residual,
normalization, bound-distance, and energy criteria. Require maximum absolute
cell-population disagreement <=1e-6 and relative escaped-power disagreement
<=1e-5 against each retained result. Compare physical populations, not log
coordinates. Keep every attempted result, failure, source identity, and command.
Do not substitute optimizer success for physical qualification.

After the spatial campaign is terminal and its identities verified, repeat all
its 16/32-cell and final-grid quadrature inputs under the same criteria. Retain
the original convergence failures; algorithm agreement cannot remove them.
Only then consider replacing the production scientific evaluator.

Record elapsed time and peak RSS for each candidate call. Historical baseline
timings are descriptive only. For a speed claim, perform seven alternating paired
repetitions of both executables on the same retained inputs for tau 1 and 100000,
theta 1, q 0.001, at 32 cells. Compare median times and process peak RSS, disclose
concurrent work, and preserve samples. A speedup does not relax accuracy limits.
Physical validation and app admission remain open.

## Spatial replay implementation

`check_three_level_direct_spatial.py` requires the complete sixteen-case,
64-call dense spatial summary and verifies every raw manifest entry. It repeats
each retained input, including its exact initial vector and quadrature order.
It checks physical mesh identity before comparing populations and power. A
failed dense balance or candidate balance remains a failed comparison.
The expected spatial failure is not a reason to skip this algorithm comparison.

Two unit tests pass with
`python -m unittest discover -s scientific/electron-applicability -p
test_three_level_direct_spatial.py`. Controls reject population-only and
power-only disagreement, changed physical widths, nonfinite states, invalid
power, and mismatched state shape. This checks the comparison logic, not the
unexecuted full replay. The separately archived candidate also passes 23 Rust
tests, including its inherited mesh, quadrature, and balance controls.

## Completed eight-cell replay

All 108 candidate calls pass both independent balance qualification and the
retained-result comparison. Verification checked all 325 raw manifest entries,
five archived candidate sources, the runner, executable, and baseline summary.
Maximum absolute population disagreement is 9.953149416e-13; maximum
relative escaped-power disagreement is 4.553579736e-12. The process exits 0.
See [the complete summary](direct-coupled-summary.json). The separate 64-call
spatial replay remains active. Historical timing differences are not a paired
performance result, and the original spatial failures remain unresolved.

## Paired full-solver benchmark running

`bench_three_level_direct.py` implements the declared seven alternating paired
repetitions for the two 32-cell cases. It verifies the dense raw manifest,
retained dense executable, and candidate's completed 108-case baseline identity.
Each timed solve must also meet the existing balance and agreement limits.
Raw input, output, process timing, and peak RSS are retained for all 28 calls.
Executable identities are checked again before the final summary. The benchmark
records concurrent scientific work; its local timing result is not an isolated
machine or general performance guarantee. Python compilation passes. Complete
results and manifest verification remain pending.

## Completed spatial replay

All 64 spatial/quadrature candidate calls pass balance and comparison criteria.
Verification checked 193 raw artifacts, five archived candidate sources, the
executable, runner, and dense spatial summary. Maximum population disagreement
is 8.67361738e-13; maximum relative power disagreement is 1.161071239e-12.
See [the retained summary](direct-spatial-summary.json). This confirms algorithm
agreement for the retained meshes. The nine original spatial failures remain
open. Paired timing measurements remain active.

## Quadrature-reuse coupled qualification protocol

Declared before the new coupled runs. Create a separate archived candidate with
only the frequency-node reuse change from the completed direct candidate.
Repeat all 108 baseline and 64 spatial/quadrature inputs. Require return code 0
and byte-identical solved CSV output against each previously qualified direct
result. This stronger compatibility test preserves every population and balance
diagnostic, including iteration counts; it does not establish mesh convergence.
Verify both prior raw manifests before starting. Preserve every attempted input,
output, timing, failure, executable identity, and candidate source identity.
A mismatch leaves this change unqualified; do not relax to a looser threshold.
The old candidate and paired benchmark remain unchanged.

## Completed quadrature-reuse qualification

All 172 retained inputs finish with return code 0 and byte-identical solved
CSV output. Verification checks all 517 raw manifest entries, five archived
source identities, both prior summaries, the executable, and runner.
See [the exact replay summary](reuse-summary.json). This qualifies the bounded
algorithm change against the retained solved outputs. It does not resolve the
nine spatial failures. The paired dense/direct benchmark remains active.

## Completed paired full-solver timing

All 28 timed calls pass balance and agreement. Verification checks 85 raw
manifest entries, both executables, the runner, and both baseline summaries.
See [all paired samples](direct-paired-summary.json). Median dense/direct
time ratios are 1.448 at tau 1.0, 1.528 at tau 100000.0.
These measure the original direct candidate before frequency-node reuse.
Concurrent scientific work was present; the result is local performance
evidence. It does not establish a speed ratio for the newer reuse candidate.
