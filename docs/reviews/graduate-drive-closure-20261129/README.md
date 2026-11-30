# Prescribed-drive sensitivity screen

Date: 29 November 2026, Pacific time.

## Question and execution path

Which prescribed discharge inputs affect the synthetic separation scenario?
The [prospective protocol](../../requirements/studies/S-01-SEPARATION.md) declares the cases and numerical criteria.
This is a fixed-temperature neutral batch study. It is not an experimental discharge validation.

`simulateFuelCentrifuge` sets ion inventory, inertias, exchange coefficient, drag, torque, and reference Ohmic power.
`simulateFuelTransport` uses the mechanical parameters and specified radial diffusivity.
It evolves neutral radial transport with angular-momentum feedback.
Conductivity does not enter this fixed-temperature transport path.
It enters reference Ohmic power through an inverse factor at prescribed current.

In simple terms, rotation cannot constrain conductivity through an equation that does not use conductivity.
This is a structural limit on parameter inference, not a numerical bug.
The screen therefore preserves the solver and tests its actual dependency path.
An electron-energy closure needs independent reaction/transport inputs and separate validation.
Adding an arbitrary fitted conductivity law would not supply that evidence.

## Cases and results

The baseline uses 0.03 A, 1 s, and a collection radius of 0.65 times the vessel radius.
Each other case changes one coefficient by a factor of 0.5 or 2.
The factors define exploratory cases, not measured uncertainty bounds.
Every case runs at 64 cells/512 steps and 128 cells/1,024 steps.

| Input change | Fine-grid neutral speed (rad/s) | Light product fraction | Light recovery | Neutral product batch rate (atoms/s) |
| --- | --- | --- | --- | --- |
| Baseline | 8535.60 | 0.0789159 | 0.334967 | 1.68899e19 |
| Conductivity ×0.5 | 8535.60 | 0.0789159 | 0.334967 | 1.68899e19 |
| Conductivity ×2 | 8535.60 | 0.0789159 | 0.334967 | 1.68899e19 |
| Ion fraction ×0.5 | 8544.46 | 0.0789238 | 0.334779 | 1.68788e19 |
| Ion fraction ×2 | 8517.54 | 0.0788998 | 0.335348 | 1.69126e19 |
| Collision frequency ×0.5 | 8535.38 | 0.0789157 | 0.334971 | 1.68902e19 |
| Collision frequency ×2 | 8535.71 | 0.0789160 | 0.334964 | 1.68898e19 |

The baseline reference Ohmic power is 0.000215571 W.
Halving conductivity doubles this value. Doubling conductivity halves it.
These are reference resistive losses, not total electrical demand or a validated discharge power.

The largest relative output change under joint refinement is 0.02245%, below the declared 1% screen.
All seven species-balance screens pass. The largest normalized species residual is 7.11e-15.
These joint checks do not replace separate spatial and temporal convergence studies.

Collision-frequency effects on rotation are about 0.0013–0.0025%.
They are smaller than the observed resolution differences.
Do not interpret these small differences as resolved sensitivity or proof that collision physics is unimportant.
The conductivity independence follows from the equations as well as the repeated calculation.

## Inventory and claim boundaries

Neutral pressure sets neutral inventory through the ideal-gas law.
Ion fraction then sets a separate retained ion inventory.
The product and tails partition only the neutral inventory.
The calculation keeps ions in a retained compartment with the specified feed isotope fraction.
It does not apply the neutral distribution to ion extraction.

The reported rate is collected neutral atoms divided by one batch duration.
It excludes refill, collection time, downtime, ion extraction, and continuous feed.
It is not continuous-flow throughput.
The scenario also prescribes temperature, diffusivity, drag, ion fraction, conductivity, and collision frequency.
These results cannot establish Marathon's operating point or separation performance.

## Evidence and next work

- [Campaign and source hashes](../../../output/graduate-drive-closure-20261129/campaign.json).
- [Study runner](../../../scripts/study-drive-closure.ts).

Next, refine space and time separately for effects smaller than the current resolution differences.
Assess ionization, electron energy, neutral transport, wall losses, and their measurement requirements before selecting a discharge closure.
Keep S-01 physical validation and continuous-throughput requirements open.

## Verification

The [evidence audit](../../../output/graduate-drive-closure-20261129/evidence-audit.json) passed.
Its [script](../../../output/graduate-drive-closure-20261129/audit-evidence.py) checks snapshots, inventory/rate identities, the Ohmic formula, and reconstructed resolution summaries.
The audit uses the scientific Python environment. It does not independently solve the transport equations.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
The build retains its bundle-size warning. `git diff --check` passed.
No application model changed. This study does not close discharge validation or the complete S-01 requirements.

### Subsequent contrast refinement

The [separate space/time study](../graduate-drive-resolution-20261129/README.md) resolves the small collision-rate contrasts within the prescribed model.
It tests matched-resolution differences rather than treating the earlier absolute-output changes as an error bound on those differences.
Its numerical result does not establish experimental sensitivity or close the discharge model.
