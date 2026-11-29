# Project status memo

**Date:** 29 November 2026, Pacific time.\
**Project:** Mass Spinner physics workbench.\
**Reviewed source revision:** `eb9102400e9ddea87226c10e61bde91f73f12417`.\
**Purpose:** Record the current software, learning, physics, and preservation status.

## Current position

The project is ready for a development pause as an education and research workbench.
The cleanup is complete, and the reviewed source revision contains the remaining application and scientific tools.
The working tree was clean before this memo was added.

The project is not a validated company device or a complete nuclear power plant simulator.
Software verification is strong, but physical acceptance remains incomplete.
Further performance work is optional; it is not the main limit on scientific confidence.

This memo uses the project’s simplified technical writing rules.
It has not received a complete independent ASD-STE100 rules and dictionary review.

## Available work

The Marathon learning path connects plasma rotation and separation to fuel supply, beam delivery, target heating, and radiation calculations.
Docs and tutorials contain derivations, prediction questions, practice, evidence links, and a design review.
The reader stays attached to the simulator, and saved answers remain available across tutorials.

The application distinguishes live calculations, recorded references, and illustrative geometry or particle motion.
Calculated playback and Blender export use accepted physical states.
The hardware render is an illustration, not evidence of a built company device.

Native SALAMANDER studies cover copper and stainless-steel target backings.
OpenMC calculates neutron and photon transport in the selected geometry.
The engineering work includes heat conduction, coolant response, stress, support assumptions, activation inventories, and delayed heating studies.
These parts have different verification levels; their presence does not establish complete plant validation.

The Antares learning laboratory connects a reactor illustration to silicon-carbide material records.
It includes atom configurations, vacancy checks, and heat-transport calculations in finite simulation cells.
All 31 public data records matched their retained evidence or declared source calculation during cleanup.
The source, analysis tools, dependency locks, and public records are now committed.

## Rust and performance

The browser uses the v9 resident Rust particle kernel for supported Cartesian-cell Takizuka–Abe collision runs.
TypeScript remains the comparison implementation and handles unsupported modes.
Loading or integrity errors do not silently select another solver.

The latest retained comparison checked 81 native runs and 270 browser runs against the reference within declared tolerances.
The largest browser case used 4.9% less request time than v8.
WebAssembly memory use remained unchanged.
These results apply to the tested cases; they do not establish maximum possible performance or physical accuracy.

## Cleanup and verification

The cleanup corrected an outdated solver description and stale geometry-disclosure expectations.
It also corrected screenshot capture and test synchronization with rendering and animation pause operations.
The fixes retained behavior assertions, exact stopped-motion checks, and existing timeouts.
They did not change the physical equations or acceptance limits.

The retained cleanup records report these results:

| Check | Result |
| --- | --- |
| Main JavaScript test set | 1,857 passed |
| Native integration and build tests | 31 passed |
| Rust particle tests | 13 passed |
| Reactor engineering Python tests | 67 passed |
| Antares Python tests | 43 passed |
| Project evidence-tool tests | Two passed |
| Lint and all four typecheck paths | Passed |
| Site check and final build | Passed |
| Desktop and phone browser cases | All 226 distinct cases passed across retained runs and focused reruns |
| Local documentation links and fragment targets | All 226 passed |
| Final visual review | 16 views; no recorded page errors, failed HTTP responses, or horizontal document overflow |

The browser result is not one uninterrupted passing run.
The records retain the initial failures, host sleep events, corrections, and focused reruns.
Phone checks use Chromium emulation; they do not establish physical iPhone or Safari behavior.
The build still reports an existing large-chunk warning.

For this memo, the evidence files and committed reports were read again.
The test sets and scientific simulations were not run again.
No new deployment or external source-availability check is claimed.

## Physical acceptance remains open

The enforced acceptance checker returned exit 2 during cleanup.
It records five failed requirements and three pending requirements.
Both target temperature cases belong to one machine-report requirement.

| Requirement | Retained position |
| --- | --- |
| Delivered copper temperature convergence | Spatial difference 0.0558 K; required limit 0.05 K |
| Delivered steel temperature convergence | Time-step difference 0.0624 K; required limit 0.05 K |
| Deep steel detector precision | Insufficient useful detector scores |
| OKTAVIAN shielding agreement | Copper spectrum discrepancy remains |
| Activation completeness | Production paths and omitted-heating bounds remain incomplete |
| Component survival | Assumed supports and material inputs do not establish actual component life |
| Source and material measurements | Required device inputs are unavailable |
| Centrifuge device validation | No accepted independent device validation |
| Independent physics review | No completed human review record |

Unresolved coupled and delayed-heating results remain outside the app.
Sensitivity studies that fail numerical checks cannot support a backing-material ranking.
Sampled elastic stress does not establish service life.

The Antares results do not establish bulk conductivity or an independent physical vacancy effect.
The difference from published bulk conductivity remains unresolved.
Passing software checks cannot close these scientific requirements.

## Learning status

The learning flow is integrated and checked on desktop and phone layouts.
It can support study of the published mechanisms, equations, assumptions, and engineering tradeoffs.
It cannot establish knowledge of unpublished company inputs or device performance.

Completing the prediction questions alone does not establish deep understanding.
Use the Tutorial 6 design review to explain assumptions, compare evidence, and identify measurements that could reject a conclusion.

## Preservation and restart

The preservation directory is `/Users/noahs/Developer/project-preservation/mass-spinner-20261129`.
It contains Git history, the cleanup bundle, raw evidence archives, checksums, and final review records.
A fresh repository restored the reviewed source revision and restart memo from the two bundles.
The repository integrity check passed.

The workspace archive contains 20,055 files; every archived file passed its recorded checksum check.
The external SALAMANDER checkout and nuclear cross-section library remain outside that archive.
Their identities and exclusions are recorded.

This preservation copy is on the same physical disk.
It does not protect against disk loss.
The cleanup bundle ends at the reviewed revision above; this later status memo is outside that snapshot.

When work resumes, start with copper spatial convergence and steel time convergence.
Keep the 0.05 K limit and use new output paths.
Then address detector sampling, benchmark agreement, activation completeness, and applicable support/material evidence.
Retain numerical checks before app integration.
Docker is not required for the current local workflow.

## Evidence and instructions

- [Restart memo](RESTART-20261129.md): start commands, restore procedure, environment paths, and next scientific checks.
- [Cleanup review](../reviews/pause-20261129/README.md): exact check commands, results, fixes, and limitations.
- [Previous status memo](PROJECT-STATUS-20261128.md): earlier physics and rendering work; the cleanup review supersedes its software-status statements.
- [Rust comparison](../reviews/rust-fixed-scan-20261128/README.md): correctness, speed, and memory evidence.
- [Antares audit](../ANTARES-COMPLETION-AUDIT.md): material-study scope and remaining scientific limits.
- [Final preservation record](../../output/pause-20261129/closeout-verification.json): restored revision, bundle hash, and integrity result.
- [Physical acceptance record](../../output/pause-20261129/physical-acceptance.json): five failed and three pending requirements.
