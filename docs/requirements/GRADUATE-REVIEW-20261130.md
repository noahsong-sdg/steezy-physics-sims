# Graduate requirement review: separator and target

**Date:** 30 November 2026, Pacific time.\
**Review type:** Automated evidence and execution-path review.\
**Decision:** Neither study has complete graduate acceptance. No named independent human review or learner submission is recorded.

## Scope and decision

The separator question is whether the declared drive and loss assumptions can support useful delivered isotope product at an accounted power.
The target question is which uncertainties control temperature and operating margins for copper and stainless-steel 316 backings.
Use the [stationary study](../reviews/graduate-stationary-compatibility-20261130/README.md) and its exact source/output identities for this review.
Do not treat the source revision's parent commit as the complete executed source snapshot.
All conclusions below apply to the declared scenarios, not unknown company hardware.

The new separator result is a useful negative conclusion.
The prescribed charge, Maxwellian production, end loss, and all-transfer drag assumptions cannot support the earlier interpretation together.
Adding more numerical resolution cannot repair that physical mismatch.
The target result is a conditional prioritization: prompt nuclear heating does not control the stated temperature ranking under the retained source assumptions.
Neither conclusion supplies a complete device model.

## Common requirements

“Partial” means specific evidence exists; it does not mean the whole requirement passes.
“Not assessed” means the required independent evidence is absent.

| Requirement | Separator evidence and limit | Target evidence and limit |
| --- | --- | --- |
| G-01: question | Bounded compatibility and delivered-product questions exist; device decision remains conditional. | Both backings and primary temperature question are explicit; hardware survival is excluded. |
| G-02: derivation | Source, wall loss, electron energy, mechanical work, and extraction balances exist; no complete common-inventory discharge. | Charged and prompt nuclear accounts exist; feedback, physical support, and delayed coverage remain incomplete. |
| G-03: regime | Negative distribution, surface phase, and extreme-slip failures are visible; valid operating regime remains unestablished. | Coolant exclusions remain; stopping, film, material, support, and cold-source applicability remain open. |
| G-04: method | Rust quadrature/root and neutral finite volumes are documented; coupling is intentionally absent. | Thermal finite volumes and deposition methods are documented; source localization and boundary uncertainty remain. |
| G-05: verification | 540 new rows and 144 independent/refinement comparisons pass; earlier applicable failures remain. | The strict follow-up verifies all 18 cases and 36 levels below 0.05 K; worst difference 0.0298513 K. This is joint refinement, not proof of continuum error or independent error separation. |
| G-06: independent comparison | Fresh public replay retains zero all-point optical matches; no new held-out condition. | Published shielding discrepancy and deep-detector precision remain unresolved. |
| G-07: uncertainty | Numerical differences and assumed rate/conductivity/edge scenarios are separate; no probability or full model-error bound. | Source-bin overcount, numerical changes, and property scenarios are separate; no certified physical uncertainty interval. |
| G-08: identifiability | Particle balance couples temperature and end loss; ceiling couples power and charge. Measurements must distinguish them. | Contact, conductivity, and flow must be constrained separately; numerical separation of ranges is not physical identification. |
| G-09: reproduction | Native source/output hashes, missing branches, rejected assumptions, and independent audit exist. | Fresh audit rechecks retained source/raw identities; stronger complete photon-data provenance remains open. |
| G-10: learning | Tutorial 4 links derivation, prediction, numerical test, source caveat, and failed physical interpretation. | Tutorial 7 links heating, thermal scales, film consistency, original activation-data conflicts, maximum-principle bounds, and assessment tasks. |
| G-11: learner performance | Not assessed. A generated answer key cannot establish mastery. | Not assessed. Retain an actual unseen calculation and design review. |
| G-12: human review | Not assessed. No independent named physics reviewer. | Not assessed. No independent named engineering reviewer. |

## Individual separator deliverables

| ID | Evidence checked | Remaining requirement |
| --- | --- | --- |
| S-01.01 | Current/torque, neutral balance, stationary pair source, and power-port identities. | One compatible evolving ion/electron/neutral account. |
| S-01.02 | Every new conductivity, edge, rate, neutral-density, and collision assumption is explicit. | Independently determine or bound influential coefficients. |
| S-01.03 | New particle balance and optimistic electron ceiling, independent adaptive check, rejected extreme slip. | Admitted distribution/collision set, electron transfer, wall losses, and physical electrical closure. |
| S-01.04 | Replayed public optical and electrical alternatives without refitting. | Matched electrical/rotation agreement under applicable conditions. |
| S-01.05 | Retained neutral feed/product/tails account. | Couple charge and surface inventories without copying neutral-only extraction to ions. |
| S-01.06 | Retained conditional purity/recovery/throughput and drag-temperature study. | Recompute performance after compatible drive and transfer; account for external electrical work. |
| S-01.07 | Existing orbit/collision studies and new quadrature controls. | Review kinetic collision-cell and sampling applicability for the selected physical model. |
| S-01.08 | Existing symmetry assumptions remain declared. | Quantify stability and omitted meridional/nonaxisymmetric effects at an admitted state. |
| S-01.09 | Prior exposure of public observations remains explicit. | Reserve an applicable condition before fitting; do not relabel development data. |

