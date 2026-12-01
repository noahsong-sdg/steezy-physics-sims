# Current-target reaction response

This study addresses the numerical limits retained by the [earlier spectrum study](../graduate-current-activation-spectra-20261130/README.md).
It uses the actual source, film, full target radius, and both backing materials.
It does not establish complete activation or deposited shutdown heat.

## Problem and cause

The earlier flat energy-group fold differs from a direct local capture tally by up to 29.78%.
A flat average assigns an assumed spectrum shape inside each group.
Capture resonances make that assumption inaccurate even when total flux is precise.
In simple terms, the neutron energies that matter most for capture can hide inside a broad group.

The new calculation scores track length times the evaluated energy-dependent macroscopic cross section.
It sums isotope number densities times microscopic responses at their union of linear interpolation knots.
It preserves reaction thresholds and zero response outside each evaluated table.
The response and direct MT 102 and MT 16 tallies use identical material cells and cylindrical regions.
This removes the demonstrated group approximation without requiring an arbitrarily fine uniform energy grid.
Both estimates share nuclear data and neutron tracks. Their agreement tests implementation, not independent physical accuracy.
The copper window cases differ by about 0.000016%.
The steel window cases differ by up to 0.117% and pass the declared response allowance.
Steel evaluations include unresolved-resonance probability tables for several constituents, including manganese and molybdenum.
The response function uses smooth evaluated cross sections; the native direct score can use sampled probability-table values.
This is a plausible source of the small steel difference, not a demonstrated isolation of its full cause.
The native direct reaction score remains the rate reference.
Do not disable probability tables to force closer agreement.
See the [OpenMC filter definition](https://docs.openmc.org/en/v0.15.1/pythonapi/generated/openmc.EnergyFunctionFilter.html).

## Sampling and native failures

Rare slowed neutrons dominate capture uncertainty in some regions.
Bounded weight windows increase sampling of these tracks while preserving expected weight.
The high-energy window midpoint equals one.
The low-energy bounds are 0.02 and 0.1; the high-energy bounds are 0.5 and 1.5.
The history split limit is 64, with a per-event split limit of eight.
The solver stops further splitting at that history limit; it does not discard the remaining particle weight.
See the installed `weight_windows.cpp` identity in each campaign receipt.

The original pilot used a high-energy midpoint near five billion.
OpenMC normalizes windows by the birth weight and birth-window midpoint.
This made the proposed low-energy bounds extremely small and caused excessive splitting.
In simple terms, the source normalization amplified the sampling plan beyond its intended size.
That pilot reached sampled native memory of about 1.43 GiB and was stopped.
The failed receipt and original source bytes remain available.
Correct birth normalization fixes the cause. Larger memory allowances would retain the faulty sampling plan.

Two corrected pilot attempts completed transport but failed MPI finalization with exit code 15.
MPICH used OFI and selected a failing bridge interface.
A UCX environment variable did not change that backend.
A small compiled MPI initialization, reduction, and finalization probe reproduced the failure.
The probe and full pilot pass with `FI_PROVIDER=tcp;ofi_rxm` and `FI_TCP_IFACE=en0`.
The workflow requires a clean native exit before result admission.
It does not accept a saved statepoint as proof of successful finalization.

The native command uses the existing `OMP_NUM_THREADS=1` environment setting.
It omits the redundant thread argument which the linked PETSc layer reported as unused.
OpenMC Python can report repeated registry IDs while reading the same objects during postprocessing.
These warnings do not indicate native geometry overlaps or tally identity changes.
Geometry, material, XML, statepoint, and result hashes receive separate checks.

## Declared checks and retained stages

The [first protocol](../../requirements/studies/S-02-ENERGY-RESPONSE-CLOSURE.md) preserves the original plan.
The [bounded pilot protocol](../../requirements/studies/S-02-BOUNDED-RESPONSE-CLOSURE.md) corrects birth normalization.
The [confirmation protocol](../../requirements/studies/S-02-RESPONSE-CONFIRMATION.md) declares independent seeds before sampling.
The [extension protocol](../../requirements/studies/S-02-RESPONSE-BATCH-EXTENSION.md) declares the selection rule before further histories.

The confirmation uses 400000 histories per case: eight window cases and four fresh analogue controls.
Its twelve seed, depth-mapping, and analogue comparisons pass unchanged compatibility rules.
Two copper cases with seed 505 fail the 10% reaction precision gate: 12.71% and 15.10%.
Their first-stage failures remain unchanged.
All four steel window cases pass that gate.

The extension selects only those two failed copper cases.
Each uses 160 batches of 10000 particles, for 1600000 histories.
This gives the planned extension budget without quadrupling particles per batch.
The extension shares its initial random stream with its earlier stage. It is not another independent seed.
Unselected cases retain their original hashes in a new composed campaign.
The original response implementation is archived and matched against its frozen dependency receipt.

The 160-batch extension still fails the local capture gate: 10.44% at depth 16 and 10.59% at depth 32.
Both maxima occur in the beam-footprint backing region.
Its other scores and all compatibility comparisons pass.
These failures remain retained; the threshold does not change.

A separate restart pilot compares eight-plus-eight batches with sixteen uninterrupted batches.
Direct means differ by up to 57.5% locally, so exact restart reproduction fails substantially.
The installed shared-secondary-bank path seeds tracks with a cumulative completed-track counter.
The statepoint restart reader does not restore that counter.
In simple terms, transport resumes without the full random-stream position needed for this sampling path.
No production continuation uses this rejected method.
Changing the external solver is broader than this local study and needs a separate reviewed patch.
The [fresh-stage protocol](../../requirements/studies/S-02-RESPONSE-FRESH-EXTENSION.md) uses full 320-batch calculations instead.
The [failed restart protocol](../../requirements/studies/S-02-RESPONSE-RESTART.md) and its source remain preserved.

The raw statepoints and large generated XML files remain local with retained SHA-256 identities.
Compact inputs, result records, campaign receipts, and audits accompany this report.
The final stage and verification are recorded below.

## What these checks can establish

The precision gate requires positive local scores, less than 5% flux error, and less than 10% reaction error.
Compatibility uses the unchanged 5% plus five-standard-error allowance.
Shared-history comparisons conservatively add standard errors.
No confidence guarantee follows from adaptive extension selection.

Depth mapping conservatively integrates 32 depth regions onto 16 regions in each material.
The neutron transport geometry is continuous and unchanged.
This check verifies tally partitioning and volume normalization; it is not a transport PDE mesh-convergence study.
Analogue controls remain noisy. A compatible result does not establish a small physical bias.
The response check covers initial-material aggregate capture and neutron multiplication, not every radioactive product.

## Remaining physical limits

A complete delayed-heat calculation requires product branches, metastable states, daughters, depletion, and initial tritium inventory.
It also requires an emitted-to-deposited energy account, including escaping photons and neutrino losses.
Conflicting evaluated decay data require a documented selection and sensitivity analysis.
Measured source spectra, material properties, and target observations remain unavailable.
These calculations cannot replace those observations or establish safe target operation.
No physical-qualification or live-app admission flag is enabled.

Tutorial 7 adds the continuous-response derivation, a prediction question, and links to this evidence.
The independent submission adds interpretation tasks for shared data and depth mapping.
No actual learner submission or independent human review is claimed.

## Retained evidence

- [First confirmation](../../../output/graduate-activation-response-confirmation-20261130/campaign.json) and [its failed precision audit](../../../output/graduate-activation-response-confirmation-20261130/audit.json).
- [First extension](../../../output/graduate-activation-response-extension-20261130/campaign.json) and [its failed precision audit](../../../output/graduate-activation-response-extension-20261130/audit.json).
- [Rejected restart reproduction](../../../output/graduate-activation-restart-pilot-20261130/restart-audit.json).
- [Fresh extension campaign](../../../output/graduate-activation-response-fresh-20261130/campaign.json).
- [Historical source identities](historical-sources.json) and [successful MPI probe](mpi-probe.json).

## Final numerical result

The fresh 320-batch stage completes with native exit code zero for both copper cases.
Their worst reaction errors fall to 5.500% and 5.587%.
The composed campaign passes all eight window precision gates, twelve response checks, and twelve compatibility comparisons.
Its status is `NUMERICAL_PASS_PHYSICAL_LIMIT`.
The four analogue cases test compatibility; they do not pass the window-estimator precision requirement.
Their largest raw local difference is 75.15%, with large sampling errors.
This noisy control cannot establish a small physical bias.

| Backing | Worst window flux error | Worst window reaction error | Largest window response difference |
| --- | ---: | ---: | ---: |
| copper | 1.4182% | 8.7896% | 0.0000159% |
| stainless316 | 2.4038% | 8.7902% | 0.1164346% |

The [final audit](../../../output/graduate-activation-response-fresh-20261130/audit.json) verifies unchanged physical source and geometry identities.
It checks raw statepoint seed, batch count, particle count, and realization count against each result receipt.
The raw-identity regression test rejects stale 40-batch receipts for later statepoints and rejects mismatched seeds or particle counts.
The source-history test rejects modified archived code, including a modified archive hash.

The [absolute reaction budget](../../../output/graduate-activation-response-fresh-20261130/reaction-budget.json) retains each fine-depth seed separately.
It sums local standard errors conservatively because regional covariance is unavailable.
Its power coefficient assumes one radioactive product per event, saturated activity, and a specified deposited energy.
It is neither actual target heat nor a physical upper bound.
The independent seed and depth cases share some prescribed random-stream structure; their requested history counts are not all independent samples.

Sampled native memory stays near 0.3–0.5 GiB per copper production process and about 0.75 GiB for steel.
These are process samples, not measured peak memory.
The larger budget changes batches rather than particles per batch.
No production restart or discarded-history workaround is used.

## Software correction and verification

One course test still expected wording from the old 2 K exploratory study.
The lesson already described the later strict 0.05 K result.
In simple terms, the test expected an obsolete project status.
The corrected test checks the current strict result, the retained old-screen distinction, and the remaining material-life limit.
Restoring the obsolete lesson would conceal actual refinement evidence.

See [verification.json](verification.json) for exact commands, results, and source identities.
The focused desktop and phone tests check the new derivation, collapsed prediction answer, evidence link, equations, and page width.
The build retains its existing bundle-size advisory; the focused runtime checks report no test failure.
No app physics-admission flag changes.
