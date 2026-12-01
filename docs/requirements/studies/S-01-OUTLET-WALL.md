# S-01: Wall capture and finite extraction regions

## Physical model

Retain the finite-region source, rotation, diffusivity, temperature, and isotope masses.
Add irreversible capture at the outer wall with continuum condition F(1) = kappa y(1).
Here y is species inventory per unit x = r squared / R squared.
Use kappa tau = 0, 1, and 10 for both species.
These are sensitivity cases, not measured material coefficients or probability bounds.
Wall inventory accumulates captured species; it does not emit gas or saturate.
A steady gas solution can coexist with increasing wall inventory.
No full material steady state is claimed.

Retain tau = 0.05, 0.5, 5 s and region widths 0.125, 0.25, 0.5.
Use 32, 64, 128, and 256 cells, duration 60 tau, and 8192 steps.
Keep separate cumulative species product, tails, wall, and gas inventories.
Require their sum to equal initial inventory plus feed.
Report product purity, light recovery, product rate, gas inventory, and captured feed fractions.

## Numerical wall condition

The last cell stores a cell-average density, not wall density.
Use a fitted half-cell relation to connect this density with the continuum wall condition.
For the boundary fit, let xc = 1 - 1/(2 n), h = 1/(2 n), and a = 4 D/R squared.
Approximate F as constant across this half cell.
Then wall flux per cell-average density is kappa exp(beta h)/(1 + kappa integral/a).
The integral from xc to 1 is exp(beta(1-x))/x dx.
Multiply this coefficient by n to convert cell inventory into density.
Use eight Simpson intervals for the smooth half-cell integral.
For beta=0, test the integral against -log(xc).
This approximation must pass independent spatial convergence; it is not an exact cell-average boundary formula.

## Declared criteria

Require species-ledger error below 1e-9 and steady gas feed/outlet/wall balance below 1e-8 relative.
Require finest/previous-grid relative differences below 0.002 for purity, recovery, product rate, and gas inventory.
Check captured fractions with absolute difference below 0.002, including exact zero-capture cases.
Compare all finest cases against independent separate-domain continuum collocation with the Robin wall condition.
Use 33/65 initial collocation points and 1e-7/1e-9 tolerances.
Require continuum observable changes below 1e-6 relative and captured-fraction changes below 1e-6 absolute.
Require finest Rust/continuum observable errors below 0.002 relative and captured-fraction errors below 0.002 absolute.
Require continuum species balance below 1e-8.
Require zero capture to reproduce the retained extraction campaign.
Reject stale schemas, missing/duplicate cases, nonfinite values, and undeclared settings.
Retain failures without widening criteria.

Physical capture, desorption, phase change, wall temperature, discharge coupling, and outlet hydrodynamics remain unqualified.

## Retained quadrature precision correction

The first eight-interval campaign passes the transport criteria but fails the boundary coefficient unit test.
At beta=0, n=32, and kappa=200/s, its absolute coefficient error is about 2.96e-9/s.
The coefficient test target is 1e-10/s.
Retain that CSV, evidence, source, protocol, and failed test output.
Use 32 Simpson intervals in a separate follow-up with the same physical inputs and acceptance budgets.
The finer integral resolves this numerical precision issue without changing the wall condition.
