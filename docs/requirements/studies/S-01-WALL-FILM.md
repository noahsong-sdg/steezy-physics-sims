# Fixed-temperature wall flux with finite film storage

## Question and limits

Can the local crossing flux close a finite gas/film particle account through growth and depletion?
Use a closed, uniformly mixed neutral box with volume 0.01 m³ and wall area 0.1 m².
Use atom mass 7 atomic mass units. Set all mean velocities to zero.
Hold gas and wall temperatures externally fixed.
This is a component reference, not a separator geometry or a temperature-feedback calculation.

Use a common exchange probability alpha for capture and emission.
Sweep alpha; do not admit it as measured lithium data.
The remaining incident fraction reflects specularly and contributes no exchange.
Assume constant exchange area while film exists. Omit bound sites and film morphology.
At an empty film, limit emission to incident supply.
This immediate return is a mathematical diffuse-return boundary, not measured bare-steel desorption.

## Equations

Let sigma_g = sqrt(kB Tg / (2 pi m)).
The capture frequency is a = alpha A sigma_g / V.
The saturated return is E = alpha A psat(Tw) / sqrt(2 pi m kB Tw).
Use the existing NIST pressure fit at the wall only.
Do not apply the separate empirical evaporation factor 1.66.
Equal alpha values enforce the assumed equilibrium balance, not a measured material relation.

Normalize gas and film counts by Nstar = E/a.
Then G' = a (1 - G) while film exists, and M' = -G'.
For empty film, emitted count cannot exceed captured count plus stored material.
At equal temperature and sufficient total inventory, G = 1 gives p = psat(Tw).
For unequal temperatures, the flux-balance pressure differs by sqrt(Tg/Tw).
This is a prescribed local Maxwellian balance, not a universal thermal-transpiration law.

Solve the backward-Euler wet branch jointly with film availability.
If it requires negative film, solve the dry branch at G = total inventory and M = 0.
Do not clip an accepted negative film after the solve.
Use the tested local wall moments for incident and returned kinetic energy.
Record external gas-bath energy as gas internal-energy change plus net kinetic energy export.
Do not call net kinetic energy wall heat: film binding and wall energy storage are not solved here.

## Campaign and checks declared before execution

Use Tw = 500, 574, and 800 K; Tg/Tw = 0.5, 1, and 2.
Use initial G = 0.1, 1, and 100; initial M = 0 and 1.
Use alpha = 0.01 and 1; duration a t = 1 and 10.
Use 128, 512, and 2048 steps. This gives 648 rows.

Require nonnegative state, relative particle residual below 1e-12, and gas-bath balance residual below 1e-12.
Compare with the analytic wet exponential and exactly located depletion time.
Require finest and last-refinement inventory errors below 0.005, normalized by total inventory.
Require finest and last-refinement kinetic-account errors below 0.005, normalized by available inventory times 2kB max(Tg,Tw), or account magnitude.
Check the independent physical frequency and Nstar formulas to relative tolerance 1e-12.
Test saturation, dry supply, film growth, depletion, probability limits, and temperature-domain rejection.
Reject stale, duplicate, missing, and nonfinite campaign inputs.
Keep app integration, real wall coefficients, energy feedback, spatial validity, and measurements open.
