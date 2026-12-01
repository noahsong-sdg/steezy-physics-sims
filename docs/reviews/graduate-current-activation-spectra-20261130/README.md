# Current-source target activation spectra

Date: 30 November 2026, Pacific time.
Physical qualification and app admission remain open.

## Question and root cause

Can the retained source support local activation calculations for both current target backings?
The earlier inventory used another geometry and source.
Equal material composition did not establish equal local neutron spectra.
The old spectrum utility also used the beam radius for its tally bounds and volume.
The delivered assembly has a 0.07 m target radius and a 0.0201076 m beam radius.
Using the beam region alone would miss the outer target.
In simple terms, the old calculation did not describe all the material that can become radioactive.

The new wrapper imports the retained assembly cells and source settings.
It separates the beam footprint from the outer annulus and divides both into film and backing depth regions.
Cylindrical volumes normalize the sampled neutron tracks.
Actual target-cell filters exclude the holder and other assembly components.
A separate target-cell tally checks the sum of all regional spectra.
This fixes the volume and transfer boundary without changing the old utility or its retained results.
Building another geometry would add a source of disagreement and would not test the delivered assembly directly.

The [OpenMC tally guide](https://docs.openmc.org/en/stable/usersguide/tallies.html) defines flux scores per source particle before volume and source-rate normalization.
Here a group-integrated flux equals source rate times sampled track length divided by region volume.
Flux units are n/(cm² s). Direct reaction-density units are reactions/(cm³ s).

## Prospective calculations

The [initial protocol](../../requirements/studies/S-02-CURRENT-ACTIVATION-SPECTRA.md) fixes both backings, two independent seeds, and two joint depth/energy levels.
Depth 8 uses 1509 energy groups and 500000 source histories per run.
Depth 16 uses 2218 groups and 1000000 histories per run.
There are eight runs and six million source histories in each campaign.
The group boundaries include the original birth-energy boundaries.

The first complete analogue campaign passes every mesh-integral check but fails local precision limits.
The worst local total-flux relative standard error is about 75%.
The worst reaction relative standard error is about 83%.
Compatibility within large errors does not establish precise rates.
The failed campaign stays unchanged.

The [group-fold control](../../requirements/studies/S-02-CURRENT-SPECTRUM-FOLD.md) compares initial-material capture and (n,2n) totals with direct continuous-energy tallies.
It uses nuclide number densities and the exact transport-library evaluations.
The group approximation assumes constant flux density within each energy interval.
The initial control passes its stated compatibility rule, but its largest relative difference is about 20%.
The large sampling errors make that first result weak evidence.
Total reaction agreement does not establish final-state production or daughter-chain completeness.

## Weighted angular follow-up

Rare nearly parallel tracks are a plausible cause of the large thin-film variation.
The [declared follow-up](../../requirements/studies/S-02-ANGULAR-STRATIFIED-SPECTRA.md) divides source direction cosine into twelve angular intervals.
Uniform selection samples the small grazing-angle intervals more often.
The physical interval probability remains its width divided by two.
The source-depth, position, energy, and particle definitions remain unchanged.
OpenMC corrects each particle weight by physical probability divided by sampling probability.
The [documented source-selection rule](https://docs.openmc.org/en/latest/methods/source_sampling.html) and the installed solver source define this correction.

The independent source audit checks all 4800 strata in every run.
It compares every other source field with the original source and checks strengths and angular moments.
Expected weighted moments are 1, 0, and 1/3 for orders zero, one, and two.
The follow-up keeps all particle counts, tally definitions, and acceptance tolerances unchanged.
It also compares the weighted responses with the retained analogue controls.
This targets the demonstrated sampling cause directly; increasing analogue counts alone would spend most histories away from rare grazing paths.
It does not replace the isotropic physical assumption with a directed beam.

## Final results and retained failures

All sixteen transport runs finish: eight analogue runs and eight weighted runs.
All sixteen regional spectrum integrals match their separate target-cell integrals.
All source identities match the retained delivered assembly source.
All eight weighted source descriptions pass the independent strength, source-field, and angular-moment checks.

| Sampling | Backing | Worst local flux relative SE | Worst local reaction relative SE |
| --- | --- | ---: | ---: |
| Analogue | Copper | 74.01% | 82.59% |
| Analogue | Stainless steel 316 | 75.43% | 82.79% |
| Weighted angular | Copper | 1.367% | 26.66% |
| Weighted angular | Stainless steel 316 | 1.336% | 16.27% |

Every weighted run meets the 5% local total-flux precision limit.
Seven weighted runs still fail the separate 10% local reaction precision limit, mainly for outer-film capture.
The overall diagnostic status remains DIAGNOSTIC_LIMIT.
Empty sampled groups remain explicit in every result.
Zero sampled out-of-range flux does not establish a physical upper bound on missing flux.

Both campaigns pass all declared independent-seed and mapped coarse/fine compatibility comparisons.
Their uncertainty allowance is essential; compatibility does not establish a 5% relative rate difference.
Two weighted-versus-analogue controls fail: depth 8, seed 101, for both backings.
Each has six failed field entries. The six other controls pass.
The source-equivalence checks pass, but the overall control status remains WEIGHTED_SOURCE_CONTROL_LIMIT.
Poorly sampled grazing tails are a plausible cause of the analogue disagreement, not an independently established explanation.

The weighted group folds pass the stated uncertainty-aware compatibility criterion.
However, a local capture comparison differs by as much as 29.78%.
The largest discrepancies occur in backing capture, where energy-group approximation and sampling require further separation.
Do not interpret this compatibility pass as an accurate complete activation-rate field.
A separate fixed-geometry energy refinement or direct energy-response tally is the next useful rate check.

## Absolute initial-material reaction budget

A retrospective budget pools the finest independent seeds and integrates over actual volumes.
Its error column sums regional standard errors conservatively after combining the independent seeds.
These are sampled reaction totals, not activities, product-specific production, or delayed-heat bounds.

| Backing case | Region and reaction | Reactions/s | Conservative SE, reactions/s |
| --- | --- | ---: | ---: |
| Copper | Film capture | 0.1193 | 0.00559 |
| Copper | Backing capture | 2298453 | 80220 |
| Copper | Backing (n,2n) | 337556460 | 1050886 |
| Stainless steel 316 | Film capture | 0.1134 | 0.00406 |
| Stainless steel 316 | Backing capture | 880888 | 42863 |
| Stainless steel 316 | Backing (n,2n) | 220119573 | 641573 |

The small sampled film-capture total argues for an absolute energy-significance check before a much larger rare-capture run.
It does not prove negligible delayed heating from every film reaction or from initial tritium.
The larger backing reaction totals make product mapping and backing decay paths the next priority.
Reaction count alone cannot rank delayed heat because products, decay times, and deposited energies differ.

## Retained records

The [analogue campaign](../../../output/graduate-current-activation-spectra-20261130-v2/campaign.json) and [audit](../../../output/graduate-current-activation-spectra-20261130-v2/audit.json) preserve the initial failures.
The [weighted campaign](../../../output/graduate-stratified-activation-spectra-20261130/campaign.json) and [diagnostic audit](../../../output/graduate-stratified-activation-spectra-20261130/audit.json) preserve both levels and seeds.
The [source control](../../../output/graduate-stratified-activation-spectra-20261130/weighted-source-audit.json) retains the two failed comparisons.
The [fold control](../../../output/graduate-stratified-activation-spectra-20261130/group-fold.json) retains regional differences.
The [reaction budget](../../../output/graduate-stratified-activation-spectra-20261130/reaction-budget.json) records rates and conservative errors.
Raw statepoints and generated XML remain local with recorded hashes; the retained regional spectra and summaries are committed.

## Limits and next physical decision

A zero sampled energy group is not a physical zero or an upper bound.
Passing a whole-target integral does not resolve local reaction rates.
Direct reaction totals do not separate ground-state and metastable-state products.
The earlier tungsten production-data conflicts remain unresolved and are not normalized into agreement.
Complete reachable neutron evaluations, decay paths, and delayed-energy deposition remain necessary.
The source remains an isotropic, mean-energy, cold-assembly scenario.
These numerical controls do not validate source anisotropy, hot materials, tritium retention, or safe target life.

Use resolved initial-material channels to identify the next important delayed-heating calculation.
For unresolved channels, quantify their absolute activity and energy significance before a large new transport campaign.
Do not transfer old shutdown temperatures or atom-inventory bounds to this assembly.
Tutorial 7 links the flux, rate, uncertainty, and decay-heat steps as separate claims.
Actual learner assessment and independent human engineering review remain open.

## Retained development failures

The first wrapper import selected a same-named thermal module from the SALAMANDER scripts directory.
Importing the existing hash helper directly removes that unintended thermal dependency.
A second preflight expected source.json in the assembly root, but the assembly builder stores it in baseline/.
The wrapper now reads that explicit source path while keeping the assembly geometry at the parent level.
Regression tests exercise current-cell selection, full-target volumes, stale inputs, and source-weight invariants.
Both failures occur before native transport and remain recorded separately.

## Final verification

- `PYTHONPATH=scientific/reactor-engineering /Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest test_current_activation_spectra -v` — 12 tests pass with single-thread numerical libraries.
- `node_modules/.bin/tsx --test tests/marathon-course.test.ts` — seven tests pass.
- `node_modules/.bin/playwright test e2e/completion-learning.spec.ts --workers=1` — eight desktop/phone checks pass.
- `npm run typecheck`, `npm run typecheck:infrastructure`, and `npm run lint` — pass.
- `npm run build` and `npm run check:site` — pass. The existing large-chunk warning remains.
- Both diagnostic audits reproduce exactly. Current receipt identities and raw statepoint hashes verify.
- Both preflight failure identities match their retained source snapshots.
- `git diff --check` — pass.

The first browser run passes six checks and fails two assertions in the new test.
The test required one sentence to equal the complete paragraph text.
The renderer correctly groups several sentences into one paragraph.
Matching the sentence within that paragraph fixes the test boundary without changing the lesson.
All eight checks pass on the rerun.

A passing software test set does not change the failed scientific gates reported above.
No complete delayed-heat result, physical qualification, deployment, or remote push is claimed.
The built evidence link uses revision a8f67401, which contains the study report and retained results.
