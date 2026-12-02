# Separator startup control-volume study

Date: 1 December 2026. Status: numerical account passes; physical discharge acceptance remains open.

## Problem and execution path

The earlier completion study kept neutral boundary terms separate from its input-power summary.
Its recovery denominator also included the initial vessel inventory.
Readers could mistake the summary for a stationary process or infer voltage from unrelated heating ports.
The new runner calls the unchanged conservative `coupled::step` solver.
It records its boundary transfers, storage, and numerical dissipation over the same interval as collected product.

The independent auditor reconstructs complete energy, angular momentum, voltage, mass purity, and startup recovery.
It does not implement another neutral or electron solver.
This extends the account without another transport implementation or changes to retained results.

The [prospective protocol](../../requirements/studies/S-01-END-TO-END.md) fixes twelve input cases and three joint numerical levels.
All 36 rows complete. All twelve final product comparisons pass their inherited criteria.
All rows reproduce the earlier purity, recovery, product rate, and total input within the declared reconstruction tolerance.
The largest complete-energy residual is 8.42e-15 relative; angular momentum remains below 8.47e-14 relative.
The largest final specific-energy change is 0.02034%, reported as a resolution diagnostic.

Joint refinement does not isolate spatial and time errors or prove a continuum error bound.

## Same-trajectory product and power

For residence 5 s, startup duration 25 s, and charge fraction 0.0001:

| Current multiplier | Purity, atom % | Inventory recovery, % | Product, µg/s | Light isotope, µg/s | Input, W | Drive voltage, V | Energy, GJ/kg light |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 7.75596 | 36.5229 | 51.6940 | 3.47510 | 51.8585 | 77.7615 | 14.9229 |
| 4 | 9.70609 | 10.8828 | 12.2738 | 1.03548 | 75.6449 | 283.501 | 73.0529 |

The light isotope remains inside the mixed product. These are not specified-purity production efficiencies.
Specific energy includes the declared separate electron supply, but excludes unresolved auxiliaries and plant systems.
Drive voltage includes neutral work, slip dissipation, and resistive heating divided by current.
It excludes the independent electron-heating port and is not a measured electrode voltage.
Electrode falls and generalized current transport remain unresolved.

At multiplier 1, neutral drive work is 0.510643 W.
Feed brings 0.108573 W. The imposed bath removes 0.0232099 W.
The average stored-energy change is 0.00472154 W; neutral outlet energy is 0.131559 W.
Neutral drag exports 0.459710 W, with 0.00001605 W of numerical dissipation.
These quantities close the neutral account before adding the distinct slip and electron channels.

Adding drag export again to drive input would count the same energy twice.
The tutorial derives the complete account and requires a prediction before revealing the explanation.

## Startup recovery is not stationary feed recovery

The interval supplies five initial inventories of feed.
Inventory recovery divides collected light atoms by six initial light inventories.
The feed-only collected-light ratio divides them by five, so it is 6/5 times inventory recovery.
Those ratios are 43.8275% and 13.0593% for the table rows.
They still include light atoms from the initial gas in their numerator.

Neither ratio establishes stationary feed recovery or identifies atom provenance.
A stationary collection claim requires a suitable collection window and bounded inventory transients.

## Physical limits and decision

The two table rows have slip speeds 1.85 and 7.41 times the neutral thermal speed.
Across the twelve finest cases, only four satisfy the small-slip screen.
Passing that screen is necessary for this diagnostic, not sufficient evidence for the collision law.
No case becomes an admitted physical operating point.
Conductivity, collision frequency, charge fraction, complete torque transfer, and the isothermal bath remain prescribed.

The retained ground-state charge model omits excitation, radiation, surface ion energy, and complete electron/charge transport.
No radial capture means the product account does not predict wall-deposition survival.
The electron inputs use a mass-7 reference rather than a resolved mixed-isotope sheath.

The justified conclusion is conditional: greater drive can improve purity while worsening recovery, throughput, and specific energy together.
The next useful calculation must test a compatible discharge regime and its wall/charge/energy boundaries.
Changing only ion fraction while retaining an unrelated product trajectory would not close that gap.
A matched public experiment and an independent learner assessment remain separate requirements.

## Necessary regime compatibility

The declared analytic follow-up uses g=f/(1-f), Pe=A g, and slip/thermal speed=S/g.
The generous small-slip screen requires g at least S; resistive-only electron supply requires g at most Q/A.
These necessary intervals do not overlap at either current or either residence time.
At multiplier 1, the corresponding fractions are at least 1.85117e-4 and at most 2.42486e-10.
At multiplier 4, they are at least 7.40058e-4 and at most 3.87978e-9.

The retained resistive-only channel model cannot support both requirements with its declared coefficients.

The minimum separate electron supply within that screen is max(0,A S-Q).
It is about 92.765 W and 371.059 W for the two current levels.
These bounds exclude credited slip-energy recovery and retain the prescribed channel partition.
They are necessary demands, not complete externally heated operating points.
A different heating mechanism, collision law, density profile, or conductivity requires a new compatible trajectory and account.

The rejection applies to this restricted model, not Marathon hardware.

## Reproduction and evidence

Compile `scientific/continuous-extraction/end_to_end.rs` with native `rustc --edition=2021 -O`.
Run the executable with `0.5558245647852544 8.620006624224985` and retain its output in a new directory.
Run `audit_end_to_end.py` against that CSV and a fresh audit path.
Set `PYTHONPATH=scientific/electron-applicability` and use the existing native scientific Python environment.
The auditor checks the retained stationary source identities and compares the earlier product calculation.

The portable regression CSV is `tests/fixtures/separator-startup/accounts.csv`.
The campaign and audit remain in `output/graduate-end-to-end-20261201`.
The original audit attempt failed because Python tuples were compared directly with JSON arrays.
The correction compares their canonical JSON representations; it changes no physics or numerical criterion.
The initial missing-SciPy attempt used the system Python; the specified scientific environment passes that dependency step.

Both failures remain in the execution record rather than being treated as scientific failures.

Ten inherited native solver tests and six new control-volume regression tests pass.
The regressions reject missing boundary terms, wrong ports, wrong mass fractions, and stale or incomplete saved data.
They also check fraction-independent reconstruction of the necessary regime bounds.
No app solver receives these conditional results. Tutorial 4 presents the derivation, results, limits, and assessment.
See the [two-backing continuation](../graduate-target-matched-corner-20261201/README.md) for the next study.
