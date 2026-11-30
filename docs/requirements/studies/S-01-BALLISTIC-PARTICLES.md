# S-01: Production particle contact reference

## Scope

Test the existing Rust first-contact solver against the independent collisionless cylinder reference.
Use zero electric and magnetic fields, absorbing side walls and end faces, and no collisions.
The solver requires a positive charge identifier. With both fields zero, this identifier produces no force.
This test does not admit neutral collision physics or a physical surface law.

## Declared campaign and checks

Use aspect ratios 1 and 20/3, scaled times 0.1, 1, and 2, and Philox keys 17 and 193.
Use 32768 independent initial samples per case and key.
Sample uniform cylinder positions and three independent unit Gaussian velocity components.
Use Box–Muller sampling and open midpoint uniforms from the existing Philox generator.
Stream samples through one reused solver scratch buffer. Do not retain particle histories.

Compute reference survival and energy with `audit_ballistic_wall.py:reference`.
Freeze its six values in the regression test before running the particle campaign.
For each case, require survival and energy differences below six sample standard errors plus 1e-4.
Energy is normalized by initial particle count and kT, not by surviving count.
This statistical screen is not a confidence statement about a real device.

For every sample, require the first-contact classification to match direct straight-line endpoint containment.
Cylinder convexity makes endpoint containment an independent first-hit check in this zero-force case.
Require contact time in [0,q], and sampled hits on all three surfaces in every case.
Two keys check repeatability across independent streams. They do not establish particle-count convergence.
A later collision campaign must check timestep, cell size, and particle count separately.

Run the narrow Rust test, the complete crate tests, and the repository build and type checks.
Retain raw test output and record the result before making a physical claim.
