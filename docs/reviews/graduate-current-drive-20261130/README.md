# Current, delivered product, and power

## Decision

Changing current now changes torque and the complete neutral transport trajectory.
The Rust study no longer attaches a new current to product from an unchanged drive.
Charge production, conductivity, ion lifetime, and gas temperature remain prescribed.
No working discharge or device performance is established.

The original campaign completes 100 runs for 20 physical scenarios.
All runs pass species, angular-momentum, and energy balance checks.
Only 29 of 40 declared final refinement comparisons pass.
Keep those failures. A conserved ledger does not establish a resolved product prediction.

Only two finest-grid scenarios pass the necessary integrated birth-energy test.
Both use 64 times reference current, zero wall capture, and an assumed 1 s ion lifetime.
A declared twelve-run refinement resolves the shorter-residence case.
It leaves the longer-residence throughput with a 2.219% time difference.
The separate final time study retains this failure and checks finer steps.
Its pure time comparison passes at 0.544% throughput change.
Its combined comparison with an older time grid fails at 1.638%.
A final matched spatial run then passes at the same time resolution.
Both energy candidates now pass their separate declared spatial and time checks.
The other six initial numerical case failures remain unresolved; none passes the declared energy test.

## Drive and product path

The existing solver takes torque as an input.
The previous reports derive current from that torque after the transport calculation.
That path does not predict product at a different current.
In simple terms, changing the electrical drive must also change how the gas rotates and exits.

The new crate-local wrapper scales torque before calling the unchanged transport campaign.
It retains the feed, wall law, collision proxy, temperature, and extraction definitions.
The wrapper rejects nonpositive or nonfinite current multipliers.
Existing zero-drive and reversed-drive controls still test the underlying solver.
The unit-multiplier result matches the original output exactly.
The complete rebuilt 60-row original campaign is byte-identical to its retained CSV.

This shared-kernel extension avoids a second transport implementation.
Rust performs all numerical time steps.
Python checks campaign completeness, reconstructs power accounts, and records source identities.
The Python reconstruction is independent arithmetic on the same physical assumptions.
It is not an independent full transport solver or experimental validation.

## Conditional tradeoff

Reference current is 0.0225216 A. Reference conductivity is 1 S/m.
The table uses zero wall capture. Purity is the light-isotope atom fraction.
Product rates include both isotopes. Recovery uses all available light atoms, including the initial inventory.

| Residence time | Current multiplier | Purity | Light recovery | Product, mg/s | Partial input, W | Numerical state |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 0.5 s | 1 | 0.07631 | 40.25% | 0.5792 | 0.2868 | Initial criteria pass |
| 0.5 s | 4 | 0.08139 | 27.77% | 0.3744 | 3.712 | Initial criteria pass |
| 0.5 s | 64 | 0.08194 | 0.7945% | 0.01064 | 609.1 | Twelve-run refinement criteria pass |
| 5 s | 1 | 0.07756 | 36.52% | 0.05169 | 0.5221 | Initial criteria pass |
| 5 s | 4 | 0.09707 | 10.88% | 0.01227 | 5.818 | Initial criteria pass |
| 5 s | 64 | 0.08138 | 0.06877% | 0.00009272 | 1174.4 | Final separate spatial and time criteria pass |

At current multiplier 64, resistive power is 0.497628 W.
Integrated birth energy requires approximately 0.457458 W in the no-wall scenarios.
Only about 0.04017 W remains before other electron losses.
Passing this necessary test does not supply a complete electron-energy balance.
The low-current cases fail it despite their better recovery and lower input power.

Partial input includes neutral mechanical work, prescribed ion-slip dissipation, and resistance.
It excludes electrode falls, source inefficiency, and magnetic-system power.
An equivalent bulk voltage divides that account by constant current.
It is not a solved terminal voltage.
Do not compare these values directly with company power claims.

## Overflow fix and retained failure

The first run stops at current multiplier 4, residence time 5 s, and wall strength 1.
A trial speed makes the wall coefficient evaluate an infinite numerator divided by an infinite denominator.
The underlying ratio has a finite value.
The fix cancels the common exponential before evaluation when its exponent exceeds 600.
Lower-drift arithmetic remains unchanged.
This targeted fix preserves the original campaign and avoids changing the root-finding method.
It does not improve the wall quadrature accuracy at large drift.
High-drift wall cases still need their own numerical and physical checks.

Regression tests check finite strong-drift output, zero capture, and continuity at the calculation boundary.
The failed CSV, receipt, executable, and executed source snapshots remain in the local `output/graduate-current-drive-20261130-initial-overflow` archive.
The complete follow-up uses a new directory with new source hashes.

