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
The changed thermal operator requires a new nuclear response calculation before transferring its bound.

Mark each rubric criterion as met, not met, or not assessed.
Require derivation, regime judgment, numerical judgment, unseen prediction, evidence judgment, and engineering judgment separately.
A high numerical total cannot compensate for an incorrect conservation law or unsupported physical claim.
Record reviewer name, date, exact evidence revision, objections, and requested corrections.
A model-generated answer key is not learner evidence or independent human review.

</details>
