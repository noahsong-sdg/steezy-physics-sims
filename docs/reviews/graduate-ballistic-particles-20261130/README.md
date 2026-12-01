# Production contact solver: collisionless cylinder check

## Problem and cause

The analytic cylinder reference did not test the production particle contact path.
Existing local contact checks did not establish ensemble survival or energy agreement.
Thus a correct integral formula could coexist with an incorrect particle implementation.

## Change and result

A test now sends uniform positions and Gaussian velocities through the existing Rust contact solver.
Both fields are zero. No production algorithm or app behavior changes.
This directly checks the implementation that the app uses, without adding a second contact solver.
The [protocol](../../requirements/studies/S-01-BALLISTIC-PARTICLES.md) records the campaign and budgets.
Independent SciPy spatial-overlap quadrature supplies the six fixed reference pairs.

All 12 cases pass survival and energy checks against six sample standard errors plus 1e-4.
Both Philox keys pass for both aspect ratios and all three times.
All 393216 samples match independent endpoint containment, with contact times inside the requested interval.
Every case includes side-wall and both end-face hits.
The complete Rust crate suite passes 14 tests.
Raw results are in `output/graduate-ballistic-particles-20261130/rust-tests.log`.

This is a collisionless, zero-force numerical check with full capture at first contact.
It does not establish a real capture probability, collision operator, or intermediate-density accuracy.
Two random streams do not establish particle-count convergence.
No coupled physical result enters the app.

## Verification

- Narrow ensemble test: pass.
- Complete Rust crate suite: 14 pass.
- `npm run typecheck`: pass.
- `npm run typecheck:infrastructure`: pass.
- `npm run build`: pass after the binary rebuild.
- `npm run check:site`: pass after the final build.
- `git diff --check`: pass.
- The build retains the existing large-chunk warning.

The next physical step requires a supported collision law and separate cell, timestep, and particle-count checks.

The first web build rejected the stale particle binary after the contact source changed.
The first binary rebuild could not find Rust on the default PATH.
Rebuilding with `/Users/noahs/.cargo/bin` on PATH passed.
The source-identity guard remained enabled. Both failed logs remain in the output directory.

Retained logs have trailing whitespace removed. Their diagnostic text and results are unchanged.
