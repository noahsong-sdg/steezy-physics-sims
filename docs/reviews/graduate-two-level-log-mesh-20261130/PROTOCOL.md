# Logarithmic surface-mesh protocol

Date: 30 November 2026. Declared before implementation and calculations.

## Motivation and map

A retained depth-100000 case still fails spatial refinement at 1024 fourth-power cells.
The physical-width distribution is therefore a candidate for improvement before increasing the matrix limit again.
This hypothesis is not an established remedy.

Use the same fixed-bath, two-level, constant-density slab equations and the same formal cell operator.
Add an explicit `surface-log` mode without changing `uniform` or `surface4` results or limits.
For all-ground reference depth tau and left-half fraction u=i/(n/2), set the physical boundary:

```text
x(u) = expm1(u*log1p(tau/2))/tau
```

Reflect about the midplane. This distributes cells uniformly in log(1+z), where z=tau*x is reference optical depth from the nearest surface.
The added one makes the surface spacing finite and has reference-depth scale one; do not fit a free concentration parameter.
Use even cell counts from 2 through 1024, positive fractions, symmetry, and unit total width.
Use physical-volume-weighted populations and energy as in the existing surface mode.
The map depends on the prescribed all-ground depth, not the solved opacity or observed answer.

## Fixed comparisons

Run all 16 original cases, not just the remaining fourth-power failures.
Compare 128, 256, and 512 cells at angular order 32 and frequency order 128.
Use 256-to-512 refinement for spatial acceptance.
At 512 cells independently compare angular 16 against 32 at frequency 128, and frequency 64 against 128 at angular 32.
Retain mean-population change <=1e-4 absolute and relative escaped-flux change <=1e-3 for each refinement.
Require nonlinear residual/B <=1e-9 and relative escaped/collision energy difference <=1e-7 for all calls.
Compare independent analytic cell-kernel Python roots on the matching eight-cell logarithmic grid for all 16 cases.
Require maximum absolute upper-population difference <=1e-6 and independent residual/B <=1e-9.
Do not replace a failed threshold with an extrapolated estimate.

## Regression and retention

Repeat every retained 256-cell fourth-power result and verify byte identity.
Verify original six-field uniform behavior and its 256-cell limit.
Test both surface modes' width, population, energy, symmetry, and size invariants.
Keep the completed fine fourth-power run's source identity intact before modifying its source file.
Run native jobs sequentially, after the current fine run completes.
Retain every native output, independent population, and input/source/executable hash with a raw manifest.
A passing result qualifies the declared slab discretization only.
Multilevel lithium, cylindrical geometry, physical validation, and app radiation-loss admission remain open.
