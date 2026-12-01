# Local refinement error decomposition protocol

Declared on 30 November 2026 before decomposition calculations.
The first completed 1024/2048 path fails the unchanged local L1 population criterion.
The acceptance campaign continues with fixed scientific sources and criteria.

The local comparison represents each coarse cell by one constant population.
Its fine children can have different populations even when their weighted average matches the coarse value.
Separate this representation effect from changes in the parent-cell average.
Do not subtract either term from the acceptance error or change its limit.

For each level and parent cell, calculate the volume-weighted mean of its two fine children.
Define the projection term as the weighted absolute difference between each child and that parent mean.
Define the parent-mean term as the weighted absolute difference between the parent mean and the original coarse population.
Keep the original weighted local L1 difference as a third, separate quantity.

The triangle inequality gives a lower bound of the absolute difference between the two terms.
Their sum is an upper bound on the original local L1 difference.
Verify these bounds with absolute roundoff allowance 1e-14.
Verify nesting and each population normalization before interpretation.
Test equal parent means with unequal children, uniform population shifts, and malformed or nonnested meshes.

Use the first completed path at depth 1000, inverse temperature 1, and collision scale 0.001.
Compare both 512/1024 and 1024/2048 where balanced outputs exist.
Retain all three levels and both comparisons.
Do not infer an asymptotic order, continuum error bound, or whole-campaign acceptance from this single path.
This is a diagnostic of a retained failure, not a replacement convergence assessment.
