# Local refinement error decomposition result

Date: 30 November 2026. Scope: the first completed path only.

The calculation follows the [declared diagnostic protocol](LOCAL-ERROR-AUDIT.md).
The [summary](local-error-summary.json) identifies all three retained input files and both mesh comparisons.
All input states pass residual, normalization, population-boundary, and energy checks.
The full five-case acceptance campaign remains active.

For the first population level, the component values are:

| Mesh comparison | Within-parent projection term | Parent-mean term | Original local L1 error |
| --- | --- | --- | --- |
| 512/1024 | 2.4132472176259878e-4 | 2.1679401174797846e-4 | 3.35525172651279e-4 |
| 1024/2048 | 1.2098995322422335e-4 | 6.598252972027649e-5 | 1.4395841876829892e-4 |

The summary retains the other two population levels without selecting a smaller error component.
All six lower and upper triangle bounds pass.
A separate direct-loop calculation reproduces all eighteen component values within 1e-14.
The input states, checking code, tests, and prospective protocol have a separate private archive and manifest.

The original local comparison uses a constant value across each parent cell.
Fine children resolve variation inside that cell, as well as a change in its mean population.
Thus, close mean populations can coexist with a larger local L1 difference.
The projection term and parent-mean term are not additive percentages of the original error.
Neither term is subtracted from the acceptance criterion.

The observed projection term is approximately halved between these two comparisons.
This observation does not establish an asymptotic order or a guaranteed next-grid result.
The 1024/2048 local error still exceeds the unchanged 1e-4 limit.
No solver defect, continuum error bound, physical validation, or whole-campaign acceptance is established by this diagnostic.

Two tests pass for pure within-parent variation, uniform mean shifts, normalization, shape, and mesh nesting.
The scientific campaign executable, source files, helpers, and acceptance criteria remain unchanged.
Both repository typechecks, build, site check, and diff checks pass.
The existing bundle-size warning remains.
