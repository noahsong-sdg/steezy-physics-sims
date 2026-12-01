# S-01: Current-driven product study

## Question

Can higher current remove the retained ion birth-energy deficit without losing delivered product or numerical resolution?
This study changes current and torque together.
It does not solve an electron discharge or establish an operating point.

## Fixed assumptions and drive mapping

Reuse the retained neutral finite-volume solver, wall-capture law, and implicit angular-momentum step.
Keep radius 0.12 m, length 0.8 m, temperature 500 K, and reference pressure 10 Pa.
Keep the prescribed feed, transport coefficients, distributed extraction, and initial isotope fraction.
These are synthetic scenario inputs, not measured Marathon inputs.

For radial current magnitude I, use C = B (ro squared - ri squared)/2.
Set B = 0.5 T and ri/ro = 0.3, as in the retained drive account.
The motor torque magnitude is C I.
Scale the normalized torque by I/I0 before every transport run.
The outward-positive current convention of the annular reference gives a negative current for positive motor torque.
Report the motor current magnitude here. Do not mix the two conventions.

For fixed scalar conductivity sigma = 1 S/m, resistance is log(ro/ri)/(2 pi L sigma).
Resistive power Q = I squared R.
Use g = 0.01/0.99 and nu_in = 1e4 per second for the existing prescribed ion-slip account.
Use ion lifetime 1 s for the integrated birth test.
Birth energy equals the integrated replacement demand plus the change in prescribed stored ion inventory.
Also report the necessary lifetime for birth energy not to exceed Q.
This algebraic condition does not establish positive instantaneous production or sufficient electron heating.

The candidate input account is neutral mechanical power plus slip dissipation plus Q.
For constant current, divide that account by I to obtain an equivalent average bulk voltage.
It omits electrode falls, source efficiency, and magnetic-system power.
It is not an independently solved or measured terminal voltage.

## Declared campaign

Use current multipliers 0.5, 1, 4, 16, and 64.
Use neutral residence times 0.5 and 5 s.
Use wall strengths 0 and 1. Omit the strongest retained capture case because its transport warning is already known.
Each physical case runs for five residence times.
Use grids (32,2048), (64,2048), (128,512), (128,1024), and (128,2048), where each pair means cells and time steps.
There are 20 physical cases and 100 numerical runs.
Large currents are stress tests. They are not proposed device settings.

Require species, angular-momentum, and energy residuals below 1e-10.
Require numerical rotational-energy loss below 1% of drive work.
Compare the finest result with the preceding spatial and time resolutions.
Require less than 1% relative difference in purity, recovery, mass throughput, rotation, neutral drive, slip, and birth demand.
Use a 1e-12 W absolute allowance for birth demand near zero.
Keep failures. Do not increase a tolerance after a run.

Rebuild the unchanged original loss campaign and require byte-identical output before using the shared solver extension.
Test zero, reversed, invalid, and unit-multiplier controls.
Independently reconstruct current, torque, resistance, integrated births, and the input account in Python.
Reject stale schema, missing or duplicate cases, nonfinite values, and undeclared grids.
Record source, executable, output, and protocol hashes.

## Interpretation and next gate

Keep numerical convergence separate from necessary energy tests and physical applicability.
Report the retained 500 K phase limit and fixed-temperature heat-bath assumption.
Report peak centrifugal concentration across one radial cell as a resolution diagnostic, not a physical acceptance threshold.
Do not select high-current product results that fail convergence.
No probability distribution or commercial product threshold is supplied.
Do not label a sensitivity range a confidence interval.

The next physical gate requires electron energy, charge production, wall loss, and current closure in the same inventory model.
Use this study to decide whether that extension can change a delivered-product conclusion.
Do not connect these results to live app calculations before the corresponding numerical and physical gates pass.
