# Direct-sweep component benchmark

Declared 30 November 2026 before benchmark execution.

Compare the retained matrix construction plus source multiplication against the
direct sweep for 32, 128, and 512 cells. Use the same release binary, angular
order 16, frequency order 64, nonuniform positive depths with scale 1000, and
nonuniform nonnegative sources. First compare all cell fields and total escaped
flux at absolute tolerance 2e-13. A mismatch rejects the optimization.

For each method and size use one untimed warmup followed by seven timed calls.
Alternate which method runs first on successive samples. Preserve every timing,
report medians and their ratio, and retain process-level peak RSS from separate
method invocations under `/usr/bin/time -l`. Each invocation checks its checksum
is finite. Record source and executable hashes. No speed threshold substitutes
for correctness. One local experiment provides bounded performance evidence,
not a general speed guarantee. The separate scientific campaign can contend for
CPU; disclose this and do not interpret wall time as an isolated-machine result.

This component result does not qualify a changed Newton solve or mesh. Coupled
correctness, speed, memory, independent comparisons, and resolution remain open.

## Results

All three component comparisons pass. Maximum field/flux absolute disagreement
is 3.78e-15, below the unchanged 2e-13 limit.

| Cells | Matrix/direct median time ratio | Matrix peak RSS, bytes | Direct peak RSS, bytes |
| --- | --- | --- | --- |
| 32 | 1.77 | 1,654,784 | 1,622,016 |
| 128 | 7.29 | 1,753,088 | 1,605,632 |
| 512 | 33.41 | 3,801,088 | 1,622,016 |

The [summary](direct-benchmark-summary.json) retains all seven timing samples per
method and source/executable identities. Raw stdout, timing records, and their
manifest are in `output/slab-direct-benchmark-20261130/`. Peak RSS includes runtime
and executable overhead; small differences are not precise allocation counts.
The memory measurements use one call per method/size, separate from timed runs.

Reproduce by compiling `scientific/electron-applicability/bench_slab_direct.rs`
with `rustc --edition=2021 -O` into a fresh executable. Run it once per size
(32, 128, 512) to obtain the accuracy row and alternating seven-sample timings.
For process memory, run `/usr/bin/time -l EXECUTABLE SIZE matrix` and repeat with
`direct`. Preserve stdout and stderr. Do not overwrite the original raw records.

Both methods use the same generated input, compiler, binary, and quadrature.
The direct method's linear sweep is the justified next coupled implementation
candidate. These measurements do not prove a converged physical solution or a
full-solver speed ratio; the finite-difference Jacobian and dense linear solve
still require their own checks.
