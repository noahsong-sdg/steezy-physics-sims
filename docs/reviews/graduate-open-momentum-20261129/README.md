# Open neutral momentum and isothermal energy reference

## Problem and model change

The continuous neutral reference prescribes rotation despite removing rotating atoms.
Its species accounting passes, but it does not calculate the torque needed to replace their angular momentum.
Thus its throughput comparison cannot determine the rotation response to extraction.
The existing closed two-rotor model has no feed or outlet momentum terms either.

The new Rust reference evolves neutral angular momentum with feed, uniform removal, torque, and drag.
Its scalar endpoint solve uses the redistributed inertia and the same endpoint speed in radial transport.
It also records the heat needed to keep temperature fixed.
This is an offline extension under the [declared protocol](../../requirements/studies/S-01-OPEN-MOMENTUM.md).
It does not change app behavior or establish a device discharge.

The shared radial step retains the earlier source, sink, and tridiagonal arithmetic.
All 27 earlier prescribed-speed CSV rows remain byte-for-byte identical after this extraction.
Sharing that step avoids two implementations of the same discretization.
The independent comparison constructs its own flux operator and uses another time-integration method.

## Governing balances

For each species, solve `dn/dt = A(Ω) n + F x q - λ n`.
Cell weights q represent uniform-volume injection; λ is the uniform removal frequency.
Use `I = Σ m r² n`, `L = I Ω`, and `dL/dt = torque + J_feed - (λ + drag)L`.
The feed moment is `J_feed = I_feed_rate Ω_feed`.
Outlet momentum is λL because the outlet removes each cell at the same frequency.
It is not total number flow times a volume-average specific momentum.

The momentum update has a closed implicit expression for L.
The radial distribution still depends on Ω, so a bracketed scalar solve determines its consistent inertia.
The minimum cell radius moment and positive next species inventory give an upper speed bound.
A failed endpoint residual produces an error; it does not admit an unconverged speed.
The relative endpoint momentum residual must be at most 1e-12.

Thermal energy is `U = 3NkT/2`; rotational energy is `K = L²/(2I)`.
Temperature stays at 500 K. This extension does not evolve a gas temperature.
A distributed particle source adds internal energy and specified rotational energy.
It is not a resolved hydraulic inlet with an enthalpy boundary condition.

The exact finite-step kinetic-energy identity is:

`ΔK = Ω_new ΔL - Ω_new² ΔI/2 - I_old(Ω_new-Ω_old)²/2`.

Insert the momentum update and split ΔI into radial, feed, and removal contributions.
This gives the protocol's thermal-bath term and a separate nonnegative numerical term.
The full discrete ledger is:

`Δ(U+K) = W_drive + E_feed - E_out - E_drag + Q_bath - D_num`.

Positive Q_bath adds heat to the gas. Negative Q_bath removes heat.
D_num is backward-Euler numerical dissipation, not measured heating.
Drag exports mechanical energy to the surrounding support in this reference.
These choices do not establish where real electrode, wall, or mixing heat enters the gas.

## Declared campaign and results

Use the same torque for all residence times: `2 I_uniform × 8500 rad/s`.
Start at rest with uniform composition and feed with zero rotation.
The bath and feed temperatures are both 500 K.
Each run lasts five residence times.
The finest cases use 128 cells and 2,048 steps.

| Residence time, s | Final rotation, rad/s | Final product light fraction | Integrated light recovery | Final product rate |
| --- | ---: | ---: | ---: | ---: |
| 0.05 | 769.060 | 0.0759095 | 0.416446 | 9.99060 |
| 0.5 | 4,121.29 | 0.0763953 | 0.402543 | 0.953314 |
| 5 | 7,039.36 | 0.0776132 | 0.365233 | 0.0853843 |

Rates use reference inventories per second; they are not apparatus atom rates.
One reference inventory is one atom-equivalent, used only as a linear normalization.
Integrated recovery divides product light by initial plus injected light.
Short residence time removes angular momentum faster and reduces the achieved rotation under this torque.
It therefore changes separation as well as number throughput.
These cases have different durations and feed rates; they are not equal-duration production comparisons.

## Numerical evidence

All 27 cell/time/residence cases completed.
The following maxima cover the declared campaign:

| Check | Largest relative result | Declared limit |
| --- | ---: | ---: |
| Species balance | 2.77e-14 | 1e-10 |
| Angular-momentum balance | 1.27e-14 | 1e-10 |
| Total-energy ledger | 1.34e-14 | 1e-10 |
| Finest separate spatial change | 1.40e-5 | 0.01 |
| Finest separate temporal change | 3.05e-5 | 0.01 |
| Independent continuous-time output difference | 3.03e-5 | 0.01 |
| Finest numerical dissipation / drive work | 1.49e-4 | 0.01 |

The Python/SciPy reference independently assembles conservative face fluxes.
It uses the analytic continuous rotor momentum and stiff BDF integration of the populations and outlet inventories.
It also integrates torque work and the continuous bath heat.
Its relative tolerance refinement is below 2.50e-7 across the retained outputs and work/heat quantities.
The Rust work and bath integrals differ from that reference by at most 1.53e-4 relative.
Those work/heat comparisons are additional numerical evidence, not a measured heat-load comparison.

Ten Rust test executions pass, including five inherited radial-reference tests.
New controls cover zero drive, equal masses, reversed torque, a closed drag-free rotating inventory, rotating/cooler feed, and invalid configuration.
The closed control conserves angular momentum while radial redistribution changes inertia and speed.
Its energy check includes both the bath constraint and the numerical term.

## Reproduction and limits

Run from the repository root:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/coupled.rs -o /tmp/open-momentum-tests
/tmp/open-momentum-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/coupled.rs -o /tmp/open-momentum
/tmp/open-momentum > output/graduate-open-momentum-20261129/results.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_coupled.py
```

Retained results, source hashes, test output, analysis output, and environment versions are in `output/graduate-open-momentum-20261129`.
The temperature bath, rigid rotation, species diffusion, distributed feed, and outlet geometry remain assumed.
The reference does not calculate ion drive, electron kinetics, pressure-work boundaries, axial momentum, or a resolved coolant.
S-01.01, S-01.05, and S-01.06 therefore remain open for full-study acceptance.
The next physical closure must determine or bound torque transfer and temperature evolution with applicable source and wall terms.
Product-assay validation and independent human review remain necessary.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
`git diff --check` passed. The existing build chunk-size warning remains.
`preserved-reference.json` records the identical before/after CSV hashes for the earlier reference.
This offline calculation changes no browser execution path; no browser test was needed for this change.
