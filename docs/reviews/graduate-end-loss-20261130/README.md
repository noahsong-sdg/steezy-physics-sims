# Separator wall energy and drag heat

## Charge and electron-energy result

The previous birth-only power test omits energy removed by escaping electrons.
The new conditional end-wall test includes that energy.
At the reference 1% ion fraction, all six electron-temperature/isotope cases fail the retained one-second lifetime power test.
This changes the interpretation of the earlier energy candidates.
It does not establish a real wall-loss rate or reject every separator design.

The 144-row Rust calculation agrees with independent Maxwellian flux and energy quadrature.
The largest relative difference is 1.77e-14.
Tightening the independent quadrature tolerance changes results by at most 2.22e-16 relative.
Only two rows remain unexcluded by this necessary energy test.
Both use current multiplier 64, ion fraction 0.005, Te = 1 eV, and edge ratio 1e-4.
Those assumptions are not measured Marathon inputs.

At the reference 1% ion fraction and high current, the required ion lifetimes are:

| Electron temperature | Required lifetime, isotope-mass endpoints | Maximum edge/core density ratio |
| --- | --- | --- |
| 1 eV | 1.896–1.910 s | 5.26e-5–5.64e-5 |
| 5 eV | 5.805–5.871 s | 7.68e-6–8.21e-6 |
| 20 eV | 20.46–20.72 s | 1.09e-6–1.16e-6 |

The two masses are separate limiting scenarios. They are not a solved two-isotope sheath.
The lifetime is an ion-loss lifetime. It is not the neutral residence time.
The edge ratio summarizes an assumed depletion at two absorbing end faces.
The model does not solve that depletion or axial confinement.

## Derivation and independent check

