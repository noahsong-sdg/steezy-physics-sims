# Project status memo

**Date:** 28 November 2026, Pacific time.\
**Period:** 25 November 2026, 07:38, to 28 November 2026, 07:38.\
**Project:** Mass Spinner physics workbench.\
**Purpose:** Record completed work, available evidence, and remaining requirements.

## 1. Current position

The project now has more detailed target calculations, native radiation studies, and calculated-state animation.
It also has clearer result labels and repeatable evidence records.

The project is an education and research workbench.
It is not a validated company device or a complete nuclear power plant model.
Software checks pass, but important physical acceptance checks remain open.

This memo follows the project’s ASD-STE100 writing rules.
It has not received a full independent standard and dictionary review.
Technical names and code identifiers retain their required forms.

## 2. Work recorded during the period

### Project history and interface

We merged existing branches and retained the expanded physics tutorials.
We simplified the personal-project workflow.
We made document contents lists clearer.

We corrected tutorial restore points, narrow-window layouts, and playback controls.
We also corrected worker identity checks through directory aliases.
These changes reduce incorrect state changes and improve use beside the tutorial.

The interface now distinguishes three display types:

- **Live scenario:** controls change the calculation.
- **Recorded reference:** saved curves remain fixed when controls change.
- **Animation:** calculated quantities drive some display elements; hardware shape and particle flight remain illustrative.

We clarified the limits of numerical checks.
We labeled sampled elastic stress and the assumed electric balance more precisely.
We also placed the model-scope note inside the target panel so it remains visible after the workspace moves that panel.

### Beam delivery and target heating

We added native SALAMANDER cases for copper and stainless-steel backings.
SALAMANDER is the external simulation application used for these studies.
OpenMC calculates neutron and photon transport within the selected geometry.

We corrected mesh identifiers and film-source sampling.
We checked combined charged-particle and nuclear heating against native thermal calculations.
We retained the distinction between local energy deposition and energy carried away by radiation.

We added an offline connection from the charged-beam envelope to the target source.
A beam envelope describes the calculated outer beam radius along its path.
The connection supplies charged current, beam area, and the same radial heating radius to the target calculation.

The first connected trial still used the old radial heating footprint.
We corrected that mismatch and retained the first trial as a superseded diagnostic.
The corrected source-power ledger retains neutral-product power as unresolved.
It does not silently add that power to the charged beam.

### Engineering calculations

We added or extended solid heat conduction, coolant response, elastic stress, and plastic support calculations.
We added support-spring options and a stated transition width at the support edge.
These options represent assumed support conditions; they do not reproduce a measured mount.

We ran both backing cases with imposed and delivered beam sources.
We also ran 16 assumed-range sensitivity cases for each backing.
A sensitivity case changes an input to measure its effect.
These assumed ranges are not measured probability distributions.

A separate energy checker reconstructs stored heat from retained temperatures and geometry.
It also integrates the declared source power.
All four corrected baseline cases pass this check.
The coolant outlet term still uses the solver’s retained energy record.
Thus, this check is not fully independent verification of every internal coolant step.

### Radiation benchmarks and activation

We added published shielding benchmark comparisons and direct steel detector studies.
A benchmark compares a calculation with a defined reference problem or measurement.
We checked converted measurement tables against their original energy intervals.
We did not fit measured values or source scale factors to force agreement.

We extended activation inventories, product rates, decay sources, and delayed heating studies.
Activation means that nuclear reactions produce radioactive material.
We added checks for missing production paths and omitted heat.
These studies remain incomplete and outside the live app.

Deep steel detector trials exposed excessive particle splitting.
We applied native sampling limits and restored lost material-data links during model import.
Small slab checks support those software paths.
The deep detector trials still fail the required sampling precision.

### Renders and calculated-state animation

We changed the render lighting to match the supplied dark-metal reference.
We added narrow highlights, warm reflections, surface detail, and separate detail cameras.
Six overview and detail images completed and received visual inspection.

We connected playback to completed physical time samples.
The browser and Blender paths now use the same accepted state sequence.
We also corrected exported depth coordinates to retain the solver’s graded thermal mesh.

Blender rendered a 15-second example into 48 frames.
The encoded video lasts four seconds.
The example shows physical time, beam state, neutron rate, and maximum cell temperature.
Temperature colour is a display scale, not calculated thermal emission.

### Repeatability and memory use

