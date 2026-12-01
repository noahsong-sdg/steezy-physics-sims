# Open neutral momentum and isothermal energy protocol

## Purpose and assumptions

Declare this extension before its acceptance runs.
The continuous reference fixes rotation and temperature.
This extension evolves neutral angular momentum and records the thermal bath required to keep temperature fixed.
It carries feed and removal momentum and energy explicitly.
It does not add an electron discharge, axial flow, or a resolved thermal equation.
The rigid-rotation and independent-species diffusion assumptions remain conditional.

Retain the geometry, masses, diffusivity, composition, distributed source, and two collection regions from the continuous reference.
Use 500 K throughout and feed at 500 K with zero angular speed.
Start from a uniform inventory at rest.
Use drag frequency 2 s^-1 and constant torque `2 I_uniform × 8500 rad/s`.
Here I_uniform is the initial uniform neutral inertia.
Use the same torque for all residence times, not a torque adjusted to obtain a desired product.
All extensive quantities use one reference inventory as their normalization.
A unit reference inventory contains one atom-equivalent; this is a linear normalization, not an apparatus inventory.

## Balance equations

Evolve species with the existing implicit radial transport, distributed feed, and uniform removal frequency λ = 1/τ.
Calculate inertia `I = Σ m r² n` using cell-average r².
Evolve angular momentum with `dL/dt = torque + J_feed - (λ + drag) L`.
The feed carries `J_feed = I_feed_rate Ω_feed`.
Uniform removal carries `λ L`; it does not carry the volume-average specific angular momentum.
Use the endpoint speed `Ω = L/I` in the radial centrifugal term.
Solve its scalar consistency equation to relative residual below 1e-12.

Use thermal energy `U = 3 N k T/2` and rotational kinetic energy `K = L²/(2I)`.
A distributed particle source adds internal energy, not inlet enthalpy.
There is no resolved pressure-work inlet; do not interpret it as a hydraulic boundary.
Feed rotational power is `I_feed_rate Ω_feed²/2`.
Uniform removal carries `λ(U+K)` and drag exports `drag I Ω²`.
Record torque work with the endpoint speed.

For one step, define radial inertia change `ΔI_rad = ΔI - dt I_feed_rate + dt λ I_new`.
The isothermal bath adds:

`Q = dt F (3k/2)(T-T_feed) - Ω_new² ΔI_rad/2 - dt I_feed_rate (Ω_new-Ω_feed)²/2`.

Positive Q adds heat to the modeled gas; negative Q removes heat.
Separate the backward-Euler term `D_num = I_old (Ω_new-Ω_old)²/2` from physical heat.
The exact discrete ledger is:

`Δ(U+K) = W_drive + E_feed - E_out - E_drag + Q - D_num`.

This follows from the angular-momentum equation and the identity for ΔK at changing inertia.
The bath represents the prescribed temperature constraint; it is not measured coolant power.
Internal mixing and instantaneous rigid rotation remain unresolved constitutive assumptions.

## Campaign and controls

Run τ = 0.05, 0.5, and 5 s for duration 5τ.
Use 32, 64, and 128 cells and 512, 1,024, and 2,048 time steps.
Check space and time refinement separately.
Compare final angular speed, instantaneous product purity, integrated light recovery, and final product rate.
Check zero torque, reversed torque, equal masses, and a closed undriven drag-free inventory.
A rotating feed control must test its angular-momentum and energy contribution.
Keep the previous prescribed-speed executable output unchanged after extracting a shared radial step.

Require species, momentum, and total-energy ledger residuals below 1e-10 of stated available or transferred scales.
Require finest spatial and temporal changes below 1% for the declared nonzero outputs.
Require independent continuous-time integration differences below 1% for the same outputs.
Require finest numerical dissipation below 1% of positive drive work for driven cases.
Check zero-scale controls directly instead of adding a numerical denominator floor.
Retain failures and source identities in `output/graduate-open-momentum-20261129`.
Passing numerical checks does not establish the validity of rigid rotation, diffusion, mixing, or the temperature bath.
