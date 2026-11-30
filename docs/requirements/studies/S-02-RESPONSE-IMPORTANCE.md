# S-02: Response-shaped adjoint importance pilot

## Purpose and limits

Test cell-local adjoint sources shaped by the retained IRDFF foil responses.
Use the native user-defined adjoint source path without native code changes.
This is a CADIS importance surrogate, not response-normalized multi-response FW-CADIS.
It does not establish physical benchmark agreement.

## Source construction

Read the four energy-function filters from the retained continuous-energy benchmark XML.
Require linear-linear interpolation, increasing finite energies, and finite nonnegative response values.
Use the exact piecewise-linear integral within each CASMO-70 group, divided by group width.
Use zero response outside the supplied energy range, as the energy-function filter does.
Normalize each foil's group coefficients to unit sum.
Assign each foil equal weight and apply the combined shape to each of the last five group-1 detector cells.
This normalization is a declared heuristic; it is not a forward reaction-rate normalization.
Retain each foil's coefficients and source identities.

Use the retained multigroup geometry, materials, source-region mesh, and physical forward source.
Use 5000 rays per batch, 20 batches, 10 inactive batches, seed 2601, and one OpenMP thread.
Use the installed native executable and `FI_PROVIDER=tcp`.
Limit the native pilot to 120 seconds.
Require native exit zero and finite positive weight-window coverage.
Record this as source generation only.

## Verification and comparison

Require constant, linear, threshold, and outside-range analytic integration controls.
Reject malformed, nonfinite, negative, duplicate-energy, or unsupported-interpolation inputs.
Verify source XML serialization and cell constraints.
Preserve the original continuous-energy geometry, materials, source, and detector definitions.
If windows are usable, run seeds 2701 and 2801 at 100000 histories each, with the existing split controls.
Keep the maximum 10% per-run relative MCSE and independent-seed consistency criteria unchanged.
Record zero scores as unresolved.
Compare wall time and memory without treating two runs as a performance distribution.
Do not admit results to the app until the existing physical gates pass.

## Native configuration correction

The first pilot rejects simultaneous FW-CADIS targets and user-defined adjoint sources before transport.
Clear the inherited generator target list for the user-source pilot.
Keep the weight-window mesh and all physical inputs unchanged.
Retain the rejected pilot and run the corrected configuration in a separate directory.

The API uses `targets=None` to clear inherited targets; an empty list fails before transport.
The first CE launch omits the existing cross-section environment variable and stops before transport.
Repeat with the existing `published.XS` library path in separate CE directories.
Keep physics, seeds, histories, controls, and precision criteria unchanged.
