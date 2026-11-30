# Coupled two-level radiation protocol

Date: 30 November 2026. Status: declared before implementation and acceptance calculations.

## Equations and scope

Use a uniform-total-density plane-parallel slab with vacuum boundaries and a prescribed Maxwellian electron bath.
Include collisional excitation/de-excitation, spontaneous emission, absorption, and stimulated emission.
Assume complete frequency redistribution in one Gaussian line and no continuum.
Use two atomic levels with weight ratio `r=3`; conserve their summed population in each cell.
The model is a synthetic numerical study, not a qualified lithium discharge.

Let `θ=hν/(k_B T_e)`, `B=1/expm1(θ)`, and `q=C_down/A`.
Use normalized photon occupation units for source `S` and mean intensity `J`.
Define `ε=q(1-exp(-θ))/(1+q(1-exp(-θ)))`.
Then statistical equilibrium gives `S=(1-ε)J+εB`.
The upper-state fraction is `p_u=rS/[1+(r+1)S]`.
The net opacity relative to an all-ground-state reference is `D=1/[1+(r+1)S]`.
Thus opacity changes with the solved populations; do not freeze the ground inventory.
The [Avrett notes](https://lweb.cfa.harvard.edu/~avrett/nonltenotes.pdf) provide the two-level source-function basis.
Record the distinction between normalized ε above and an unnormalized collision-to-radiation ratio.

## Numerical method and independent comparison

Use uniform physical cells and piecewise-constant sources and opacities.
Integrate the formal solution exactly over each cell and each ray.
Construct the cell-averaged radiation operator in Rust using separate angular and frequency quadratures.
Solve the source equation for fixed opacity, then update opacity until the nonlinear residual meets its criterion.
Do not return an accepted result after reaching an iteration limit without convergence.

Independently construct the same cell-averaged operator in Python through analytic exponential-integral cell kernels.
This removes angular quadrature from the independent calculation.
Use a SciPy nonlinear root solve for that comparison.
Compare both solutions on an eight-cell grid for all fixed cases.
Require maximum absolute upper-population difference no greater than 1e-6.
Require source-equation residual divided by B no greater than 1e-9 for native acceptance.
Require each cell population within [0,1] and positive opacity.

## Fixed cases and convergence

Use θ values 1 and 5, destruction parameters ε=0.001 and 0.1, and all-ground reference depths 0.01, 1, 1e3, and 1e5.
This gives 16 cases.
Derive q from each prescribed θ and ε; do not fit it to outputs.
Use native angular/frequency orders 32/64 for the independent eight-cell comparison.
Compare physical cell counts 16, 32, and 64.
At 64 cells, compare angular orders 16 and 32, then frequency orders 32 and 64 separately.
Require changes in mean upper-state fraction no greater than 1e-4 absolute.
Require relative escaped-flux changes no greater than 1e-3 for each final separate refinement.
Record failed resolution criteria without weakening them.

Compare escaped boundary flux with the integrated net collisional energy source.
Require their relative difference no greater than 1e-7.
Include analytic high-collision/thermal controls, vacuum-boundary symmetry, and invalid native inputs.
A failed spatial or spectral gate keeps the coupled result unqualified even if the nonlinear solve converges.
No quantitative radiation-loss result enters the app.
