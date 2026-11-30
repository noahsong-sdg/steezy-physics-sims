# Coupled three-level slab reference protocol

Date: 30 November 2026. Declared before reference implementation and calculations.

## Question and scope

Construct a numerical reference for population coupling through three separate radiative lines.
This is a synthetic, fixed-density, fixed-Maxwellian-bath, vacuum-bounded plane slab.
It is not a lithium data calculation, an experimental benchmark, or an app cooling model.
Use complete redistribution in Gaussian lines, constant populations in each cell, and no line overlap, continuum, charge change, flow, or electron-temperature feedback.
Take fractional Doppler width 1e-6 for each line; line spacings of order the reference frequency make overlap negligible within the fixed eight-width integration interval.

Use energies [0,1,3] in units h*nu0 and statistical weights [1,3,5].
For pairs (1,0),(2,0),(2,1), use spontaneous rates [1,0.2,0.8] in units A0.
Use the same downward collision rate q*A0 for each pair.
Set upward rates to q*A0*(g_upper/g_lower)*exp(-theta*energy_gap), where theta=h*nu0/(kB*Te).
Use theta 1,5; q 0.001,0.1; and base all-lower-state line-center depth 0.01,1,1000,100000: sixteen cases.
These q values are dimensionless collision rates, not the earlier destruction parameter epsilon.

## Equations and line normalization

Let r=g_upper/g_lower. For each line:

```text
D = p_lower-p_upper/r
S = p_upper/(r*p_lower-p_upper)
cell depth = tau_line*physical_fraction*D
J = Lambda(cell depths)*S
upward radiative rate = r*A*J
downward radiative rate = A*(1+J)
```

Require nonnegative populations, unit cell population, and strictly positive D.
The [Einstein and multilevel equations](https://lweb.cfa.harvard.edu/~avrett/nonltenotes.pdf), PDF pages 4–6 and 15–16, provide the statistical-equilibrium basis.
With a common fractional width, all-lower-state line-center depth is proportional to A*r/(energy_gap^3).
Normalizing to pair (1,0) gives line depths [tau,tau/81,tau/18] in the pair order above.
These reference columns do not imply that every lower state has population one simultaneously.

Use the same eight-cell logarithmic physical grid for all lines, mapped from base tau.
Construct Lambda independently with the existing analytic cell-integral E3 kernels.
Solve two independent population balances in each cell with SciPy nonlinear roots.
Parameterize adjacent p/g ratios by positive effective excitation gaps to keep trial populations noninverted.
This restricts the reference to noninverted solutions; reject an unresolved root rather than accepting an iteration limit.
Require normalized population-balance residual <=1e-10, unit-sum error <=1e-12, and positive opacities.

## Independent energy checks

Calculate collisional energy transfer from directed collision edges and volume weights.
Calculate net radiative exchange from directed Einstein edges and solved J.
Independently calculate escaped flux from E3 boundary kernels, not from population balance.
In h*nu0*A0 per atom, each line contributes:

```text
escaped power = energy_gap*A*r/tau_line * F_line
```

Here F_line has the existing occupation-width-normalized slab flux convention.
Require relative escaped-versus-collision and escaped-versus-net-radiative differences <=1e-7.
Retain all cell populations, line source/intensity/opacity, residuals, boundary powers, inputs, and output identities.
Use the fixed 128-point positive-frequency quadrature over [0,8].

## Controls and limits

Test the analytic boundary kernel against the independently verified grey escape expression for a uniform source and a specified grey slab.
Test collision-only three-level Boltzmann balance and the line-depth ratios from A, weight, and frequency factors.
Test thermal populations with prescribed Planck occupations give zero pairwise net rates.
The reference study establishes no spatial convergence or native agreement by itself.
A later native coupled solve needs methodologically independent comparison, spatial/angular/frequency refinement, and legacy compatibility before numerical admission.
Keep quantitative app radiation-loss admission closed.
