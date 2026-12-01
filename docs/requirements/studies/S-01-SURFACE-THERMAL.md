# Surface inventory with gas temperature evolution

## Scope

Extend the uniform finite-site and film reference with one gas temperature.
Keep the existing particle rates and momentum equation unchanged.
The rates do not depend on temperature. They remain synthetic sensitivity inputs.
This study cannot establish a lithium operating range or a device prediction.

Let C = 3 kB / 2 per atom, I = I0 G, and Krot = L²/(2 I).
Use initial, feed, and wall temperatures of 500 K.
Use the existing synthetic bound and film energies of 2 eV and 1 eV.
The stored energy is C G T + Krot - Es B - Ef M.

Feed and surface return have zero mean angular momentum.
Mixing transfers rotational energy into gas internal energy.
Drag transfers energy outside the gas. Do not add it to gas heat.
Surface capture uses the bulk mixed-volume energy per atom.
It does not represent a local half-range wall distribution.

## Equations

Let R = d B + Efilm, with supply-limited film return.
The gas temperature equation is:

`C G T' = C F (Tfeed - T) + C R (Twall - T) + Qmix + heater - H (T - Twall)`.

Here `Qmix = I0 Omega² (F + R) / 2`.
Surface energy export is:

`Qsurface = C T a G - C Twall R + Es B' + Ef M' + a Krot`.

Use the existing backward-Euler particle and momentum step.
Solve the thermal endpoint from its conservative internal-energy equation.
Keep the momentum step's numerical dissipation outside physical heating.
Do not correct temperature afterward to force energy conservation.
Do not cap temperature to conceal a result outside physical applicability.

## Declared campaign and gates

Use all 432 existing surface-ledger cases and heater factors zero and one.
Set H = C / 2 and heater = factor C 50 K/s.
Retain 128, 512, and 2048 time steps over five residence times.

Before app integration, require:

- Relative atom, momentum, and total-energy residuals below 1e-10.
- Positive finite gas temperature in every accepted step.
- Finest temperature and last refinement differences below 1 percent.
- Energy-flow errors below 0.005 after normalization by the larger of available inventory times 1 eV or reference magnitude.
- Independent reference tolerance variation below 1e-6 for relative temperature and 1e-7 for normalized energy flows.
- Finest numerical dissipation below 1 percent of drive energy.
- Exact particle and momentum agreement with the preceding reference.

Compare with independent continuous-time integration of total stored energy along the event-driven population solution.
Check closed heating, equilibrium, cold feed, surface return, invalid inputs, and uncapped high temperature separately.
Passing these gates verifies the conditional equations. It does not validate material laws.
