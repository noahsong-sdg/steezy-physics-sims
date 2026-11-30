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

## Particle-count extension

Before this extension run, add counts 8192 and 131072 around the original count 32768.
Keep the same cases, keys, reference values, and six-standard-error acceptance rule.
The same stream prefix appears at each count. Count estimates are therefore correlated.
Require the 131072-to-8192 standard-error ratio to fall between 0.20 and 0.30 for each observable.
Independent sampling predicts 0.25. This checks sampled uncertainty scaling, not monotone observed error.
Do not require absolute reference error to decrease for every stream; random error need not decrease monotonically.
Keep the original single-count result and logs as historical evidence.
There are 36 case/key/count combinations and 2064384 sampled paths in the extended campaign.
No collision or cell-size claim follows from this count extension.

## Time-partition extension

For zero-force paths, first-contact time must not depend on the time partition.
Use both aspect ratios, radii 0, 0.3, 0.9, and axial fractions 0.1, 0.5, 0.9.
Use each Cartesian velocity component from {-1, 0, 1} and final scaled time 2.
Compare one step with 4 and 16 equal steps for all 486 paths.
Require the same hit surface and absolute contact-time and phase-space differences below 2e-12.
Stop each split path at its first hit. Never restart an absorbed particle.
This exact straight-line check does not test finite-field Boris convergence or collision splitting error.
