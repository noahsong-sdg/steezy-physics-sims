# Three-level reference solver follow-up

Date: 30 November 2026. Declared after the initial failures and before the revised solve.

The initial unrestricted root iteration fails six of sixteen cases.
Five terminate on nonrepresentable populations or nonpositive trial opacity; one returns a large residual and fails energy balance.
The initial summary and raw case outputs remain retained. The initial reference source is saved in that raw directory.
These results do not establish a physical defect in the level model or the existence of a noninverted solution for every case.

Replace the unrestricted root algorithm with one bounded least-squares solve of the same population equations.
Use log effective gaps between -10 and 5, three-point numerical derivatives, at most 1000 function evaluations, and ftol/xtol/gtol 1e-13.
This numerical box keeps trial positive gap factors and populations representable for the synthetic model.
It is an additional solver qualification boundary, not a physical proof that excluded populations are impossible.
Require the solution to remain at least 1e-4 from every log-gap bound.
A bound-active or unresolved case remains failed; do not clip it into acceptance or silently switch solvers.
Retain population residual <=1e-10 and both relative energy checks <=1e-7.
Use a fresh output directory and preserve failed initial cases.
Also implement and run the originally declared grey-boundary, Gaussian-boundary, detailed-balance, and line-depth controls.
The revised results remain a reference calculation, without native or spatial qualification.
