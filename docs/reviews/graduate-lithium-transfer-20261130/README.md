# Fixed-source photon escape through an absorbing slab

Date: 30 November 2026. Status: all 22 final numerical cases pass.

## Purpose and scope

The rotor column study excludes negligible resonance absorption for many declared scenarios.
The next required component is a radiation-transport calculation that accounts for photon path length and frequency.
This study implements the uniform-slab first-flight integral in Rust.
It holds the source and absorption coefficients fixed.
It treats the first absorption as termination and does not change atomic populations.

First-flight escape is not total eventual escape.
An atom can absorb a photon and emit another photon later.
This calculation does not follow that later emission or calculate its energy destination.
Do not multiply the earlier spontaneous power by this probability and call the result a complete device loss.

## Derivation

Consider uniform isotropic emission inside a plane-parallel slab with vacuum boundaries.
A photon travels along direction cosine `μ`, where `0 < μ <= 1`.
The optical path through the slab scales as `1/μ`.
Integrating exponential attenuation over uniform source depth gives the angle-dependent escape factor:

`μ/t * [1 - exp(-t/μ)]`.

Integrate this factor over `μ` from zero to one.
Symmetry includes both surfaces with the correct isotropic normalization.
For a Gaussian line, integrate again over the normalized emission profile.
The absorption depth at offset `x` is `τ₀ exp(-x²)`.
The [prospective protocol](PROTOCOL.md) gives the full expressions and fixed acceptance criteria.

The formal ray solution follows [Colman and Teyssier, Section 3.2.3](https://www.astro.princeton.edu/~rt3504/ewExternalFiles/course_notes.pdf).
The uniform-source assumptions permit depth integration without a spatial grid.
This does not establish uniformity or slab geometry for the rotor.

## Numerical failure and correction

The first study fails three of 22 cases.
Its largest reference difference is 1.2666e-6, and its largest angular refinement difference is 8.7251e-6.
Frequency refinement is already within its criterion.
The [initial summary](initial-summary.json), [initial cases](initial-summary.csv), and private original source preserve that failed evidence.

Uniform direction-cosine quadrature resolves grazing rays poorly at small optical depth.
Near `μ=0`, the ratio `t/μ` changes quickly even when the normal optical depth is small.
In simple terms, nearly parallel rays travel much farther than normal rays.

The corrected integral uses `μ=s²` with Jacobian `2s`.
This concentrates quadrature points near grazing directions without changing the equation or quadrature orders.
It addresses the identified angular feature directly and avoids raising every integration order.
The criteria and failed evidence remain unchanged.
A native regression test covers the failed small-depth cases.

## Final results

All 22 grey and Gaussian cases pass the independent reference and separate refinement criteria.
The optical-depth range is zero through one million.
The Gaussian source interval is [-12,12], with omitted normalized mass approximately 1.3563e-64.

| Error measure | Maximum absolute probability difference |
| --- | --- |
| Rust versus independent reference | 2.8471e-10 |
| Final angular refinement | 3.7344e-9 |
| Final frequency refinement | 4.4536e-10 |

The reference uses adaptive SciPy integration and the grey exponential-integral expression where numerically suitable.
Direct adaptive angular integration avoids subtraction cancellation at small depth.
Escape probabilities decrease with optical depth and remain within the declared probability bounds.
Escape and absorbed first-flight probabilities sum to one within the fixed criterion.
The [final summary](summary.json) and [case table](summary.csv) preserve all comparison and refinement results.
The [source identities](source-identity.json) record the current code and environment.

## Learning exercise

Predict why photons in the Gaussian wings escape more readily than line-centre photons.
Then compare the grey and Gaussian cases at the same centre optical depth.
Explain why the normal-ray attenuation `exp(-τ₀)` cannot replace the volume- and angle-averaged escape probability.

Now assume every absorbed photon is re-emitted and no process destroys photon energy.
Explain the difference between first-flight escape, eventual escape, and residence time.
Identify which additional transition terms a coupled population model needs.
No learner assessment has yet been recorded.

## Limits and next step

The calculation omits re-emission, state feedback, velocity gradients, partial redistribution, and reflected incident radiation.
It uses one isolated line and a prescribed Gaussian profile.
It does not solve the resonance doublet, cylindrical geometry, or real neutral profiles.
Absorbed probability is not a computed thermal-heating fraction.

The next coupled study must include absorption-driven upward transitions and an explicit frequency-redistribution model.
It must conserve photon and atomic energy and retain separate spatial, angular, and frequency checks.
This verified transport component does not by itself close those requirements.
Quantitative radiation-loss app admission remains closed.

## Reproduction

Compile `scientific/electron-applicability/slab_escape.rs` with `rustc --edition=2021 -O`.
Run `check_slab_escape.py` with the executable and a public summary path.
The runner writes separate initial-order values, final errors, and fixed criteria results to CSV.
Run the native Rust tests and `test_slab_escape.py` before using the transport component.

## Verification

Two Rust tests pass for quadrature moments and analytic grey limits.
Three Python tests pass for the grazing-ray regression, wing escape, probability accounting, and ten invalid native inputs.
The 22-case final campaign passes its unchanged independent-reference and separate refinement criteria.
`npm run typecheck` and `npm run typecheck:infrastructure` pass.
`npm run build` and `npm run check:site` pass.
The build retains its existing large-chunk warning.
Whitespace checks pass.
