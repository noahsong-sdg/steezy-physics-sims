# Workbench acceptance implementation — 2026-11-27

## Scope and causes

The beam envelope and target solve previously ran independently. In technical terms, the source current and area were imposed upstream, while the radial heat profile retained a separate radius. In simple terms, the model could calculate a delivered beam but heat the target with another footprint. The new offline adapter connects charged current, area and radial radius before reaction/source export. It rejects aperture interception, incompatible Gaussian profiles and reuse of frozen nuclear heating. This small one-way adapter uses the existing solvers rather than adding a second transport implementation. Neutral products remain an explicit unresolved power ledger.

Status lived in separate reports and legacy `qualified` booleans. Those flags described numerical checks, but readers could infer device validation. The scope registry and collapsed UI explanation distinguish live, recorded and illustrative displays. Existing data schemas remain compatible. Stress is labeled sampled elastic stress; electric output is a scenario balance with assumed recovery. These changes clarify the actual claims without changing physical calculations.

Solver energy closure alone cannot detect every shared bookkeeping mistake. A separate script reconstructs storage and declared source deposition from retained fields and geometry without importing the solver. Corruption tests exercise this boundary. The retained outlet ledger is still solver supplied: sparse output does not permit independent reconstruction of every internal coolant step.

Campaigns lacked a single durable replay record. The new serial native runner saves inputs, source snapshots, package versions, commands, logs and hashes. A streaming ZIP archive verifies retained files and refuses overwritten destinations or changed source snapshots. It needs no Docker and is a local integrity archive, not an off-machine backup. The evidence checker treats missing, incomplete and nonboolean gate evidence as unpassed. Synthetic tests cover stale schema and corrupted records.

## Observed scientific results

`output/target-foundation-v1` is a superseded diagnostic: its radial footprint was not coupled. Do not use it for target conclusions.

`output/target-foundation-v2` contains corrected imposed/delivered cases for copper and stainless steel, plus 16 assumed-range sensitivity cases per backing. All four baseline independent energy audits pass. Imposed temperature checks pass; delivered temperature checks fail. Sensitivity outcomes with failed numerical screens are not acceptable rankings or confidence intervals. Neither the synthetic supports nor the sampled elastic stress establish failure or life.

Additional checks in `output/target-foundation-refined-v1` use radial levels 32/64/128 and time levels 0.003125/0.0015625/0.00078125 s. Copper's last spatial and time differences are 0.0557673 and 0.0383456 K. Steel's are 0.000753124 and 0.0623993 K. Both fail the declared 0.05 K gate. The criterion was not relaxed. These runs are diagnostics, not app data.

The verified corrected campaign archive is `output/target-foundation-v2-evidence.zip`: 136 files, SHA256 `aaf832583130935de3b095611b72d310a836a9e55cc6f5a3e5894fb028b83963`.

`output/project-acceptance-20261127.json` records five failed gates (deep steel, OKTAVIAN, activation, physical mount, target convergence) and three pending gates (material/source measurements, centrifuge experiment and independent human review). No new coupled, delayed or full-assembly results entered the app.

## Required next work

Continue spatial refinement for delivered copper and time refinement for delivered steel with bounded serial resources. Then rerun sensitivity scenarios at resolved settings; retain independent depth, source and statistical error checks. Temperature convergence alone cannot close mechanics or experimental gates.

Close benchmark discrepancies using matched nuclear data and detector responses, not fitted corrections. Establish activation production/omitted-heating completeness. Obtain applicable material and physical support data before failure/lifetime claims. Public benchmark comparisons can test components, but cannot replace unavailable device measurements or an independent reviewer.

## Verification

Exact final commands and outcomes are recorded below after the final checks.

- `npm test`: 1,849 tests passed, zero failures.
- `OMP_NUM_THREADS=1 /Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scientific/reactor-engineering -p 'test_*.py'`: 59 tests passed.
- `python3 -m unittest discover -s tests -p 'test_project_evidence.py'`: two tests passed, including stale schema and corruption cases.
- `npm run typecheck`: passed.
- `npm run build`: passed; bundle-size warning remains.
- `git diff --check`: passed.
- `python3 scripts/archive-target-evidence.py output/target-foundation-v2 output/target-foundation-v2-evidence.zip`: passed, including member checksum verification.
- `python3 scripts/check-project-evidence.py output/project-acceptance-enforced-20261127.json --require-complete`: exited 2 as required for open physical gates.

The complete test/build checks include unrelated Antares work already present in the workspace. These changes do not stage or modify that work. No deployment was made. No independent human review or off-machine backup is claimed.

The first browser pass exposed a placement error: workspace grouping moves `#coupled-target` into the Target dock. A sibling scope container stayed hidden in the original page. Placing the scope inside `#coupled-target` makes it follow the existing movement and visibility rules. This avoids a second layout registration. The new browser regression test verifies the visible disclosure, content and overflow on both screen sizes.

After this correction:

- `node_modules/.bin/tsx --test tests/model-scope.test.ts tests/beam-target-reference-ui.test.ts tests/target-engineering-ui.test.ts tests/marathon35-ui.test.ts`: 21 tests passed.
- `npm run typecheck` and `npm run build`: passed again.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4191 node_modules/.bin/playwright test e2e/model-scope.spec.ts e2e/target-engineering.spec.ts`: all four desktop/phone checks passed. No page errors or panel overflow were found in those paths.
