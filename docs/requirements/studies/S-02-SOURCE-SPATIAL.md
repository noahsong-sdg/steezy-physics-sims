# Point-source spatial representation

## Question and execution path

The native mapping audit places every point-source component in void cell 10.
Native transport distributes its source over the corresponding cell/mesh intersection.
The existing emitting support is approximately a half-cylinder below y=0 with centimetre extent.
Refine this numerical representation at fixed physical coordinates before claiming a resolved point source.

## Local mesh change

Keep the balanced candidate library, physical source XML, geometry, materials, detector definitions, and all transport distances.
Keep the existing global source-region mesh for every material-filled or void cell except cell 10.
Assign cell 10 a separate rectilinear mesh bounded by its existing cylinder's bounding box.
Use x and z nodes [-1.5,-h,h,1.5] cm and y nodes [-13.5,-h,0] cm.
Use h=1, 0.5, and 0.25 cm.
The point remains at (0,0,0), with no change to source strengths or energies.
Its central emitting box is [-h,h] × [-h,0] × [-h,h].
All boxes lie inside the radius-1.5 cm cylinder for these three h values.
Their exact volumes are 4h³; their centroids approach the point from the void side.
Do not treat h as a measured physical source radius.

## Preparation checks

Declare this sequence before native execution.
For each h, use two iterations, one inactive, 2000 rays, seed 2601, and one thread.
Run installed and isolated mapping executables sequentially.
Require finite, exactly equal tally sums and sums of squares for each paired run.
Retain any failed or nonfinite pair and continue the other declared widths; do not report that pair as a successful preparation check.
Require all 36 native point-source components to select cell 10 and the expected local mesh bin.
Verify physical source XML, geometry, materials, tallies, ray source, and transport distances against the retained control.
Verify that every nonsource cell retains its original global mesh assignment and that mesh assignments do not overlap.
Retain failures; do not overwrite the existing source-mapping or ray-refinement campaigns.

## Limits and next gate

These short runs test mesh preparation, native mapping, and read-only logging.
They do not test source spatial convergence or adequate detector sampling.
Shrinking the emitting volume can reduce numerical track coverage at fixed ray count.
Assess source coverage and response stability separately before an expensive coupled refinement campaign.
Keep the existing block, seed, group, physical benchmark, and app gates unchanged.
Do not replace the current default source representation from this preparation check alone.
