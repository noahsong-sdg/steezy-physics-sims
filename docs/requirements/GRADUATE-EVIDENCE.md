# Graduate evidence record

**Date:** 29 November 2026, Pacific time.
**Review state:** Initial evidence inventory; no study is accepted.

This record separates existing evidence from completed requirement reviews.
The source baseline is commit `5d05904`; current protocol and solver changes remain under review.
No named independent human review or actual learner assessment is recorded here.

## Current bounded review

The [process decision study](../reviews/graduate-study-completion-20261130/README.md) records 36 separator power/product rows and twelve passing final comparisons.
It makes external electron supply and unused supply explicit without counting resistive heat twice.
The film-capacity sensitivity preserves initial failures; all four finer comparisons pass the unchanged 0.05 K criterion.
Lower capacity assumptions remove the earlier separation between conservative combined-heating backing envelopes.
The new SRL magnesium comparison tests exponent mass scaling only; it is explicitly post-hoc and physically unqualified.
The existing submission and reviewer forms retain blank human records and add unseen calculations.
These results add evidence for G-02, G-05, G-06, G-07, and G-10; they do not close those whole-study requirements.

The [30 November review](GRADUATE-REVIEW-20261130.md) checks each separator and target deliverable against current evidence.
It records the stationary charge/power incompatibility, fresh target audit, public replay, and remaining learner/human-review requirements.
This supplements the historical inventory below; it does not establish complete acceptance.

The [strict target follow-up](../reviews/graduate-strict-target-20261130/README.md) now completes the unchanged 0.05 K input-sweep criterion for all 18 admitted cases.
It preserves eight exclusions and adds an independently reconstructed passive-model prompt bound.
The [activation source audit](../reviews/graduate-activation-data-20261130/README.md) separates original data conflicts from integration error and current-source applicability.
The film density/capacity diagnostic identifies another joint material-definition limit.
These additions do not establish complete physical or graduate acceptance.

## Common requirements

Each row applies separately to each of the three studies.
All 36 study/requirement combinations remain open.

| Requirement | Existing evidence to inspect | Remaining acceptance work |
| --- | --- | --- |
| G-01 | Three [study protocols](studies/S-01-SEPARATION.md). | Review each question, observable, and applicable range. |
| G-02 | Source models and existing derivations. | Trace each retained term, boundary, and conservation law. |
| G-03 | Scope memo, study protocols, and [neutral phase/transport screen](../reviews/graduate-neutral-applicability-20261129/README.md). | Surface-transfer data, local gradients, and omitted-process budgets remain open. |
| G-04 | Retained solver source and numerical studies. | Document discretization and estimator assumptions for each study. |
| G-05 | Orbit, thermal, transport, and implementation comparisons. | Complete independent refinement and statistical checks. |
| G-06 | Historical argon, shielding, and SiC comparisons. | Resolve discrepancies and assess source applicability. |
| G-07 | Sensitivity studies and statistical screens. | Separate numerical, sampling, input, and model uncertainty. |
| G-08 | Existing assumed-range sweeps. | Assess identifiability and discriminating observations. |
| G-09 | Source snapshots, hashes, commands, and retained outputs. | Reproduce the final study from its exact recorded revision. |
| G-10 | Existing Docs and tutorials. | Map derivations and investigations to all required outcomes. |
| G-11 | No qualifying learner evidence recorded. | Assess actual derivation, unseen prediction, and design judgment. |
| G-12 | No qualifying human reviewer recorded. | Obtain independent named human physics review. |

## S-01 deliverables

Protocol: [S-01](studies/S-01-SEPARATION.md).

| ID | Required evidence | Status |
| --- | --- | --- |
| S-01.01 | Derive the current, torque, momentum, species, and energy balances used in the study. | [Open neutral momentum/energy reference](../reviews/graduate-open-momentum-20261129/README.md) derives a conditional feed/removal ledger; [open thermal reference](../reviews/graduate-open-thermal-20261129/README.md) adds conservative uniform-temperature evolution; discharge, physical thermal inputs, and full-study review remain open |
| S-01.02 | Identify prescribed conductivity, mobility, ionization, neutral coupling, and wall/electrode assumptions. | [Prescribed-drive dependency screen](../reviews/graduate-drive-closure-20261129/README.md) and [separate numerical contrast refinement](../reviews/graduate-drive-resolution-20261129/README.md); physical applicability review remains open |
| S-01.03 | Add a bounded electron-energy and ionization closure, or demonstrate that prescribing them meets the declared output budget. | [Electron-data admission](../reviews/graduate-electron-data-20261129/README.md) and [rate study](../reviews/graduate-lithium-rates-20261129/README.md) with [resolved scaled quadrature](../reviews/graduate-lithium-rates-scaled-20261129/README.md) and [effective charge-state reference](../reviews/graduate-lithium-balance-20261129/README.md); [transient reaction reference](../reviews/graduate-lithium-transient-20261129/README.md) adds numerical time evolution and an [energy ledger](../reviews/graduate-lithium-energy-20261129/README.md); [coupled closed-volume pilot](../reviews/graduate-lithium-closed-20261129/README.md) adds synthetic quasineutrality and electron-energy evolution; [timescale screen](../reviews/graduate-electron-regime-20261129/README.md) leaves Maxwellian applicability unestablished; [backend/data review](../reviews/graduate-electron-backend-20261129/README.md) records missing collision operators and lithium energy coverage; complete collision set, magnetic applicability, walls, and device discharge closure remain open |
| S-01.04 | Compare electrical and rotation observables under the same stated conditions where data permit. | open; applicability and evidence review required |
| S-01.05 | Resolve feed, product, and tails inventories with explicit mixing and loss assumptions. | [Continuous neutral reference](../reviews/graduate-continuous-reference-20261129/README.md) passes declared inventory, refinement, and independent-solver checks; [open neutral momentum/bath reference](../reviews/graduate-open-momentum-20261129/README.md) adds outlet momentum and an isothermal energy ledger; [open thermal reference](../reviews/graduate-open-thermal-20261129/README.md) adds energy evolution and wall exchange; discharge, physical flow/thermal assumptions, and device validation remain open |
| S-01.06 | Calculate purity, recovery, and throughput together; do not report equilibrium enrichment as delivered product performance. | [Continuous neutral reference](../reviews/graduate-continuous-reference-20261129/README.md) passes declared inventory, refinement, and independent-solver checks; [open neutral momentum/bath reference](../reviews/graduate-open-momentum-20261129/README.md) adds outlet momentum and an isothermal energy ledger; [open thermal reference](../reviews/graduate-open-thermal-20261129/README.md) adds energy evolution and wall exchange; discharge, physical flow/thermal assumptions, and device validation remain open |
| S-01.07 | Examine collision-cell resolution, particle sampling, timestep effects, and applicable independent collision/orbit comparisons. | open; applicability and evidence review required |
| S-01.08 | Assess the symmetry and stability assumptions; identify when nonaxisymmetric physics could invalidate the result. | open; applicability and evidence review required |
| S-01.09 | Reserve at least one operating condition from input fitting for the final comparison where the data permit. | open; applicability and evidence review required |

## S-02 deliverables

