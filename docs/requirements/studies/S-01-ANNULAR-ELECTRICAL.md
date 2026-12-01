# S-01: Annular electrical boundary and power reference

## Scope and derivation

Use a steady homogeneous annulus with inner radius 0.036 m, outer radius 0.12 m, and length 0.8 m.
Use equipotential radial electrodes and insulating axial ends.
Prescribe uniform rotation Omega and an axial magnetic field B >= 0.
The electrostatic field is axisymmetric and has no azimuthal component.
There is no radial neutral flow or time-dependent magnetic flux.

Let outward radial current I be positive.
Current continuity gives Jr = I/(2 pi r L).
Let sigmaP and sigmaH be perpendicular dissipative and electron Hall conductivities.
The neutral-frame radial field is Erprime = Er + Omega r B.
Then Erprime = Jr/sigmaP and Jtheta = (sigmaH/sigmaP) Jr.
Azimuthal Hall current has zero divergence in this axisymmetric geometry.
It therefore does not change the radial potential equation at fixed sigmaP.

Define D = outer_radius squared - inner_radius squared.
The inner-minus-outer voltage is V = I log(ro/ri)/(2 pi L sigmaP) - Omega B D/2.
Resistive heat is Q = I squared log(ro/ri)/(2 pi L sigmaP).
Axial torque is tau = -I B D/2.
Mechanical power is Omega tau.
The exact power identity is I V = Q + Omega tau.
Keep signs for generator and motor cases; do not force electrical or mechanical power positive.

The Hall force is radial: fr = Jtheta B.
Its radial integral is delta_p_H = I B (sigmaH/sigmaP) log(ro/ri)/(2 pi L).
This is the pressure difference that balances only that force in an otherwise static radial balance.
It is not total wall pressure, a net vector thrust, or a solved radial force balance.
Centrifugal, pressure, ion, and material response remain outside this reference.

## Synthetic conductivity and campaign

Use a constant electron momentum-transfer frequency of 1e10 per second.
Set beta = e B/(electron_mass times frequency).
Set sigmaP = sigma0/(1+beta squared) and sigmaH = beta sigmaP.
Use sigma0 = 0.1, 1, 10 S/m.
These are synthetic Drude inputs, not admitted lithium or device coefficients.
Use B = 0, 0.05, 0.5 T; Omega = -10000, 0, 10000 rad/s; I = -0.03, 0, 0.03 A.
There are 81 physical cases.

Integrate the local field and force expressions with 32, 128, and 512 Simpson intervals in Rust.
Compare with independently evaluated closed-form expressions.
Also run the existing TypeScript current solver with 4, 16, and 64 radial cells and two axial cells.
Use the derived voltage as its boundary condition.
Compare current, cell potentials, heat, torque, mechanical power, and electrode power.
The TypeScript solver retains its existing tolerances and equations.
No app coefficient changes are authorized by this reference.

## Declared criteria

For positive or signed nonzero exact observables, require finest Rust relative error below 1e-8.
For exact zeros, require absolute error below 1e-11 in the stated SI unit.
Require errors to decrease across refinement with a 1e-12 numerical-indifference allowance.
Require normalized Rust power residual below 1e-10 using the largest actual power magnitude.
For all-zero power, require exact zero residual.

For the TypeScript comparison at each grid, require absolute current error below 1e-10 A.
Require potential error below 1e-8 V and absolute errors below 1e-9 in watts or newton metres.
Keep the existing current solver's internal residual and domain checks.
Report maximum observed differences; do not interpret solver agreement as experimental validation.
Reject stale schemas, missing/duplicate cases, nonfinite results, and undeclared grids.
Retain all failures without widening criteria.

## Fixed tighter-tolerance follow-up

The first comparison at the existing default tolerance misses the declared absolute current or power targets in 18 cases.
Retain the original CSV, failed evidence, and executed source snapshots.
Do not change the solver default or the acceptance budgets.
Run the same 243 comparisons with the existing caller tolerance set to 2e-13.
Keep all physical inputs, grids, and output criteria unchanged.
This tests whether the public precision control resolves the observed cancellation-sensitive error.
Record default and tighter results separately.
A passing tighter comparison does not relabel the default comparison as passed.
