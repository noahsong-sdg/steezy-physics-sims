# Marathon decision studies: charge closure and joint target inputs

## Decision and present scope

Determine which assumptions prevent a defensible separator product/power claim and a target operating-margin claim.
This report extends the [end-to-end process study](../graduate-process-studies-20261130/README.md) and [loss/heating study](../graduate-study-losses-20261130/README.md).
It preserves their source results and separates a conditional rejection from a qualified device prediction.
No new solver output establishes actual Marathon performance, safe operation, or complete graduate acceptance.

## Separator: problem, cause, and correction

The prior ion-loss screen used stationary replacement demand N_i chi/tau_i.
That expression omits changing stored ion inventory when applied to a wall-depleted trajectory.
In simple terms, fewer remaining ions can require fewer new ions, even while ions continue to leave.
The new diagnostic integrates charge continuity on each retained neutral trajectory.
It does not modify neutral transport, product collection, or the prior verified conservation accounts.

Let f be prescribed ion fraction, g=f/(1−f), and N_i=g N_n.
Assume neutral feed, production-only charge creation, effective loss time tau_i, and no recovered ionization energy.
The effective loss time includes all modeled ion removal; do not add those same removals again.
Integrating dN_i/dt = birth_rate−N_i/tau_i gives:

```text
required_births = g[N_n(T)−N_n(0)] + (g/tau_i) integral(N_n dt)
mean_birth_power = chi required_births/T
```

