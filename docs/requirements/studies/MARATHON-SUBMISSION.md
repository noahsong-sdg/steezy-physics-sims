# Marathon study submission and review form

**State:** Blank form. No learner performance or human review is established.

Complete the [assessment](MARATHON-ASSESSMENT.md) before opening its answer criteria.
Retain the first answer and any corrected answer separately.

## Learner record

- Name and date:
- Exact study/source revision:
- Initial predictions, recorded before calculation:
- Governing balances and units:
- Approximation and physical-regime assessment:
- Unseen-case calculation and reproduction command:
- Numerical error, assumed-input sensitivity, and model discrepancy:
- Diagnosis of one retained failure:
- Design conclusion and excluded claims:
- Falsifiable prediction and observation procedure:
- Revisions after checking evidence, with reasons:

## Independent reviewer record

- Name, expertise, and date:
- Relationship to the work and independence limits:
- Exact evidence and source revision checked:
- Derivation: met / not met / not assessed; evidence:
- Physical regime: met / not met / not assessed; evidence:
- Numerical judgment: met / not met / not assessed; evidence:
- Experimental comparison: met / not met / not assessed; evidence:
- Uncertainty and identifiability: met / not met / not assessed; evidence:
- Engineering claims: met / not met / not assessed; evidence:
- Required corrections and unresolved objections:
- Final bounded acceptance decision:

A model-generated response does not complete either record.

## Additional unseen investigations

### Initial predictions

Before calculating, predict each result. Give the physical reason and expected direction.

1. Reduce ion fraction at fixed neutral torque. Predict the changes in replacement power and slip heat.
2. Increase current at fixed residence time. Predict how purity, recovery, and product rate can differ.
3. Reduce film heat capacity tenfold. Predict the change in a passive nuclear-heating bound.
4. Compare local enrichment with a collected product. State which additional measurements you need.

Learner predictions: **Not submitted.**

### Unseen separator calculation

For this exercise only, use A=2000 W, B=0.02 W, Q=0.4 W, and Pn=3 W.
The ion-to-neutral ratio is g=f/(1-f).
Use Pe=A g, Ps=B/g, and the declared conditional account from Tutorial 4.

1. Derive the external electron deficit, unused supply, and total input.
2. Calculate total input at g=0.001 and g=0.01.
3. Derive the minimum over positive g, including the resistive floor.
4. Calculate the minimizing fraction f and minimum power.
5. Explain why the minimum does not establish an operating point.
6. Choose observations that separately constrain charge inventory and momentum transfer.
7. State how wall capture and an unknown bath load can change product and facility power.

Calculations, code revision, commands, and retained output: **Not submitted.**

### Unseen target and evidence calculation

Use a passive linear system with fixed source and positive heat capacities.
The original prompt increment bound is 14 K at film capacity 2000000 J/(m³ K).
Reduce only film capacity to 200000 J/(m³ K).
Assume primary copper and steel peak temperatures of 440 and 480 K, with numerical differences of 0.1 K each.
These values describe an exercise, not a new material experiment.

1. Derive a conservative new bound without assuming which source bin controls the maximum.
2. Calculate whether the expanded copper upper and steel lower values remain separate.
3. Explain why a loose bound cannot establish that nuclear heating actually reverses the ranking.
4. Explain why unchanged source column and thickness do not establish measured heat capacity.
5. Name the evidence needed for delayed heat, coolant phase limits, and structural failure.

For a separate experiment, gamma25 lies in [1.8,2.2] and gamma26 lies in [4.5,5.5].
These are supplied intervals with unknown confidence and covariance.

6. Test gamma26=gamma25 squared using interval arithmetic.
7. Explain what interval overlap establishes and what it leaves unresolved.
8. Design a reserved-data test before inspecting the reserved observations.

Calculations and interpretation: **Not submitted.**

### Matched-operator response investigation

A fixed linear model gives a primary maximum of 410 K and an added-response maximum of 0.002 K.
A second backing has a primary maximum of 470 K and an added-response maximum of 0.003 K.
These are exercise values. Each response uses its own matching primary thermal operator.

1. Derive combined maximum brackets without assuming matching maximum locations.
2. State the additional initial and boundary conditions that make superposition valid.
3. Explain why a response from another film capacity cannot supply this bracket.
4. Decide whether these conditional brackets overlap.
5. Explain why separated brackets do not validate source sampling, material properties, or delayed heating.
6. Design separate source-resolution and thermal-resolution checks. Keep their acceptance limits distinct.

