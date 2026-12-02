# Separator control-volume study

Declare on 1 December 2026 before execution.
Reuse the conservative neutral solver and stationary electron inputs from the retained completion study.
Do not change those sources or fit new coefficients.
Retain current multipliers 1 and 4, residence times 0.5 and 5 s, and charge fractions 1e-6, 1e-4, and 0.01.
Use joint levels (32,2048), (64,4096), and (128,8192).

These pairs specify radial cells and time steps over five residence times.

Extend the account to include feed energy, bath heat, energy storage, outlet energy, neutral drag, and numerical dissipation.
Use average powers over the complete startup interval.
Require the complete energy and angular-momentum residuals below 1e-9 relative.
Retain the earlier purity, recovery, and throughput refinement criteria.
Report light-isotope mass rate separately from total product mass rate.

Report supplied energy per kilogram of light isotope, with startup inventory included explicitly.
The old recovery divides collected light atoms by initial plus supplied light atoms.
It is not stationary feed recovery.
Report the feed-only ratio separately without presenting it as a stationary efficiency.

Separate electrical drive voltage from independent electron heating.
The mean drive voltage is (neutral work + slip heat + resistive heat)/current.
Independent electron heating does not become an inferred electrode voltage.
Preserve the fixed charge, collision, bath, and no-capture assumptions.
Report slip relative to thermal speed and light speed.

A conserved account cannot establish a discharge or validate its collision law.
Do not admit these results to the app solver.

## Declared follow-up regime test

Declare this analytic test after the initial account run and before its regime analysis.
Keep the existing electron temperature, conductivity, collision frequency, and complete torque transfer.
Let g=f/(1-f), A=Pe/g, and S=(slip/thermal speed)g.
The small-slip screen requires g at least S.
Resistive-only electron supply requires g at most Q/A.

Report whether these necessary intervals overlap.
If they do not overlap, report max(0,A S-Q) as the minimum separate electron supply within the small-slip screen.
This bound rejects the restricted resistive-only model, not the device or all discharge mechanisms.
It neither fits new coefficients nor establishes sufficiency of an externally heated configuration.
