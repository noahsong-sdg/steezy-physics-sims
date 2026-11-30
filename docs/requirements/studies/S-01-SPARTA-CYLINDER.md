# S-01: Independent SPARTA cylinder reference

## Purpose and limits

Use a native SPARTA build as an independent spatial particle reference.
First verify its collisionless axisymmetric cylinder against the analytic survival and energy integrals.
Do not infer collisional agreement from a collisionless run.
This is numerical verification, not a matched experiment or lithium surface validation.

## Source and native build

Use the public SPARTA source at https://github.com/sparta/sparta.
Record the exact source revision and executable hash.
Use a release serial build with MPI stubs and no image packages.
Keep the external checkout outside this project. Do not vendor its source or introduce Docker.
The sparse checkout must include src, cmake, data, and tools/paraview for this build.

## Matched model and declared campaign

Use radius 0.12 m, length 0.8 m, temperature 500 K, and mass 7 u.
Set zero mean velocity, uniform initial volume density, and Gaussian velocity components.
Use an axisymmetric domain with axial outflow, radial-axis symmetry, and radial-upper outflow.
Outflow removes a particle and is equivalent to full first-hit capture for gas survival and gas kinetic energy.
There are no collisions, reflection, emission, feed, or forces.
Use exact requested particle counts with no particle-weight adaptation.

Use particle counts 16384 and 65536, steps 40 and 80, keys 1 through 4, and final q = sigma t/R = 1.
There are 16 runs. Use 80 axial and 24 radial grid cells.
The collisionless result must not depend on collision-cell size; no collision locality claim follows.
Normalize remaining count by initial count and remaining kinetic energy by initial count times kT.
Do not normalize by surviving count or sampled initial energy.

For each count/step group, compare the four-run mean with independent SciPy cylinder quadrature.
Declare a budget of six between-key standard errors plus 0.005 absolute for survival and normalized gas energy.
Require the initial requested count exactly and sampled initial energy within six group standard errors plus 0.005 of 1.5.
For each count, compare 40 and 80 steps by paired-key differences under the same budget.
Require exact particle count monotonicity between initial and final output and nonnegative kinetic energy.
Retain all run logs, inputs, native build logs, elapsed-time/memory reports, and failed comparisons.
A failed gate must remain visible; do not widen the budget after the run.

## Why axisymmetry is a separate method

SPARTA evolves an axisymmetric model in two spatial coordinates with three velocity components.
Its swept cell volumes and radial motion treatment differ from our three-dimensional sector implementation.
It can reduce storage for an axisymmetric reference.
Do not obtain this reduction by merging azimuthal cells in our Cartesian velocity code without a derivation.
A future collisional comparison must match the rate normalization, angular law, particle weights, and physical boundary conditions.

Primary documentation:

- https://sparta.github.io/doc/Section_howto.html
- https://sparta.github.io/doc/boundary.html
- https://sparta.github.io/doc/create_particles.html

The native source uses volume-based local creation to meet the requested count.
Its parsed `global yes` option is not implemented in this revision; the failed setup is retained.
Use the implemented default creation path and check the initial count explicitly.
This changes no particle count, physical condition, or acceptance budget.
The cell-wise volume sampling differs from our unconstrained global random position sample.
Both target uniform volume density; retain between-run sampling uncertainty in comparisons.

The direct Rust/SPARTA difference is an additional diagnostic using pooled sampling errors.
It is not a new predeclared acceptance gate for this first independent campaign.
A uniform-grid dense-memory estimate is also diagnostic only.
Use the bulk viscosity mean-free-path convention, cell side lambda/3, and 20 particles per cell as explicit planning assumptions.
These assumptions are not universal DSMC acceptance criteria and do not bound boundary-layer or local-gradient errors.
