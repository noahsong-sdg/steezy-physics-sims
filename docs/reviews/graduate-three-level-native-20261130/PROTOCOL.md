# Coupled native three-level comparison

Declared before implementation or calculations, 30 November 2026.

Implement a separate Rust solver for the same synthetic equations, line depths,
noninverted population parameterization, and eight-cell grid as the independent
three-level reference. The existing angular sweep supplies each line field.
Use a finite-difference Newton solve, central differences of 1e-4 in log-gap
coordinates, partial-pivot linear elimination, and residual-squared line search
with step factors 1,1/2,...,1/1024. Reject trials outside [-10,5]. Stop unresolved
rather than clipping or silently switching methods. Allow at most 60 Newton
iterations per depth. Iterate to maximum normalized residual <=1e-12.

Use the same fixed doubling-depth path with inserted requested depths, initialized
from the collision plus spontaneous-decay thin equilibrium. Warm-start only from
the preceding accepted native state, never from reference populations. Stop each
path at its first failure and retain every attempted depth.

Start with 64 angles and 128 frequency points, qualified for fixed-population
transfer by the higher-order study. Run theta=1,5 and q=0.001,0.1 at all path
nodes. For each accepted step require maximum balance residual <=1e-10,
normalization error <=1e-12, positive populations/opacities, bound distance >1e-4,
and both escaped/collisional and escaped/net-radiative energy differences <=1e-7.
At the sixteen requested depths compare every cell population to the retained
analytic-kernel reference with absolute error <=1e-6 and escaped total power with
relative error <=1e-5. These comparison budgets test independent discrete-method
agreement, not physical accuracy or spatial resolution.

Retain failed outputs, input/output/source/reference hashes, per-call elapsed
time and peak resident memory, and a verified manifest. Test thin equilibrium,
normalization/noninversion, a low-depth solve, and invalid inputs. Keep the
existing two-level program unchanged. This initial comparison does not establish
multilevel spatial or coupled quadrature convergence. Those checks, physical
validation, and app admission remain open even if all initial cases pass.
