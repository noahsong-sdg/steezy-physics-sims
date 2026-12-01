# Project acceptance criteria

The deliverable is a bounded physics workbench. A runnable model, passing software tests and attractive renders are separate from physical validation.

| Claim | Required evidence |
| --- | --- |
| Equations implemented correctly | Analytic limits, conservation and corruption tests |
| Numerical result resolved | Separate mesh, time, source and statistical checks against criteria declared before the run |
| Material ranking supported | Applicable properties, converged cases and uncertainty analysis |
| Experiment reproduced | Matched geometry, source, nuclear data and detector response |
| Component survives | Actual supports and applicable plasticity, fatigue, creep and damage properties |
| Device performance established | Representative independent measurements, including held-out cases |
| Plant performance established | Complete power cycle, fuel processing, availability and other claimed systems |

The machine-readable scope registry is `web-assets/marathon-reference/model-scope.json`. Run `python3 scripts/check-project-evidence.py output/fresh-acceptance.json --require-complete` to enforce all gates. Missing evidence, incomplete records and nonboolean results cannot pass. The report checks retained evidence; it does not rerun an experiment.

## Open physical requirements

Deep steel detector precision, the matched-data OKTAVIAN discrepancy, activation completeness, real support/failure qualification, source/material measurements, centrifuge validation and independent human review remain open. Delivered-beam target numerical temperature refinement passed in `output/graduate-target-refinement-20261129/campaign.json` (`numericalTemperatureChecksPassed: true`, worst `<0.03 K`), though the frozen `0.01 m²` / `2e6 J/(m³·K)` film baseline remains a numerical check only (24.14× Dulong–Petit vs pure Li7-T at `1e27 m⁻³`). No new full-assembly or delayed result may enter the app on the strength of passing software tests.

Keep numerical error, Monte Carlo sampling, nuclear-data uncertainty, assumed engineering ranges and model discrepancy separate. Assumed ranges are sensitivity studies, not measured probability distributions. Do not rank unconverged cases.

The offline beam adapter connects charged current and beam area to target export and uses the same top-hat radius in radial heating. Neutral products remain unresolved. A changed beam cannot reuse a frozen nuclear deposition profile. Coupling is one-way and does not establish device accuracy.

## Review and interface acceptance

A review package must identify the exact commit, source snapshots, data hashes, commands, findings and unresolved claims. A real independent reviewer must record their identity and assessment. Automated checks cannot stand in for that review.

Users must be able to distinguish live results, recorded references and illustrative animation; find units, assumptions and limits; and operate controls on desktop and phone. Check keyboard access, overflow, console errors and stale recorded-case behavior before release.

## Graduate-level learning and study requirements

The [graduate project requirements](requirements/GRADUATE-PROJECT.md) define learning depth, bounded studies, assessment evidence, and ordered work packages.
They supplement these physical claim criteria.
The existing physical evidence checker does not assess those new requirements.
Graduate-project acceptance remains open until the required study and learner evidence is reviewed.
