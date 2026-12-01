# Finite substrate-site inventory reference

## Question and model boundary

Declare this protocol before running the campaign.
Can filling a finite set of substrate sites change finite-time collection relative to unlimited surface storage?
The linear surface reference has no capacity and accepts atoms at the same rate regardless of coverage.
The surface-data review motivates coverage-dependent behavior but supplies no complete separator coefficient set.
This is a separate uniform, isothermal numerical reference. It is not an admitted lithium adsorption law.

Let G be gas inventory, S be substrate-bound inventory, K be positive site capacity, and C be accumulated collection.
Let F be constant feed and lambda be outlet frequency.
Adsorption and desorption frequencies a and d are prescribed nonnegative sensitivity inputs.
Define coverage theta=S/K. Require 0<=theta<=1.

    A = a G (1-S/K)
    D = d S
    dG/dt = F - lambda G - A + D
    dS/dt = A - D
    dC/dt = lambda G
    G + S + C = G0 + S0 + F t

This assumes equivalent independent sites and a single mixed gas inventory.
The adsorption law vanishes when all sites are occupied.
It excludes multilayer deposition, condensed films, surface chemistry, isotope selectivity, and spatial transport.
Therefore filled sites do not mean that a physical wall stops collecting lithium.
No temperature, binding energy, latent heat, or angular momentum is evolved.

## Endpoint method and invariants

Use backward Euler for gas, sites, and collection at the same endpoint.
Eliminate the site endpoint:

    S_new = (S_old + dt a G_new)/(1 + dt d + dt a G_new/K)
    (1 + dt lambda) G_new + S_new = G_old + S_old + dt F

The left side is monotone in nonnegative gas inventory for admitted old coverage.
Bracket gas between zero and (G_old+S_old+dt F)/(1+dt lambda).
Use bisection with relative joint-inventory residual at most 1e-14.
Reject an unconverged endpoint. Do not clip inventories or coverage after solving.
Handle the exact empty, unfed system as zero inventory.
Reject nonfinite inputs, negative rates/inventories, nonpositive capacity/time step, and initial S>K.

## Campaign and gates

Start with G=1, S=C=0. Use F=lambda=1/tau and duration=5 tau.
Use tau=0.05, 0.5, and 5 s.
Sweep a tau over 0, 1, and 100; d tau over 0 and 1; K over 0.01, 1, and 100 reference inventories.
Use 128, 512, and 2048 time steps. Retain all 162 rows.
These rate and capacity values are mathematical regimes, not physical parameter bounds.

Require joint atom balance relative to six available inventories below 1e-10.
Require nonnegative inventories and 0<=S<=K at every accepted endpoint.
Compare G, S, and C against independent continuous Radau integration.
Use reference tolerances 1e-10 and 1e-12, with absolute tolerance one hundredth of relative tolerance.
Require reference differences below 1e-7 when normalized by six available inventories.
Require finest independent and last time-refinement differences below 0.005 in that normalization.
This resolves one-percent-of-available-inventory storage effects to better than half their size.
It is a numerical budget, not a device accuracy claim.
Require decreasing independent error under refinement, with 1e-12 roundoff allowance.

Test no adsorption, full irreversible sites, reversible closed equilibrium, the large-capacity linear limit, and empty inventory.
Check rejection of above-capacity initial states and invalid coefficients.
Reject stale campaign schemas, duplicates, and missing rows in the independent audit.
Preserve all failed evidence and unchanged numerical budgets.
Do not connect this reference to live app predictions.
