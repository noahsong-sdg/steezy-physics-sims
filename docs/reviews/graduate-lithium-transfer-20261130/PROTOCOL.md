# Fixed-source slab transport protocol

Date: 30 November 2026. Status: declared before implementation and acceptance calculations.

## Scope and derivation

Implement one prerequisite for coupled radiative populations: transport from a fixed uniform source through a uniform absorbing slab.
Use plane-parallel geometry, isotropic emission, vacuum boundaries, and no incident radiation.
Treat absorption as termination for this calculation; do not re-emit absorbed photons or change populations.
This is a first-flight escape calculation, not total eventual photon escape or a complete radiation-trapping model.

The [Princeton course notes](https://www.astro.princeton.edu/~rt3504/ewExternalFiles/course_notes.pdf), Section 3.2.3, give the formal transfer solution along a ray.
Integrating attenuation over uniform emission depth gives:

`b(t) = ∫[0,1] μ/t * [1 - exp(-t/μ)] dμ`.

Here `t` is optical depth across the full slab and `μ` is the outward direction cosine.
Both surfaces are included through symmetry and isotropic normalization.
For a Gaussian emission and absorption profile, use dimensionless frequency offset `x`:

`β(τ₀) = ∫[-∞,∞] exp(-x²)/sqrt(π) * b(τ₀ exp(-x²)) dx`.

Use the exact limit `b(0)=1`.
For the grey control, use `β=b(τ₀)`.
Absorbed first-flight probability is `1-β`; it is not a thermal-heating prediction.

## Fixed cases and acceptance

Use centre optical depths 0, 1e-8, 1e-6, 1e-4, 0.01, 0.1, 1, 10, 100, 1e4, and 1e6.
Use both grey and Gaussian controls.
Implement Gauss-Legendre angular and frequency integration in Rust.
Use Gaussian frequency interval [-12,12]; record its omitted normalized source mass.
Compare angular orders 64, 128, and 256 independently of frequency orders 96, 192, and 384.
Use the largest order as the acceptance result.
Require final angular and frequency refinement differences no greater than 1e-6 absolute probability.
Require escape probability within [0,1], up to 1e-12 rounding, and decreasing with increasing optical depth.

Compare Rust with independent SciPy adaptive integration.
For grey controls, also compare the analytic exponential-integral form `[1/2 - E3(t)]/t` where representable.
Use direct adaptive angular integration at small depth to avoid cancellation in that expression.
Require maximum absolute Rust/reference difference no greater than 1e-6.
Require escape plus absorbed probability within 1e-12 of one.
Include analytic thin and thick grey limits and invalid native-input controls.

## Claims and next step

A passing result verifies this fixed-source transport integral over the declared optical-depth interval.
It does not establish a slab approximation for the rotor, complete line redistribution, or a physical loss correction.
Coupled populations require a later study with absorption-driven upward transitions and explicit redistribution assumptions.
Keep the previous radiation model conditional and keep quantitative radiation-loss app admission closed.
