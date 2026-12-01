# Separator losses and delivered-target prompt heating

## Study question and scope

This follow-up asks which omitted terms can change the previous process conclusions.
The separator study adds outer-wall capture and conditional ion power demands.
The target study uses fresh transport for the delivered current and footprint, rather than scaling the old reference map.
The numerical studies do not establish physical qualification or permit app integration.

## Separator: problem, cause, and correction

The previous neutral process account assigned all magnetic torque to neutrals.
It omitted ion slip and the electron energy needed to replace lost ions.
Its species ledger had product and tails, but no wall capture.
In simple terms, it could report a useful gas product without paying every required energy or particle cost.

The new study reuses the conservative radial transport and fitted half-cell wall resistance.
At the outer boundary, captured atoms carry their isotope mass, angular momentum, and thermal plus rotational energy away.
A coupled endpoint solve balances rotation and capture instead of keeping the old angular momentum after removing mass.
The previous zero-capture step remains the exact control.
This avoids a second radial transport method and preserves the existing no-wall results.

For wall flux F_j(1), wall angular momentum loss is the sum of m_j R² Ω F_j(1).
The boundary flux uses F_j(1)=kappa y_j(1).
The parameter kappa is a prescribed capture coefficient, not a measured sticking probability.
The study has no re-emission, end-face capture, sheath, or resolved film temperature.
Species, angular momentum, and energy accounts include the captured atoms.
The imposed bath and backward Euler numerical dissipation remain separate.

## Separator: power definitions

Let Gamma = I_i nu_in, where I_i is ion moment of inertia and nu_in is the prescribed ion-neutral collision frequency.
For the algebraic ion torque diagnostic, neglect ion angular acceleration and other ion torques.
Then Omega_i−Omega_n = torque/Gamma and P_slip = torque²/Gamma.
The source must supply torque Omega_i, which equals neutral mechanical power plus slip heat under these assumptions.
This is a necessary conditional account, not a solved discharge.

