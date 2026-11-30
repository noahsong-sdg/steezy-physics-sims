# S-02: Approximate importance comparison

## Purpose and claim boundary

Test a noisy importance estimate as a sampling aid for continuous-energy transport.
This study does not qualify the forward estimate or establish source spatial convergence.
The previous forward-response protocol failed its checks.
Its launch decision and failed evidence remain unchanged.
This separate exploratory study does not satisfy that protocol.

OpenMC states that rough adjoint estimates can suffice for weight-window generation.
See [the OpenMC variance-reduction method](https://docs.openmc.org/en/stable/methods/variance_reduction.html).
The final continuous-energy calculation must retain its physical source and transport data.
An importance estimate can affect cost and sampling without becoming the physical prediction.
The study must test this possibility; usefulness is not assumed.

## Frozen inputs and budgets

Pool all 300 active iterations from both retained balanced-library forward runs.
Use seeds 2601 and 2602 from `graduate-steel-candidate-forward-20261130`.
Verify their final statepoint identities against the retained campaign.
Use equal seed weights; do not select favorable iterations or detectors.
Retain the failed forward checks in the new manifest.
Use the existing four group-averaged foil responses and five detector cells.
Compute q_cg = sum_f sigma_fg / R_cf, where R_cf = sum_g sigma_fg Phi_cg.
Require finite nonnegative flux and strictly positive response denominators.
Serialize each energy distribution with strength proportional to its coefficient sum.
Use one common scale across detectors.
Require an XML round-trip check of every coefficient before launch.

Use the balanced candidate library and original global importance mesh.
Do not use the local source mesh in this study.
Run one adjoint pilot with 5000 rays, 20 batches, 10 inactive batches, and seed 2601.
Limit the pilot to 120 seconds and one native thread.
Record elapsed time, peak memory, window coverage, and input/output hashes.

If the pilot completes with usable windows, run two continuous-energy comparisons.
Use seeds 2701 and 2801, 2500 particles per batch, and 40 batches.
Limit each run to 120 seconds and one native thread.
Keep the existing geometry, materials, physical source, and tally definitions.
Use max_history_splits=12, max_split=2, and max_lower_bound_ratio=10.
Set the window weight cutoff to zero for this isolated comparison.
Do not change the production default.
The zero cutoff removes deterministic low-weight termination by this window control.
It does not establish the accuracy of every transport approximation.

## Decision

Apply the existing 10% relative Monte Carlo standard-error screen to both seeds.
Apply the existing five-combined-standard-error seed agreement screen.
Retain all 19 deep foil/detector cases, including zero scores.
Compare precision, elapsed time, and peak memory with the retained all-energy importance runs.
Include pilot cost separately from continuous-energy cost.
Do not change budgets after results appear.
Report success or failure of this sampling experiment separately from physical benchmark agreement.
Keep qualification false and app integration closed regardless of this exploratory result.