## Physical limits and interpretation

The fixed 500 K gas uses an external heat bath.
It cannot predict temperature rise, viscosity changes, or the cooling system required by the drive.
The [retained phase screen](../graduate-neutral-applicability-20261129/README.md) already limits interpretation of the 10 Pa lithium scenario.
The prescribed ion inventory does not remove atoms from the neutral equations.
Wall capture does not determine ion lifetime or electron loss.
The model does not predict a discharge current from voltage and charge kinetics.
The integrated birth test does not guarantee nonnegative instantaneous production.

The [published separator review](https://w3.pppl.gov/~fisch/fischpapers/2019/Gueroult.ExB.POP19.pdf) identifies electrical-field control and heating limits.
It does not validate these synthetic lithium conditions.
Our result is a conditional study of the drive/product tradeoff, not a novel conservation law.

The next physical gate must connect charge sources, electron energy, wall loss, and electrical current in one inventory model.
It must also determine the gas thermal state or justify its imposed temperature.
Preserve the failed public comparisons and seek a separate matched experiment.
No human review or learner assessment has occurred.

## Evidence and reproduction

Protocols: [initial campaign](../../requirements/studies/S-01-CURRENT-DRIVE.md),
[candidate refinement](../../requirements/studies/S-01-CURRENT-REFINEMENT.md), and
[final time check](../../requirements/studies/S-01-CURRENT-FINE-TIME.md).
The [matched spatial check](../../requirements/studies/S-01-CURRENT-MATCHED-SPACE.md) completes the longer-residence numerical comparison.

Evidence: [initial audit](../../../output/graduate-current-drive-20261130/evidence.json),
[candidate refinement](../../../output/graduate-current-drive-20261130/refinement-evidence.json), and
[final time check](../../../output/graduate-current-drive-20261130/fine-time.json).
The [matched spatial evidence](../../../output/graduate-current-drive-20261130/matched-space.json) keeps physical and app admission false.

Build native drivers with `rustc --edition=2021 -O`.
The local compiler is `rustc 1.100.1 (20ddd0171 2026-11-25)`.
Sources are `current_drive.rs`, `losses.rs`, `current_refinement.rs`, and `current_fine_time.rs` under `scientific/continuous-extraction`.
Use executable names `current-drive`, `losses`, `current-refinement`, and `current-fine-time` in the declared output directory.
Run `run_current_drive.py`, `audit_current_drive.py`, `run_current_refinement.py`, `audit_current_refinement.py`, and `current_fine_time.py` in that order.
The launchers refuse to overwrite a run receipt. Use a new reviewed output directory for another campaign.
The auditors verify executed dependency hashes.
Historical receipts can require the original local executables; they are not portable binary releases.

The complete original/current campaign takes 21.58 s and records a 1,933,312-byte child peak RSS on macOS.
The twelve-run refinement takes 41.32 s and records 1,867,776 bytes.
The two-run time check takes 50.77 s and records 1,720,320 bytes.
The matched spatial run takes 17.13 s.
These measurements exclude compilation and auditing. No performance comparison with another solver is claimed.

## Verification and remaining requirements

The study preserves 115 new transport rows and the 60-row baseline replay.
All declared conservation checks pass.
The two energy candidates have passing final separate time and spatial comparisons.
This does not turn the full original 20-case sweep into a passing campaign.
Its failed comparisons remain in their original evidence files.

The following checks pass:

```sh
rustc --edition=2021 --test scientific/continuous-extraction/current_drive.rs -o /tmp/mass-current-drive-tests
/tmp/mass-current-drive-tests
python scientific/continuous-extraction/audit_current_drive.py
python scientific/continuous-extraction/audit_current_refinement.py
python -m unittest discover -s scientific/continuous-extraction -p test_current_drive.py
npx tsx --test tests/decision-study-lesson.test.ts tests/process-studies-lesson.test.ts tests/equation-plots.test.ts tests/numbered-tutorials.test.ts
npx playwright test e2e/process-studies.spec.ts
npm run typecheck
npm run typecheck:infrastructure
npm run build
npm run check:site
git diff --check
git diff --cached --check
```

Rust: 31 tests. Python: 5 tests, including dependency hashes and persisted-data rejection.
Tutorial checks: 28 tests. Browser checks: desktop and phone.
The native audit commands complete successfully while reporting scientific convergence limits.
Their process exit status does not mean all physical cases passed.
The build retains its existing large-chunk warning.

The next priority is a physically admitted discharge and thermal closure.
Further neutral-grid refinement is not the main barrier for the two energy candidates.
Experimental validation, independent review, and learner assessment remain open.
