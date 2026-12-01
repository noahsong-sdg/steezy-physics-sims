# Local relative accuracy and independent-run precision

## Original result: sampling criterion failed

The [declared 96-run campaign](../../requirements/studies/S-01-SPARTA-LOCAL-PRECISION.md) completed all four settings and eight keys per case.
All 240 relative analytic checks and all 540 paired refinement checks pass.
Of the 180 final-setting precision checks, two fail.
Both failures occur in the innermost annulus at final q=1 and collision strength 1.
Six-standard-error ratios are 6.267% for axial energy and 6.862% for transverse energy.
The declared limit is 5%.
The [failed evidence](../../../output/graduate-sparta-local-precision-20261130/evidence.json) remains unchanged in outcome and criteria.

Agreement with a reference does not establish adequate sampling precision.
A large standard error can make an agreement screen pass.
The separate precision criterion exposes that limit instead of accepting an uncertain result as accurate.
Regression controls explicitly test this distinction.

## Population and memory

The finest setting uses 491520 particles and starts with 64 particles per cell.
At final q=1, averages across eight independent keys are:

| Collision strength | Mean axis-cell particles | Empty cells | Cells with fewer than two particles |
| --- | --- | --- | --- |
| 0 | 23.61 | 2.158% | 2.498% |
| 1 | 22.64 | 0.854% | 1.060% |
| 10 | 22.45 | 0.063% | 0.117% |

Axis means refer to axis-adjacent cells; fractions refer to all computational cells.
The original 96-run campaign measured peak resident memory from 18481152 to 55459840 bytes.
Per-run elapsed times span 0.30 to 3.37 seconds.
These local measurements do not estimate full-density solver cost.

## Fixed-size follow-up

The [follow-up protocol](../../requirements/studies/S-01-SPARTA-LOCAL-PRECISION-FOLLOWUP.md) adds keys 9 through 32 for collision strength 1 at the final setting.
It fixes the total at 32 independent runs before starting the additional runs.
It keeps the 5% criterion and tests every local moment and sample time in that case.
The original agreement and refinement evidence remains separate.
This is an adaptive choice of which case to investigate, not a formal confidence guarantee.

## Reproduction

The original audit intentionally exits with failure because its sampling criterion is unmet:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_sparta_local_precision.py
```

Run the separate follow-up audit after its fixed campaign completes:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_sparta_local_precision_followup.py
```

The driver changes only seven exactly checked template commands.
The audit verifies retained template identities and reconstructs each declared input.
Only the seed changes between a follow-up input and its retained final-setting template.
All outputs, settings, identities, timing results, and memory results are retained.

## Claim limits

The 1% local agreement allowance is separate from the 5% six-standard-error precision target.
These finite numerical screens do not establish asymptotic convergence.
Eight or 32 run keys do not establish a formal confidence guarantee from a six-standard-error calculation.
Particles produced by cloning are not independent observations.
Uncertainty is estimated across independent solver runs.

The study covers annular inventory and raw directional energy moments.
It does not establish velocity-distribution shape, all angular laws, full-density resolution, or physical lithium scattering.
Electrical drive, ionization, material wall interactions, and device validation remain open.
No app physics changes are included.

## Follow-up result

All 24 additional runs completed. The combined 32-key sample passes all 60 local precision checks at collision strength 1.
The largest six-standard-error ratio is 2.636%, below the unchanged 5% target.
The [separate follow-up evidence](../../../output/graduate-sparta-local-precision-followup-20261130/evidence.json) retains every result.
Its observed peak resident memory spans 55410688 to 56393728 bytes.
Per-run elapsed times span 3.01 to 3.70 seconds.

The original eight-key result remains failed.
The follow-up resolves its sampling target with more independent runs; it does not change the old threshold or result.
A new physical operating case still needs its own applicable resolution and sampling evidence.

## Software checks

The original precision audit returns the expected failed outcome with two failed checks.
The fixed follow-up audit passes, including malformed-manifest and sample controls.
Both audits test invalid persisted records and distinguish insufficient precision from agreement.
The original audit also rejects altered input templates and invalid local scales.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
The staged whitespace check passes.
