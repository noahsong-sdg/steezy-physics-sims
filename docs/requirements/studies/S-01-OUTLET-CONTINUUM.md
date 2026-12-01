# S-01: Independent continuum check for finite removal regions

## Equations and interfaces

Retain all inputs and cases from the finite radial outlet-region study.
For each species, solve F = a x (beta y - dy/dx) and dF/dx = feed_fraction/tau - k(x)y.
Density y and outward flux F must remain continuous at each removal-region edge.
The coefficient k can jump; the density derivative remains continuous because a, beta, x, y, and F are continuous there.
Flux derivative can jump because the removal coefficient changes.
Require finite density and zero flux at the axis, with zero flux at the outer wall.
Use the same uniform feed and normalized rates as the Rust study.

Use separate collocation domains for each constant-coefficient region.
Map each domain to a common coordinate t from zero to one.
At each interface, impose density and flux continuity explicitly.
On the first domain, use the singular-term matrix for the -F/(a t) density term.
Do not smooth the removal coefficient or remove an inner cylinder.
For width 0.5, use two adjoining removal domains without an empty middle domain.

## Declared acceptance criteria

Compare all nine physical cases against the retained finest Rust results.
Use continuum initial meshes of 33 and 65 points per domain with tolerances 1e-7 and 1e-9.
Require relative observable changes below 1e-6 between continuum settings.
Require continuum total species removal to match feed within 1e-8 relative.
Require nonnegative density and interface/boundary residuals below 1e-8 in normalized model units.
Require finest Rust relative differences below 0.002 for purity, recovery, product rate, and total gas inventory.
Require decreasing errors with Rust refinement, with a 1e-9 numerical-indifference allowance.
Test zero rotation for feed composition and total species removal balance.
Require half recovery and half-feed product rate only in the uniform-removal limit.
Test the width-0.5 limit against the existing independent uniform continuum solver.
Retain failed evidence and original study results unchanged.

This is independent numerical verification of prescribed transport and removal.
It does not validate physical outlet geometry, diffusivity, wall losses, or company performance.

## Retained analytic-control correction

The initial protocol incorrectly assumed equal recovery from equal inner and outer volume regions at zero rotation.
The diffusion operator contains x, so reflection about x=0.5 is not a symmetry.
The failed control found recovery 0.3986965, not 0.5, at tau=0.05 and width=0.125.
Keep the initial protocol, test, and failure log beside the evidence.
Correct this invalid physical assertion; do not widen any numerical comparison or balance budget.
The uniform-removal limit retains its exact half-recovery check.
