# Coupled slab spatial refinement protocol

Date: 30 November 2026. Status: declared before mesh implementation and acceptance calculations.

## Scope and fixed mesh

Retain the two-level equations, physical cases, and acceptance budgets from the [coupled protocol](../graduate-two-level-radiation-20261130/PROTOCOL.md).
Add an explicit surface-focused physical mesh; do not change atomic rates or boundary conditions.
Keep the six-field uniform native command and its numerical operation order unchanged.

For even cell count `n`, define each left-half boundary by `x_i=0.5*(2i/n)^4`.
Reflect those cells about the midplane to form the right half.
Use positive physical cell fractions with unit summed length.
The fourth-power map is fixed before the comparison; do not fit it to observed fluxes.
Weight mean populations and collision energy by physical cell fraction.
Use the all-ground reference depth times each cell fraction before applying population-dependent opacity.

## Cases and criteria

Repeat all 16 original theta, destruction, and reference-depth cases on the surface-focused mesh.
Compare 32, 64, 128, and 256 physical cells.
Record uniform 64-to-128-cell changes for the eight previously failed high-opacity cases as a separate control.
At 256 surface-focused cells, compare angular orders 16 and 32 with frequency order 128.
Compare frequency orders 32, 64, and 128 with angular order 32.
Use the final 128-to-256-cell, 16-to-32-angle, and 64-to-128-frequency differences for their separate criteria.

Retain absolute mean-population change no greater than 1e-4.
Retain relative escaped-flux change no greater than 1e-3.
Retain nonlinear source residual divided by B no greater than 1e-9.
Retain relative escaped-versus-collisional energy difference no greater than 1e-7.
Do not treat a successful nonlinear solve as spatial acceptance.

Extend the independent cell-integral reference to the same nonuniform eight-cell physical grid.
Require maximum absolute upper-population difference no greater than 1e-6 for all 16 cases.
Use independent analytic exponential-integral kernels and a SciPy nonlinear root solve.
Test cell positivity, symmetry, unit total width, and weighted energy and population accounting.
Test invalid mesh names and odd surface-focused cell counts through the native command.

## Retention and claims

Retain all native cell outputs and independent reference populations locally, with a manifest hash.
Preserve the previous eight failed spatial cases unchanged.
Compare new uniform outputs with retained uniform outputs, including a pre-extension command without a mesh field.
Record any changed behavior rather than silently replacing historical evidence.
A passing result qualifies numerical resolution only for this bounded slab model.
Multilevel, cylindrical, atomic-data, and device-applicability requirements remain separate.
Keep quantitative radiation-loss app admission closed.
