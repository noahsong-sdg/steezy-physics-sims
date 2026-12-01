# Paired Jacobian benchmark

Date: 2026-11-30. Status: complete and verified.

## Execution path

The central-difference solver repeats each radiation field for every parameter perturbation.
The analytic candidate propagates field sensitivities during a sweep and assembles the full balance derivative.
All 208 retained solution comparisons pass before this benchmark starts.
The comparison therefore isolates the Jacobian change from the earlier direct-field optimization.

The [declared protocol](JACOBIAN.md) records the corrected case list before measurements.
At 32 cells, use tau=1 and tau=100000.
At 128 cells, use tau=1000 and tau=100000.
Every case has theta=1, q=0.001, and quadrature 64/128.
The tau=1, 128-cell input does not exist in the retained campaign and is not fabricated.

Each case uses seven alternating pairs and identical retained input bytes.
All 56 calls must pass the existing balance and comparison criteria.
The runner records individual times, peak process RSS, outputs, input identities, and binary identities.
It verifies both baseline raw manifests before measurements and executable identities again afterward.
The analytic executable must match the complete 208-call qualification record.
Both methods run as sequential native processes.
Other local checks can overlap, so the report must disclose concurrent local work.

## Command

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/bench_three_level_jacobian.py /tmp/three-level-fine /tmp/three-level-jacobian docs/reviews/graduate-three-level-native-20261130/jacobian-paired-summary.json /Users/noahs/Developer/plasma-private-data/three-level-jacobian-paired-20261130
```

The runner creates a fresh raw directory and preserves all attempted calls.
The final summary reports median times, median and maximum peak RSS, and speed ratios.
Do not use partial calls to claim a complete benchmark or adopt the candidate.
Faster execution does not close spatial convergence or physical validation.

## Implementation checks

Python byte compilation passes for the new runner.
Both TypeScript typechecks, build, site check, and diff checks pass.
The build retains its existing warning about chunks larger than 500 kB.
The benchmark does not change the default solver, browser calculations, or saved-data formats.
The analytic derivative arrays can increase memory even if they reduce elapsed time.
Report that tradeoff before choosing the solver for larger meshes.

## Complete result

All 56 calls pass balance and retained-solution comparisons.
Verification checks 169 raw artifacts, both binaries, the qualification summary, baseline summaries, and the runner identity.
It checks every exact input and recomputes solved-state comparisons, medians, and speed ratios.

| tau | Cells | Central median seconds | Analytic median seconds | Speed ratio | Central median RSS bytes | Analytic median RSS bytes |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 32 | 2.79970654 | 0.231890917 | 12.073 | 1966080 | 2195456 |
| 100000 | 32 | 5.36874921 | 0.427465458 | 12.559 | 1949696 | 2293760 |
| 1000 | 128 | 58.9385546 | 4.38630529 | 13.437 | 2572288 | 5505024 |
| 100000 | 128 | 61.5696285 | 3.42169979 | 17.994 | 2539520 | 5488640 |

The original analytic candidate is faster in these four local comparisons and uses more process memory.
Concurrent local work changes elapsed times. These ratios are not isolated-machine or general performance guarantees.
The [separate compact comparison](JACOBIAN-COMPACT.md) supports lower memory for the compact analytic candidate, with mixed timing changes.
Do not multiply ratios from separate concurrent-work studies into a new measured result.

## Solver selection for further refinement

Select the compact analytic candidate for the declared 256/512-cell study.
It passes derivative checks, all 208 retained-input comparisons, and its paired correctness checks.
Its memory use is lower than the original analytic candidate in both tested 128-cell cases.
The timing tradeoff is small compared with the measured central/analytic cost difference in these bounded cases.
This choice avoids changing accuracy criteria or replacing the existing dense Newton method.
It does not establish a globally optimal solver or a large-mesh performance guarantee.
The separate extended executable passes all 208 compatibility inputs.
The default unflagged solver remains central differences.
Spatial convergence and quantitative app radiation-loss admission remain open.
