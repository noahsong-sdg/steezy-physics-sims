# S-02: Current-source activation spectra

Declare this protocol before transport runs.
Keep all earlier spectra and failed activation checks unchanged.

## Geometry and source

Use the retained delivered-source assembly for copper and stainless steel 316.
Verify its source, geometry, materials, executable, and cross-section identities.
Use its actual film and backing cells. Exclude the holder from target tallies.
Read the target radius from the retained assembly record and check the cylinder boundary.
Split the target into the beam footprint and the outer annulus.
Use cylindrical volumes, not the bounding square or beam area for the entire target.

## Sampling and resolution

Use independent seeds 101 and 202 for both backings.
Use 20 batches with 25000 particles per batch at depth 8 and energy refinement 1.
Use 20 batches with 50000 particles per batch at depth 16 and energy refinement 2.
Energy groups use CCFE-709 with retained birth-energy boundaries.
The second energy grid adds geometric midpoints to the CCFE groups.

Record group-integrated neutron flux in n/(cm² s), standard errors, and empty bins for every region.
Record direct total flux, absorption, capture, and (n,2n) responses without energy groups.
These material-integrated reaction responses are sampling diagnostics, not complete activation production paths.
Add a target-cell spectrum integral as an independent tally-volume check.
Check spectral fluence below and above the admitted group range.

Require each grouped mesh integral to match the target-cell integral within 1e-8 relative, with 1e-20 absolute allowance.
Require sampled outside-range flux below 1e-6 of the target flux. Empty bins do not prove zero true flux.
Require local total-flux relative standard error below 5% for each seed and region.
Compare seeds and mapped coarse/fine results for total flux and each direct reaction response.
Use a 5% relative difference plus five combined standard errors as the compatibility criterion.
Require reaction relative standard error below 10% when the sampled response is positive.
A zero sampled reaction remains unresolved; it is not a successful relative-error check.
Fine regions map to coarse regions by volume before comparison.
Keep covariance limits visible. These checks do not prove a confidence interval.

Combined depth and energy refinement does not isolate either error.
Do not claim energy-fold convergence from total-flux or direct-reaction agreement.
Reaction-weighted group folding and separate energy refinements remain required before complete inventory use.
Do not change a failed tolerance after seeing the results.

## Acceptance

Keep physical qualification and app admission false.
A spectrum check does not establish complete production paths, evaluated-data agreement, or delayed-energy deposition.
Preserve missing channels, empty sampled groups, failed checks, and physical applicability limits.
