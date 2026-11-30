# Negative detector-score stage trace

## Located mechanism

Both selected negative flux estimates first appear at flat-source addition in native source region 10156.
The transported difference contribution is negative and exceeds the positive flat source after division by total cross section and selected volume.
The native formula reproduces each observed negative result within the declared arithmetic tolerance.
Stabilization does not apply to this group, and the final tally uses the same negative flux.

| Batch | Positive flat source | Flux after source addition | Final region flux score |
| --- | ---: | ---: | ---: |
| 67 | 1.44403023e-8 | -1.03187960e-8 | -4.06804108e-10 |
| 73 | 1.03577928e-8 | -5.56612671e-9 | -2.22401229e-10 |

The other region in the detector contributes a positive score at both batches.
The two region scores sum to each retained negative statepoint increment.
The total and diagonal scattering cross sections are positive.
This rules out a negative flat source and the diagonal-stabilization branch as the immediate causes in these two cases.
It does not prove a unique remedy for the response drift.

## Execution path and physical meaning

`attenuate_flux_flat_source` accumulates signed angular-flux differences.
A negative difference is a valid intermediate quantity before source addition.
`add_source_to_scalar_flux` divides that contribution by the selected volume and total cross section, then adds the flat source.
The result is the iteration's scalar-flux estimate.
`random_ray_tally` multiplies it by physical volume and source normalization.

The selected detector volumes match the simulation-averaged volumes in all four recorded region/batch pairs.
The retained model uses the hybrid volume estimator.
Thus, these negative estimates occur with its averaged-volume branch.
The trace does not measure the corresponding current-iteration volume or establish the effect of changing estimators.
A controlled volume-estimator comparison is the next discriminating test.
Do not clip the negative estimates or promote positive cumulative means into positivity evidence.

## Controlled replay and evidence

The [protocol](../../requirements/studies/S-02-NEGATIVE-SCORE-STAGES.md) records the targeted stages and arithmetic criteria before transport.
The replay copies the retained model XML without changes.
All four retained cumulative tally sums match exactly.
The native run exits zero in 86.155 seconds with 272.5 MB peak resident memory, in decimal units.
The native source is restored after building, and the installed executable is unchanged.
The patch only observes the two affected batches, two regions, and highest-energy group.

- [Stage rows with original numeric text](../../../output/graduate-steel-negative-stages-20261130/stage-rows.csv)
- [Verified stage arithmetic](../../../output/graduate-steel-negative-stages-20261130/evidence-audit.json)
- [Audit script](../../../output/graduate-steel-negative-stages-20261130/audit-evidence.py)
- [Native patch](../../../output/graduate-steel-negative-stages-20261130/instrumentation.patch)
- [Original launch and failed parser record](../../../output/graduate-steel-negative-stages-20261130/campaign.json)

Large binaries, statepoints, and logs remain local with recorded identities.
The audit requires these local files for reproduction.

## Record-decoding fixes

The native console writer wraps after 80 content characters, including inside numeric fields.
The first parser expects one complete record per line and rejects the wrapped records.
In simple terms, the console splits a number that the parser expects to read as one value.
The new reader joins exact fixed-width continuations and rejects missing or unrelated continuation lines.
This recovers the retained diagnostic without repeating transport or changing its numerical results.

The source field is stored as float32, while flux estimates use float64.
Its printed decimal recovers the float32 value exactly when decoded at that type.
Reading it directly as float64 gives a different widened value and fails the strict formula check.
The typed reader decodes the source through float32 before widening it.
This follows the native storage contract and preserves the declared arithmetic tolerances.
The raw numeric text remains in the stage-row artifact.
These fixes address record decoding; neither changes the native solver or qualifies its negative flux estimates.

## Verification and limits

Three stage tests and four native-message tests pass.
They cover source addition, stabilization, malformed or stale records, wrapped numbers, and float32 decoding.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes.
The build retains its existing large-chunk warning.
No app code changes or new browser checks occur.

The analysis now locates the negative-estimate stage, but forward convergence and physical validity remain open.
Keep CE precision, shielding benchmark, and app admission gates unchanged.
S-02.05 remains open.
