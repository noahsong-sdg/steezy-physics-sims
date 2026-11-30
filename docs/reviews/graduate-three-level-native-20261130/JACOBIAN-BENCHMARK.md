# Paired Jacobian benchmark

Date: 2026-11-30. Status: running; no complete performance conclusion.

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
