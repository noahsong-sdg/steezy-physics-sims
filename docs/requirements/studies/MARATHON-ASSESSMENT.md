# Independent Marathon study assessment

This task assesses understanding of the declared scenarios, not knowledge of proprietary hardware.
Write an initial answer before running calculations or opening the answer criteria.
Retain the initial answer, calculations, revised interpretation, and reviewer feedback.
No completed learner submission or named reviewer is recorded by this document.

## Separator task

Use the no-wall 5 s residence scenario from Tutorial 4.
The reference stationary ion demand at f=0.01 and tau_i=1 s is 0.4574583023062287 W.
The reference resistive power at sigma=1 S/m is 0.000121491210642584 W.
Keep current, neutral inventory, and the prescribed neutral trajectory fixed.
Use f=0.015, tau_i=0.2 s, sigma=0.75 S/m, and nu_in=15000/s.

1. Derive required ion births from charge conservation.
2. Predict the direction of each power change before calculating its value.
3. Calculate replacement demand and resistive supply. Test their necessary inequality.
4. Give a transformed charge/loss/collision parameter set with the same stationary power diagnostics.
5. Explain why these calculations do not establish a coupled separator solution.
6. Choose one measurement that distinguishes the transformed sets. Explain its observation procedure.
7. Explain how a changing neutral inventory alters the integrated account.

## Target task

Use both backing studies and the declared channel dimensions and coolant properties.

1. Derive the Reynolds number from mass continuity and its definition.
2. Diagnose the 0.05 kg/s exclusion without changing the guard or assigning a zero temperature.
3. Compare the retained joint peak ranges and their numerical intervals.
4. Explain whether these ranges permit a robust material ranking under the stated input assumptions.
5. Explain why the earlier nuclear increment bound does not automatically apply after changing thermal coefficients.
6. Propose an observation that constrains contact resistance independently of backing conductivity.
7. State which film, boiling, structural, or activation claim remains unsupported.

## New stationary-case task

Use R=0.12 m, L=0.8 m, and n0=10/(kB 500) per cubic metre.
For this unseen exercise only, assume Te=0.6 eV, mass=7 u, and k=4e-18 m³/s.
Use I=0.9 A, sigma=0.75 S/m, and inner radius=0.3 R.
Do not classify the supplied rate as a measurement or a fitted operating point.

1. Derive the end/core density ratio required by stationary particle balance. Test the declared depleted-edge domain.
2. Derive the electron-channel charge ceiling and calculate its percentage.
3. Explain why a reduced charge ceiling does not permit direct reuse of the old neutral product curve.
4. Derive the three-term electrical/mechanical power account. Identify the missing collision and heat-partition evidence.
5. Explain what a missing root within a declared temperature interval establishes, and what it does not establish.
6. Propose a separate end-flux measurement and a genuinely reserved operating condition before fitting.

## New target-bound task

Use a passive linear thermal system with positive heat capacities.
For this unseen exercise, assume maximum added power divided by cell heat capacity is 0.8 K/s.
The source runs at unit scale for 12 s and then stops.
The maximum primary copper peak is 440 K; the minimum primary steel peak is 451 K.
Each retained primary numerical difference is 0.2 K.

1. Derive a uniform upper comparison for the added temperature.
2. Calculate the numerically expanded copper upper and steel lower values. Test whether they remain separate.
3. Explain why these numerical differences are not proved continuum-error bars.
4. Explain why this comparison cannot establish delayed heat, component survival, or a physical uncertainty distribution.
5. An original reaction total and its final-state production sum differ by 0.26%. Independent integration agrees to 1e-8 relative. Explain what has and has not been diagnosed.
6. The old and current steel definitions match, but beam area and geometry differ. State what must be checked before inventory transfer.

## Written design review

Write one page with the proposed operating question, assumptions, relevant evidence, and conclusion.
Identify one favorable result that does not support the decision it first appears to support.
Identify one failed comparison and explain its physical and numerical interpretations separately.
Give a falsifiable prediction and the observation needed to test it.

<details>
<summary>Open answer and reviewer criteria after completing the task</summary>

For the separator, scale demand with g/tau_i and supply with 1/sigma at fixed current.
The demand is about 3.448 W and supply is about 0.000161988 W.
This violates the necessary stationary electron-channel inequality under the stated assumptions.
Scaling g by a positive factor while dividing nu_in by that factor and multiplying tau_i preserves both diagnostics.
The transformed parameters need not describe an actual realizable discharge.
For changing inventory, include the endpoint difference as well as integrated ion losses.

For the target, derive Re=4 mdot/(pi D mu).
Do not replace excluded transitional flow with an unqualified extrapolation.
Use each case's last full-history numerical difference when comparing ranges.
Separate an assumed sensitivity envelope from measured probability or component survival.
The changed thermal operator requires a new response or a separately justified comparison bound.
It does not permit direct reuse of the old coarse response.

For the target-bound task, the increment bound is 0.8 times 12 = 9.6 K.
The expanded copper upper value is 449.8 K; the steel lower value is 450.8 K.
These assumed ranges remain separate by 1 K.
This conclusion applies to the declared model and input range, not actual target survival.
The independent integration check supports a source-data conflict, not a corrected nuclear evaluation.
Matching composition alone does not establish matching spectra or inventories.

For the new stationary case, the required edge ratio is about 0.806.
The optimistic charge ceiling is about 5.98768e-7, or 0.0000598768%.
These are conditional exercise values, not new device results.
Check your derivation and units before comparing rounded numbers.
The mechanical account must include neutral work and ion-neutral slip heat as well as resistive power.
Do not assign slip heat to electrons without a justified partition.

Mark each rubric criterion as met, not met, or not assessed.
Require derivation, regime judgment, numerical judgment, unseen prediction, evidence judgment, and engineering judgment separately.
A high numerical total cannot compensate for an incorrect conservation law or unsupported physical claim.
Record reviewer name, date, exact evidence revision, objections, and requested corrections.
A model-generated answer key is not learner evidence or independent human review.

</details>

## Current-target inventory and energy task

Read the [current-target study](../../reviews/graduate-current-inventory-20261130/README.md).
Complete these tasks before opening the Tutorial 7 assessment answer.

1. Derive initial atom counts from cylindrical region boundaries and material number densities. Check all volume and density units.
2. Explain why tritium outside the beam footprint emits decay energy but does not undergo direct beam fusion.
3. Derive the conversion from energy per sampled photon to physical deposited watts. Show where source normalization enters.
4. Close a photon-energy account with 359.6 nW emitted, 316.7 nW absorbed by the assembly, and 42.8 nW escaped.
5. The target absorbs 19.7 nW of that assembly total. Explain why adding both deposition values would double-count energy.
6. Interpret a conditional unsupported-path bound of 8.81e-10 against a 1e-9 criterion. State which uncertainties the bound excludes.
7. Explain why a 1.24e-5 K conditional temperature increment does not establish a universal hot-spot bound or component survival.
8. Propose a shutdown-dose benchmark observable and a reserved comparison before changing any nuclear-data selection.
9. Explain why a 15-second scenario cannot establish an inventory after months of operation.

Require a separate judgment on conservation, source identity, path coverage, uncertainty, deposition, and physical validation.
Record the evidence revision and reviewer objections. Keep actual learner performance separate from the model-generated answer key.
