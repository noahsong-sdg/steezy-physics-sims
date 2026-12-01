# Graduate process decision studies

Date: 30 November 2026, Pacific time.
Status: declared numerical campaigns complete; physical acceptance remains open.

## Question and execution path

The question is whether product predictions and engineering decisions follow from compatible physical accounts.
The earlier neutral path prescribed current, ion fraction, and complete torque transfer independently.
The stationary charge study then tested a different charge inventory without recalculating delivered product.
In simple terms, the product and discharge did not describe one declared scenario.
The new study reuses `coupled::step` for neutral transport and its conservation records.
It adds an explicit charge-replacement requirement, external electron-power deficit, slip account, and boundary exports.
It does not change any retained scientific kernel or promote a conditional calculation into a device prediction.
This keeps the change reviewable and avoids another transport implementation.

## Separator result

The [prospective protocol](../../requirements/studies/S-01-COMPLETION-ACCOUNTS.md) fixes twelve physical scenarios and three joint numerical levels.
All 36 rows complete and all twelve final product comparisons pass.
The separate auditor reconstructs electron, slip, and port powers in SI units.
Species, neutral inventory, angular momentum, neutral energy, and port identities pass the 1e-9 criterion.
The largest final relative throughput difference is about 0.0002455, below the declared 1% limit.
These are joint comparisons, not separate spatial/time errors or continuum-error bounds.

For the 5 s residence time, the finest results are:

| Current multiplier | Purity | Recovery | Product, mg/s | Input at f=0.0001 | Input at f=0.01 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 7.75596% | 36.5229% | 0.0516940 | 51.8585 W | 5061.36 W |
| 4 | 9.70609% | 10.8828% | 0.0122738 | 75.6449 W | 5066.72 W |

The external input is Pn+Ps+max(Q,Pe).
Resistive heat supplies the electron channel first; only the deficit requires separate external heating.
Unused electron supply remains an explicit export.
Pe splits into ionization-energy export and declared electron/sheath export.
These labels do not establish measured local wall heating or a resolved sheath.
Neutral drag export, bath heat, product energy, and stored energy remain in the neutral record.
Do not add the neutral drag term again after counting its drive work.

With g=f/(1-f), Pe=A g and Ps=B/g.
The conditional minimizing ratio is max(sqrt(B/A),Q/A).
At multiplier 1 and residence 5 s, the conditional minimum is about 16.279 W near f=1.57e-5.
That minimum has large slip relative to the neutral thermal speed.
It therefore does not identify a physically supported optimum.
Increasing current improves purity here but reduces recovery and product mass rate.

The calculation assumes a maintained neutral reservoir, prescribed conductivity, fixed collision frequency, and complete torque transfer.
It keeps the 500 K bath and no radial wall capture.
The mass-7 charge reference is not a mixed-isotope sheath calculation.
Excitation, radiation, ion surface energy, complete charge transport, ignition, and auxiliary power remain unresolved.
A conserved conditional account is not a complete discharge solution.

## Target input and nuclear-heating decision

