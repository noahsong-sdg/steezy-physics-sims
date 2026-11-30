# Isothermal surface momentum and energy accounting

## Decision and traced gap

Keep the reference outside live app predictions.
The bound-site/film model conserves atoms but does not track the momentum or energy transferred during capture and return.
In simple terms, an atom can return to the gas without returning its former rotation.
Net wall storage can be zero while a wall interaction still slows the gas.
This reference adds momentum evolution and separate energy accounts to the unchanged particle step.

The [predeclared protocol](../../requirements/studies/S-01-SURFACE-LEDGERS.md) defines all rates, conventions, comparisons, and gates.
The particle structs and step now have crate visibility for reuse by this separate scientific module.
The 432-row original particle campaign remains byte-identical.
All 432 new population rows also match the original campaign exactly.
No browser or app execution path changes.

## Momentum and energy derivation

The gas is uniformly mixed, with inertia I=i0 G and mean momentum removed per captured atom equal to L/G.
Feed and surface returns have zero mean angular momentum.
Thus capture adds a removal term aL, and:

    L' = torque - (gamma+lambda+a)L
    Omega = L/I

This is mean-volume removal, not the local side-wall angular-momentum flux.
Capture transfers momentum to an external support; no support mechanics is solved.

Gas internal energy per atom is u=3kT/2, with prescribed T=500 K.
Stored bound and film energies are -Es B and -Ef M.
Es=2 eV and Ef=1 eV are synthetic reference inputs, not admitted lithium material properties.
The total stored energy is:

    E = u G + L²/(2I) - Es B - Ef M

For Krot=L²/(2I), differentiation gives:

    Krot' = Omega L' - Omega² I'/2

Substitute gas and momentum balances to separate drive, drag, outlet rotation, capture rotation, and nonrotating-input mixing.
The surface reference account is `(u+Es) Delta B + (u+Ef) Delta M`.
Its sign can reverse during release.
The mixing account includes feed, bound returns, and film returns joining the rotating gas.
Capture and mixing remain separate even when film capture and return cancel in the atom account.
Drag energy leaves this gas reference and is not added again as internal gas heat.

The exact discrete kinetic-energy identity is:

    Delta Krot = Omega_new Delta L - Omega_new² Delta I/2 - Dnum
    Dnum = I_old (Omega_new-Omega_old)²/2

This defines the backward-Euler numerical dissipation separately from physical transfer.
No adjustable heat correction forces the balance.
The signed surface account is not a measured wall heat flux.

## Numerical evidence

All 432 declared cases pass their unchanged gates.
Twelve Rust tests pass, including seven inherited particle tests.
New tests cover capture/return without storage, signed release energy, reversed torque, zero capture, and invalid empty-gas momentum.

| Quantity | Maximum |
| --- | ---: |
| Atom-account residual | 5.901e-14 |
| Momentum-account residual | 2.977e-14 |
| Discrete energy-account residual | 1.405e-14 |
| Finest numerical dissipation / drive work | 0.0003941 |
| Finest independent relative speed difference | 0.0001221 |
| Last time-refinement relative speed difference | 0.0003656 |
| Finest normalized independent energy-flow difference | 0.001091 |
| Last normalized energy-flow refinement difference | 0.002845 |
| Reference-tolerance energy-flow difference | 5.173e-12 |

The energy-flow normalization is max(available inventory times 1 eV, absolute independent account).
It is not a relative error for a nearly zero signed account.
The six physical accounts are drive, drag, outlet, capture rotation, mixing, and signed surface reference.
Each is compared separately.
The numerical dissipation passes the 0.01 gate; energy-flow differences pass 0.005.

The independent method uses analytic continuous angular momentum and adaptive quadrature along event-resolved Radau population trajectories.
It checks two trajectory tolerances and a continuous first-law residual.
The largest normalized continuous residual is 6.165e-13.
The existing film audit passes after exporting its dense trajectory segments for this comparison.
Its original endpoint interface remains available.
Analysis retains one shape's dense trajectories at a time to limit memory.
The parser rejects stale schemas, duplicate cases, and missing cases.

## Reproduction and remaining physical requirements

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/surface_ledgers.rs -o /tmp/surface-ledger-tests
/tmp/surface-ledger-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/surface_ledgers.rs -o /tmp/surface-ledgers
/tmp/surface-ledgers > output/graduate-surface-ledgers-20261130/results.csv
OPENBLAS_NUM_THREADS=1 /Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_surface_ledgers.py
```

Results, source/input hashes, tests, baseline comparisons, and all energy-flow checks remain in `output/graduate-surface-ledgers-20261130/`.
The reference prescribes temperature and rate laws. It does not evolve a gas or wall temperature.
First-law agreement does not establish detailed balance, entropy production, or material applicability.
The bulk energy convention is not a half-range surface kinetic-energy moment.
Local wall velocity, incident distributions, surface chemistry, physical stored-state energies, and actual release rates remain open.
These distinctions must be resolved before interpreting physical wall heating or adding thermal feedback.
This supports part of S-01.01/S-01.05 and G-02/G-04/G-05/G-06. Full-study acceptance remains open.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` passed.
The existing build chunk-size warning remains. No browser execution path changed.
