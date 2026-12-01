# Compact Jacobian storage protocol

Declared 2026-11-30 before implementation and measurements.

The analytic candidate retains a 3 by 3 transition-rate derivative for each cell and parameter.
Only two incoming and two outgoing derivatives are needed for the solved balance rows.
The first 128-cell benchmark pair shows higher analytic peak RSS than central differences.
This observation motivates a separate storage change; the original benchmark remains unchanged.

Accumulate the incoming and outgoing field contributions directly for levels 1 and 2.
Add local population contributions after all line rates are available.
Reuse incoming-derivative storage for the final Jacobian.
Preserve the normalized residual derivative and every solver control.
This reduces these dense arrays from 22N² to 8N² scalar values, excluding field storage.
It does not make the whole solver linear in memory.

Require all forty analytic-build tests to pass, including the extrapolated derivative checks.
Replay all 208 retained inputs with a separate source archive and executable.
Use the same population, power, and balance limits as the original candidate.
Then compare the original and compact analytic executables on identical retained 128-cell inputs.
Use tau=1000 and tau=100000, theta=1, q=0.001, quadrature 64/128.
Use seven alternating pairs per case, sequential processes, and preserve all 28 calls.
Require every solve to pass balance and comparison checks.
Report individual samples, median times, median peak RSS, executable identities, and concurrent local work.
Do not overwrite either executable used by the active central/analytic benchmark.
No claim about physical validation, spatial convergence, or app admission changes.

## Implementation and current checks

The candidate now accumulates field contributions directly into the two solved incoming and outgoing balance rows.
Level zero has no independent residual row because population normalization supplies its constraint.
All three radiative lines still contribute to the solved rows through their upper and lower levels.
Local population derivatives still use the complete collision and radiative rates.
The normalized residual derivative is unchanged.

The incoming array becomes the final Jacobian after each row is normalized.
This avoids a separate final Jacobian allocation and the full intermediate transition-rate derivative array.
It preserves the current dense Newton method and avoids an unrelated sparse-solver change.

`rustc --edition=2021 --cfg analytic_jacobian --test scientific/electron-applicability/three_level_transfer.rs -o /tmp/three-level-compact-tests`
and `/tmp/three-level-compact-tests --nocapture` pass all forty tests.
The maximum extrapolated-reference Jacobian difference remains 5.87228044e-11.
Both TypeScript typechecks, build, site check, and diff checks pass.
The build retains its existing warning about chunks larger than 500 kB.

The [complete 208-input replay](compact-summary.json) passes using a separate executable and source archive.
Verification checks 625 raw artifacts, all candidate sources, executable and runner identities, and three baseline summary identities.
It also verifies exact input bytes and recomputes every population and power comparison.
The maximum population difference is 1.17827970e-12; the maximum relative escaped-power difference is 2.62390110e-12.
Executable: `/tmp/three-level-compact`.
Sources: `/Users/noahs/Developer/plasma-private-data/three-level-compact-candidate-20261130`.
Raw replay: `/Users/noahs/Developer/plasma-private-data/three-level-compact-coupled-20261130`.
The default central-difference solver remains unchanged.
Neither the original analytic binary nor the active paired benchmark binary is overwritten.

## Paired storage measurement

The declared [28-call original/compact benchmark](compact-paired-summary.json) is complete and verified.
The runner requires both complete 208-call qualification records and their matching executable identities.
It verifies baseline raw manifests and alternates method order over seven pairs per case.
It checks executable identities again after the last call.
All inputs, outputs, timings, peak RSS, and failed decisions are retained.
Both benchmark campaigns can overlap; their reports disclose concurrent local work.
Partial observations do not establish the complete memory or speed result.

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/bench_three_level_compact.py /tmp/three-level-jacobian /tmp/three-level-compact docs/reviews/graduate-three-level-native-20261130/compact-paired-summary.json /Users/noahs/Developer/plasma-private-data/three-level-compact-paired-20261130
```

The runner passes Python byte compilation.
No final adoption decision or larger-mesh acceptance run has occurred.

## Complete measurement result

All 28 calls pass balance and retained-solution comparison checks.
Verification checks 85 raw entries, both executable identities, both qualification summaries, baseline summaries, and the runner identity.
It also checks exact retained input bytes, recomputes solved-state comparisons, and verifies medians from all seven samples.

| tau | Original median seconds | Compact median seconds | Original median RSS bytes | Compact median RSS bytes |
| --- | --- | --- | --- | --- |
| 1000 | 4.507759708 | 4.835107584 | 5521408 | 3407872 |
| 100000 | 5.030838458 | 4.798649375 | 5554176 | 3424256 |

Median peak RSS decreases by about 38% in both cases.
The compact candidate takes about 7% longer in the first case and about 5% less time in the second.
Thus, the result supports lower process memory, not a general speed gain.
The central/analytic benchmark overlaps these measurements and remains active.
Treat times as local concurrent-work measurements, not isolated hardware performance.
The compact candidate is the lower-memory analytic option for these tested cases.
The full central/analytic comparison remains required before adoption for further refinement.
Spatial convergence, physical validation, and app admission remain open.
