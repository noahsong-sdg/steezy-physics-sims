# Graduate project status and evidence record

**Date:** 29 November 2026, Pacific time.\
**Status:** Baseline recorded; graduate-project acceptance remains open.

Use [the requirements](GRADUATE-PROJECT.md) as the acceptance definition.
This record tracks the requirements; it does not change existing physical gates.
No study has received a complete graduate-requirement review.
The table therefore keeps each common requirement open, including requirements with useful existing evidence.

## Common requirements

Each study cell is a separate acceptance entry.
Replace an open status only after recording the applicable evidence and review fields below.

| Requirement | S-01: separation | S-02: target assembly | S-03: SiC transport |
| --- | --- | --- | --- |
| G-01: question and observable | open | open | open |
| G-02: physical derivation | open | open | open |
| G-03: regime and approximations | open | open | open |
| G-04: numerical method | open | open | open |
| G-05: verification and resolution | open | open | open |
| G-06: independent comparison | open | open | open |
| G-07: uncertainty | open | open | open |
| G-08: sensitivity and identifiability | open | open | open |
| G-09: reproducibility | open | open | open |
| G-10: graduate learning sequence | open | open | open |
| G-11: learner assessment | open | open | open |
| G-12: independent human review | open | open | open |

For each changed entry, record:

- Requirement ID and study ID.
- Status and exact model revision.
- Evidence path, command where applicable, and applicable operating range.
- Reviewer identity and review date.
- Remaining gap and the reason for the status decision.

Keep previous evidence and explain why a later revision supersedes it.
A source change requires a review of the evidence affected by that change.

## Study-specific deliverables

Every numbered deliverable is open pending an applicability and evidence review.
This does not mean that no relevant implementation exists.

| Study | Required deliverables | Existing evidence to assess | Principal unresolved requirements |
| --- | --- | --- | --- |
| S-01 | S-01.01 through S-01.09 | Orbit/formulary comparisons, collision studies, current/gas models, tutorials, and [external reference report](../EXTERNAL-REFERENCE-RESULTS-V11.md). | Closed discharge assumptions, finite-time transport evidence, extraction/throughput, applicable observations, uncertainty, and human review. |
| S-02 | S-02.01 through S-02.11 | Both backing cases, thermal/structural models, benchmark studies, and [physical acceptance record](../../output/pause-20261129/physical-acceptance.json). | Delivered-source convergence, deep sampling, shielding discrepancy, applicable properties/supports, activation completeness, and human review. |
| S-03 | S-03.01 through S-03.09 | Raw perfect/vacancy runs, source inventory, transport protocols, and [Antares audit](../ANTARES-COMPLETION-AUDIT.md). | Independent inference, finite-size/bulk discrepancy, preparation controls, estimator evidence, and human review. |

Create an individual evidence entry for each numbered deliverable before marking it accepted.
Do not use one broad passing report to close all deliverables without inspection.

## Work package queue

| Package | Status | Next reviewable result |
| --- | --- | --- |
| WP-01 | open | Three study protocols with observables, parameter ranges, comparison sources, acceptance budgets, and populated evidence entries. |
| WP-02 | in progress; radial/time target checks pass | Existing numerical and benchmark failures explained or closed against unchanged criteria. |
| WP-03 | in progress; numerical charge/energy pilot passes; thermalization remains open | Bounded discharge/neutral closure and matched electrical/rotation comparison. |
| WP-04 | in progress; neutral open-inventory, momentum, and thermal references pass | Conserved extraction calculation and purity–recovery–throughput comparison. |
| WP-05 | open | Qualified or bounded target input, feedback, support, and activation assumptions. |
| WP-06 | open | Supported SiC inference with independent sampling and finite-size/estimator assessment. |
| WP-07 | open | Integrated graduate derivations, investigations, and actual learner-assessment evidence. |
| WP-08 | open | Requirement-by-requirement reproduction and named human review. |

The three draft protocols and the [evidence inventory](GRADUATE-EVIDENCE.md) now exist.
WP-01 remains open until their ranges, budgets, and evidence applicability receive review.
The [finer delivered-target campaign](../reviews/graduate-target-20261129/README.md) passes its radial/time criterion for all four cases.
The [depth, source-sampling, and coolant follow-up](../reviews/graduate-resolution-20261129/README.md) passes its separate temperature checks.
The [joint and source-tolerance campaign](../reviews/graduate-joint-20261129/README.md) passes for both backings within its declared scope.
The same report records passing independent fixed-composition deposition-integration checks.
Nuclear transport deposition, structural, benchmark, and physical applicability checks remain open.
Continue WP-02 and the S-01 physical closure work in the stated dependency order.
Use separate, bounded changes and preserve all failed evidence.

## Graduate acceptance decision

**Decision:** Not accepted; required evidence reviews and learner assessments remain incomplete.

The criteria and this tracking record now exist.
Their existence does not establish graduate-level fidelity or completion of the studies.
The historical [cleanup review](../reviews/pause-20261129/README.md) establishes software and learning-flow checks within its recorded scope.
It does not substitute for the new graduate acceptance review.
