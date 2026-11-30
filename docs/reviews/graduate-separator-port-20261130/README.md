# Separator research: power ports

## Result

Motional power cannot supply charge production a second time after it supplies rotation.
This follows from the energy identity, not from a fitted discharge model.
The retained 4,860-row replay illustrates the consequence.
At the 972 finest-grid points:

| Test | Cases not excluded |
| --- | ---: |
| Incorrect terminal-versus-birth comparison | 165 |
| Original resistive electron-supply account | 0 |
| Generous return of all ion-slip heat to electrons | 45 |

Another 108 points require negative integrated births and contradict the production-only assumptions.
The three counts above exclude those points.
Of the 45 generous candidates, 39 use the strongest wall capture and 5 s residence time.
Three use wall strength 1 and 0.5 s; three use wall strength 1 and 5 s.
There are no zero-wall candidates in this generous account.
Strong capture already has a retained transport-applicability warning.
Do not select those cases as a working design.

## Cause and interpretation

The reduced model prescribes torque and charge fraction instead of solving a discharge.
It stores neutral drive, slip dissipation, and resistance as separate power accounts.
In technical terms, J dot E contains both frame-relative work and Lorentz mechanical work.
In simple terms, power already spent turning the gas is not available to ionize it again.

This study changes the explanation and adds a diagnostic. It does not correct a demonstrated app calculation bug.
The existing integrated charge test already compared births with resistive supply.
We retain that behavior and the original failures.
An independent decimal replay reconstructs port power from the original neutral ledger and the declared charge scaling.
All 4,860 comparisons pass, including independently recomputed birth demands and classifications.
The largest absolute power difference is 2.92e-14 W.
This checks arithmetic on the same reduced model. It is not independent experimental validation.

We use a replay because the immediate question is an energy-account question.
A more detailed solver cannot make duplicated energy valid.
Python handles this small CSV audit; no hot simulation loop was added.

## Reproduce

Use the existing scientific Python environment or Python with its standard library.
Run from the repository root:

```sh
python -m unittest discover -s scientific/continuous-extraction -p test_port_power.py
python scientific/continuous-extraction/audit_port_power.py
```

The first run used `python scientific/continuous-extraction/port_power.py`.
That command refuses to overwrite the retained output directory.
For a new campaign, choose a new directory in a reviewed source revision.
The [protocol](../../requirements/studies/S-01-RESEARCH.md) declares the hypotheses, tests, and limits.
Retained [evidence](../../../output/graduate-separator-port-20261130/evidence.json) and
[independent audit](../../../output/graduate-separator-port-20261130/audit.json) include source and input hashes.

## Research status and next gate

The [literature position and benchmark admission note](LITERATURE.md) separates established physics from a potential study contribution.
It identifies a published particle-transport control and the observations needed for a separate device comparison.
Neither new benchmark has been executed or qualified.

| Candidate-level evidence | Current state | Next gate |
| --- | --- | --- |
| Focused question and competing explanations | Explicit protocol; first account test complete | Test a self-consistent drive/product response |
| Conservation and physical closure | Conditional energy account; prescribed charge and torque | Admit particle sources, electron energy, wall charge loss, and voltage ports together |
| Experimental prediction | Existing public comparisons disagree | Find a distinct, sufficiently specified experiment; retain failed comparisons |
| Uncertainty and identifiability | Joint assumed-range screens and parameter degeneracy retained | Link each extra measurement to a decision or identifiable parameter |
| Contribution relative to literature | Not assessed | Compare the specific result with primary literature before claiming novelty |
| Independent reproduction and defense | Same-model decimal audit only | Second-person reproduction, actual learner defense, and named human review |

The next physical question is whether any admitted discharge law can supply the charge demand while delivering the required torque.
Changing current must change torque and the product trajectory in that test.
Keep the target study as the second priority: both backing cases already have conditional joint thermal and nuclear-heating evidence, but finite-range stopping, material limits, and activation completeness remain open.
No complete graduate or PhD-level acceptance is claimed.

## Verification

The following checks passed for this change:

```sh
python -m unittest discover -s scientific/continuous-extraction -p test_port_power.py
python scientific/continuous-extraction/audit_port_power.py
npx tsx --test tests/decision-study-lesson.test.ts tests/process-studies-lesson.test.ts tests/equation-plots.test.ts tests/numbered-tutorials.test.ts
npx playwright test e2e/process-studies.spec.ts
npm run typecheck
npm run typecheck:infrastructure
npm run build
npm run check:site
git diff --check
git diff --cached --check
```

Python: 3 tests. Decimal replay: 4,860 rows. Tutorial checks: 28 tests.
Browser checks: 2 tests, desktop and phone, including the new closed answer.
The build retains its existing large-chunk warning.
The first CSV writer used CRLF line endings, which failed the Git whitespace check.
The writer now emits LF. The initial files remain in the local `output/graduate-separator-port-20261130-initial-crlf` archive.
The canonical replay has identical CSV contents after newline normalization and fresh verified hashes.