Ion replacement is a different electron-channel demand.
At ion-loss time tau_i, singly charged inventory N_i requires production N_i/tau_i in a stationary particle balance.
Ground-state ionization then requires at least N_i chi/tau_i if the lost energy is not recovered.
The [NIST lithium handbook](https://physics.nist.gov/PhysRefData/Handbook/Tables/lithiumtable1.htm) gives chi = 5.391719 eV.
The study assumes ion fraction 0.01 and collision frequency 1e4/s.
Ion inertia follows neutral inertia times 0.01/0.99 only for this diagnostic.
Neither coefficient is a fitted or measured discharge input.

Ionization can consume resistive electrical power. It is not an independent power source to add to I²R.
Compare the demand with I²R before closing the electron-energy balance.
Stored electron energy, excitation, radiation, recombination, electrode losses, and energy recovery require separate treatment.
The demand test assumes stationary replenishment without recovered ionization energy or another electron heat source.
It does not establish real device power or an actual ion-loss time.
Do not infer ion loss from the neutral capture coefficient.

## Separator results

All runs last five residence times and start from rest.
The table uses the 5 s residence time and its finest spatial/time setting.
Capture strength is kappa tau. Recovery uses initial plus supplied light atoms.

| Capture strength | Integrated purity | Light recovery | Average product, mg/s | Wall fraction of available atoms |
| --- | ---: | ---: | ---: | ---: |
| 0 | 7.75595% | 36.5233% | 0.0516946 | 0% |
| 0.1 | 7.81371% | 32.3879% | 0.0454989 | 10.2578% |
| 1 | 8.56296% | 9.68564% | 0.0124025 | 66.6855% |
| 10 | 7.86961% | 0.929855% | 0.00129688 | 97.6382% |

A higher collected purity can accompany a large loss of delivered light isotope.
At zero capture, the algebraic slip demand averages 0.0113408 W, while neutral mechanical power averages 0.510650 W.
Resistive power remains 0.000121491 W under the previous prescribed conductivity.
At a one-second ion-loss time, the ion replacement demand averages 0.457458 W.
At 0.1 and 0.01 s, that demand becomes 4.57458 and 45.7458 W.
The one-second demand alone exceeds the prescribed resistive channel by about 3765 times.
Thus, the stationary electron-energy account does not close under these assumptions.
Adding the demand to resistive power would hide this inconsistency through double counting.

Wall depletion also changes the applicability of the model.
The viscosity-based bulk Knudsen proxy rises from about 0.00542 without capture to 0.790 at strength 10.
Its denominator is the vessel radius, and its pressure follows the remaining inventory at 500 K.
The [published lithium viscosity fit](https://www.jspf.or.jp/JPFRS/PDF/Vol7/jpfr2006_07-217.pdf) supplies viscosity, not a measured local collision distance.
At strong capture, the fixed collisional transport assumption needs kinetic review.
The maximum implied slip speed difference also reaches about 14832 rad/s.
A constant collision frequency is not validated over this range.
These outputs identify a limit; they are not admitted high-speed device predictions.

## Separator verification and uncertainty

The [protocol](../../requirements/studies/S-01-DISCHARGE-WALL.md) declares three residence times and four capture strengths.
All 60 result rows pass the declared species, momentum, energy, and numerical-dissipation checks.
All 24 finest separate spatial/time comparisons pass the 1% criterion.
The largest relative final change is 0.2943%.
The 29-test Rust harness includes zero capture, zero drive, equal masses, reversed drive, closed inventory, and invalid capture.
The independent auditor compares every no-wall output with the retained process study.
Three Python tests reject missing, duplicate, stale, nonfinite, and failed-balance records.
The [separator evidence](../../../output/graduate-study-losses-20261130/separator-evidence.json) retains the full results and sensitivity screens.

Capture strengths, ion fraction, collision frequency, and ion-loss times are assumed inputs.
Their output ranges are sensitivity results, not measured uncertainty distributions.
Independent argon/xenon rotation and heating evidence supports the need for these balances, not this lithium product assay.
Applicable surface exchange, charge balance, electron distribution, and measured current/voltage remain open.

## Target: source identity and heating definition

The old combined-heating example used a different beam footprint and common example thermal properties.
Scaling its map would not preserve the delivered-source geometry or backing response.
The source exporter now accepts a frozen beam/target input after its existing optional interval count.
Omitting that input preserves the previous export exactly.
This small extension reuses the actual source calculation instead of creating a second source model.
A regression test checks default equivalence, delivered-source power closure, and rejection of malformed frozen inputs.

Fresh transport uses 100 keV, 9.99259053 mA delivered current, and a 0.00127019498 m² footprint.
The illuminated radius is about 0.0201076 m; the target radius remains 0.07 m.
The model has a 1 µm film with 1e21 LiT/m² and a 1 mm backing.
The assembly retains its declared holder, coolant, vessel, shield, and electrodes.
Copper and stainless steel 316 use their separate nuclear compositions and retained thermal properties.
This is a declared assembly scenario, not measured device geometry.

The source uses isotropic mean-energy bins, cold ENDF/B-VII.1 data, photon transport, and local electron deposition.
Neutron heating uses the heating score, not heating-local.
Separate photon/electron/positron scores supply the transported secondary contribution.
The [OpenMC documentation](https://docs.openmc.org/en/stable/usersguide/tallies.html) explains the heating distinction and per-source normalization.
Primary charged heat remains about 999.259053 W; unresolved neutral-product energy remains about 0.740947 W.
Nuclear reaction Q prevents a simple primary-minus-deposition escape estimate.
A complete radiation escape account remains open.

## Target: mesh-domain failure and correction

The first unrestricted cylindrical neutron mesh produced three nonfinite first-film-bin means.
A paired same-history diagnostic kept that mesh and added target-cell-restricted mesh and independent cell tallies.
The unrestricted mesh stayed nonfinite. The restricted mesh and cell integral agreed: about 36380.263925 eV/source.
The correction restricts heating scores to the film and backing cells, which define the intended deposition domain.
It does not replace nonfinite values with zero or change neutron transport.
The precise native arithmetic cause remains unresolved; this evidence does not establish a general cylindrical-mesh defect.
The failed statepoint, paired diagnostic, and native logs remain in the local evidence directory.

All eight fresh runs use the corrected domain restriction.
Each has a finite nonnegative field and matching independent target-cell integral.
The campaign uses two grids, two independent seeds, and both backings: 4.8 million source histories in total.
The two fine-seed mean target deposits are 0.233937 mW for copper and 0.264770 mW for steel.
These totals are source/model-dependent estimates, not experimentally validated deposition.

## Target: thermal account and limits

The thermal solver now accepts an explicit radial/depth added-power field in watts.
Both the Rust-backed and independent reference paths add it once to forcing and deposited energy.
The default absent-field path remains unchanged; explicit zero fields preserve the temperature histories.
Small-case tests check energy closure, native/reference agreement, and full-field linear superposition.
An optional summary output omits full temperature arrays while preserving scalar histories and energy accounts.
This avoids retaining large fields when only the increment and ledger are required.

The constant-coefficient thermal model permits superposition under identical boundaries and time grids.
The nuclear-only response starts at inlet temperature, with primary heat set to zero.
A nonnegative response brackets the combined peak between the charged-only peak and that peak plus the largest added response.
The calculation does not equate separate spatial maxima with an actual combined peak.

Empty secondary film bins remain unresolved.
The temperature screen adds neutron mean plus five standard errors in every source bin.
It also puts the whole target non-neutron mean plus five conservative standard errors into every bin.
This deliberate energy overcount is not a physical heat ledger or a certified confidence interval.
The screen assumes uniform deposition within each bin; it does not bound arbitrary unresolved local concentration.
The [prospective protocol](../../requirements/studies/S-02-COMBINED-DELIVERED.md) retains these limits and all numerical gates.

## Reproduction and review boundaries

Run from the repository root. Use the isolated MOOSE Python environment with NumPy, SciPy, and matching OpenMC bindings.
Use one OpenMC thread and one BLAS thread. Retain the declared ENDF/B-VII.1 library and native executable identities.
The transport runner creates a new output directory and rejects an existing directory.
Preserve prior output before any complete reproduction; do not overwrite failed evidence.

```sh
rustc --edition=2021 --test scientific/continuous-extraction/losses.rs -o /tmp/separator-losses-tests
/tmp/separator-losses-tests
rustc --edition=2021 -O scientific/continuous-extraction/losses.rs -o /tmp/separator-losses
/tmp/separator-losses > output/graduate-study-losses-20261130/separator.csv
python scientific/continuous-extraction/audit_losses.py
python -m unittest discover -s scientific/continuous-extraction -p test_losses.py
python scientific/reactor-engineering/delivered_nuclear.py
python scientific/reactor-engineering/combined_delivered.py
python scientific/reactor-engineering/audit_combined_delivered.py
python -m unittest discover -s scientific/reactor-engineering -p 'test_*.py'
```

The thermal summary initially failed to save because a NumPy comparison returned a non-JSON Boolean.
Explicit Python float refinement differences now produce ordinary Boolean criteria without changing solver arithmetic.
A small end-to-end summary test exercises both backing records and all six summary levels.
It checks the actual save path instead of changing JSON encoding for unrelated types.

The wider tutorial checks also found stale contents and equation-count expectations from the preceding lesson additions.
The corrected assertions retain exact contents and count checks; they do not weaken those checks.
Tutorials 4 and 7 now connect these losses and heating assumptions to derivations, prediction exercises, and answer criteria.
Independent learner assessment and named human physics review remain open.

The next physical evidence needs are current/voltage and charge balance, surface capture/re-emission, and a source-direction distribution.
For the target, retain stopping, film transport, contact, coolant, structural, activation, and detector-benchmark limits.
The new checks do not close those limits or admit these calculations into the live app.

## Completed target numerical results

All eight seed/grid comparisons pass the declared five-summed-standard-error screen.
All six thermal levels pass their added-source energy checks.
The final full-history differences pass 0.005 K for both backings.
The maximum active-source drift is 2.403e-7, below the frozen-response allowance of 1e-6.
Each fine secondary field still has 80 empty bins.

| Backing | Mean prompt deposit, mW | Deliberate overcount, mW | Maximum increment, K | Final history change, K | Conditional combined peak bracket, K |
| --- | ---: | ---: | ---: | ---: | ---: |
| Copper | 0.233937 | 9.022014 | 0.000761904 | 2.23e-07 | 398.220186–398.220947 |
| Stainless steel 316 | 0.264770 | 9.390576 | 0.001245489 | 2.42e-07 | 471.653337–471.654583 |

The overcount exceeds the estimated physical deposit by more than thirty times.
It is a sensitivity forcing under stated spatial assumptions, not an admitted source-energy result.
Within this cold-source, linear-property scenario, prompt nuclear heat does not control the operating-temperature comparison.
This inference does not bound source-direction error, sub-bin deposition, activation, physical contact, phase change, or material damage.
The retained charged-only histories already include their own separate numerical and physical limits.

The [independent audit](../../../output/graduate-study-losses-20261130/independent-verification.json) reconstructs all raw transport fields and checks source identities and six thermal ledgers.
The [combined result](../../../output/graduate-study-losses-20261130/combined-heating.json) retains all time histories and refinement differences.
The [transport summary](../../../output/graduate-study-losses-20261130/transport-v2/transport.json) retains native artifact hashes and estimator statistics.
Raw HDF5, XML, failed diagnostics, and source snapshots remain local; large transport fields are not copied into Git.

The transport manifest hashes the executable, index, source, and declared neutron-data files.
A complete pre-run per-file photon-data manifest remains a provenance improvement; the current record does not establish that stronger identity.

## Verification completed

- Rust separator harness: 29 tests pass.
- Separator auditor: 60 rows and 24 refinement comparisons pass; three malformed/stale-output tests pass.
- Engineering Python suite: 132 tests pass, including added heating, conservative remapping, and summary-save regression tests.
- Independent target audit: eight raw transport runs and six thermal levels pass.
- Focused source-export, equation, and lesson checks: 18 tests pass.
- Adjacent tutorial checks: 34 tests pass.
- Desktop and phone browser checks: four tests pass, including every equation on the checked reader routes.
- `npm run typecheck` and `npm run typecheck:infrastructure` pass.
- `npm run build` and `npm run check:site` pass. The existing large-chunk warning remains.
- Focused ESLint and both Git whitespace checks pass.

The source-export and thermal extensions preserve their absent-input behavior.
The added field rejects stale shapes, negative power, and nonfinite values before integration.
No new external service, dependency, credential, migration, or persisted app-data format is introduced.
Scientific checks do not constitute device validation, security certification, or independent human review.