The new campaign runner retains inputs, source copies, versions, commands, logs, and file hashes.
A file hash detects a change in file contents.
The evidence checker rejects missing, incomplete, or invalid acceptance records.

The corrected campaign archive contains 136 files and passed its file-integrity checks.
It is a local archive, not an off-machine backup.
Native runs use serial cases and limited threads.
Docker is not required for the current scientific and render paths.

We made separate commits for the main changes.
The latest commits are `50f9541` and `d8b6ba0`.
No new deployment is claimed.

## 3. Current physical acceptance status

| Requirement | Current evidence | Status |
| --- | --- | --- |
| Delivered copper temperature | Last spatial difference: 0.0558 K; limit: 0.05 K | Failed |
| Delivered steel temperature | Last time-step difference: 0.0624 K; limit: 0.05 K | Failed |
| Deep steel detector precision | Too few useful deep-detector scores | Failed |
| OKTAVIAN shielding agreement | Copper spectrum discrepancy remains | Failed |
| Activation completeness | Production and omitted-heating requirements remain open | Failed |
| Physical support and failure | Assumed supports do not establish actual component survival | Failed |
| Source and material measurements | Required device inputs are unavailable | Pending |
| Independent centrifuge validation | No accepted independent device validation | Pending |
| Independent human physics review | No completed review record | Pending |

The machine report combines both temperature cases into one requirement.
It therefore records five failed requirements and three pending requirements.

The imposed-source target cases pass their declared temperature checks.
The delivered-source cases do not.
Do not use unconverged sensitivity results to rank materials.
Do not interpret sampled elastic stress as a service-life prediction.

The app retains earlier recorded results within their stated numerical scope.
We did not add the new unresolved coupled or delayed results to the app.

## 4. Verification record

The following results come from the retained 27 November verification record.
We read that record for this memo; we did not rerun the full test set.

| Check | Recorded result |
| --- | --- |
| JavaScript test set | 1,849 passed |
| Engineering test set | 59 passed |
| Evidence-tool tests | Two passed |
| Final focused interface tests | 21 passed |
| Desktop and phone browser checks | Four passed |
| Typecheck | Passed |
| Build | Passed; large-file warning remains |
| Required physical acceptance command | Exit 2, as required for open requirements |

These software results do not establish experimental accuracy.
A separate test-typecheck path had reported existing errors in `tests/target-radiation.test.ts`.
The cited final record does not establish that those errors were closed.

## 5. Separate Antares work

The workspace also contains uncommitted Antares files.
Antares is a separate material-transport study; it is not part of the reactor acceptance result.

Its latest local status report records a completed 1,920 ps silicon-carbide vacancy calculation.
It records 48 focused JavaScript tests, 43 Python tests, and 64 browser checks as passed.
These are reported results; this memo did not rerun them or recheck all raw files.

The report does not establish bulk conductivity or a physical vacancy effect.
It also does not claim irradiation-dose mapping, a new density-functional calculation, or deployment.
Preserve this work separately from the committed reactor changes.

## 6. Next work, in order

1. Resolve copper spatial convergence and steel time-step convergence without relaxing the 0.05 K limit.
2. Repeat the sensitivity cases at resolved numerical settings.
3. Improve deep-detector sampling and repeat independent-seed precision checks.
4. Resolve shielding discrepancies with matched nuclear data and detector responses.
5. Close activation production and omitted-heating requirements.
6. Obtain applicable material data and actual support conditions before failure or life claims.
7. Obtain independent device evidence and an independent human physics review.
8. Copy verified evidence to separate storage before claiming a backup.

## 7. Evidence checked for this memo

We checked Git history and workspace status on 28 November.
Commit dates show when changes entered history, not necessarily when each calculation ran.
Some commits collect work that began before this reporting period.

We also read these local records:

- [Project acceptance report](../reviews/project-acceptance-20261127/README.md).
- [Detector sampling report](../reviews/physics-split-controls-20261127/README.md).
- [Remaining physics checks](../reviews/physics-validation-remaining-20261127/README.md).
- [Physics coverage audit](../reviews/physics-audit-20261127/README.md).
- [Render verification](../reviews/hero-renders-20261127/README.md).
- [Calculated animation verification](../reviews/run-animation-20261127/README.md).
- [Acceptance criteria](../PROJECT-ACCEPTANCE.md).
- [Separate Antares status](../ANTARES-STATUS.md).

We reopened the retained acceptance and campaign JSON records.
They confirm incomplete physical acceptance and no permission to integrate the new results into the app.
