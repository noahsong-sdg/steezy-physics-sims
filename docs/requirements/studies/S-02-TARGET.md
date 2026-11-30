# S-02 protocol: delivered source and target operating margin

**Declared:** 29 November 2026, Pacific time.\
**State:** Protocol defined before the new refinement campaign.\
**Requirement basis:** [Graduate requirements](../GRADUATE-PROJECT.md), S-02 and G-01 through G-12.

## Question and decision

Determine which declared source, cooling, material, or support assumptions control the target operating margin.
Retain both copper and stainless-steel backing cases.
The immediate decision is whether the existing delivered-source temperature result meets its numerical requirement.
A later material comparison requires applicable inputs and resolved uncertainty.

The primary numerical observable is maximum solid temperature at every retained source time.
The complete peak history, not only its final value, determines the temperature refinement error.
Other observables are deposited power, coolant outlet temperature, detector response, stress, and delayed heat.
Do not equate sampled stress with component life.

## Frozen physical scenario

Use `scientific/reactor-engineering/default-source.json` and both backing JSON files.
The beam source is 100 keV D+, 0.01 A, and 10 s exposure followed by 5 s cooling.
Retain the declared compound-stopping approximation, film thickness, backing thickness, and material coefficients.
These inputs define a scenario; they are not measurements of Marathon hardware.

Use the existing delivery calculation to recompute charged current and the top-hat footprint.
Keep neutral-product energy unresolved rather than assigning it to target heat.
Use the same source and footprint for reaction, deposition, thermal forcing, and export.
Retain source, input, case, and code hashes.

The scenario uses a 0.07 m target radius and a 0.01 m diameter, 2 m coolant channel.
Its prescribed 0.1 kg/s flow and channel-to-wall mapping remain assumptions.
No new geometry, contact resistance, support stiffness, or property is fitted during numerical refinement.

## Prospective refinement campaign

Use fresh output `output/graduate-target-refinement-20261129`.
Run the existing four-case campaign with `--refine-delivered` after regression checks.
Keep imposed-source cases as unchanged controls.

For delivered cases, use radial levels 64, 128, and 256.
Use time levels 0.0015625, 0.00078125, and 0.000390625 s.
The final case uses 256 radial cells and the smallest timestep.
Refine one direction while holding the other final setting fixed.
Keep depth discretization and source sampling fixed in this radial/time test.
This campaign does not establish depth or source convergence.

The earlier copper spatial difference was 0.0557673 K at 64 versus 128 cells.
The earlier steel time difference was 0.0623993 K at 0.0015625 versus 0.00078125 s.
Those failed records remain unchanged.
Extending the radial implementation bound permits the next refinement; it does not change the acceptance threshold.

## Acceptance budgets

Retain the existing temperature limit of 0.05 K and the requirement for decreasing successive errors.
Use maximum absolute differences across the retained peak-temperature histories.
Preserve independent source-energy reconstruction and the existing thermal ledger limit of 1e-5 of max(1 J, deposited energy).
The 0.05 K value is an inherited numerical criterion, not an experimental accuracy claim.

For Rust/reference implementation comparisons, retain temperature tolerances of 1e-11 relative plus 1e-8 K absolute.
Retain energy tolerances of 1e-10 relative plus 1e-7 J absolute.
These checks test equivalent implementations; they do not validate source or material physics.

For the inherited deep-detector screen, require each independent run to have positive responses and relative Monte Carlo standard error at most 10%.
Retain consistency within five combined standard errors between the two seeds.
This is a precision screen, not proof of benchmark agreement or general convergence.
Do not increase histories blindly when the importance model fails to sample relevant paths.

Keep published benchmark measurement intervals, energy bins, detector responses, and original discrepancy criteria fixed.
Do not fit a source normalization to hide a mismatch.
Activation acceptance must inspect reachable production paths and bound omitted heat over the claimed shutdown interval.
If the omitted-heat budget is not yet defensible, keep shutdown acceptance open.

## Applicability and uncertainty

Assess source distribution, stopping, film properties, thermal contact, backing properties, coolant correlation, and support geometry separately.
Use assumed ranges as sensitivity studies rather than measured probability distributions.
Propagate applicable uncertainties to temperature or margin before ranking materials.

