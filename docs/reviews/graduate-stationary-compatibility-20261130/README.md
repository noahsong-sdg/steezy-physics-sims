# Stationary charge, power, and graduate evidence review

**Date:** 30 November 2026, Pacific time.\
**Result:** Restricted stationary equations pass numerical checks. Their joint assumptions do not support the earlier separator performance interpretation.\
**Acceptance:** No complete discharge solution, device validation, or graduate-project acceptance.

## Problem and execution path

The current-driven neutral model prescribes current, charge fraction, and transport coefficients.
The end-loss study then prescribes electron temperature and ion lifetime.
Neither path requires electron-impact production to replace the declared ion loss.
In simple terms, the assumed plasma can lose charge at a rate unrelated to its ability to produce charge.
The old neutral trajectory also assumes that the full electromagnetic torque reaches the gas.
A changed charge population therefore needs another torque-transfer assessment before reuse of that trajectory.

The new Rust study reuses the verified threshold-scaled lithium ionization integrator.
It solves one restricted stationary particle equation and calculates an optimistic electron-energy ceiling.
It leaves conductivity prescribed and exposes the missing collision and boundary assumptions.
This is the smallest useful compatibility test before a physically unsupported complete discharge implementation.
A more detailed solver cannot supply the missing physical inputs.
The existing positive-distribution and collision-data gates remain unchanged.

## Derivation

Let n0 denote the fixed neutral density and Ni the total singly charged ion population.
Quasineutrality sets ne=Ni/V in this uniform reference.
Ground-state impact ionization produces pairs at rate ne n0 k V=Ni n0 k.
For two assumed Bohm end losses, the loss frequency is lambda=2 h cs/L.
A stationary nonzero population requires n0 k(Te)=lambda.
The zero-charge branch is separate; this calculation does not establish ignition from zero charge.

