# Native point-source region mapping

## Question

Which material cell and source-region mesh bin receive the retained point source?
The point is at (0,0,0) cm, on the y=0 material boundary.
Python geometry membership at a surface does not prove the native directed lookup result.
The flux-origin replay observes a source-bearing void path below y=0.
Establish native mapping before changing source representation or attributing discrepancies to it.

## Controlled diagnostic

Use native revision a533fcd7f39f9f20bd769a37723c20c009bde079.
Add read-only records immediately after point-source region lookup in `convert_external_sources`.
Record source index, public cell ID, base source-region ID, mesh bin, and point coordinates.
Record the native lookup direction (+x) from the inspected implementation.
Do not change the lookup direction, source coordinates, geometry, mesh, materials, or source strength.

Copy the balanced candidate forward input to a fresh study directory.
Use seed 2601, 2000 rays, two iterations, one inactive, and one thread.
Run the installed executable and an isolated instrumented executable sequentially after the current ray-refinement campaign finishes.
The shortened run tests logging and initialization, not source or detector convergence.
Keep all physical source XML identical between these two runs.
Require exact final tally sums and sums of squares between runs.
Require one mapping record per point-source component and the declared coordinates.
Validate mapped cell existence and inspect its region and bounding box.
Restore the native checkout after the diagnostic build; leave the installed executable unchanged.

## Interpretation and limits

A point source represented over a finite source region needs a separate spatial convergence assessment.
A cell bounding box is only a support bound, not an exact volume or source centroid.
A successful mapping audit does not quantify detector bias, establish benchmark agreement, or select an acceptable source mesh.
Do not shift the physical source to obtain a passing detector result.
Keep transport and app acceptance open.
