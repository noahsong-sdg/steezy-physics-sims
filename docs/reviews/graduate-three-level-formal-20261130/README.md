# Native transfer at three-level reference populations

Date: 30 November 2026. Status: higher-order fixed-population comparison passes 144/144; coupled admission remains open.

The independent reference supplies coupled populations but has no independent
native transfer comparison. The new fixed-population probe isolates this missing
check before introducing a native nonlinear solver. In simple terms, both methods
receive the same atoms and line sources; we compare the light they calculate.

`slab_formal_probe.rs` calls the existing Rust angular sweep through a crate-local
entry point. The only change to `two_level_transfer.rs` is that entry's visibility.
The probe checks its bounded input domain and outputs cell intensities and two
boundary fluxes. `check_three_level_formal.py` converts the retained line powers
to the same flux convention and compares all three lines of sixteen cases at
three quadrature settings. The analytic reference is unchanged.
This keeps the tested operator rather than duplicating its sweep arithmetic.

## Result

The [protocol](PROTOCOL.md) predates calculations. The [summary](summary.json)
retains all 144 decisions against the unchanged 1e-6 budgets.

| Angular/frequency order | Passing calls | Maximum source-normalized intensity error | Maximum boundary relative error |
| --- | --- | --- | --- |
| 32/128 | 46/48 | 1.51240e-6 | 7.88076e-7 |
| 16/128 | 29/48 | 1.72630e-5 | 1.24481e-5 |
| 32/64 | 44/48 | 1.51240e-6 | 3.34345e-6 |

A call also requires each comparison with 32/128 to pass the same budget.
The observed order dependence supports testing quadrature refinement next;
it does not yet prove the cause of every discrepancy.
Do not fit the populations or relax the criteria to obtain agreement.
All 288 raw input/output hashes, sixteen reference hashes, the manifest,
all five source identities, and the executable hash were verified.

## Checks and compatibility

`python -m unittest discover -s scientific/electron-applicability -p 'test_three_level_formal.py'`
passes two tests: independent uniform-source Gaussian escape/reflection, and invalid
input rejection. Both typechecks, build, and site checks pass. The existing large
chunk warning remains.

The rebuilt two-level executable is not byte-identical to the retained executable.
A separate sequential twenty-call output-compatibility campaign is running;
its results must be inspected before claiming preserved numerical behavior.
No app calculation, saved schema, network access, or data permissions change.
The new probe is a local scientific diagnostic.

## Reproduction

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/electron-applicability/slab_formal_probe.rs -o /tmp/slab-formal-probe
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/check_three_level_formal.py /tmp/slab-formal-probe /Users/noahs/Developer/plasma-private-data/three-level-reference-continuation-20261130 docs/reviews/graduate-three-level-formal-20261130/summary.json /Users/noahs/Developer/plasma-private-data/three-level-formal-20261130
```

Use a fresh raw directory for a new calculation. Preserve the failed campaign.
This phase does not solve native populations or establish spatial convergence,
physical cooling accuracy, or app admission. The full coupled native comparison
and its resolution checks remain required.

## Quadrature diagnosis and resolution

The [first follow-up](REFINEMENT.md) passes 142/144 calls; its
[summary](fine-summary.json) retains the two 32-angle intensity failures.
At 64/256, all 48 lines pass, with maximum intensity error 7.55162e-8.
Frequency refinement alone leaves the two failures. This isolates inadequate
angular resolution as the limiting error in those comparisons: too few angular
samples resolve the thin-line, near-parallel propagation contribution poorly.

The separately declared [higher-order confirmation](HIGH-ORDER.md) passes all
144 calls; see its [summary](high-summary.json).

| Setting | Maximum normalized intensity error | Maximum boundary relative error |
| --- | --- | --- |
| 128/256 | 1.89711e-8 | 1.86971e-9 |
| 64/256 | 7.55162e-8 | 4.65430e-8 |
| 128/128 | 1.89711e-8 | 1.86971e-9 |

Separate 64-to-128 angular and 128-to-256 frequency comparisons pass unchanged
1e-6 budgets. Maximum angular intensity change is 7.33360e-8; maximum frequency
boundary change is 7.53173e-10. The physical inputs and analytic kernels stay fixed.
Increasing only probe order is the appropriate correction: the evidence identifies
resolution sensitivity, so no change to rates, sweep equations, or tolerances is
needed. The main two-level program and its supported orders remain unchanged.

The runner retains its four-argument initial mode. Optional `fine` and `high`
profiles run the two declared follow-ups with the same comparison calculation.
Use the corresponding fresh private directories and summary paths.
Exact initial and intermediate sources remain with their respective raw campaigns.
Both follow-up manifests and all 576 raw input/output identities, reference
identities, and recorded source identities are verified. The final executable
hash is verified. All 288 prior probe outputs remain byte-identical.

Three focused tests now pass, including a public synthetic thin-line fixture
that reproduces the 32-angle failure and verifies the 64-angle correction against
the independent analytic operator. Oversized angular settings remain rejected.
Both typechecks, build, site check, and Git diff checks pass; the known chunk
warning remains. The twenty-call two-level compatibility campaign remains active.

This resolves the fixed-population quadrature discrepancy for the declared cases.
It does not close the native nonlinear population solve, its spatial convergence,
real-device cooling, or app admission.

## Completed two-level compatibility result

The sequential compatibility campaign is complete. All twenty two-level outputs
are byte-identical to the original fine-grid campaign, despite different executable
bytes. See the [compatibility summary](compatibility-summary.json).
Every retained output hash, the manifest, each direct byte comparison, and the
rebuilt executable hash were verified. This closes the previously pending
numerical-behavior check for exposing the crate-local transfer entry point.
It does not change the earlier physical and app-admission limits.
