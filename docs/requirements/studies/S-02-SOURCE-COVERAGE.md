# Emitting-region track coverage

## Question

Does shrinking the numerical source support leave iterations with no active track in the emitting region?
The local source meshes pass preparation checks, but two-iteration tally agreement does not establish adequate sampling.
Inspect the native path after newly discovered regions are finalized and before track lengths are normalized.

## Observations and runs

Add read-only records of iteration number, discovered emitting-region count, cumulative active-segment hits, and current-iteration active track length in emitting regions.
Keep the existing point-mapping records.
An active-segment hit is not an independent ray, physical neutron, or effective sample count.
A discovered region can have zero current active track length.

Use the three prepared meshes with h=1, 0.5, and 0.25 cm.
Use seeds 2601 and 2602 sequentially, 5000 rays per iteration, 80 iterations, 10 inactive, PRNG, and the naive estimator.
Keep all physical inputs and transport distances unchanged.
Retain all 70 active cumulative statepoints, signed increments, and any nonfinite output or negative increment.
Run an installed-executable control for h=1 and seed 2601 with the same settings.
Require exact sums and sums of squares at every active statepoint between this control and its instrumented replay.
Restore the native source after building the isolated diagnostic; do not replace the installed executable.

## Analysis and limits

Verify one coverage record per iteration, monotone cumulative active hits, and nonnegative finite track lengths.
Report the number of zero-length active iterations, total active-segment hits, active track length, and iteration concentration for each width and seed.
Reconstruct detector response increments using the retained response matrix.
Report signed increments and response concentration without clipping or renormalizing them.
Do not infer a confidence interval, effective sample count, physical accuracy, or source convergence from these diagnostics.
The shortened campaign does not replace the existing 400/100 iteration block and seed acceptance checks.
Keep source spatial convergence, physical benchmark agreement, and app integration open.