Protocol: [S-02](studies/S-02-TARGET.md).

| ID | Required evidence | Status |
| --- | --- | --- |
| S-02.01 | Preserve one source identity and consistent beam footprint through delivery, deposition, thermal calculation, and exported results. | open; applicability and evidence review required |
| S-02.02 | Separate charged-beam heat, nuclear deposition, escaping energy, and unresolved neutral-product energy. | open; applicability and evidence review required |
| S-02.03 | [Four-case refinement and provenance review](../reviews/graduate-target-20261129/README.md). | numerical criterion met for declared cases; final study review open |
| S-02.04 | [Depth, sampling, and coolant checks](../reviews/graduate-resolution-20261129/README.md); [joint, source-tolerance, and deposition-integration checks](../reviews/graduate-joint-20261129/README.md). | declared temperature and fixed-composition integration checks pass; nuclear transport deposition, structural, and final applicability review open |
| S-02.05 | Resolve deep-detector sampling and explain the retained matched shielding benchmark discrepancy. | [importance-domain errors corrected](../reviews/graduate-steel-domain-20261129/README.md); [split controls](../reviews/graduate-steel-splits-20261129/README.md) and [full-energy importance](../reviews/graduate-steel-energy-20261129/README.md) tested; detector precision and shielding discrepancy remain open |
| S-02.06 | Establish the applicable stopping, film, backing, thermal-contact, coolant, and support inputs. | open; applicability and evidence review required |
| S-02.07 | Derive channel heat transfer and pressure-drop relations, with explicit limits on single-phase correlation use. | open; applicability and evidence review required |
| S-02.08 | Assess feedback from temperature, composition, and deformation; include it or bound its effect against the output budget. | open; applicability and evidence review required |
| S-02.09 | Demonstrate a physically meaningful support/load definition before interpreting peak stress or plastic response. | open; applicability and evidence review required |
| S-02.10 | Complete relevant activation production coverage and bound omitted delayed heat for any shutdown-heating claim. | open; applicability and evidence review required |
| S-02.11 | Identify fatigue, creep, fracture, and irradiation evidence required before a life prediction. | open; applicability and evidence review required |

## S-03 deliverables

Protocol: [S-03](studies/S-03-MATERIALS.md).

| ID | Required evidence | Status |
| --- | --- | --- |
| S-03.01 | Derive the heat-flux estimator, two-path periodic geometry factor, temperature-gradient fit, and unit conversion. | open; applicability and evidence review required |
| S-03.02 | Explain preparation, potential choice, reservoir behavior, equilibration, and the applicable physical regime. | open; applicability and evidence review required |
| S-03.03 | Examine cell length and transverse size separately from measurement duration and reservoir settings. | open; applicability and evidence review required |
| S-03.04 | Use independent trajectories and account for time correlation when calculating uncertainty. | open; applicability and evidence review required |
| S-03.05 | Declare an effect size and inference criterion before the acceptance comparison. | open; applicability and evidence review required |
| S-03.06 | Control or quantify the effects of equilibrium volume and preparation differences between the two cells. | open; applicability and evidence review required |
| S-03.07 | Explain the bulk-conductivity discrepancy or restrict the reported result to finite cells with an explicit unresolved discrepancy. | open; applicability and evidence review required |
| S-03.08 | Use a second suitable transport method, or justify and independently test the principal estimator assumptions. | open; applicability and evidence review required |
| S-03.09 | State the evidence needed to transfer the result to a component-scale material model. | open; applicability and evidence review required |

## Evidence admission

For each accepted entry, record the exact model revision, evidence path, command, operating range, reviewer, and review date.
Retain the previous failed result when a new calculation supersedes it.
A protocol is a declared test, not a passing result.
A numerical pass does not establish experimental agreement or hardware performance.

The new target campaign is `output/graduate-target-refinement-20261129`.
Its protocol fixes the radial/time criterion before execution.
Record its final outcome only after inspecting the complete campaign and energy audits.
Depth, source, structural, and experimental requirements remain separate.

