# Closed isotope-mixture heat exchange — 30 November 2026

## Result and scope

All 128 histories and 384 rows pass the [declared criteria](../../requirements/studies/S-01-MIXTURE-RELAXATION.md).
The campaign uses equal masses and mass ratio 6:7, with two conditional angular laws and two particle counts.
All 96 mean-observable comparisons and eight final temperature precision checks pass.
The largest final six-standard-error temperature estimate is 1.695% of equilibrium temperature, below the 5% budget.
Maximum normalized energy and momentum residuals are 1.044e-14 and 4.059e-15.
The [evidence file](../../../output/graduate-mixture-relaxation-20261130/evidence.json) records independent comparisons, uncertainty estimates, and source hashes.

The temperature parameters describe laboratory-frame velocity second moments.
They include fluctuating species bulk motion.
Moment agreement does not establish Maxwellian distributions.
Collision frequency is a prescribed test input, not an admitted physical rate.
No spatial mixing, surface process, inelastic collision, or electrical discharge is qualified.

## Missing evidence and implementation

The previous pair study tested recoil in individual collisions.
It did not test repeated collisions or heat exchange between species.
Finite populations also develop correlated species momenta, although total momentum remains zero.
In simple terms, one species can gain bulk momentum while the other gains opposite momentum.
A continuum temperature exponential alone omits this finite-population effect for unequal masses.

The new standalone driver selects cross-species pairs uniformly and uses exact exponential event waiting times.
It retains the pending event across observation times and calls the verified unequal-mass scattering kernel.
Antithetic initialization gives each species zero initial momentum and exact declared kinetic energy.
An independent matrix exponential solves the closed finite-population energy and species-momentum moment equations.
This reference tests the required moments without fitting simulation output or adding unqualified physical rates.
The equal-mass limit also agrees with an independent scalar exponential formula.

The audit initially compared all event counts with the initial count only.
That check could miss a decrease between later observations.
It now compares consecutive observations; a regression test rejects a decreasing later count.
Six malformed persisted-output controls reject stale schemas, missing/duplicate cases, nonfinite data, undeclared counts, and fractional event counts.

## Reproduction and checks

Use `/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/mixture_relaxation.rs -o /tmp/mixture-relaxation`.
Run `/usr/bin/time -l /tmp/mixture-relaxation`, retaining standard output as `results.csv` and standard error as `performance.log`.
Run the auditor with `/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_mixture_relaxation.py`.
Build the same Rust driver with `--test`, then run its test executable.
All 25 imported and new tests pass; this count includes overlapping imported collision tests and three new mixture tests.
Run `python -m unittest discover -s scientific/continuous-extraction -p test_mixture_relaxation.py` in the scientific environment.
Both independent-reference and event-order tests pass.

The retained native campaign used 0.29 seconds elapsed time and 1,982,464 bytes maximum resident memory.
These are single-run observations, not a TypeScript comparison or a full spatial simulation cost estimate.

## Remaining physical requirements

Applicable mixed-species rates and angular data remain open.
Electron distributions, inelastic channels, electrical power, and wall exchange require separate evidence before discharge coupling.
This adds partial evidence for S-01.03 and S-01.07, not complete graduate acceptance.
No production app behavior or persisted learner data changed.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes.
The build retains its existing large-chunk warning.