The film column/thickness diagnostic exposed an unresolved material definition.
The [JANAF crystalline LiH table](https://janaf.nist.gov/tables/H-014.html) supplies a comparison, not measured LiT film properties.
At the retained formula density, its 300–500 K capacities correspond to approximately 46600–67600 J/(m³ K).
The new hypotheses use 50000 and 100000 J/(m³ K), holding column, thickness, conductivity, contact, and source fixed.
These are sensitivity cases. They do not define a probability interval or consistent deposited-film material law.
Neither stopping nor neutron composition is changed to LiH.

The first twelve levels complete and fail their final full-history criterion near 0.08 K.
Peak values alone change much less. They cannot replace the prescribed history comparison.
The [declared extension](../../requirements/studies/S-02-CAPACITY-EXTENSION.md) adds one finer level per case without changing acceptance limits.
All four extension cases pass the unchanged 0.05 K history criterion; the worst difference is 0.0404531 K.
All sixteen admitted levels pass their energy checks. The original twelve-level failures remain unchanged.
The parent campaign and the initial receipt-writing failure remain retained separately.
The receipt-writing bug mixed relative output paths with an absolute repository root.
Resolving the output folder at entry fixes that path invariant; a regression test exercises relative invocation.
No solver or scientific threshold changes for this fix.

The old passive prompt bound must change with heat capacity.
Multiplying it by max(1,Cfilm_old/Cfilm_new) bounds every changed source-bin heating rate.
This uses the same nonnegative source and passive fixed-coefficient thermal assumptions as the retained proof.
Copper increment bounds become 556.42 and 278.21 K; steel bounds become 577.70 and 288.85 K.
These conservative envelopes overlap despite primary peaks near 398.2 and 471.7 K.
Thus the earlier combined-heating ranking does not survive this wider material uncertainty account.
A loose upper bound does not prove an actual reversal or actual temperatures at that bound.
Spatial nuclear deposition, film properties, delayed activation, and failure limits still need separate physical evidence.

## Independent experimental evidence

The [SRL final experimental report](https://www.osti.gov/servlets/purl/345051) provides a new magnesium comparison.
PDF page 41, printed page 39, contains isotope enrichment points in Figures 25 and 26.
A retained 1600-pixel rendering supports the recorded manual extraction and two-pixel extraction allowance.
The gamma25-squared interval is 2.36–7.65; the gamma26 interval is 3.92–6.38.
They overlap under the conditional common-radius equilibrium relation.
The two radius bars overlap, but exact common sampling support and error-bar definitions remain unresolved.
No temperature, power, or normalization is fitted.
The protocol is explicitly post-hoc because the figures were viewed before declaring the test.
This is neither a held-out benchmark nor a complete lithium separator validation.

The reviewed 1997 Hole–Simpson paper is theoretical and is not counted as experimental validation.
The SRL measured collection is below 1 mg of Mg26; its production-machine throughput and power are projections.
The [comparison protocol](../../requirements/studies/S-01-SRL-COMPARISON.md) keeps these distinctions visible.
An absolute predictive test still needs matched temperature, rotation, sampling, assay reference, and uncertainty information.
A complete process test additionally needs feed/product rates, recovery, terminal power, and wall losses at the same operating point.
The [company release of 27 August 2026](https://www.prnewswire.com/news-releases/marathon-fusion-demonstrates-lithium-and-hydrogen-isotope-enrichment-using-proprietary-plasma-centrifuge-technology-302861336.html) reports hydrogen and lithium enrichment.
That release does not supply the matched operating dataset needed for our complete process comparison.
This source check does not establish that no further data exist elsewhere.

## Learning and assessment

Tutorials 4 and 7 now connect the power tradeoff, film capacity, nuclear bound, and experimental comparison to engineering decisions.
Predictions precede derivations and closed answer sections.
The existing [submission form](../../requirements/studies/MARATHON-SUBMISSION.md) retains its learner and reviewer records.
It now includes additional unseen calculations, a one-page decision, reproduction evidence, and an oral-defense rubric.
No actual learner submission, independent reproduction by another person, or named human review is claimed.
These requirements cannot be completed by an assistant-authored answer or passing software tests.

## Reproduction and limits

Use the native Rust compiler at `/Users/noahs/.cargo/bin/rustc`.
Compile `scientific/continuous-extraction/completion_accounts.rs` with `--edition=2021 -O`.
Run it with stationary inputs `0.5558245647852544 8.620006624224985` and retain standard output as separator.csv.
Run `audit_completion_accounts.py` with the result folder and a fresh output path.
Set PYTHONPATH to `scientific/electron-applicability` for its retained independent audit.
Use `/Users/noahs/Developer/salamander-env/envs/moose/bin/python` for scientific Python.
Run `film_capacity_study.py` in a fresh folder, then `extend_film_capacity.py` in another fresh folder.
Set OPENBLAS_NUM_THREADS=1 and OMP_NUM_THREADS=1 before starting the four-worker extension.
Run `audit_film_capacity.py` on the parent and extension folders.
Run `srl_mass_scaling.py` against the retained source and page rendering in a fresh result folder.
Retain old outputs. Do not overwrite a failed campaign to make a later result appear original.

Physical acceptance and app solver admission remain false throughout.
The tutorial reports may describe conditional evidence without admitting a physical solver.
The remaining external requirements are measured film properties, applicable collision and boundary data, source-matched activation, and an independent assessment.

## Final checks and review

The native account executable passes eleven tests, including the new no-double-counting regression.
Five separator/comparison Python tests and four film-capacity Python tests pass.
Seven existing course tests and four new desktop/phone browser cases pass.
The standard typecheck, infrastructure typecheck, source lint, production build, and built-site check pass.
The independent separator and target auditors pass; all retained source and result identities are checked.
Exact commands and artifact identities are in verification.json beside this report.

The changed numerical path calls the retained conservative neutral step and native thermal assembly.
No new physics result enters an app calculation or changes physical admission.
The submission form preserves its original learner/reviewer fields and blank status.
Old campaigns remain unchanged; the first separator audit is superseded only to rename a subluminal-speed flag accurately.
Its original source snapshot remains retained. No numerical quantity changes for that naming correction.
The new code performs local file reads and result writes; it introduces no credential access or external write.
Git initially classified the scanned PDF as text because its header lacks binary null bytes.
The PDF attribute marks such files as binary without changing the archived source bytes.
This is a bounded process study, not completion of the full graduate acceptance record.

## Requirements still dependent on evidence or people

1. Close the lithium discharge with applicable collision data, charge/current transport, boundaries, and electron energy.
2. Establish film composition, density, heat capacity, conductivity, contact, and source deposition consistently.
3. Calculate source-matched activation inventories and delayed deposited heat for both backings; retain original production-data conflicts.
4. Establish coolant phase limits and structural/fatigue limits with applicable geometry, supports, and material properties.
5. Perform a genuinely reserved experimental comparison with matched observations and a justified uncertainty model.
6. Obtain an actual learner submission, oral defense, and named independent human review.

The assistant cannot create measurements or another person's assessment.
These entries remain open rather than being replaced with assumed data or synthetic approval.