Derivation, proposed checks, and interpretation: **Not submitted.**

### Current-spectrum and shutdown-heat investigation

Use the current geometry and source record for the selected backing.

1. Derive group-flux normalization from sampled track length, source rate, and cylindrical volume.
2. Explain why a beam-only tally misses activation in a larger target.
3. Derive physical probability, sampling probability, and particle weight for angular intervals.
4. Check weighted source normalization and the first two direction-cosine moments.
5. Explain why a compatible reaction comparison with large errors can fail a precision requirement.
6. Identify which current regions and reactions require more sampling. Give an absolute energy-significance test.

Derive the continuous-energy track-response estimate in Tutorial 7.
Explain why a flat group average can bias capture near a resonance.
Compare direct and response scores, local precision, seed checks, and source controls as separate tests.
Explain why shared evaluated data cannot provide an independent physical validation.
Explain why depth mapping differs from thermal-mesh convergence.
Use the retained first-stage failures and selected extensions in your interpretation.
Integrate regional reaction density over volume and check the resulting units.
Convert two million events/s to watts per deposited MeV under a unit-yield, saturated-activity assumption.
Explain why this coefficient is neither actual target decay power nor a physical upper bound.

For a separate exercise, set initial product inventory to zero and production to 100 atoms/s.
Use decay constant 0.1/s, irradiation time 10 s, and shutdown time 5 s.
Assume mean deposited decay energy of 1 MeV per decay for this exercise only.

7. Calculate inventory at shutdown and five seconds later.
8. Calculate activity and deposited power at the later time.
9. Explain why the result does not establish actual deposited energy, complete chain coverage, or target temperature.
10. State how initial tritium activity and delayed daughter production change the required inventory account.

Derivation, retained source identities, calculations, and interpretation: **Not submitted.**

### One-page decision and oral defense

State one engineering question, the applicable operating range, and a falsifiable conclusion.
Separate verified numerical facts, physical assumptions, measurement evidence, and inference.
Identify the uncertainty that can change the decision. Give the next discriminating measurement.
Include one failed result and one favorable result that does not establish physical success.

Decision memo and revised interpretation: **Not submitted.**
Reviewer name, date, independent reproduction, and oral questions: **Not recorded.**

<details>
<summary>Open answer and reviewer criteria after submitting initial work</summary>

Both specified ratios give 25 W total input.
In the electron-dominated branch, g=sqrt(B/A)=0.00316227766.
The resistive floor gives g=max(sqrt(B/A),Q/A); here the first term controls.
Thus f is about 0.00315231 and minimum input is about 15.6491 W.
The assumptions do not establish conductivity, collision validity, stable charge, or a real external supply.

The changed capacity permits a conservative 140 K prompt increment bound.
The copper upper value is 580.1 K; the steel lower value is 479.9 K.
The ranges overlap. This comparison cannot rank the actual materials or prove a reversal.
The numerical differences remain resolution diagnostics, not rigorous continuum-error bars.

Squaring the first isotope interval gives [3.24,4.84].
Its overlap with [4.5,5.5] is [4.5,4.84].
This is conditional consistency, not a significance level, complete validation, or a held-out result.

For the matched-operator exercise, the brackets are [410,410.002] K and [470,470.003] K.
They do not overlap under the declared linear model and positive added source.
The homogeneous added boundary conditions and zero added initial state must match the primary problem.
Changed capacity changes the operator; unchanged primary peaks do not justify response transfer.
Separate thermal and source tests cannot establish unmeasured material properties or complete delayed heating.

For the single-product exercise, N at shutdown is about 632.121 atoms.
Five seconds later it is about 383.400 atoms, with activity 38.3400 Bq.
The stated deposited energy gives power about 6.143e-12 W.
The conversion uses 1 MeV=1.602176634e-13 J.
An emitted endpoint energy cannot replace the mean deposited energy without another physical account.

Score each category from 0 to 3:

| Category | Evidence required for score 3 |
| --- | --- |
| Derivation | Correct units, boundaries, conservation equations, and overlap terms. |
| Reproduction | Committed inputs, executable commands, retained outputs, and independent checks. |
| Interpretation | Physical applicability, numerical error, uncertainty, and failed alternatives remain separate. |
| Investigation | A discriminating observation, reserved condition, and falsifiable decision are defined before testing. |

Require at least 2 in every category. Record reasons rather than only a total score.
This is a proposed assessment rule, not evidence that a learner passed.
An automated calculation or assistant-authored sample cannot replace the learner submission and independent human defense.

</details>
