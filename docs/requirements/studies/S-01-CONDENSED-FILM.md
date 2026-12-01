# Finite substrate sites and a distinct condensed inventory

## Question and conditional model

Declare this protocol before the campaign.
Does continued deposition change collection after substrate sites fill, and can evaporation stop correctly when film disappears?
The finite-site reference deliberately excludes deposition beyond its capacity.
Add a distinct condensed inventory rather than treating full sites as a noncollecting physical wall.
This is a uniform, isothermal sensitivity reference, not an admitted lithium surface law.

Let G be gas inventory, B be substrate-bound inventory, M be condensed inventory, and C be accumulated collection.
Capacity K is positive. Bound coverage is theta=B/K, between zero and one.
Prescribe constant feed F, outlet frequency lambda, adsorption frequency a, bound desorption frequency d, and maximum film release e.
Use the following explicit branching assumption:

    A_bound = a G (1-B/K)
    A_film = a G B/K
    D_bound = d B
    B' = A_bound - D_bound
    M' = A_film - E
    G' = F - lambda G - a G + D_bound + E
    C' = lambda G

The branching fraction B/K is prescribed model structure, not a measured film area or universal growth law.
Sites remain accessible in this reference. No resolved layering or island geometry is claimed.
For M>0, set E=e. At M=0, set E=min(e,A_film).
This complementarity condition limits release by film supply while retaining nonnegative film inventory.
It is not a post-step repair of a negative inventory.
The account is G+B+M+C=initial total+F t.
No isotope, spatial, angular-momentum, thermal, binding-energy, or material coefficient claim follows.

## Endpoint method

Use backward Euler for all inventories and collection.
Eliminate the bound endpoint as in the finite-site reference:

    B_new = (B_old+dt a G_new)/(1+dt d+dt a G_new/K)

Let Q=M_old+dt a G_new B_new/K.
If Q>=dt e, use M_new=Q-dt e and E_new=e.
Otherwise use M_new=0 and E_new=Q/dt.
Solve the joint scalar account:

    (1+dt lambda)G_new+B_new+M_new = G_old+B_old+M_old+dt F

Bound and film endpoints are nondecreasing functions of gas inventory.
The joint account is strictly increasing, so bracket its unique nonnegative root.
Use relative endpoint residual at most 1e-15.
Reject invalid domains, nonfinite endpoints, and unconverged roots.
Require nonnegative gas/film/collection and 0<=B<=K at every accepted endpoint.

## Campaign and gates

Use tau=0.05, 0.5, and 5 s, with F=lambda=1/tau and duration=5 tau.
Start G=1, B=C=0. Independently use initial film M=0 and 1.
Sweep a tau over 1 and 100, d tau over 0 and 1, K over 0.01 and 1, and e tau over 0, 1, and 100.
Use 128, 512, and 2048 time steps. Retain all 432 rows.
All rates and capacities are mathematical sensitivity choices, not physical bounds.

Require joint balance error below 1e-10 relative to available inventory, six plus initial film.
Require finest independent and last time-refinement errors below 0.005 for every inventory in that normalization.
This resolves one-percent-of-available-inventory effects to better than half their size.
Use independent continuous Radau integration with explicit dry/wet event transitions.
Use relative tolerances 1e-10 and 1e-12, and absolute tolerance one hundredth of relative tolerance.
Require reference-tolerance differences below 1e-7 in the same inventory normalization.
Preserve failed gates and unchanged budgets.

Test full-site continued deposition, film depletion, empty-film release, zero release, no adsorption, and invalid inventory/rate domains.
Check the exact closed full-site film/gas equilibrium and finite site bounds.
Reject stale schemas, duplicate cases, and missing rows in the independent audit.
Retain event counts, source/input identities, raw outputs, and tests.
Keep app integration and physical admission open.
Derive surface momentum and energy accounts before adding this law to a thermal or rotating calculation.