For each omitted feedback, estimate its effect on the primary observable.
Include the feedback if its effect exceeds the allocated output budget.
Test source/deposition, depth, coolant, and structural resolution before an extended operating-margin claim.
A radial/time pass does not close those separate requirements.

## Evidence and integration

Retain commands, runtimes, peak memory where measured, inputs, sources, full fields, checks, and failed results.
Archive unique results and verify their hashes.
Review every S-02 deliverable and G-01 through G-12 in the [evidence record](../GRADUATE-EVIDENCE.md).
Keep new coupled and delayed results outside the app until all applicable existing gates pass.

## Follow-up depth, sampling, and coolant refinement

Declare this follow-up before execution in `output/graduate-target-resolution-20261129`.
Use the delivered inputs and cases from the completed radial/time campaign above.
Hold 256 radial cells and 0.000390625 s maximum thermal steps fixed.
Use the baseline source resolution of 8 film cells, 32 backing cells, and 160 output intervals.
Refine film cells through 8, 16, and 32 while holding other settings fixed.
Refine backing cells through 16, 32, and 64 independently.
Refine source output intervals through 80, 160, and 320 independently.
Refine coolant cells through 4, 8, and 16 independently.
Run all nine distinct cases for each backing, including the shared baseline.

Compare peak-temperature histories only at times explicitly retained by every level in that dimension.
Do not interpolate missing values into the acceptance comparison.
Report common times so reduced temporal coverage remains visible.
Require final differences below 0.05 K and decreasing differences, allowing numerical equality when all differences remain below 1e-7 K.
This reuses the inherited per-dimension numerical criterion; it does not bound the combined error by 0.05 K.
Every case must pass the independent energy audit.
Preserve the source export, thermal field, resolution input, commands, and hashes.

This test changes film deposition resolution together with film thermal resolution.
It therefore does not isolate deposition quadrature from solid conduction within the film.
It also does not refine the adaptive source integrator tolerance or validate its material assumptions.
Structural convergence and independent prompt nuclear transport remain separate requirements.

### Declared coolant extension

The copper 4/8/16 sequence fails: its final difference is 0.0738377 K.
Retain this failed campaign unchanged.
After both backings complete, add one fresh 32-cell coolant case per backing in `output/graduate-target-coolant-20261129`.
Compare the retained 8- and 16-cell histories with that new case, at their common retained times.
Keep all source, solid, and timestep settings unchanged.
Require a decreasing final difference below the same 0.05 K criterion.
Verify retained thermal hashes before reuse, and run an independent energy audit for each new case.
This is a declared follow-up prompted by a failed numerical criterion, not a changed acceptance threshold.

## Joint and source-integrator follow-up

Declare `output/graduate-target-joint-20261129` before execution.
Use the same delivered beam and physical coefficients as the retained campaigns.
All source comparisons use 32 film cells, 64 backing cells, and 320 output intervals.
Vary relative tolerance through 1e-4, 1e-5, and 1e-6, holding absolute tolerance at 1e-8 and maximum source step at 0.2 s.
Then vary absolute tolerance through 1e-8, 1e-9, and 1e-10 at relative tolerance 1e-6.
Finally vary maximum source step through 0.2, 0.1, and 0.05 s at the finest tolerances.
This gives seven distinct source calculations per backing.

At identical retained times, compare depth powers using the maximum-principle forcing bound.
For fixed thermal coefficients, the implicit thermal operator preserves positivity and cannot increase a uniform temperature-error barrier.
Each forcing interval increases that barrier by its duration times the largest absolute cell-power difference divided by cell heat capacity.
Sum these increments to bound the temperature difference caused by the retained source forcing.
Use a 0.005 K bound for each successive source comparison, allocating one tenth of the inherited temperature criterion.
This is a comparison budget, not a proof that the finest source equals the exact physical source.
The bound does not apply to nonlinear feedback, different thermal grids, or different source time grids.

For the joint study, use relative tolerance 1e-6, absolute tolerance 1e-10, and maximum source step 0.05 s throughout.
Hold source output sampling at 320 intervals; its independent check already passed within the stated scenario.
Refine three joint levels as follows:

| Level | Radial cells | Film cells | Backing cells | Coolant cells | Maximum thermal step, s |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 | 64 | 8 | 16 | 16 | 0.00078125 |
| 1 | 128 | 16 | 32 | 32 | 0.000390625 |
| 2 | 256 | 32 | 64 | 64 | 0.0001953125 |

Compare the peak histories at every retained time and require decreasing differences with the final difference below 0.05 K.
Retain the existing 1e-7 K numerical-indifference allowance.
Keep all original failed campaigns unchanged and retain full fields and energy audits for every joint case.
This tests the listed joint sequence, not every interaction or a rigorous continuum error bound.
It leaves independent deposition quadrature, structural refinement, physical inputs, and experimental comparisons open.

## Independent deposition integration follow-up

Declare this comparison before implementing or running its numerical reference.
Use the finest joint source for each backing, with its film cells and retained composition histories fixed.
The present joint inputs have `radiation: null`; they do not test neutron/photon transport deposition.
Retain that distinction in the final comparison report.

The production path uses four energy-integration steps per film cell and midpoint reaction hazards.
Changing film cells therefore changes both the deposition integration and the thermal grid.
Use an independent energy-coordinate integration to isolate deposition integration at the fixed grid.
Reuse the same atomic stopping and D–T cross-section functions; this compares numerical methods, not independent physical models.
Preserve the source revision and hashes of those shared functions.

For each retained composition, solve the material-column integral for each cell's exit energy.
Integrate survival, stopping heat, reaction probability, and reaction-weighted projectile energy over that energy interval.
Retain the existing alpha/neutron energy partition and interface absorption definition.
Test zero reaction, constant stopping, and total energy conservation with analytic controls before admitting the reference.

Use independent composite quadrature levels of 32, 64, and 128 intervals within each energy integral.
Hold the source history times, material coefficients, beam, and thermal grid fixed.
Require the final reference forcing difference to imply a temperature bound below 0.0005 K.
Require the production-versus-finest-reference forcing difference to imply a bound below 0.005 K.
Use the existing maximum-principle bound and its fixed-coefficient, identical-time-grid restrictions.
Retain unsuccessful results and declare any extension before further acceptance runs.

This comparison cannot validate atomic additivity, compound stopping, straggling, reaction data, or the interface absorption model.
It cannot establish the numerical error in an independently supplied neutron/photon deposition field.

## Corrected FNG importance-domain pilot

The retained fast-importance model starts integration rays in a cube from -1 to 1 cm on each axis.
Its geometry has six vacuum planes enclosing a much larger three-dimensional domain.
The installed OpenMC converter replaced unbounded geometry limits with those small default coordinates.
The retained model also lacks a source-region mesh matching the weight-window mesh.
These are verified input errors; their contribution to the failed detector precision remains unquantified.

Use the six physical vacuum planes to define the integration-ray box and the shared source-region/weight-window mesh.
Use one domain diagonal for inactive distance and five diagonals for active distance.
Retain the existing 10/27/10 mesh dimensions and multigroup library for the first corrected pilot.
Do not change the benchmark's physical neutron source, materials, geometry, or reaction-rate tallies.

Declare `output/graduate-steel-domain-20261129` before execution.
Use the retained `fng-cadis-pilot-v5` multigroup library, 5,000 rays per batch, 20 batches, 10 inactive batches, and seed 2601.
Record separate forward and adjoint source-region miss rates, runtime, memory where measured, and positive weight-window coverage.
Use a source-region miss-rate screen below 1% for both solves before a continuous-energy follow-up.
This pilot assesses the corrected numerical integration setup; it cannot close the 10% detector-precision or independent-seed requirements.
If the screen fails, preserve the pilot and declare a resolution or sampling extension before further acceptance runs.
Retain all earlier failed windows and continuous-energy calculations unchanged.

If the corrected pilot exits successfully and passes both miss-rate screens, declare two continuous-energy sampling checks.
Use fresh seeds 2701 and 2801 with 100,000 histories per run.
Retain native split controls: 12 history splits, maximum split 2, and maximum lower-bound ratio 10.
Keep the official source, geometry, materials, tallies, and existing 10% per-run deep-detector precision screen unchanged.
Require five-combined-standard-error consistency across independent seeds separately from precision.
Use `output/graduate-steel-domain-ce-2701` and `output/graduate-steel-domain-ce-2801` for these checks.
Do not increase histories or change the response target after inspecting a failed precision result without declaring a separate follow-up.

