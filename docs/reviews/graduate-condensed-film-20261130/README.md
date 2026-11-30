# Bound substrate sites and condensed-film inventory

## Decision and cause

Keep the reference outside live app predictions.
The finite-site calculation can stop accepting atoms when substrate sites fill.
It does not represent further deposition onto lithium already present.
In simple terms, a full set of substrate sites does not make the entire wall noncollecting.
This reference adds a distinct condensed inventory with release limited by available film supply.

The [declared protocol](../../requirements/studies/S-01-CONDENSED-FILM.md) fixes the equations, campaign, and numerical gates before the run.
It retains a uniform gas and one finite substrate-site inventory.
It sends the fraction B/K of specified incoming capture to film and the remaining fraction to bound sites.
That branching fraction is a conditional closure, not a measured film area, layering law, or lithium growth mechanism.
The model assumes sites remain accessible.
Its purpose is to test conservative storage, continued deposition, and release at depletion.

## Complementarity and endpoint method

Film release has a prescribed maximum rate while film remains present.
At zero film inventory, release cannot exceed incoming film supply.
This is a complementarity condition: positive inventory permits the specified rate; an empty inventory constrains that rate.
No accepted state has negative film inventory.

The Rust method eliminates bound inventory using its rational backward-Euler endpoint.
It then selects the admissible film release constraint at each trial gas inventory.
The scalar joint gas/bound/film account is strictly increasing in gas inventory.
Bisection solves this account before accepting the endpoint.
Collection uses the same endpoint gas inventory.
The zero-film branch enforces the release constraint inside the equations; it is not post-step clipping of an unconstrained state.

The independent reference integrates continuous equations with Radau.
It locates dry/wet transitions as events and restarts at zero film inventory only at a located boundary.
It uses two integration tolerances and checks sampled inventory balance and coverage.
An exact stationary population has an analytic collection accumulator for the remaining time.
This does not replace numerical evolution near an equilibrium: the stationary check requires exactly zero population derivatives.

## Numerical evidence

All 432 campaign rows pass the unchanged numerical gates.
Seven Rust tests pass for continued deposition, depletion, empty-wall release, closed equilibrium, zero release, no adsorption, and invalid domains.

| Quantity | Maximum |
| --- | ---: |
| Joint balance error / available inventory | 5.901e-14 |
| Independent reference tolerance difference / available inventory | 2.868e-13 |
| Finest independent error / available inventory | 3.044e-5 |
| Last time-refinement difference / available inventory | 9.127e-5 |

The inventory comparison budget is 0.005.
Available inventory includes initial film, so it is six or seven reference inventories as declared.
The audit checks every inventory separately before taking the maximum error.
It rejects duplicate cases, missing cases, and stale campaign schemas.
Dry cases with sufficient release capacity reproduce the earlier finite-site outputs exactly.
The stationary-event regression also passes.

## Preserved reference failure

The first independent audit stopped on a repeated zero-length transition.
A diagnostic identified dry/wet equality at the final time and at an exact stationary population before the final time.
Restarting event detection there could report the same boundary again.
An additional growth detector was tried during diagnosis and removed.
The final fix handles the actual terminal-time and exact-stationary boundaries.
It introduces no positive film floor, time offset, or relaxed numerical criterion.
The failed reference source, diagnostic messages, and diagnostic variant remain in the retained output.

## Conditional collection effect

The following finest cases start without film and use capacity 0.01, a tau=100, d tau=0, and tau=0.5 s.
Maximum release times residence time uses reference-inventory units.

| Maximum film release × residence time | Gas | Bound | Film | Collected |
| --- | ---: | ---: | ---: | ---: |
| 0 | 0.009901 | 0.010000 | 5.920791 | 0.059308 |
| 1 | 0.019802 | 0.010000 | 5.861483 | 0.108715 |
| 100 | 0.999932 | 0.010000 | 0 | 4.990068 |

The corresponding site-only, no-release case collected approximately 4.990068 inventories after its small site capacity filled.
Continued film deposition changes that conclusion in this conditional model.
A finite site capacity alone therefore cannot justify neglecting long-term wall storage.
The largest release case reproduces the dry site-only limit instead of creating atoms from an empty film.
No physical release coefficient or device production rate is established.

## Reproduction and limits

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/condensed_film.rs -o /tmp/film-tests
/tmp/film-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/condensed_film.rs -o /tmp/film-reference
/tmp/film-reference > output/graduate-condensed-film-20261130/results.csv
OPENBLAS_NUM_THREADS=1 /Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_condensed_film.py
```

Raw rows, source/input hashes, tests, transition records, and independent comparisons remain in `output/graduate-condensed-film-20261130/`.
The calculation solves no temperature, phase energy, angular momentum, spatial transport, or isotope separation.
Actual site capacity, branching, rates, coverage-dependent chemistry, and surface morphology remain unqualified.
Surface momentum and energy accounts remain required before thermal or rotation coupling.
This supports part of S-01.05 and numerical requirements G-04/G-05/G-06. Full-study acceptance remains open.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` passed.
The existing build chunk-size warning remains. No browser execution path changed.
