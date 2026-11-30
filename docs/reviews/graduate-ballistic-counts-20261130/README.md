# Collisionless particle count and time-partition checks

## Problem and cause

The first particle campaign used one count and one complete flight step.
It could not establish sampling-error scaling or independence from the time partition.
A correct result at one setting does not establish either property.

## Change and evidence

The existing ensemble test now uses 8192, 32768, and 131072 particles.
Both random keys, all six reference pairs, and the original acceptance budgets remain unchanged.
This extends the production contact check without changing the solver or its physical assumptions.
A separate test compares one complete step with 4 and 16 equal steps for 486 deterministic paths.
It compares first-hit surface, time, position, and velocity.
Both additions use the same production contact function.

All 36 ensemble cases pass the declared survival and energy checks.
The campaign samples 2064384 paths without retaining particle histories.
All fine/coarse standard-error ratios fall within the predeclared [0.20,0.30] interval.
The expected ratio for the sixteen-fold count increase is 0.25.
The exact observed range is in `output/graduate-ballistic-counts-20261130/evidence.json`.
The three counts share stream prefixes. Their errors are correlated, not independent repetitions.
Absolute observed errors need not decrease monotonically.

All 486 deterministic paths pass both time partitions within 2e-12 absolute error.
All 15 Rust crate tests pass.
The [protocol](../../requirements/studies/S-01-BALLISTIC-PARTICLES.md) records both extensions before their runs.
The original single-count logs remain unchanged in the preceding evidence directory.

## Scope and remaining work

These are collisionless checks with zero fields and absorbing walls.
They do not establish cell-size convergence, collision splitting accuracy, neutral scattering, or a real surface law.
The current resident collision path uses charged-particle scattering; it is not a neutral-gas collision closure.
A neutral model needs a supported collision law before the intermediate-density campaign.
No new physical result enters the app.

## Repository checks

The final gate includes typecheck, infrastructure typecheck, build, site checks, and whitespace checks.
Retained logs record each command. The build retains the existing large-chunk warning.
Trailing whitespace is removed from retained logs without changing their diagnostic text or results.

All five final repository checks pass. The complete Rust suite also passes.