The [OpenMC random-ray guide](https://docs.openmc.org/en/stable/usersguide/random_ray.html) explains full-domain ray sampling and matching mesh requirements.

## Fixed-cost split-counter study

Declare `output/graduate-steel-splits-20261129` before execution.
Use the admitted corrected-domain windows from `graduate-steel-domain-20261129-r3` without changing their values.
Compare split-counter limits 12, 24, and 36, with maximum split 2 and maximum lower-bound ratio 10 fixed.
Use 5,000 histories per run: 40 batches with 125 source particles each.
Use seeds 3001 and 3101 at every limit, giving six serial runs.
The repeated seeds support comparisons between settings; only the two distinct seeds provide independent-run checks within each setting.
Keep source, geometry, materials, nuclear data, and response tallies unchanged.

Retain all nineteen declared deep-detector response checks and the existing 10% per-run precision criterion.
Keep independent-seed consistency separate from precision.
Record runtime, native exit status, peak resident memory, zero scores, and per-response standard errors.
Allow at most 120 seconds of native execution per run; retain any timeout as an incomplete result.
Do not infer useful precision from a zero-score bin or a single rare score.
This study tests sampling efficiency at fixed history count; it is not a general convergence or benchmark-agreement test.
Declare any larger-history confirmation before executing it.

### Declared 100,000-history split-counter follow-up

All six 5,000-history runs complete below 336 MB maximum resident memory.
Limit 36 produces more positive deep responses, but no setting passes the detector-precision screen.
Declare `output/graduate-steel-splits-100k-20261129` for the next comparison.
Run every limit and seed again with 2,500 particles per batch, giving 100,000 histories per run.
Retain the same physical model, windows, split controls, 120-second native runtime limit, and unchanged detector criteria.
Keep the 5,000-history and 100,000-history analyses separate.
The repeated seeds can share random-number histories between stages; do not pool them as independent replicates.
Report every setting regardless of its precision result.

### Split-control results

The [split-control review](../../reviews/graduate-steel-splits-20261129/README.md) records both completed stages.
All twelve runs completed, but no setting passed the deep-detector precision test.
The evidence audits passed within their stated scope.
S-02.05 remains open. These results do not permit app integration.

## Full-energy importance pilot

The native random-ray filter validator does not support the benchmark's energy-function response filters.
The current fast-flux target excludes energies below 1 MeV.
Declare `output/graduate-steel-full-energy-20261129` before execution.
Use `fng-cadis-pilot-v5`, the corrected full domain, and the existing 10/27/10 mesh.
Use 5,000 rays per batch, 20 batches, 10 inactive batches, and seed 2601.
Change only the target's lower energy from 1 MeV to zero.
Keep the upper energy at 20 MeV and retain the five deep group-1 detector cells.
The target remains flux. It is not an IRDFF reaction-response target.
Record native exit status, runtime, peak resident memory, miss rates, and weight-window coverage by energy.
Apply a 120-second native runtime limit. Retain a timeout as incomplete evidence.
Require forward and adjoint miss rates below 1% before a continuous-energy follow-up.
This pilot does not close detector precision, benchmark agreement, or device qualification.
Declare any continuous-energy follow-up separately before execution.

### Full-energy pilot result and declared transport follow-up

The [full-energy review](../../reviews/graduate-steel-energy-20261129/README.md) records the completed pilot and passing integration screen.
Declare `output/graduate-steel-full-energy-ce-2701` and `output/graduate-steel-full-energy-ce-2801` before execution.
Use the admitted full-energy windows, 100,000 histories, 40 batches, and seeds 2701 and 2801.
Use split-counter limit 12, maximum split 2, and maximum lower-bound ratio 10.
Keep the original physical source, geometry, materials, nuclear data, and response tallies unchanged.
Allow 120 seconds per native run. Preserve incomplete results.
Keep the 10% per-run detector precision and five-combined-standard-error seed-consistency tests unchanged.
Compare with the earlier fast-only runs descriptively at the same history count.
Repeated seeds across settings are not additional independent replicates.
No detector precision or physical agreement is inferred from positive weight-window coverage alone.