Escaping electrons are selected by their velocity toward the wall and their ability to cross the sheath potential.
They do not carry the same average energy as randomly selected volume electrons.
[Goebel and Katz, Appendix C](https://descanso.jpl.nasa.gov/SciTechBook/series1/Goebel_AppC_EnergyLoss.pdf)
derive the plasma energy loss of 2 Te + phi per electron.
Their wall-deposited electron energy is 2 Te.
The ion gains the sheath potential energy during transit.
Do not count this potential drop in both the removed electron energy and the deposited ion energy in one account.

For the declared cold-ion sheath, equate electron and ion fluxes.
The [cold-ion Bohm criterion](https://descanso.jpl.nasa.gov/SciTechBook/series1/Goebel_03_Chap3_plasphys.pdf) supplies the ion entrance speed.
The Python reference solves flux equality numerically and integrates both electron moments.
It does not reuse the Rust closed-form sheath-drop expression.
It separately adds wall-deposited electron, ion, and neutralization energies.
That sum matches the plasma energy-loss account.

Ionization energy is already included in the combined charge/electron floor.
Do not add a second birth-power term.
Radiation, elastic cooling, finite ion temperature, and tangential kinetic energy remain omitted.
A passing result therefore remains necessary only.

The retained ion-slip power has no admitted electron-heating fraction.
These tests use resistive supply only.
A justified additional electron-energy source can change the bounds.
It must enter an explicit total-energy balance.

## Thermal model path

The existing neutral model removes angular momentum and exports the associated drag work.
That is an external drag-torque model, not a solved viscosity operator.
The new parameter returns a declared fraction of that work as gas heat.
The angular-momentum sink remains unchanged.
The returned part heats the gas; the remainder leaves the energy account.
This parameter describes an assumed thermal partition, not a measured friction law.

The implicit temperature equation now includes returned drag work at the same endpoint as the mechanical ledger.
The combined energy account subtracts returned work from the external export exactly once.
Electromagnetic drive work is not added again as heat.
The new numerical loops remain in Rust.
An analytic closed-volume drag test checks the returned energy and resulting temperature against a geometric-series solution.

The initial high-current run fails to converge a temperature endpoint.
The nested rotation root uses 1e-12 while the original temperature root requests 1e-14.
At high rotational energy, this tolerance mismatch is the suspected cause of the endpoint failure.
The follow-up and regression test pass; they do not directly measure the inner-error source.
The declared follow-up uses a 1e-12 temperature-root setting for the new caller.
The original caller retains 1e-14.
Conservation and observable acceptance budgets remain unchanged.
The failed run and executed sources remain under `thermal-initial-endpoint-failure` in the output directory.

## Thermal results and refinement

All 45 initial thermal rows pass the declared balance checks.
Fifteen of eighteen initial refinement comparisons pass.
The three cooled high-current time comparisons fail by 1.30–1.39%.
The retained nine-row follow-up passes all six separate spatial and time comparisons.
Its largest observable difference is 0.343%, below the unchanged 1% limit.
Its largest balance error is below 1e-10.

At current multiplier 64, neutral residence time 0.5 s, and assumed cooling conductance 1 W/K:

| Drag work returned as heat | Final gas temperature | Delivered light purity | Light recovery | Product mass rate | Neutral drive power |
| --- | --- | --- | --- | --- | --- |
| 0% | 661.34 K | 8.2150% | 0.82839% | 1.1062e-8 kg/s | 583.65 W |
| 50% | 823.20 K | 8.2306% | 0.85400% | 1.1382e-8 kg/s | 584.61 W |
| 100% | 985.60 K | 8.2453% | 0.87951% | 1.1701e-8 kg/s | 585.57 W |

These are conditional neutral-model results, not complete plant power or admitted discharge predictions.
Purity and mass rate use the integrated product account.
Returning drag work changes temperature and delivered product at fixed current.
The uncooled high-current cases reach 106,000–378,000 K.
They exceed the 3,000 K transport-fit limit and cannot define a physical operating envelope.
Numerical convergence does not repair this model limit.

The original 30-row thermal output remains byte-identical.
The initial completed campaign takes 83.17 s and reports 1,884,160 bytes child peak RSS on this Mac.
The targeted follow-up takes 135.58 s.
These local measurements do not establish a speed advantage over another implementation.

## Scope and next physical gate

The wall calculation assumes a floating, absorbing, non-emitting planar sheath.
Bias, emission, reflection, ion distributions, axial transport, and magnetic geometry can change it.
It applies to the assumed end faces, not cross-field side-wall loss.
The edge ratio is an unresolved input.
The 500 K lithium phase and material-state limits remain visible in the [retained applicability review](../graduate-neutral-applicability-20261129/README.md).

The thermal calculation retains fixed transport coefficients and a prescribed charge fraction.
It does not deposit ion-slip heat or solve electron heating.
It does not evolve the charge populations with the neutral inventory.
The existing [electrical exposure check](../graduate-electrical-exposure-20261130/README.md) prevents admission of the earlier linear-response electrical closure.
Combining those kernels would not remove that failed physical check.

The next gate needs an admitted electron distribution and compatible collision data.
Then charge production, charge loss, current, and electron energy must share one particle inventory.
The gas thermal model must receive each transfer with its opposite source term.
Published evidence or measured inputs must constrain axial loss and heat transfer.
No full discharge closure, experimental validation, or human review is claimed here.

## Evidence and reproduction

Use the [end-loss protocol](../../requirements/studies/S-01-END-LOSS.md),
[drag-thermal protocol](../../requirements/studies/S-01-DRAG-THERMAL.md), and
[endpoint follow-up](../../requirements/studies/S-01-DRAG-THERMAL-ENDPOINT.md).
The [end-loss evidence](../../../output/graduate-end-loss-20261130/evidence.json) records output and source hashes.
The thermal receipt and numerical audit remain separate from the wall-energy evidence.

Build `end_loss.rs`, `drag_thermal.rs`, and `thermal.rs` with `rustc --edition=2021 -O`.
Use executable names `end-loss`, `drag-thermal`, and `thermal` in `output/graduate-end-loss-20261130`.
Run the end-loss executable into `end-loss.csv`, then run `audit_end_loss.py`.
Use `run_drag_thermal.py` and `audit_drag_thermal.py` for the thermal campaign.
The thermal launcher refuses to overwrite a receipt.
Use the existing scientific Python environment for independent SciPy quadrature.
Keep all failed results when preparing a new output directory.

## Verification record

The following checks pass:

- Native Rust tests: four end-loss tests and eighteen thermal/shared tests, including the endpoint regression.
- Independent Python tests: seven tests, including stale schemas, incomplete rows, and retained failed comparisons.
- Independent wall audit: 144 rows; numerical flux and energy moments agree with the Rust result.
- Thermal follow-up: nine rows; six of six refinement comparisons pass; all balance checks pass.
- Tutorial tests: 28 tests across decision-study, process-studies, equation-plots, and numbered-tutorials.
- Desktop and phone: two Playwright process-study tests pass.
- `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.

Run the Python tests from `scientific/continuous-extraction`:
`python -m unittest test_end_loss.py test_drag_thermal.py`.
A repository-root invocation without this directory on the module path fails to import the local audit modules.
That invocation error does not change the numerical results.

Build `drag_thermal_refinement.rs` with `rustc --edition=2021 -O` as `drag-thermal-refinement` in a fresh campaign directory.
Use `refine_drag_thermal.py` for the declared follow-up.
The [refinement protocol](../../requirements/studies/S-01-DRAG-THERMAL-REFINEMENT.md) defines the checks.
The [receipt](../../../output/graduate-end-loss-20261130/thermal-refinement.json) records sources, outputs, and comparisons.
Keep executables local; rebuild them from the recorded source when reproducing the study.