## Individual target deliverables

| ID | Evidence checked | Remaining requirement |
| --- | --- | --- |
| S-02.01 | Fresh combined-heating audit matches parent beam/source identities. | Validate source shape/direction and physical delivery. |
| S-02.02 | Primary heat and conditional prompt increment remain separate. | Resolve neutral energy and full delayed accounts before broader heat claims. |
| S-02.03 | All 18 strict input-sweep cases meet 0.05 K; eight excluded flows stay excluded. | Independent error separation, broader input and regime applicability, and physical acceptance remain separate. |
| S-02.04 | 36 added-response levels pass 0.005 K; all raw identities rechecked. | Deposition localization, structural resolution, and source feedback. |
| S-02.05 | Existing negative steel sampling/benchmark evidence retained. | Close precision and source coverage before interpreting benchmark agreement. |
| S-02.06 | Properties are explicit; a new density/capacity check identifies an unestablished joint film material definition. | Consistent film composition, density, capacity, conductivity, stopping, and transport; applicable component evidence. |
| S-02.07 | Existing heat-transfer and pressure-drop relations; eight flow exclusions rechecked. | Actual channel geometry, pressure-dependent boiling, and pump boundary. |
| S-02.08 | Cold fixed-source, linear-property scope remains explicit. | Bound temperature/composition/deformation feedback against the decision budget. |
| S-02.09 | Prescribed support models exist. | Physical load path, contact compliance, and converged stress observable; no singular corner maximum as a survival test. |
| S-02.10 | Five original tungsten production channels pass independent integration; two original production sums fail 0.1%. Old/current material compositions match, but sources and geometry differ. | Resolve production-data conflicts; obtain current source/geometry inventories for both backings; complete production paths and omitted-decay heat bound. |
| S-02.11 | Constitutive model limits remain explicit. | Applicable fatigue, creep, fracture, and irradiation evidence before a life claim. |

The [strict target report](../reviews/graduate-strict-target-20261130/README.md) records the new numerical and conditional prompt comparisons.
The [activation report](../reviews/graduate-activation-data-20261130/README.md) records original data conflicts and transfer limits.
The new numerical pass does not close the film material definition or the other physical requirements.

The separate S-03 SiC study remains outside this separator/target review.
Its finite-size, preparation, estimator, independent inference, and human-review requirements remain open.
The broader project cannot claim all three required studies accepted from this review.

## Measurements that change the conclusions

| Uncertainty | Independent observation | Why it matters |
| --- | --- | --- |
| Electron distribution and charge | Electron-energy diagnostic plus a density/charge diagnostic at the same condition. | Separates assumed temperature and ion fraction; tests rate averaging. |
| End loss | Time-resolved end-collector flux with collection area and electrical boundary recorded. | Constrains the loss rate independently of neutral residence time. |
| Drive and torque | Current, plasma-side voltage, rotation profile, and timing recorded together. | Separates resistive supply, mechanical work, and transport response. |
| Product delivery | Feed/product/tails mass flow and isotope assays over the same interval. | Tests recovery and throughput, including uncollected material. |
| Target interface | Surface/backing temperatures, beam footprint, and independently calibrated contact conditions. | Distinguishes heat input from contact and conductivity errors. |
| Coolant | Inlet/outlet temperature, flow, pressure, and channel geometry. | Constrains removal power and correlation/boiling applicability. |

These are observation requirements, not requests to invent missing data or contact researchers.
Use a public component experiment when its metadata and regime support the intended comparison.
Otherwise retain the experimental requirement as open.

## Independent review packet

A reviewer must inspect the study report, raw receipts, failed cases, public comparison, and learner work.
Use [the submission form](studies/MARATHON-SUBMISSION.md) and [the assessment](studies/MARATHON-ASSESSMENT.md).
Record the reviewer's name, relevant expertise, date, source revision, objections, and disposition.
Require separate judgments for derivation, regime, numerics, experimental comparison, uncertainty, and engineering claims.
No aggregate score can compensate for an incorrect conservation law or unsupported physical admission.
Do not mark this review independent or human until such a reviewer supplies it.
No reviewer was contacted by this change.
