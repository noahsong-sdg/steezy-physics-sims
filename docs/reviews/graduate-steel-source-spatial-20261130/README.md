# Local source spatial-refinement preparation

**Date:** 30 November 2026, Pacific time.\
**Result:** Three local source meshes pass native preparation and independent input checks.\
**Admission:** Source spatial convergence and app integration remain open.

## Problem and change

The [native mapping audit](../graduate-steel-point-mapping-20261130/README.md) confirms that the point input emits over a finite source region.
The original mesh assigns centimetre-scale support on one side of the input point.
Refining the whole domain would also change the steel and detector source regions.
That would mix source-representation changes with other spatial changes.

The new [study helper](../../../scientific/reactor-engineering/steel_source_mesh.py) assigns a separate rectilinear mesh to void cell 10.
The other 505 cells retain their original global mesh and geometry.
The source coordinates, strengths, energy probabilities, ray source, and transport distances stay fixed.
The source cell retains its original radius-1.5 cm cylinder and planar bounds.
The helper accepts this bounded geometry and rejects an already refined input.
It does not add a general mesh framework or change production defaults.

The [protocol](../../requirements/studies/S-02-SOURCE-SPATIAL.md) defines three local half-widths before execution.
The central emitting box is [-h,h] × [-h,0] × [-h,h], inside the original cylinder.
Its volume is 4h³ and its centroid is (0,-h/2,0).
These are properties of the numerical representation, not measured source dimensions.

| h, cm | Source volume, cm³ | Centroid y, cm | Native source mapping | Finite, exact paired tallies |
| --- | ---: | ---: | --- | --- |
| 1 | 4 | -0.5 | pass | pass |
| 0.5 | 0.5 | -0.25 | pass | pass |
| 0.25 | 0.0625 | -0.125 | pass | pass |

## Native and independent checks

All six native runs exit zero.
Each pair uses two iterations, one inactive iteration, 2000 rays, seed 2601, and one thread.
Every one of the 36 point-source components maps to cell 10, base region 9, and local mesh bin 10.
The installed and isolated logging executables have exactly equal final tally sums and sums of squares for each width.
Both arrays are finite.
These short-run checks do not require a well-sampled positive detector response and do not establish its precision.

The independent auditor verifies all input and retained output hashes.
It compares unchanged settings canonically after removing only the declared iteration and mesh-assignment changes.
It checks exact geometry, materials, and detector XML identity.
It verifies that all nonsource cells retain the global mesh, only cell 10 receives the local mesh, and no cell receives both.
It checks the source-box nodes, cylinder containment, exact volumes, centroids, and native mapping records.
OpenMC emits repeated-ID warnings while Python reads separate copies of the same retained model; the native inputs and audited IDs agree.

The smaller support reduces spatial extent while keeping the point fixed.
It can also reduce track coverage at the same ray count.
Therefore, the next study must measure emitting-region coverage and response stability separately.
Neither identical logging/control tallies nor smaller source boxes establish source convergence.
The earlier failed 20000-ray campaign remains unchanged.
No new result enters the app.

## Evidence and reproduction

- [Helper tests](../../../scientific/reactor-engineering/test_steel_source_mesh.py).
- [Native launcher](../../../output/graduate-steel-source-spatial-20261130/run.py) and [campaign](../../../output/graduate-steel-source-spatial-20261130/campaign.json).
- [Independent auditor](../../../output/graduate-steel-source-spatial-20261130/audit-evidence.py) and [audit result](../../../output/graduate-steel-source-spatial-20261130/evidence-audit.json).

The launcher refuses to overwrite a campaign.
Raw XML, logs, native binaries, and statepoints remain local with recorded hashes.
The audit requires those local files.
Four helper tests pass: source/assignment preservation, stale refined-input rejection, invalid width or changed point rejection, and changed geometry rejection.
The independent native evidence audit passes for all three widths.

## Final verification

`python -m unittest discover -s scientific/reactor-engineering -p test_steel_source_mesh.py -v` passes four tests.
The adjacent `test_steel_cadis_pilot.py` suite passes six tests.
The independent evidence auditor passes after all six native runs complete.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
Local review links exist and `git diff --check` passes.
The build retains its existing large-chunk warning.
No app behavior changes or new browser runtime check occurs.
