# Separate refinement of collision-rate contrasts

Date: 29 November 2026, Pacific time.

## Decision

The declared space and time screens pass for all eight output contrasts.
The calculated collision-rate effects are resolved within this prescribed fixed-temperature model and tested refinement range.
This result does not validate collision coefficients or a real discharge.

The [earlier screen](../graduate-drive-closure-20261129/README.md) could not resolve the small effects from its joint absolute-output differences.
This follow-up tests the contrast itself at matching resolutions.
Common numerical error can cancel in a contrast. That cancellation must be tested rather than assumed.
The [prospective protocol](../../requirements/studies/S-01-SEPARATION.md) defines the calculation before execution.

## Method

Use the retained baseline and collision-frequency factors 0.5 and 2.
For each case, refine 64, 128, and 256 cells at 32,768 steps.
Separately refine 8,192, 16,384, and 32,768 steps at 256 cells.
The shared finest result gives fifteen distinct runs.
Physical inputs and solver source remain unchanged.

For each output Q, calculate `(Q_changed - Q_baseline) / Q_baseline` at matching resolution.
Require each finest space/time contrast change below 25% of the finest absolute contrast.
Retain the separate 1% absolute-output and 1e-10 species-balance screens.
These deterministic changes are not statistical confidence intervals or proven continuum-error bounds.

## Results

Values below are relative changes in percent, not percentage-point changes in isotope fraction.

| Collision-frequency factor | Neutral speed | Light purity | Light recovery | Neutral batch product rate |
| --- | --- | --- | --- | --- |
| 0.5 | −0.00252140% | −0.000254418% | +0.00142223% | +0.00167665% |
| 2 | +0.00126031% | +0.000127174% | −0.000710907% | −0.000838080% |

Every contrast change decreases along both refinement sequences.
The largest finest spatial change is 0.000735% of its calculated effect.
The largest finest temporal change is 0.00713% of its calculated effect.
Both are below the declared 25% criterion.
All absolute-output refinement screens pass.
The maximum reported normalized species residual is 1.20e-14.
The fifteen measured solver intervals total 33.43 seconds on this local run.
This is not a cross-language or hardware performance benchmark.

## Interpretation

The study supports a weak conditional collision-rate effect near this particular operating point.
It does not show that collision physics is generally unimportant.
The model prescribes ion fraction, neutral temperature, diffusivity, drag, current, and conductivity.
Their real values and mutual dependence remain unresolved.
A different operating regime or a closed discharge can change the sensitivity.

Product rate remains collected neutral inventory divided by the one-second batch duration.
It excludes filling, extraction time, downtime, continuous feed, and ion collection.
The study does not establish continuous throughput or company performance.

## Evidence and remaining work

- [Campaign with every level](../../../output/graduate-drive-resolution-20261129/campaign.json).
- [Independent summary audit](../../../output/graduate-drive-resolution-20261129/evidence-audit.json).
- [Audit script](../../../output/graduate-drive-resolution-20261129/audit-evidence.py).
- [Study runner](../../../scripts/study-drive-resolution.ts).

The audit reconstructs contrasts, refinement differences, decreasing trends, and decisions from retained levels.
It checks source snapshots and the original campaign hash.
It does not independently solve the transport equations.

Next, use applicable electron/neutral data to assess the discharge assumptions and observation chain.
Keep S-01 physical validation, stability, extraction, and continuous-throughput requirements open.

## Software checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
The build retains its bundle-size warning. `git diff --check` passed.
All fifteen solver calls completed. The independent summary audit passed.
No application model or interface changed in this study.