The [particle source and loss account](https://descanso.jpl.nasa.gov/SciTechBook/series1/Goebel_03_Chap3_plasphys.pdf), especially Eq. 3.6-43, explains this constraint.
The [Younger fit](https://doi.org/10.6028/jres.087.006) supplies theoretical ground-state 2s ionization, not a validated complete collision set.
Its near-threshold discrepancy matters here: the solved electron temperatures are low.
The [CCC overlap comparison](../graduate-ionization-overlap-20261130/README.md) remains an unresolved theory difference.
Rate factors 0.5, 1, and 2 are assumed sensitivity cases, not data-derived uncertainty bounds.

The preceding wall study gives an electron-channel cost epsilon=chi+2 Te+phi per pair.
Assigning all prescribed resistive power Q to these channels gives Ni_max=Q/(e lambda epsilon).
Convert this population to a fraction using f_max=Ni_max/(n0 V+Ni_max).
This is an optimistic ceiling only within the declared reactions and boundaries.
It is not a solved operating charge fraction.
Recombination, charge injection, excitation, elastic transfer, radiation, and a changed distribution require a different account.

Neutral density stays fixed through an unresolved feed reservoir.
The calculation does not establish its wall survival, feed heat, or surface power.
It does not solve gas temperature or select a conductivity from electron kinetics.
The two isotope masses are limiting scenarios, not a mixed-isotope sheath solution.

## Stationary results and numerical uncertainty

The [declared protocol](../../requirements/studies/S-01-STATIONARY-COMPATIBILITY.md) fixes 180 physical input combinations and three numerical levels.
All 540 rows complete.
Forty-eight combinations have a bracketed root between 0.5 and 20 eV.
The other 132 remain unbracketed in that interval at every numerical level.
This does not exclude roots below the interval or different physical models.
The calculation does not establish stability or global uniqueness.

All 144 separate interval, cutoff, and independent-reference comparisons pass the unchanged 0.1% criterion.
The largest relative difference is 4.13e-12.
The largest recorded number/energy residual is 9.47e-13.
The independent reference uses adaptive quadrature to infinite energy and Brent root finding.
It shares the published cross-section model; agreement does not validate that model.

Across bracketed cases, Te is 0.5182–0.6048 eV.
The largest charge-fraction ceiling is 6.9285e-6, or 0.00069285%.
All bracketed ceilings are below the previously prescribed 1% fraction.
This is a conditional incompatibility result, not a universal bound for Marathon.

For current multiplier 64, sigma=1 S/m, rate factor 1, mass 7 u, and h=1:

| Quantity | Result |
| --- | --- |
| Electron temperature | 0.555825 eV |
| Ion-loss lifetime | 0.144514 ms |
| Electron-channel cost per pair | 8.62001 eV |
| Prescribed resistive supply | 0.497628 W |
| Charge-fraction ceiling | 9.93223e-7, or 0.0000993223% |

These values cannot be combined with the old 1% neutral trajectory to claim new purity, recovery, or throughput.
Those outputs require a compatible transfer model and new transport calculation.

## Mechanical power and a failed joint assumption

The [power-port protocol](../../requirements/studies/S-01-STATIONARY-POWER-PORTS.md) tests the retained all-transfer assumption separately.
With uniform ion inertia Ji and constant collision frequency, Gamma=Ji nu_in.
Torque balance gives ion slip=torque/Gamma and slip heat=torque squared/Gamma.
The electromagnetic mechanical work equals neutral mechanical work plus this slip heat.
Resistive power alone is therefore not terminal electrical power.
Slip heat has no admitted electron/heavy partition and cannot silently increase the electron supply.

At the charge ceiling, the declared transfer model gives minimum slip powers of 73.3 kW–1.382 MW.
Twenty-one of 48 cases require a slip rim speed at or above light speed.
This rejects those nonrelativistic transfer calculations outright.
A subluminal result does not validate the fixed collision law or large-slip ion dynamics.
Other ion torques can reduce delivered neutral torque and invalidate the all-transfer assumption.

The tabulated reference would require about 512 kW of slip heat under that law.
Its slip rim speed is about 0.0434 times light speed.
These extreme outputs identify incompatible assumptions; they are not predicted device requirements.
A lower charge population makes the same fixed-torque problem worse under this particular law.
Changing collision frequency, heating partition, or current closure requires an independently justified model.

The postprocessor initially compared an in-memory audit with its JSON form incorrectly.
First it omitted hash metadata on only one side; then tuple/list persistence differences still prevented equality.
It now compares complete canonical JSON records, including hash metadata.
A regression checks an unchanged record and rejects a changed admission flag.
This fixes the persistence comparison without bypassing provenance checks.

## Target and public-data evidence rechecked

The combined nuclear-heating audit again passes all 18 admitted cases and 36 retained thermal levels for both backings.
All eight transitional-flow cases retain their exclusions.
The largest prompt nuclear increments remain 0.001258 K for copper and 0.001891 K for stainless steel 316.
The numerically expanded conditional temperature envelopes remain 393.093–429.534 K and 462.782–523.599 K.
These are sensitivity results under fixed cold-source and linear-property assumptions, not operating allowables.

The joint input sweep used an exploratory 2 K primary refinement budget.
It does not replace the 0.05 K final-study budget or establish failure margins across the sweep.
Film/source transport, temperature-dependent properties, physical contact/support conditions, activation completeness, and material life remain open.
The target conclusion currently supports prioritizing those uncertainties over finer prompt-heat increments within this scenario.

A fresh public-data replay retains 4,320 optical alternatives and 60 electrical alternatives.
No optical alternative matches every admitted point.
The retained current envelope is 17.25–34.20 A.
The original field producer was not rerun; the replay rechecks observation mapping and sensitivity from its recorded fields.
Those observations informed development and cannot become a new held-out test.
Pressure uses an additional force-balance closure and has no declared experimental pass threshold.
No experiment was fitted or newly validated here.

## Graduate acceptance and next evidence

The [requirement review](../../requirements/GRADUATE-REVIEW-20261130.md) maps this evidence to the remaining study requirements.
The linked tutorials now require a particle-balance derivation, a power-port diagnosis, and a target uncertainty decision.
The [assessment](../../requirements/studies/MARATHON-ASSESSMENT.md) adds a new stationary-case task.
No actual learner submission or named human review is available.

The next physical model must justify the electron distribution and collision set before choosing conductivity or heat partition.
It must account for ion production, wall/end losses, ion momentum, and neutral energy within compatible inventories.
Public component measurements can constrain it; they cannot supply proprietary Marathon operating parameters.
Do not continue detailed radiation or material-life calculations merely to hide these larger unresolved inputs.
Use deeper solvers when an uncertainty can change the study decision.

## Reproduction

From the repository root, use the scientific Python environment:

```sh
rustc --edition=2021 --test scientific/electron-applicability/stationary_compatibility.rs -o /tmp/stationary-tests
/tmp/stationary-tests
python scientific/electron-applicability/run_stationary_compatibility.py output/NEW-STATIONARY-RUN
python scientific/electron-applicability/audit_stationary_compatibility.py output/NEW-STATIONARY-RUN
python scientific/electron-applicability/stationary_power_ports.py output/NEW-STATIONARY-RUN
python -m unittest discover -s scientific/electron-applicability -p 'test_stationary*.py'
python -m unittest discover -s scientific/reactor-engineering -p 'test_joint_nuclear*.py'
python scientific/public-data-campaign/study.py output/NEW-PUBLIC-REPLAY
```

Both launchers refuse existing output locations or files.
The native run takes 1.29 s on this Mac; this is not a language speed comparison.
The receipt's child peak RSS includes compiler execution and must not be reported as native solver memory.
The source revision records the parent commit; exact changed source hashes identify the executed study.
The [raw rows and audit](../../../output/graduate-stationary-compatibility-20261130/audit.json) retain missing branches and separate checks.
The [power ports](../../../output/graduate-stationary-compatibility-20261130/power-ports.json) retain every incompatible scenario.

## Checks completed

- `rustc --edition=2021 --test scientific/electron-applicability/stationary_compatibility.rs`: eleven tests pass, including inherited fit/integration controls.
- `python -m unittest discover -s scientific/electron-applicability -p 'test_stationary*.py' -v`: ten tests pass.
- `python -m unittest discover -s scientific/reactor-engineering -p 'test_joint_nuclear*.py' -v`: six tests pass.
- `python -m unittest discover -s scientific/public-data-campaign -p 'test_*.py' -v`: seven tests pass.
- `npx tsx --test tests/decision-study-lesson.test.ts tests/process-studies-lesson.test.ts tests/equation-plots.test.ts tests/numbered-tutorials.test.ts`: 31 tests pass.
- `npx playwright test e2e/process-studies.spec.ts`: desktop and phone tests pass, including the new plot and answer panels.
- `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site`: pass.

The initial tutorial/build checks rejected a new equation without its required plot marker.
The lesson now has a dedicated production/loss/net-growth plot and a four-step derivation.
Its controls retain the rate as an assumption, rather than importing an unqualified collision model into the app.
The equation inventory now checks thirty displayed tutorial equations.
The final build retains its existing large-chunk warning.
No physical simulation defaults, persisted learner-data format, or restricted data distribution changes.
