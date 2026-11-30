# Finite-force velocity-distribution control

Declared 2026-11-30 before implementation or acceptance runs.

## Gap and scope

The retained electrical-response screen fails its small-perturbation applicability test in all 36 cases.
A full distribution calculation must preserve positivity before physical electrical closure can be assessed.
This separate control tests velocity advection and fixed-bath relaxation at finite forcing.
It supplies an analytic check without inventing missing lithium cross sections.
It does not replace the required energy-dependent, magnetized, reacting collision calculation.

The historical relaxation-model source is [Bhatnagar, Gross, and Krook (1954)](https://journals.aps.org/pr/abstract/10.1103/PhysRev.94.511).
The official abstract describes a velocity-independent collision time and a conserving collision construction.
Only that abstract was checked; the full paper requires authorization at the publisher.
The fixed-bath equation below is our own declared verification problem, not a reproduction of that paper's conserving model.
Its bath absorbs momentum and energy. Electron momentum and energy are not separately conserved.
Its relaxation law is linear in the distribution, although finite forcing is retained without a small-force expansion.
Do not call this a nonlinear Boltzmann solver or a lithium benchmark.

## Model and analytic reference

Let v be one velocity coordinate in units of the bath thermal speed sigma.
Let alpha = acceleration/(collision frequency times sigma), with alpha nonnegative.
Normalize density to one and collision frequency to one.
The stationary equation is alpha df/dv + f = M(v), with zero incoming distribution at negative infinity.
Here M(v) = exp(-v²/2)/sqrt(2 pi).
No magnetic field, spatial transport, ionization, excitation, or self-consistent field is present.

For alpha>0, characteristics give:

`f(v) = integral_0^infinity exp(-t) M(v-alpha t) dt`.

This distribution is nonnegative for every force.
Its exact moments are density=1, mean velocity=alpha, and second raw moment=1+2 alpha².
The variance is 1+alpha². The finite-force distribution is not an assumed shifted Maxwellian.
The bath energy loss is (second moment-1)/2=alpha².
Applied work is alpha times mean velocity=alpha².
These formulas follow from Gaussian and exponential moments, independently of the discretization.

An independent profile reference uses:

`log(f) = -log(alpha)+1/(2 alpha²)-v/alpha+log(Phi(v-1/alpha))`.

Phi is the standard normal cumulative distribution.
Use SciPy's logarithmic cumulative distribution to avoid overflow and cancellation.
At alpha=0, use the exact Gaussian directly.

## Numerical method and checks

Use first-order upwind finite volumes, midpoint Gaussian source, and zero incoming flux.
For cell spacing h and alpha>0, solve recursively:

`f_i = (M_i + alpha f_(i-1)/h)/(1+alpha/h)`.

Nonnegative source and incoming values give a nonnegative result.
At zero forcing, return the Gaussian source directly.
Retain the unnormalized density; do not renormalize outputs to hide boundary or source errors.
Use domain [-12, 12+40 alpha] and uniform cells.
Record the outgoing velocity flux and source moments separately.

Upwind advection adds numerical energy diffusion.
Away from boundary terms, bath loss minus applied work equals alpha h density/2.
Derive and check the exact finite-domain discrete balance, including outgoing boundary terms.
Report the physical energy mismatch separately; do not subtract numerical diffusion to claim physical agreement.

## Prospective campaign

Use alpha=0.1, 1, 5, and 10.
Use 32768, 65536, 131072, and 262144 cells for every force, in that order.
Retain all sixteen calls and coarse-grid failures.
At the finest grid require:

- Nonnegative distribution in every cell and finite outputs.
- Absolute density error <=1e-9.
- Mean error divided by max(1,alpha) <=1e-6.
- Second-moment error divided by its exact value <=1e-3.
- Physical bath-loss/applied-work relative mismatch <=1e-3.
- Maximum absolute error at retained profile samples <=1e-3 against the independent analytic reference.

Save profile samples at a stride that retains at least 4096 samples, plus the final cell.
A sampled profile comparison is not a proven global norm bound.
Check the discrete ledger to 1e-9 relative to max(1,source second moment,computed second moment).
Record each grid change without assuming an error bound from refinement alone.
Add zero-force, invalid-domain, positivity, and boundary-ledger tests before the campaign.
Run calls sequentially and preserve inputs, outputs, source identity, executable identity, elapsed time, and peak RSS.

## Admission boundary

This control cannot supply lithium conductivity, device power, or an electron energy distribution for the app.
Complete collision data, magnetic response, energy/charge feedback, wall losses, and matched observations remain required.
The radiation refinement campaign continues with its frozen sources and executable.