The [solid–coolant derivation](../REACTOR-ENGINEERING.md#study-derive-the-solidcoolant-balance) supports S-02.07 and G-02/G-10.
Its addition does not establish actual learner performance.

[Tutorial 7](../UNDERSTANDING-MASS-SPINNER-07.md#how-does-heat-reach-the-coolant) now presents two linked thermal equations, derivations, and prediction questions.
Desktop and phone checks establish interface behavior, not learner mastery.

[Tutorial 6](../UNDERSTANDING-MASS-SPINNER-06.md#does-mean-electron-energy-determine-the-reaction-rate) adds a same-mean electron-distribution prediction and derivation.
The [shape sensitivity reference](../reviews/graduate-lithium-shape-20261129/README.md) passes numerical integration checks for assumed distributions.
It supports G-03/G-10 discussion, not a solved device distribution or learner assessment.

The [neutral applicability screen](../reviews/graduate-neutral-applicability-20261129/README.md) quantifies phase and transport concerns for the open thermal reference.
Its formula checks pass; wall loss, mixing, and physical admission remain unresolved.

[Tutorial 4 continuous collection](../reviews/graduate-open-flow-lesson-20261129/README.md) adds feed/product/tails and outlet-momentum derivations, interactive limits, prediction questions, and worked answers.
Desktop and phone checks pass. This supports part of S-01 G-02/G-10; physical applicability, actual learner assessment, and human review remain open.

The [reversible surface inventory reference](../reviews/graduate-surface-inventory-20261129/README.md) closes a separate uniform gas/surface/outlet atom account.
Its 144-case refinement and independent matrix-exponential comparisons pass declared numerical gates.
Rates remain mathematical sensitivity inputs. Spatial, momentum, thermal, material-data, and experimental surface requirements remain open.

The [radial surface reference](../reviews/graduate-radial-surface-20261129/README.md) adds an isotope surface inventory to the outer radial cell.
All 90 conditional cases pass declared conservation, spatial/time refinement, and independent continuous-time checks.
The original reflecting campaign remains byte-identical. Physical surface rates, actual outlet geometry, and surface momentum/energy coupling remain open.

The [lithium surface source review](../reviews/graduate-lithium-surface-data-20261129/README.md) records coverage-dependent release evidence and candidate public component comparisons.
It excludes non-lithium gauge transients and substrate-mismatched sticking data from coefficient calibration.
No physical surface coefficient is admitted. Finite substrate capacity, condensed-film behavior, and matched measurement operators remain required.

The [finite substrate-site reference](../reviews/graduate-finite-sites-20261130/README.md) adds bounded coverage and a conservative nonlinear endpoint solve.
All 162 conditional cases pass independent continuous integration and declared time-refinement gates after tightening the root tolerance.
The first failed refinement record is retained. Condensed-film growth, physical capacity/rates, and surface momentum/energy coupling remain open.

The [condensed-film reference](../reviews/graduate-condensed-film-20261130/README.md) retains distinct gas, bound-site, film, and collected inventories.
All 432 conditional cases pass conservation, time refinement, and independent event-driven integration checks.
The release constraint handles empty film without post-step clipping. Physical growth/rate laws and surface momentum/energy coupling remain open.

The [isothermal surface momentum/energy reference](../reviews/graduate-surface-ledgers-20261130/README.md) retains explicit capture torque and six separate physical energy accounts.
All 432 cases pass declared ledger, independent-speed/flow, time-refinement, and numerical-dissipation gates.
Particle outputs remain exact. Local half-range wall moments, thermodynamic rate consistency, physical energies, and temperature evolution remain open.


The [surface thermal reference](../reviews/graduate-surface-thermal-20261130/README.md) adds conservative uniform gas temperature with finite sites and film.
All 864 conditional rows pass independent continuous total-energy integration, time refinement, and declared numerical gates.
Particle inventories and angular speed match the preceding reference exactly.
Synthetic temperature-independent rates, local wall moments, physical applicability, measurements, and human review remain open.

The [bulk evaporation calculation comparison](../reviews/graduate-evaporation-reference-20261130/README.md) verifies the NIST-based Rust formula independently.
It retains areal-rate differences and an annual arithmetic inconsistency in a published calculation.
This is not a matched experimental validation. Physical surface coefficients and device admission remain open.

The [local wall moment reference](../reviews/graduate-wall-moments-20261130/README.md) adds crossing-weighted particle, angular-momentum, and laboratory-energy fluxes.
All 1296 cases pass independent Gaussian quadrature, with seven Rust tests for limiting cases and moving-frame identities.
It remains separate from the uniform surface solver. Local distribution, physical capture/emission laws, conservative coupling, measurements, and review remain open.

[Tutorial 3 wall energy](../reviews/graduate-wall-energy-lesson-20261130/README.md) connects local boundary moments to a derivation and prediction exercise.
Eight focused unit tests and both desktop/phone checks pass.
It distinguishes laboratory energy transfer, mechanical work, and wall heat. Actual learner assessment and physical model admission remain open.

The [local wall/film reference](../reviews/graduate-wall-film-20261130/README.md) connects local particle crossing flux to finite film availability.
All 648 cases pass analytic growth/depletion and time-refinement checks, with 16 Rust tests.
The gas/bath kinetic-energy account closes. Complete film/wall energy, temperature feedback, actual exchange probabilities, spatial validity, and measurements remain open.

The [liquid caloric reference](../reviews/graduate-lithium-caloric-20261130/README.md) implements source-based liquid properties and a separately declared ideal atomic gas energy reference.
Six Rust tests and independent Cp integration pass, but the exact-temperature source-table gate fails at the first displayed row.
A lower-endpoint rounding diagnostic is retained as inference. Caloric admission, complete phase energy, and coupled wall feedback remain open.

The liquid caloric follow-up compares phase enthalpy with the vapor-pressure slope at six temperatures.
The caloric estimate is 1.61–4.42% lower under the declared ideal atomic gas approximation.
The analytic pressure slope passes an independent finite-difference check within 1e-8 relative error.
This diagnostic does not establish source error or physical acceptance. Phase consistency remains open before coupled wall heating.

The [fixed-temperature phase account](../reviews/graduate-wall-phase-energy-20261130/README.md) adds bulk liquid-film storage and a shared gas/liquid energy reference.
All 648 cases pass independent analytic inventory/energy and time-refinement checks. All 28 Rust tests pass.
Common-reference shifts preserve both bath heats, and the old wall-film output remains byte-identical.
This verifies conditional energy accounting only. Caloric consistency, physical surface inputs, finite wall temperature, and app admission remain open.

The [JANAF source comparison](../reviews/graduate-lithium-janaf-20261130/README.md) finds latent-heat agreement within 2.23 J/mol at six selected temperatures.
This narrows the larger pressure-slope discrepancy; it does not establish experimental agreement or physical acceptance.
The 2024 NIST pressure fit differs from the older fit at three overlap points and excludes the 500/574 K cases.
Atomic fugacity, total vapor pressure, and molecular contributions remain separate unresolved inputs.

The [atomic equilibrium candidate](../reviews/graduate-atomic-equilibrium-20261130/README.md) derives fugacity from shared phase enthalpy and entropy.
Seven temperatures pass independent formula and derivative checks. Eleven Rust tests pass; the adjacent phase suite passes 29 tests.
All three prior caloric/film/phase CSV baselines remain byte-identical.
JANAF atomic fugacity differences stay below 0.025% at six diagnostic points. The 700 K fit jump remains visible.
This is piecewise numerical consistency, not physical total-vapor or device acceptance. Constitutive sensitivity, speciation, and wall feedback remain open.

The [fixed-inventory constitutive comparison](../reviews/graduate-wall-constitutive-20261130/README.md) compares both wall equilibrium laws at identical physical inventories and times.
All 1296 rows pass analytic and refinement checks. Five new tests pass within a 45-test imported Rust harness.
The law choice changes 18 of 216 paired fine-step wet/dry decisions; the largest normalized gas difference is 29.57%.
This near-equilibrium sensitivity does not establish device uncertainty. Actual-pressure applicability, molecular composition, physical surface data, and wall feedback remain open.

The [operating-inventory screen](../reviews/graduate-wall-operating-20261130/README.md) repeats the law comparison in the conditional 10 Pa at 500 K cylinder mapping.
All 432 rows pass analytic and refinement checks; the imported Rust harness passes 46 tests.
The maximum law-choice gas difference is 1.327% of initial total atoms. However, 60 of 144 fine endpoints exceed the bulk Kn review trigger.
At the 500 K reference, bulk Kn rises from 0.0054 to about 116 after gas depletion.
This prioritizes kinetic/spatial wall-arrival closure before physical wall feedback. Numerical conservation does not admit the fixed Maxwellian gas assumption.

The [collisionless cylinder reference](../reviews/graduate-ballistic-wall-20261130/README.md) tests first-wall survival and kinetic energy without collisions or a gas bath.
All 54 rows pass independent quadrature/refinement checks, and five Rust tests pass.
The initial loss and 2 kT crossing-energy limits agree with Maxwellian wall moments, but later survival and survivor energy differ.
This supplies a missing kinetic limit. A supported spatial collision/wall model and intermediate-density validation remain open before physical coupling.

The [rarefaction and collisionless wall lesson](../reviews/graduate-rarefied-wall-lesson-20261130/README.md) integrates the new kinetic limits into existing Tutorial 3.
It adds prediction questions, a worked comparison, a survival-law derivation, and published/source-evidence links.
Twenty focused unit tests and four desktop/phone browser checks pass. The phone table was corrected and its internal width now has a regression check.
This establishes lesson access and content checks, not learner assessment, physical model admission, or numerical app coupling.

The [production particle contact check](../reviews/graduate-ballistic-particles-20261130/README.md) connects the analytic cylinder reference to the existing Rust solver.
All 12 ensemble cases pass independent survival and kinetic-energy checks.
All 393216 samples agree with straight-line endpoint containment; the complete crate suite passes 14 tests.
This verifies the zero-force collisionless contact path only. Collision-law support, intermediate-density checks, and physical surface admission remain open.

The [particle count and time-partition extension](../reviews/graduate-ballistic-counts-20261130/README.md) passes all 36 ensemble cases across three counts.
The 2064384 sampled paths retain the existing survival and energy budgets; estimated standard errors show the declared count scaling.
All 486 deterministic paths match across one, four, and sixteen flight steps. All 15 Rust crate tests pass.
This closes these collisionless numerical checks only. Neutral collision-law support and intermediate-density validation remain open.

The [neutral collision-law calibration](../reviews/graduate-neutral-collision-law-20261130/README.md) verifies 12 conditional VSS rows against independent angular and energy quadrature.
All four Rust tests and four malformed persisted-data controls pass. Relative comparison errors remain below 7e-16.
Three angular laws reproduce the same fitted viscosity but give momentum-transfer cross-section ratios 1, 7/9, and 2/3.
This identifies a missing physical constraint. Differential scattering or applicable diffusion evidence, collision dynamics, density-transition checks, and app admission remain open.

The [elastic neutral-pair reference](../reviews/graduate-neutral-elastic-pair-20261130/README.md) verifies the conditional VSS velocity update.
All 216 cases pass independent momentum, energy, relative-speed, scattering-angle, and transverse-mean checks within 1e-12.
Eight Rust tests pass, including four new pair tests. Four malformed persisted-data controls are rejected.
The prior viscosity campaign remains byte-identical. Collision selection, thermal equilibrium, physical angular data, and density-transition wall loss remain open.

The [closed neutral cell reference](../reviews/graduate-neutral-closed-cell-20261130/README.md) adds continuous-time collision selection to the existing elastic law.
All 96 histories pass independent group collision-rate and equilibrium-moment screens. Final energy and mean-momentum drifts stay below 9e-16.
All 12 imported/new tests and four malformed persisted-data controls pass. Both prior neutral CSV campaigns remain byte-identical.
This verifies the homogeneous conditional model only. Spatial collision cells, wall transport, density-transition convergence, physical angular calibration, and app admission remain open.

The [spatial neutral cylinder pilot](../reviews/graduate-neutral-cylinder-20261130/README.md) adds production wall contact and local neutral collisions.
All 144 rows pass particle/energy accounting, independent collisionless comparisons, and declared timestep/cell/count pilot screens.
All 20 imported/new Rust tests and four malformed persisted-data controls pass. The original closed-cell CSV remains byte-identical.
The pilot reaches eta=1; the conditional 10 Pa mapping gives eta about 329.4. Dense-gas refinement, independent spatial validation, wall emission, physical angular calibration, and app admission remain open.

The [native SPARTA cylinder reference](../reviews/graduate-sparta-cylinder-20261130/README.md) adds an independent axisymmetric spatial implementation.
All 16 collisionless runs pass the declared analytic and timestep screens; four invalid-log controls are rejected.
Observed peak resident memory is 5.62–11.97 MB. The dense uniform-grid estimate remains about 1.98 GB for axisymmetric phase arrays alone under explicit planning assumptions.
This qualifies the collisionless reference only. Matched collisional comparisons, local dense resolution, physical wall/angle data, and app admission remain open.

## Conditional independent collisional reference — 30 November 2026

The [matched SPARTA study](../reviews/graduate-sparta-collisional-20261130/README.md) records 192 completed native runs. Declared time, grid, and count screens pass; matched Rust survival and energy screens pass at collision strengths 0.1 and 1 for all three angular laws. This adds numerical evidence for S-01.07 and G-05/G-06 within the stated conditional model. Low axis-cell occupancy, full-density resolution, physical cross sections, and experimental applicability remain open. It does not close the complete study requirements.

## Radial weighting qualification — 30 November 2026

The [weighted SPARTA campaign](../reviews/graduate-sparta-weighting-20261130/README.md) records 160 runs with physical inventory and energy observables. Declared global analytic, refinement, and unweighted-reference checks pass. Initial axis-cell occupancy improves through radial particle weights. Observed peak memory is below 20 MB. Local distribution checks, sampling after removal, clone correlation, and full-density convergence remain open. This evidence supports part of S-01.07; it does not close the complete requirement.

## Local weighted moments and depletion — 30 November 2026

The [local SPARTA study](../reviews/graduate-sparta-local-20261130/README.md) records 48 runs, 240 passing analytic checks, and 540 passing refinement checks. It derives an independent annular ballistic reference for inventory and directional energy. Final axis-cell means fall to about five particles; 9–21% of all cells contain fewer than two particles. This establishes a remaining population limit despite passing moment screens. Local relative-error budgets, distribution shape, and full-density resolution remain open under S-01.07.

## Local relative budgets and fixed sampling follow-up — 30 November 2026

The [local precision study](../reviews/graduate-sparta-local-precision-20261130/README.md) retains a failed 96-run campaign. Relative analytic and refinement screens pass, but two final inner-annulus energy precision checks exceed the declared 5% target. A separately declared 24-run follow-up produces a fixed combined sample of 32 independent runs for the affected case. All 60 follow-up precision checks pass; the largest six-standard-error ratio is 2.636%. Original failure criteria and evidence remain intact. Measured peak memory stays below 57 MB. This improves numerical evidence under S-01.07 without qualifying full distributions, full density, physical cross sections, or device performance.

## Local velocity cumulative fractions — 30 November 2026

The [velocity cumulative study](../reviews/graduate-sparta-velocity-cdf-20261130/README.md) records 96 native runs. All 640 analytic, 1440 refinement, and 480 precision checks pass at four speed thresholds per direction and annulus. The largest six-standard-error estimate is 4.107% of local annular inventory against a 5% budget. Retained moments, occupancy, and counts match exactly after diagnostic insertion. Peak measured memory remains below 60 MB. This adds distribution-shape evidence under S-01.07; complete distributions, physical angular laws, full-density convergence, and device applicability remain open.

## Conditional electron tensor window — 30 November 2026

The [electron-response study](../reviews/graduate-electron-tensor-20261130/README.md) adds a Rust elastic linear-response tensor over the retained lithium momentum-transfer energy window. All 108 quadrature rows pass independent and refinement criteria. Six Rust tests and four persisted-output controls pass. The study separates Hall current, dissipative response, neutral-frame power, and electrical boundary constraints. Its first zero-field roundoff failure is retained and has a regression test. Data-dependent results remain private. This is partial numerical evidence for S-01.02/S-01.03, not an admitted conductivity law or discharge closure.

## Annular electrical boundary and power reference — 30 November 2026

The [annular study](../reviews/graduate-annular-electrical-20261130/README.md) compares 243 Rust quadrature rows and two 243-row production current-solver campaigns with closed-form results. Rust criteria pass. Eighteen default-tolerance cases fail strict absolute current or power targets; those failures remain intact. A separately declared comparison with the existing 2e-13 tolerance passes the unchanged criteria. Four Rust tests, ten persisted-output controls, and a rotating open-circuit regression support this result. The app default remains unchanged. This adds conditional numerical evidence for S-01.01/S-01.02; physical conductivity, discharge closure, radial equilibrium, and device validation remain open.

## Independent extraction continuum comparison — 30 November 2026

The [steady extraction comparison](../reviews/graduate-extraction-continuum-20261130/README.md) tests the existing radial step against independent continuum collocation. All 12 Rust rows, three continuum comparisons, and cell-refinement criteria pass. The largest finest-grid observable difference is 7.8975e-8 relative. Two analytic Python controls, five existing Rust tests, and five malformed-output controls pass. This adds spatial verification for prescribed purity, recovery, and normalized throughput under S-01.05/S-01.06. Physical feed/outlet geometry, inventory, wall losses, discharge coupling, and held-out experimental comparison remain open.

## Finite radial removal regions — 30 November 2026

The [outlet-region study](../reviews/graduate-outlet-regions-20261130/README.md) adds per-cell removal to the shared offline radial reference. All 36 conditional scenarios pass ledger, steady-outflow, and refinement criteria. The uniform limit passes independent continuum comparison; the original 27-row campaign remains byte-identical. Nine Rust tests and five malformed-output controls pass. Narrower regions increase modeled purity while reducing recovery and product rate. Inventory changes show that the nominal removal parameter is not necessarily the actual mean residence time. Independent discontinuous-region comparison, physical outlet flow, wall losses, physical inventory, and experimental validation remain open under S-01.05/S-01.06.

## Independent finite-region continuum comparison — 30 November 2026

The [separate-domain continuum study](../reviews/graduate-outlet-continuum-20261130/README.md) compares all nine finite-removal cases with independent collocation. All declared comparison, refinement, interface, and species-balance criteria pass. The largest finest Rust relative difference is 5.5779e-5 against a 0.002 budget. Four Python controls pass. An incorrect initial half-recovery assertion is retained with its failed test and protocol; cylindrical geometry invalidates that symmetry assumption. Numerical budgets remain unchanged. This closes the independent numerical comparison gap for these prescribed regions, not physical outlet or device validation.

## Wall capture and finite-region extraction — 30 November 2026

The [combined wall/extraction study](../reviews/graduate-outlet-wall-20261130/README.md) records 108 cases with separate gas, product, tails, and captured-species ledgers. All continuum comparison, refinement, and balance criteria pass. Zero capture reproduces all 36 retained outlet-region results exactly. Twelve Rust tests, five Python controls, and five malformed-output controls pass. An eight-interval boundary-quadrature failure remains intact; a 32-interval follow-up passes the unchanged analytic coefficient test. This adds conditional wall-loss sensitivity under S-01.05/S-01.06. Physical surface coefficients, finite wall storage and return, temperature feedback, outlet flow, discharge coupling, and experimental applicability remain open.

## Extraction evidence in the existing learning flow — 30 November 2026

The [Tutorial 4 integration review](../reviews/graduate-extraction-lesson-20261130/README.md) records a prediction, species-flow derivation, retained numerical results, calculation, interpretation, and evidence links. Four desktop/phone browser tests and 14 focused unit tests pass. Aligned equations and the two-column table fit the phone viewport. Saved scored practice records remain compatible. This adds part of G-10; actual learner assessment and graduate acceptance remain open.

## Unequal-mass elastic recoil — 30 November 2026

The [unequal-mass pair study](../reviews/graduate-unequal-elastic-pair-20261130/README.md) verifies 1080 equal-mass, isotope, and electron–lithium cases. All declared kinematic criteria pass below 4.45e-16 maximum normalized residual. Twelve Rust tests, 14 adjacent closed-cell tests, and six malformed-output controls pass. The legacy 216-row campaign remains byte-identical. This adds recoil support for mixed-species and electron–heavy-particle kinetics under S-01.03/S-01.07. Physical angular/rate data, pair selection, inelastic operators, electron distributions, and discharge closure remain open.

## Closed isotope-mixture heat exchange — 30 November 2026

The [mixture relaxation study](../reviews/graduate-mixture-relaxation-20261130/README.md) records 128 histories and 384 rows. All 96 independent mean-observable comparisons and eight final temperature precision checks pass. Maximum final six-standard-error temperature uncertainty is 1.695% of equilibrium temperature against a 5% budget. Twenty-five imported/new Rust tests, two Python controls, and six malformed-output controls pass. The finite-population reference includes correlated species momenta; reported temperatures include species bulk motion. This adds conditional repeated-collision evidence under S-01.03/S-01.07. Physical collision rates, angular data, electron distributions, inelastic processes, discharge coupling, and complete study acceptance remain open.

## Electron elastic cooling window — 30 November 2026

The [cold-target cooling study](../reviews/graduate-elastic-cooling-20261130/README.md) records 36 passing quadrature rows. Independent and refinement relative differences remain below 5e-13; the analytic constant-cross-section control passes its 1e-6 budget. Eight imported/new Rust tests and five malformed-output controls pass. The 0.05–15 eV window contains only 30.00% and 8.69% of assumed Maxwellian energy at 10 and 20 eV. These fractions cannot bound missing cooling without cross sections outside the window. This adds partial S-01.03 evidence and identifies a data-coverage limit. Finite-temperature energy exchange, electron distributions, complete rates, discharge coupling, and physical acceptance remain open.

## Electron collision data acquisition review — 30 November 2026

The [source review and acquisition requirements](studies/S-01-ELECTRON-DATA-ACQUISITION.md) distinguish inspected CCC responses from wider literature leads. No wider applicable momentum-transfer table was acquired. Independent gamma-distribution planning identifies 0.001–300 eV as an initial data target for the six assumed Maxwellian temperatures from 0.5 to 20 eV. This target covers over 99.99% of number, energy, and constant-cross-section cooling moments, but does not bound actual missing collision-weighted rates. The planning JSON retains exact values. S-01.03 data completeness and discharge acceptance remain open.

## Finite-temperature elastic exchange — 30 November 2026

The [Maxwellian thermal-exchange study](../reviews/graduate-thermal-exchange-20261130/README.md) records 180 passing rows. Independent relative-speed integration and refinement differences remain below 5e-13. The constant-frequency analytic control passes; equal temperatures give zero exchange and unequal temperatures give the required sign. Ten imported/new Rust tests and five malformed-output controls pass. The original cold-target campaign remains byte-identical. This adds conditional back-transfer evidence under S-01.03. Energy coverage, angle conventions, distribution applicability, drift, inelastic processes, coupled temperature evolution, and discharge admission remain open.

## Closed electron–gas temperature relaxation — 30 November 2026

The [two-temperature evolution study](../reviews/graduate-elastic-relaxation-20261130/README.md) records 81 passing rows. Fine temperature differences from independent adaptive two-state integration stay below 9.430e-7 of the initial temperature difference, against a 0.002 budget. Time refinement, energy conservation, temperature ordering, independent quadrature, and adaptive-reference checks pass. Thirteen imported/new Rust tests and five malformed-output controls pass. The prior thermal-exchange campaign remains byte-identical. This adds conditional energy-feedback evidence under S-01.03. Fixed composition and maintained Maxwellian assumptions, missing data, inelastic processes, electrical closure, and app admission remain open.

## Deep-steel detector-region diagnostic — 30 November 2026

The [native diagnostic review](../reviews/graduate-steel-region-diagnostic-20261130/README.md) records a same-input replay with 1400 paired rows.
All 700 target region/group entries remain eligible; none fails the small-region rule or flux cutoff.
All weight-window datasets and forward/adjoint tally accumulators match the baseline exactly.
Seven regression tests pass, including stale schemas and reset-counter controls.
Earlier MPI and diagnostic-location failures remain retained.
This rejects small-region source removal for the tested pilot, but does not resolve continuous-energy precision or the physical shielding discrepancy.
S-02.05 remains open.

## Response-shaped steel importance surrogate — 30 November 2026

The [response-shaped importance study](../reviews/graduate-steel-response-importance-20261130/README.md) adds exact linear-linear response group averages and native cell-local adjoint source preparation.
Six regression tests pass, and the importance pilot produces usable windows.
Two unchanged-physics CE runs sample six and four positive deep responses; zero of nineteen detector pairs pass precision.
The audit verifies source identities, detector constraints, native completion, and recomputed precision decisions.
Failed input and environment launches remain retained.
This equal-weight surrogate does not use forward reaction-rate normalization and is not full response-normalized FW-CADIS.
Do not replace the default preparation method or admit these results to the app.
S-02.05 remains open.

## Detector-specific forward response normalization — 30 November 2026

The [forward-response study](../reviews/graduate-steel-forward-response-20261130/README.md) implements inverse detector/foil response normalization and records three forward-only native runs.
Four normalization tests and nine adjacent importance tests pass.
Independent summation agrees within 2.643e-16 relative difference, and all source/flux contraction checks pass.
The forward responses fail the declared 10% limits: maximum ray and iteration differences are 32.807% and 98.475%.
All native runs exit zero; the audit verifies unchanged forward physics and retained decisions.
No normalized-source CE campaign follows from failed forward checks.
Forward iteration, tally normalization, and inactive/active sensitivity require diagnosis.
S-02.05 and app admission remain open.

## Disjoint forward iteration blocks — 30 November 2026

The [iteration-block diagnosis](../reviews/graduate-steel-iteration-blocks-20261130/README.md) records one 80-batch solve with four intermediate statepoints.
Its early tally sums match the earlier 20-batch calculation exactly.
All twenty final detector/foil comparisons fail the declared 10% screen; the maximum difference is 371.243%.
Threshold responses decrease while gold capture increases, confirming unresolved response-spectrum iteration dependence.
The audit verifies statepoints, cumulative reconstruction, corrected helper results, and the exact early prefix.
Four block tests and four normalization tests pass, including unsigned stale-count rejection.
No native normalization defect or converged forward response is established.
Normalized-source CE comparisons and app admission remain closed under S-02.05.

## Source normalization and negative iteration scores — 30 November 2026

The [source-normalization diagnostic](../reviews/graduate-steel-source-normalization-20261130/README.md) preserves exact sums at all four prior statepoints.
The source factor varies from 0.1532744 to 0.1666312 and follows inverse estimated source-region volume.
Two highest-energy detector increments are negative, so the original nonnegative-spectrum analysis remains failed.
A separately declared signed diagnostic preserves those values and removes only direct output scaling.
Its final-block response change remains 361.812%, compared with 371.243% before scale removal.
Four diagnostic tests and four adjacent block tests pass.
No native normalization defect, converged forward spectrum, CE precision, or app admission is established.
The next diagnosis must trace the negative scores through native source update, transport, and stabilization.

## Negative-score native stage trace — 30 November 2026

The [stage trace](../reviews/graduate-steel-negative-stages-20261130/README.md) reproduces all retained cumulative tally sums exactly.
Both negative estimates arise when a signed transport correction exceeds a positive flat source in region 10156.
The selected volume matches the simulation-averaged volume; stabilization does not apply to this group.
Verified region scores reproduce the retained negative statepoint increments.
Seven stage and message-decoding tests pass, including native float32 source decoding without relaxed tolerances.
The first wrapped-record parser failure remains retained, and the same log is re-analyzed without another native run.
This locates the numerical stage but does not establish a remedy or qualify forward convergence.
A controlled volume-estimator comparison is next; S-02.05 and app admission remain open.

## Controlled forward volume-estimator comparison — 30 November 2026

The [volume-estimator study](../reviews/graduate-steel-volume-estimators-20261130/README.md) changes only the native estimator setting under the retained 80-batch sampling budget.
The per-iteration estimator has zero negative detector/group increments; the retained hybrid result has two.
All twenty final response comparisons still fail the 10% limit, with a maximum difference of 383.067% for the new run.
The audit verifies unchanged physics, cumulative reconstruction, positivity, and the separate failed convergence decision.
Eight adjacent arithmetic tests pass.
This supports the estimator mechanism for the observed negative samples but does not establish accuracy or a default-method replacement.
Normalized-source CE comparisons, S-02.05, and app admission remain open.

## Source-iteration reasoning in Tutorial 7 — 30 November 2026

The [lesson review](../reviews/graduate-iteration-lesson-20261130/README.md) adds stationary iteration, disjoint block derivation, cumulative-mean masking, and signed-estimator interpretation.
Four prediction questions and retained evidence links remain in the existing Tutorial 7 reader.
Nineteen focused tests and four desktop/phone browser checks pass.
The change adds G-10 learning evidence without solver admission, progress-schema changes, or claims of actual learner assessment.
G-11, G-12, and graduate acceptance remain open.

## Longer forward iteration and seed screen — 30 November 2026

The [longer forward study](../reviews/graduate-steel-long-forward-20261130/README.md) records two completed 400-batch native runs with 5000 rays per batch.
Both runs have zero negative detector/group increments.
Only two and zero of twenty final-block checks pass the unchanged 10% limit.
Maximum block differences are 198.242% and 99.448%; the maximum between-seed difference is 63.332%.
The independent audit verifies retained inputs, statepoint identities, signed cumulative reconstruction, and recomputed decisions.
Longer iteration at this sampling budget does not establish converged forward responses.
Ray resolution, physical benchmark agreement, normalized-source CE work, and app admission remain open under S-02.05.

## Initial angular-flux boundary assessment — 30 November 2026

The [ray-start assessment](../reviews/graduate-steel-ray-start-20261130/README.md) traces native vacuum handling and inactive-to-active segment splitting.
The inactive ray length equals the rectangular domain diagonal.
Every straight interior ray reaches a vacuum boundary within that distance; the native boundary code resets its angular flux to zero.
This rules out retained initial angular-flux memory under the checked geometry and execution path.
It does not establish source-iteration or transport-distance convergence, or identical outputs after a distance change.
No native or app behavior changes; S-02.05 remains open.

## Integration-ray learning distinction — 30 November 2026

The [Tutorial 7 sampling review](../reviews/graduate-ray-sampling-lesson-20261130/README.md) adds physical-source and integration-source distinctions with three prediction questions.
It explains randomized sampling and the native vacuum-track behavior without changing simulation settings.
Twenty focused unit tests and six desktop/phone browser tests pass.
This contributes to G-10; actual learner assessment and scientific acceptance remain open.

## Controlled randomized Halton comparison — 30 November 2026

The [sampling comparison](../reviews/graduate-steel-halton-20261130/README.md) changes only the numerical ray sampling method at the retained 400-batch budget.
Both seeds complete without negative detector/group increments.
Only three and one of twenty final-block checks pass; maximum changes remain 92.025% and 50.418%.
The maximum between-seed difference is 88.654%, against the unchanged 10% limit.
The audit verifies native settings, control identities, statepoints, signed reconstruction, and independent block arithmetic.
Eight adjacent arithmetic tests pass.
This does not establish converged responses or justify replacing the default sampler.
S-02.05, normalized-source CE work, and app admission remain open.

## Retained multigroup scattering defect and preparation gate — 30 November 2026

The [data-balance review](../reviews/graduate-steel-mgxs-balance-20261130/README.md) finds 24 empty outgoing scattering rows in `air_4` with positive required scattering removal.
The largest relative balance residual is approximately 99.971%; the other six materials close to roundoff.
The native source path consumes neutron-production scattering without a second multiplicity factor.
New library generation, retained fast importance, and response-source preparation now reject failed scattering bookkeeping.
The original library remains unchanged, and the audit independently reproduces the rejection and affected groups.
Twenty-three focused tests and the required repository gates pass.
Missing-row generation cause, replacement library qualification, forward convergence, and physical benchmark agreement remain open.
Earlier PRNG and Halton studies retain their exact-input diagnostic value; neither qualifies this incomplete physical surrogate.

## Scattering-generation cause and candidate input — 30 November 2026

The [retained generation study](../reviews/graduate-steel-mgxs-generation-20261130/README.md) reproduces every original library dataset and attribute exactly.
Its raw tallies show positive track-length scattering and zero sampled outgoing scores in the same 24 failed air groups.
Equal-group slab generation leaves 24 other air rows incomplete.
An isolated-air calculation at the same history budget has no empty rows and passes removal bookkeeping.
The audited candidate replaces the entire air dataset and preserves the six other datasets and group boundaries exactly.
All seven candidate materials pass the existing data-balance criterion; the original library remains unchanged.
The initial post-processing failure is retained, and recovery reuses the completed control transport without a rerun.
Spectral applicability, uncertainty, convergence, benchmark agreement, and app admission remain open under S-02.05.

## Referenced-library provenance — 30 November 2026

The [manifest fix](../reviews/graduate-library-provenance-20261130/README.md) hashes the library referenced by the loaded model rather than an assumed source-directory filename.
A persisted replacement-library regression case verifies the saved identity without a native run.
Eighteen focused tests and the required repository gates pass.
This improves reproducibility under G-09; it does not establish library applicability or physical acceptance.

## Balanced-air forward comparison and concentrated scores — 30 November 2026

The [candidate comparison](../reviews/graduate-steel-candidate-forward-20261130/README.md) changes only the library reference under the retained two-seed run budget.
Both native runs complete without negative detector increments, but block maxima remain 198.247% and 99.448% against 10%.
The seed maximum remains 63.332%; candidate/original final responses differ by at most 0.0107%.
The audit verifies the candidate identity, unchanged model, signed reconstruction, and independent block arithmetic.
A separate post-hoc profile finds single iterations supplying 52.948% and 60.727% of final-block niobium responses.
These descriptive concentrations establish rare large-score dominance for those blocks, not independent sample counts or complete source convergence.
Trace the large fast-response scores before treating the failure as smooth source development alone.
Eight adjacent arithmetic tests pass; S-02.05 and app admission remain open.

## Coupled charge and heavy thermal reference — 30 November 2026

The [coupled study](../reviews/graduate-reaction-thermal-20261130/README.md) links changing electron inventory, radiation, and finite-window neutral heat exchange in Rust. All 72 coupled rows and 24 zero-exchange controls pass their declared numerical criteria. Independent interpolation, quadrature, and adaptive integration support the comparison. Thirty-one Rust tests and five malformed-output controls pass. The original 162-row chemistry output remains byte-identical. This adds conditional evidence for S-01.03 and G-05. Common heavy temperature, Maxwellian applicability, missing collision data, electron–ion exchange, walls, electrical closure, experimental comparison, and app admission remain open.

## Electrical power and perturbation regime — 30 November 2026

The [power-regime screen](../reviews/graduate-electrical-power-regime-20261130/README.md) distinguishes constant electron-plus-potential energy from constant electron temperature. All 36 numerical comparisons pass independent interpolation, integration, and continuous-segment maximization. All 36 conditional combinations exceed unit first-harmonic amplitude within the supplied energy window. This identifies a pointwise inconsistency of the proposed linear approximation, not a measured distribution or an integrated-power error bound. Thirty Rust tests, two source-admission regressions, and five malformed-output controls pass. This adds partial S-01.02/S-01.03 and G-03 evidence; complete collision data, distribution response, electrical boundaries, physical applicability, and app admission remain open.

## Electron-energy learning sequence — 30 November 2026

The [lesson review](../reviews/graduate-electron-energy-lesson-20261130/README.md) connects changing electron inventory, stored energy, temperature, and electrical power in Tutorial 3.
Three prediction questions and an unseen exercise distinguish conservation from physical approximation validity.
Tutorial 6 links back to the derivation and evidence.
All 20 focused tests and 12 desktop/phone browser checks pass, with the required build and typechecks.
This supplies partial S-01 G-10 evidence; independent learner assessment, complete curriculum review, and named human review remain open.
No physical calculation receives app admission from these teaching checks.

## Electrical response contribution screen — 30 November 2026

The [exposure diagnostic](../reviews/graduate-electrical-exposure-20261130/README.md) integrates the contribution from energies where the retained first-order distribution becomes negative.
All 108 rows pass independent quadrature and resolution checks across 36 cases.
In every case, these energies supply more than half of the conditional finite-window dissipative response.
Nine Rust tests and four Python tests pass, including malformed persisted-data and stale-identity controls.
This adds partial G-03/G-05 evidence without changing the preceding source or fields.
It does not bound device error, complete collision data, or qualify physical electrical coupling.

## Wider lithium OPM source inventory — 30 November 2026

The [new source audit](../reviews/graduate-lithium-opm-inventory-20261130/README.md) acquires a publisher supplement with 73 electron-lithium rows from 5 eV to 100 keV.
All 729 rows across ten sheets use a total-column sum that conflicts with the paper's elastic-plus-absorption definition.
The total column is not admitted; the separately retained momentum-transfer column remains a candidate.
Six exact CCC overlap nodes are compared privately without interpolation or source joining.
Six regression tests and the required repository gates pass.
Applicable collision coverage, source uncertainty, resolved inelastic channels, and physical discharge admission remain open.

## Native lithium source reproduction, 30 November 2026

See the [prospective protocol and partial report](../reviews/graduate-lithium-elsepa-20261130/README.md).
The official archive identity, native build, supplied mercury reproduction, and seven completed LDA-I cases provide partial reproducibility evidence.
All 28 completed candidate channel comparisons pass; the declared native total check fails beyond printed precision.
The source trace separates tabulated elastic integration from partial-wave elastic subtraction in the absorption result.
The remaining native cases, integration-error assessment, independent physical comparison, and applicability review remain open.
This entry does not close G-05, G-06, S-01 discharge closure, or physical app admission.

The [completed native audit](../reviews/graduate-lithium-elsepa-20261130/README.md) supersedes the preceding pending-run status.
All fourteen cases are terminal and audited.
LDA-I passes 28 candidate comparisons; LDA-II passes zero.
Seventy decimal arithmetic checks explain the fourteen native total residuals without changing their original failed screens.
The native source warns about reliability below 100 eV.
Same-method reproduction does not close independent physical validation, complete collision data, or discharge applicability.

## Inelastic source boundary, 30 November 2026

The [source acquisition review](../reviews/graduate-lithium-inelastic-source-20261130/README.md) verifies a local institutional excerpt and locates a full author copy.
The local excerpt omits the numerical fit tables; no coefficients were reconstructed or admitted.
A separate prospective protocol defines a local nine-state detailed-balance verification using the existing type-3 ADAS file.
That calculation has not run; excitation closure and physical validation remain open.

## End-to-end study evidence, 30 November 2026

S-01 now has a [common delivered-product and electrical account](../reviews/graduate-process-studies-20261130/README.md).
The numerical evidence includes 165 scenarios/resolutions, 66 passing final refinement comparisons, and explicit source identities.
The old default momentum output remains byte-identical.
S-02 reuses hash-verified joint thermal evidence for copper and stainless steel 316.
Frozen-forcing and contact estimates separate assumed sensitivity from numerical changes; they do not establish operating allowables.
Tutorials 4 and 7 contain assessment exercises and answer criteria linked to these studies and published evidence.
G-01 through G-12 remain open pending whole-study review, applicable uncertainty evidence, learner work, and named independent review.
The [244-call component replay](../reviews/graduate-three-level-native-20261130/GMRES-BUDGET-REPLAY-RESULT.md) is preserved separately.
Further component qualification is deferred unless it affects a study conclusion.


## Separator losses and delivered-target nuclear heat, 30 November 2026

The [follow-up study](../reviews/graduate-study-losses-20261130/README.md) adds conservative outer-wall capture and conditional ion power demands to S-01.
All 60 rows and 24 refinement comparisons pass; the zero-wall control preserves the preceding process result.
Wall capture can increase purity while reducing delivered light mass.
The prescribed ion-replacement demand exceeds resistive supply under the stated stationary assumptions; a closed discharge remains open.
S-02 now has eight fresh delivered-source neutron/photon runs and six thermal-increment levels for copper and stainless steel 316.
The independent audit passes raw-field reconstruction, identity, energy, and declared seed/grid/refinement checks.
The overcounted added-temperature responses remain below 0.000762 K and 0.001246 K under the stated spatial assumptions.
Secondary film sampling, source direction, physical validation, activation completeness, and app admission remain open.
Tutorials 4 and 7 add derivations, prediction questions, and answer criteria linked to this evidence.
These results add partial G-02/G-05/G-07/G-09/G-10 evidence; no whole study receives acceptance.

## Integrated charge and joint operating inputs, 30 November 2026

The [decision-closure study](../reviews/graduate-decision-closure-20261130/README.md) checks 4860 joint charge/power rows on retained neutral trajectories.
It includes changing ion inventory instead of treating every wall-depleted trajectory as stationary.
All 243 finest zero-wall combinations fail the conditional electron-supply screen; no operating discharge is admitted.
An exact parameter transformation demonstrates non-identifiability of charge fraction, collision frequency, and loss time from the retained stationary diagnostics.
The public-data replay preserves zero optical all-point matches and the electrical discrepancy without fitting or a new field solve.
The target follow-up checks 18 admitted joint-input cases at 36 thermal levels and retains eight transitional-flow exclusions.
Consistent interface-source partition changes the interpretation of contact sensitivity; the fixed-forcing diagnostic remains preserved separately.
The assumed copper/steel peak ranges remain separate within the observed numerical changes, but do not establish safe operating envelopes.
Tutorials 4 and 7 and the independent assessment packet connect these results to derivations and evidence judgment.
G-06 physical comparison, G-11 actual learner evidence, and G-12 named human review remain open.


## Joint thermal and nuclear response, 30 November 2026

The [joint nuclear study](../reviews/graduate-joint-nuclear-20261130/README.md) recomputes the added response for all 18 admitted joint thermal cases.
All 36 added thermal solves pass energy and full-history refinement checks.
Eight transitional-flow cases retain their original exclusions.
The conditional backing envelopes remain separate after observed primary and nuclear numerical changes are included.
This closes transfer of the baseline nuclear response to changed thermal operators within the stated cold-source assumptions.
Source direction, film sampling, activation, physical validation, and live app admission remain open.
Tutorial 7 adds a derivation and assessment task for this distinction.


## Changed-capacity prompt response, 30 November 2026

The [matched-response study](../reviews/graduate-capacity-nuclear-response-20261130/README.md) recomputes prompt nuclear response for both backings and both film capacities.
All eight solves and four full-history comparisons pass unchanged energy and 0.005 K refinement criteria.
The largest response-history difference is 2.064e-7 K.
Added maxima stay below 0.000762 K for copper and 0.001246 K for steel.
Conditional combined brackets remain separate across the two tested capacity hypotheses.
This resolves the loose no-conduction-bound obstruction under the retained model; it does not establish measured material properties or safe operation.
Tutorial 7 and the independent assessment add the derivation, prediction, and interpretation tasks.
Current-source activation spectra, complete reaction paths, delayed deposition, physical validation, and actual human assessment remain open.


## Current-source activation spectra, 30 November 2026

The [current-source study](../reviews/graduate-current-activation-spectra-20261130/README.md) completes sixteen transport runs for both backings.
All region-to-target integrals pass. Weighted-source strengths, fields, and angular moments pass independent checks.
Worst local total-flux relative error falls from about 75% to 1.37%.
Rare capture errors still reach 26.7% for copper and 16.3% for steel; overall diagnostic acceptance remains open.
Two coarse weighted-versus-analogue controls fail unchanged comparison criteria.
Uncertainty-aware group-fold comparisons pass, but a local capture difference reaches 29.8%; accurate complete activation rates are not established.
The absolute reaction budget prioritizes backing product and decay paths without treating reaction counts as deposited heat.
Tutorial 7 and the assessment connect normalization, source weighting, rate precision, inventory, and deposited-energy limits.
Complete activation paths, evaluated-data conflicts, delayed deposition, physical validation, and actual human assessment remain open.


## Current-source reaction response, 30 November 2026

The [continuous-response study](../reviews/graduate-activation-response-20261130/README.md) closes the declared initial-material numerical gates for both backings.
All eight window precision gates, twelve response checks, and twelve seed, mapping, and analogue comparisons pass.
Worst local reaction errors are below 8.8% for both backings; worst local flux errors stay below 2.5%.
The old grouped fold, failed precision stages, MPI failures, and rejected restart test remain preserved.
Fresh transport resolves the two copper failures without changing thresholds or increasing particles per batch.
The analogue controls remain noisy; their compatibility does not establish a small physical bias.
Continuous-response consistency uses shared evaluated data and does not provide independent nuclear-data validation.
The absolute budget keeps reaction counts separate from actual delayed heating.
Tutorial 7 and the submission add derivation, prediction, and interpretation tasks.
Complete products, daughter paths, intrinsic activity, delayed deposition, physical validation, and actual human assessment remain open.
Physical qualification and live app admission remain false.
