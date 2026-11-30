# All-state excitation inventory and rejected source record

Date: 30 November 2026. Decision: complete numerical admission fails.

The same public search and display actions acquire all 95 neutral-lithium excitation record blocks.
The raw numerical display contains 1,159,810 bytes.
Selecting all initial-state groups extends the earlier ground-state acquisition.
The earlier source files and evidence remain unchanged.

## Preserved failure

The existing strict inventory exits with `ValueError: Invalid numerical record.`
Record 232053 contains a negative cross section.
Its point count, finite-value check, positive-energy check, and error-column signs pass.
The nonnegative cross-section check fails.
A cross section cannot be physically negative.
Do not clamp, drop, or reinterpret those values to obtain an admitted collision set.

## Separate record-level inventory

Use the unchanged strict parser on each source block separately.
Retain the complete original response, including the rejected block.
For every rejection, record its identifier, point count, negative-value columns, and reason.
Keep valid-record metadata separate from the full-set decision.
Return a failed process status if any record fails.
This is an error inventory, not replacement numerical data or a fallback solver.

The raw record requires comparison with its original source before any correction.
Other source conventions, threshold coverage, and physical uncertainty remain open even for records that pass format checks.
No app model or physical admission changes.

## Completed record inventory

The [summary](all-states-summary.json) records 95 blocks and 7377 declared points.
Ninety-four records pass the unchanged strict numerical checks.
Record 232053, Li I 3s to 4f, has two negative cross sections and remains rejected.
Thirty-five Schweinzer records pass; the remaining Schweinzer record is the rejected one.
This does not establish a complete physically applicable nine-level model.

The wrapper exits with status 1 and retains the failed record in its summary.
The [acquisition record](all-states-acquisition.json) identifies all private artifacts.
A separate HTML parser confirms all 7377 finite numerical rows and exactly two negative cross-section values.
The original strict failure log, raw pages, record inventory, acquisition code, and checking code remain archived.

Six synthetic tests pass for the strict and record-level inventories.
They include negative-value rejection, stale units, missing rows, duplicate records, unordered energy preservation, and a failed CLI status with retained evidence.
The strict parser remains unchanged.
This keeps its physical sign invariant while exposing valid and invalid record evidence separately.

Both repository typechecks, the build, site check, and diff checks pass.
The existing large-chunk warning remains.
The checks overlap the separate paired benchmark; its uncontrolled-load limitation remains explicit.

The [threshold-domain follow-up](THRESHOLD-RESULTS.md) locates both negative entries below the stated excitation threshold.
All 36 Schweinzer records pass the separate at-or-above-threshold sign check.
The original full-record failure remains retained; no source value changes.
