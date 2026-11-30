# Reversible surface inventory reference

## Question and scope

Declare this protocol before the campaign.
Can temporary surface storage change delivered inventory while all atoms remain accounted for?
Use a separate uniform, isothermal reference with gas inventory G and surface inventory S.
This reference tests accounting and sensitivity. It does not represent an admitted lithium surface law.

The existing radial references reflect particles at the wall.
The thermal reference exchanges wall heat without exchanging particles.
Do not insert an unmeasured surface rate into those models as a default.
First verify a finite surface inventory and distinguish storage from permanent disappearance.

## Equations and prescribed inputs

Let F be constant feed, lambda be outlet frequency, a be adsorption frequency, and d be desorption frequency.
Adsorption means transfer from gas to surface. Desorption means transfer from surface to gas.
All frequencies have units s^-1. Inventories use the existing reference-inventory normalization.

    dG/dt = F - (lambda+a)G + d S
    dS/dt = a G - d S
    dC/dt = lambda G
    G + S + C = G0 + S0 + F t

C is accumulated outlet collection. There is one outlet and no separation mechanism.
The initial state is G0=1, S0=0, C0=0.
Set lambda=F=1/tau and duration=5 tau.
Use tau=0.05, 0.5, and 5 s.
Independently sweep a tau and d tau over 0, 0.01, 1, and 100.
These values span mathematical rate regimes. They are not measured ranges or probability bounds.
The two frequencies are independent sensitivity inputs, not an equilibrium fit.

For d>0, stationary gas inventory is F/lambda and stationary surface inventory is aF/(d lambda).
The time needed to reach that state can exceed the campaign duration.
For d=0 and a>0, the surface accumulates atoms without a stationary total inventory.
Its limiting gas inventory is F/(lambda+a).
Do not report stationary gas flow as evidence that finite-time wall storage is negligible.

The reference assumes no surface capacity, no isotope selectivity, and no coverage-dependent rates.
It solves no rotation, temperature, latent heat, binding energy, boundary layer, or surface chemistry.
It cannot predict purity or actual condensation. Equal transfer coefficients do not establish isotope-independent physical behavior.
Keep thermal and spatial coupling open.

## Method and acceptance budgets

Use backward Euler with 128, 512, and 2048 time steps.
Solve the two-inventory system together. Use positive expressions for its determinant.
Accumulate collection with the same endpoint gas inventory.
Reject nonfinite or negative inputs and outputs. Do not clip inventory.

Require species-account residual below 1e-10 relative to available inventory.
Compare G, S, and C with an independent augmented matrix-exponential solution.
Normalize absolute differences by available inventory, which is six in this campaign.
Require the finest independent error and the last refinement difference below 0.005 for each output.
This numerical budget resolves a one-percent-of-available-inventory storage effect to better than half its size.
It is not a hardware accuracy requirement.
Require each refinement to reduce independent error, with a 1e-12 allowance near roundoff.

Test no-wall behavior, irreversible storage, reversible closed equilibrium, empty surface, and invalid inputs.
Retain all campaign rows, tests, audit results, source identities, and failed evidence.
Keep app integration and physical admission open regardless of numerical agreement.