Chi is the retained [NIST lithium ground-state value](https://physics.nist.gov/PhysRefData/Handbook/Tables/lithiumtable1.htm), 5.391719 eV.
A negative required birth count rejects the production-only trajectory; it is not negative heating.
A nonnegative count still needs enough electron-channel supply and an applicable reaction model.
The integrated inequality is necessary, not sufficient for an instantaneous or stationary discharge solution.
Transient electron storage, excitation, radiation, recombination, and electrode exchange remain unresolved.
The diagnostic does not return charge conversion to neutral mass balance, so it is not a fully coupled model.

This separate diagnostic is the smallest correction that preserves the verified neutral study.
Adding synthetic reaction coefficients or fitting conductivity would manufacture missing physical information.
A coupled discharge requires independently constrained rates, electron response, and electrical boundaries.
The existing atomic/kinetic work remains supporting evidence, not an admitted replacement closure.

## Separator: joint parameters and result

The [prospective protocol](../../requirements/studies/S-01-DECISION-CLOSURE.md) declares three ion fractions, collision frequencies, conductivities, and ion-loss times.
The Rust calculation evaluates all 81 combinations for each of 60 retained neutral rows: 4860 outputs.
The independent Python reconstruction verifies every declared row and each dimensional account.
Four Rust tests and four Python tests cover threshold behavior, declining inventory, parameter ambiguity, and stale persisted results.

At the finest neutral settings, 243 zero-wall parameter combinations have constant inventory.
All 243 require more ground-state ionization energy than the prescribed resistive channel supplies.
Their necessary ion-loss times range from 936.61 to 15215.13 s, against assumed values of 0.01–1 s.
At fixed current and tested lifetimes, the necessary conductivity ceilings span about 1.31e-6–5.34e-4 S/m.
These are algebraic conditions, not measured transport properties or achievable operating points.
Reducing conductivity raises I²R at fixed current; changing it requires a new physical voltage/current and electron-energy justification.
Increasing current would change torque, rotation, and product. It cannot repair the account while preserving the same neutral trajectory.

Of 972 finest joint rows, 108 require negative births under the stated trajectory/loss assumptions.
The remaining rows also fail the electron-supply screen; no tested row becomes a working discharge claim.
The earlier stationary wall-loss screen remains a useful diagnostic only within its stated stationary-inventory assumption.
This integrated account supersedes its application as an exact charge requirement on changing inventories.

## Power, product, and identifiability

For the retained algebraic torque transfer, Gamma=I_i nu_in and P_slip=torque²/Gamma.
The partial electrical input is neutral mechanical work plus slip heat plus resistive power.
Ionization is a possible use of resistive energy. Do not add it again as an independent input.
A separate electron heater, if proposed, needs its own input and loss account.
Neither the partial account nor a birth-energy boundary includes a complete plant energy cost.

Purity, recovery, and product mass rate retain the verified neutral values across charge-parameter variations.
That invariance follows from prescribing neutral torque and transport independently of the charge model.
At constant inventory, holding g nu_in and g/tau_i fixed preserves slip and replacement demand.
Different charge fractions can therefore give the same modeled product and partial power.
This is a demonstrated identifiability limit: these outputs cannot uniquely determine those inputs within this model.
Use an independent charge-density or loss-time observation to distinguish the alternatives.
Do not assign confidence intervals to these assumed parameter ranges.

Strong wall depletion also retains the previous continuum/collision-law limits.
The viscosity-based bulk Knudsen proxy reaches about 0.790 at the strongest capture.
It is not a local collision measurement or proof of kinetic validity.
The project still needs axial-flow and symmetry/stability assessments tied to decision-relevant outputs.
Rigid rotation alone cannot establish discharge or magnetohydrodynamic stability.

## Independent experimental comparison: reproduced disagreement

The existing public-data analysis was rerun on retained observations and fields without parameter fitting.
It retains 4320 optical alternatives and 60 finest electrical alternatives.
Zero optical alternatives satisfy the retained all-point criterion.
The predicted-current envelope is 17.2546–34.1953 A, compared with the retained 100 A branch observation.
The pressure integration changes by at most 4.31e-9 under refinement, but no physical pressure acceptance criterion is established.

This replay checks the current analysis path; it does not execute a new field solve or acquire a new experiment.
The observations already informed development. They are not a prospective held-out test.
The [diagnostic review](../benchmark-diagnostics-20261116.md) explains optical estimators, electrode falls, and missing same-condition metadata.
The [model-readiness review](../benchmark-model-readiness-20261116.md) separates calibration from prediction.
These disagreements remain negative evidence. They do not justify selecting whichever observation operator fits best.
The retained [primary-source inventory](../../../scientific/public-data-campaign/observations.json) records source links and extraction identities.
A new matched electrical/rotation experiment remains an acceptance gap, not a fabricated validation result.

## Target: correlation-domain boundary

The [joint-input protocol](../../requirements/studies/S-02-JOINT-OPERATING.md) changes contact resistance, coolant flow, and backing conductivity together.
Contact resistance spans 0–1e-4 m² K/W. Conductivity spans 0.8–1.2 times each backing's retained value.
The original 0.05 kg/s flow gives Re about 7153, outside the existing admitted correlation domains.
The runner now checks the domain before an expensive thermal solve and records the exclusion reason.
It preserves all eight excluded cases instead of extrapolating the correlation or inserting a temperature.
A separately declared 0.075 kg/s extension, Re about 10730, supplies a lower admitted flow alongside 0.1 kg/s.
The admitted correlation does not establish measured channel geometry or boiling margin.

## Target: consistent interface forcing

The first completed sweep held the source-cell partition fixed as thermal coefficients changed.
That is a valid fixed-forcing sensitivity, but it cannot represent the app's coefficient-dependent interface source without qualification.
The trace is `depthBeam → splitInterfaceHeat → cellDepositedPowerW → thermal.solve`.
The app deposits residual beam energy at a zero-range backing-side interface.
It divides that source between adjacent cells using their half-cell resistances and the contact resistance.
Changing those resistances while keeping the old split creates a different source discretization.

The corrected follow-up recovers the total interface source from the original backing fraction.
It preserves distributed film stopping and repartitions only the interface contribution with the new coefficients.
Every row retains total deposited power and nonnegative cell powers.
A unit test checks a known interface split, source immutability, and rejection of distributed backing deposition.
Reusing the existing split law keeps this study consistent without changing public app behavior or inventing a new stopping model.
Finite-range backing deposition and physical source feedback remain open.

The first failed attempt and completed fixed-forcing study remain in separate local evidence folders.
They are not pooled with the consistent-forcing follow-up or relabeled as physical validation.

## Learning and independent review

Tutorials 4 and 7 connect the accounts, parameter ambiguity, joint-input study, and correlation exclusions to prediction tasks.
The [independent assessment packet](../../requirements/studies/MARATHON-ASSESSMENT.md) adds an unseen parameter case and a written design review.
It provides separate answer criteria and requires the initial prediction before calculation.
No model-generated answer is recorded as learner work.
Actual learner submissions and named human scientific review remain open.

## Reproduction

Use the repository root, native Rust, and the isolated MOOSE Python environment.
Set OMP_NUM_THREADS and OPENBLAS_NUM_THREADS to 1 for thermal runs.
Preserve existing output before a full rerun. Do not overwrite the failed or fixed-forcing archives.

```sh
rustc --edition=2021 --test scientific/continuous-extraction/decision.rs -o /tmp/separator-decision-tests
/tmp/separator-decision-tests
rustc --edition=2021 -O scientific/continuous-extraction/decision.rs -o /tmp/separator-decision
/tmp/separator-decision output/graduate-study-losses-20261130/separator.csv > output/graduate-decision-closure-20261130/separator.csv
python scientific/continuous-extraction/audit_decision.py
python -m unittest discover -s scientific/continuous-extraction -p test_decision.py
python scientific/reactor-engineering/joint_operating.py
python scientific/reactor-engineering/audit_joint_operating.py
python -m unittest discover -s scientific/reactor-engineering -p test_joint_operating.py
python scientific/public-data-campaign/study.py output/graduate-decision-closure-20261130/public-replay
```

## Completed consistent-forcing target results

All 18 admitted cases complete at both declared numerical levels; none needs the declared extension.
All energy checks and the 2 K exploratory full-history refinement criterion pass.
Eight transitional-flow cases remain excluded, giving 26 accounted input cases in total.
The 2 K screen supports this sensitivity study; it does not replace the stricter 0.05 K final-study criterion.

| Backing | Assumed-input peak range, K | Largest final history change, K | Range expanded by final numerical changes, K |
| --- | ---: | ---: | ---: |
| Copper | 393.282–429.302 | 0.231 | 393.093–429.533 |
| Stainless steel 316 | 462.924–523.411 | 0.185 | 462.782–523.597 |

These discrete ranges do not overlap, even after expansion by the observed numerical changes.
Copper remains cooler across these admitted input combinations under the fixed-source, constant-property scenario.
The observed changes are numerical indicators, not certified discretization error bounds.
The ranges are not measured uncertainty intervals or safe operating envelopes.
No case triggers the existing coolant-limit flag, but the calculation does not establish pressure-dependent boiling margin or channel qualification.

The corrected steel contact comparison at unchanged flow and 0.8 conductivity factor changes the peak by about 1.14 K.
The fixed-forcing diagnostic gave about 57.16 K for the same coefficient change.
The difference follows from keeping an obsolete interface partition, not from a changed energy total.
This correction changes the interpretation of the contact sensitivity while preserving all original evidence.
Changing conductivity also requires the consistent interface split; varying the thermal operator alone is a different experiment.

Physical film transport, finite-range backing stopping, material-property variation with temperature, source feedback, support loads, and activation completeness remain open.
The earlier prompt-nuclear increment used another thermal operator and is not a verified bound for these joint cases.
The [target audit](../../../output/graduate-decision-closure-20261130/target-audit.json) and [complete histories](../../../output/graduate-decision-closure-20261130/joint-target.json) retain these results.

![Retained optical and pressure comparison; shaded ranges are not confidence intervals](../../../output/graduate-decision-closure-20261130/public-replay/comparison.png)

## Verification and remaining acceptance

- Separator Rust tests: four pass; independent reconstruction verifies all 4860 rows.
- Separator Python tests: four pass, including the stale stationary-formula regression.
- Engineering Python suite: 140 tests pass, including source repartition and persisted exclusion/refinement controls.
- Public-data tests: seven pass. The replay retains the experimental disagreements.
- Tutorial, equation, and reader checks: 27 tests pass.
- Desktop and phone study-flow checks: both pass, including the new answer panels.
- `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
- Both Git whitespace checks pass. The existing build chunk-size warning remains.

The changes add scientific studies and teaching material; they do not change public simulation behavior or persisted learner data.
No external service, credential, or data migration is introduced.
The numerical range expansion uses observed refinement changes, not a rigorous physical or numerical error theorem.
Independent experimental agreement, complete discharge closure, physical target feedback, and operating allowables remain open.
Actual learner performance and named independent human review remain open.
These limits prevent complete graduate acceptance and device-performance claims; they do not invalidate the bounded negative and sensitivity results above.
