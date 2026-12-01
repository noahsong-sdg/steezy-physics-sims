# Activation and radiation accounting

Date: 2026-11-27

Latest continuation: [Evaluated inelastic-isomer production](INELASTIC-ISOMERS.md).
The shared activation path now includes explicitly evaluated Nb93 inelastic-isomer production.
Version 5 charged bounds remain historical after this model change.
Prior thermal comparison: [Charged decay emission and thermal comparison](CHARGED-BOUND.md).
The conditional cell-averaged deposition bound passed native and live conduction checks for both backings.
Primary isomer branches, excitation accounting and final delayed-profile coupling remain open.

The prompt live thermal model remains qualified within its existing scope.
The extension described here is **not complete or qualified for app integration**.
Native calculations measure escaping energy and transport diagnostic decay photons for both backing cases.
The new full inventory solver and independent ground-state reaction-energy checks are implemented.
Backing reaction coverage, excitation accounting and delayed thermal coupling remain open.

## Current extension results

The execution path is `activation_spectrum.py` → `activation_rates.py` → `audit_activation.py` → `activation_inventory.py`.
The audit checks data coverage before it permits a region's inventory calculation.
It does not replace absent reaction data with zero.

The full solver uses OpenMC's transmutation matrix and CRAM48 solver.
It includes parent depletion, generated-product reactions, radioactive decay, and D–T tritium consumption.
It splits irradiation and cooldown at 10 s, including requests that cross shutdown without a sample there.
Analytical tests check these terms independently. The earlier first-generation diagnostic below remains historical evidence.

The original lithium evaluation contains tritium-producing breakup reactions in inelastic MT52–82 bins.
Their LR33 flags identify `(n,nt)`. The ground-state QM is −2.4667 MeV; QI includes the bin excitation threshold.
`fusion_chain.py` preserves these physical channels instead of treating each bin as ordinary elastic isotope retention.
The ENDF/B-VIII.0 decay data and TENDL fusion chains are retained locally with their hashes.

The activation library contains 633 selected neutron evaluations.
Initial material evaluations remain ENDF/B-VII.1, consistent with prompt transport.
Product data use the preprocessed TENDL-2019 library, with selected TENDL-2025 evaluations processed locally through NJOY2016.
Every selected file has a recorded evaluation family and SHA-256. This mixed library is not a single-library validation.
Carbon activation uses carbon-12 and carbon-13 with natural isotope fractions. Prompt transport still uses natural carbon.

The supplied branching tool collapsed 146 metastable-production channels against each case's measured mean backing spectrum.
These are preliminary branch calculations, not depth-specific qualification.
They report an absent Co64_m1 decay-chain entry and an absent W184 `(n,pd)` chain reaction.
Those omissions remain visible. The collapsed branches have not been promoted to the inventory or app.

Four native spectrum cases each used 3 million histories.
They compare 8 regions per layer with 16, energy refinement 1 with 2, and independent seeds 101 and 202.
All 24 copper and 310 steel initial reaction-rate comparisons lie within five times the conservative summed standard errors.
Some thin-film rates have large uncertainty. Statistical consistency does not establish a small convergence error.
This comparison changes depth, energy and seed together. Separate refinements remain necessary to isolate each error.

Eight film regions solve for each backing case. The backing coverage gate fails.
The copper case reaches 715 missing neutron evaluations. The steel case reaches 770 and one absent decay-chain nuclide, Tm180.
These counts include very small, repeated reaction paths. They do not establish that every missing state has a material thermal effect.
Completing this gate needs more evaluated data or an explicit bound on excluded paths.
Renaming an excited product to its ground state would conceal missing physical data.

Two independent prompt energy cases each used 3 million histories.
The reaction-Q tally weights native reaction rates by ground-state QM from the original ENDF files.

| Independent ground-state ledger | Copper | Stainless steel 316 |
| --- | ---: | ---: |
| Reaction Q | −604.283 µW | −457.980 µW |
| Source + Q − deposition − escape | −0.0356 µW | −7.1568 µW |
| Conservative summed standard error | 48.2289 µW | 49.4822 µW |

Both statistical balance tests pass. They do not close stored excitation or lumped-product energy accounting.
The steel MT5 channel has nonzero measured reaction rates.
`lumped_products.py` reads its evaluated product yields and applies parent loss once, with separate production terms.
Some residual labels encode excitation. The coverage gate rejects these when their production rate is positive and no matching chain state exists.
The retained native case's unresolved daughter is Tm180, not an excited-state label.
An earlier code failure also involved a zero-rate Yb169_e1 entry. That entry must not be confused with a positive production path.

The extension therefore remains unqualified. No new delayed-heating profile was connected to the app.
The qualified prompt-heating model remains the published path.

Current evidence files under `/Users/noahs/Developer/fusion-framework-benchmark` include:

- `reaction-energy-{copper,steel}-101/reaction-results.json`
- `activation-spectrum-{copper,steel}-n8-r1-101/spectrum-results.json`
- `activation-spectrum-{copper,steel}-n16-r2-202/spectrum-results.json`
- `activation-rate-refinement.json`
- `activation-audit-{copper,steel}-n8-final.json`
- `activation-data/activation-library.json`
- `activation-data/branch-{copper,steel}/ratios.json` and `run.log`

Verification: 20 Python regression tests pass, including changed persisted rate dependencies and unresolved excitation labels.
`npm run typecheck`, `npm run build`, and `git diff --check` pass.
The build retains its large-chunk warning. The native XML reload retains its duplicate filter-ID warning.
These software checks do not override the failed physical coverage gate.

## Earlier diagnostic implementation

## Execution path and cause

The earlier native inputs scored `heating`. They did not score vacuum-boundary energy current or activation reaction rates.
The live controller consequently had no independent escape measurement and no delayed source after beam shutoff.
In simple terms, the available output described prompt heat but did not describe what escaped or remained radioactive.

`radiation_accounting.py` extends the existing geometry, materials and source.
It adds energy-weighted outward neutron/photon currents and nuclide-specific activation reaction tallies.
It reads an evaluated chain and evolves a diagnostic inventory through irradiation and cooldown.
This reuses the existing SALAMANDER transport path. It avoids a second geometric model.

The inventory calculation uses fixed first-generation production and evaluated radioactive decay.
It does not yet include parent depletion or neutron reactions on generated products.
The matrix-exponential solution resolves decay analytically in time for that restricted model.
Samples crossing 10 s explicitly split at beam shutoff. Analytical tests check this boundary.

`decay_photons.py` converts those inventories into photon sources and runs native transport at 10 s and 15 s.
Each material has a uniform activation inventory within its region. Depth-dependent activation remains unresolved.
Every output carries `qualified: false`; these diagnostics do not enter the published app dataset.

## Data coverage

The downloaded OpenMC ENDF/B-VII.1 fast-spectrum chain contains 3819 nuclides.
Its SHA-256 is `7810731bcb28b623c85a0c83e9dc6d6fe0c084d7404dd0587cb0163667d4f6dd`.
Local file: `/Users/noahs/Developer/fusion-framework-benchmark/activation-data/chain_endfb71_fast.xml`.
Source: [OpenMC evaluated chain](https://github.com/openmc-dev/data/blob/master/depletion/chain_endfb71_fast.xml).

The chain omits reaction channels present in the transport cross sections.
The audit finds three omitted parent/reaction pairs in the film, nine in copper, and 158 in the steel backing.
For example, copper has neutron-plus-alpha, neutron-plus-proton and deuteron-emission channels outside this chain.
The steel transport material uses natural carbon `C0`; the chain has no matching entry.
The audit is a minimum coverage check. Lumped reaction channels and isomer production need additional review.
The chain's spectrum-averaged capture branching ratios also require assessment for this source spectrum.
Missing entries are reported explicitly. They are not accepted as zero activation rates.

OpenMC documents activation followed by a separate decay-photon transport calculation:
[decay source workflow](https://docs.openmc.org/en/stable/usersguide/decay_sources.html).
The heating definition also includes reaction energy:
[heating and energy deposition](https://docs.openmc.org/en/stable/methods/energy_deposition.html).

## Native results

The final prompt accounting cases each ran 30 batches of 100000 particles, with seed 101.
These are new diagnostic runs. They do not replace the retained 132-million-history prompt thermal study.

| Measurement | Copper | Stainless steel 316 |
| --- | ---: | ---: |
| Born neutron source | 0.0702165 W | 0.0702165 W |
| Escaped neutron energy | 0.0689762 W | 0.0689814 W |
| Escaped photon energy | 0.000452735 W | 0.000573126 W |
| Deposited prompt radiation | 0.000183247 W | 0.000211113 W |
| Deposition + escape − source | −0.000604247 W | −0.000450823 W |

The last row infers a net reaction-energy term. It is not an independent energy-closure test.
Reaction thresholds and nuclear mass changes can absorb energy. The inferred term need not be positive.
Current standard errors are in each `accounting-results.json`. These single-seed runs do not qualify statistical convergence.

Initial tritium produces 16.2530 µW of evaluated recoverable decay emission.
This source exists before irradiation and continues after shutdown.
This is emission, not a resolved electron-deposition field in the 1 µm film.

At 15 s, the incomplete inventory predicts backing recoverable emission of 0.765152 µW for copper and 0.164457 µW for steel.
These values are diagnostics, not accepted material predictions.
The separate photon calculations give:

| Delayed photon measurement at 15 s | Copper | Stainless steel 316 |
| --- | ---: | ---: |
| Emitted photon energy | 0.338765 µW | 0.0900399 µW |
| Deposited photon energy | 0.0167531 µW | 0.00359975 µW |
| Escaped photon energy | 0.322126 µW | 0.0865559 µW |

The independent photon source-versus-deposition-plus-escape checks pass at both 10 s and 15 s for both materials.
Each case used 30 batches of 10000 particles. The 10 s cases used seed 202; the 15 s cases used seed 101.
The acceptance interval uses five times the sum of tally standard errors, plus 1e-15 W for arithmetic.
This conservative error sum does not assume independent tally errors. It is not a certified confidence interval.
Photon-balance success does not repair missing activation channels.

## Corrected implementation errors

**Surface orientation.** Surface current uses the surface's positive normal, not the target's outward normal.
The front plane points into the target. Adding its signed current directly gave negative escape energy.
The reduction now reverses only the front-plane sign. Cylinder and back-plane currents keep their signs.
This follows the actual geometry and preserves the independently scored currents.

**Source normalization.** Absolute photons/s was present in both external-source weights and the final power conversion.
In simple terms, the rate was applied twice. The first delayed-photon energy-balance test rejected this error.
The input now normalizes component strengths to one and applies photons/s once during tally conversion.
An export regression test checks unit-normalized weights and a distinct physical source rate.
This explicit unit boundary avoids compensating errors in the reported power.

**Beta endpoint energy.** Electron sources in the evaluated chain can contain beta endpoint energies.
Those values are not the mean recoverable energy per decay. For tritium, 18.59 keV is an endpoint; the evaluated mean is 5.69 keV.
The code now obtains total recoverable emission from the evaluated mean decay energy.
It subtracts the explicit photon emission to identify the remaining charged-particle energy.
A regression test deliberately supplies an inconsistent electron endpoint and checks that it cannot change the mean energy budget.
Local charged-particle deposition remains an explicit assumption; no electron-range result is claimed.

**Metadata serialization.** Reaction identifiers read from HDF5 are NumPy integers.
The first export failed because JSON cannot serialize those objects directly.
The exporter now converts reaction identifiers to native integers. Both-material export tests cover this path.

Failed directories and logs remain separate from corrected runs. No failed output was promoted to qualified evidence.

## Required work before completion

Continuation: [Activation data repair and rare reaction paths](ACTIVATION-TAIL.md).
Library version 3 now passes the conditional rare-path gate at both retained resolutions for both backing cases.
All four known-state histories completed. This does not close the branch, energy-ledger or thermal requirements below.

1. Build and audit a reaction-complete fusion activation chain against the actual transport evaluations.
   Resolve natural-carbon reactions, lumped products and metastable branches. Do not substitute a fuel-only chain.
2. Include parent depletion, reactions on generated products and the evolving tritium inventory.
   Check reaction-rate statistics, chain coverage, irradiation stepping and spatial activation refinement.
3. Score an independent reaction-energy ledger, including stored nuclear excitation and relevant cutoffs.
   Compare it with prompt deposition and leakage. Do not define the missing term from that same balance.
4. Resolve charged-particle escape/deposition, or establish a defensible thermal bound for the dilute film.
   Transport delayed photons from spatially resolved inventories through the cooldown interval.
5. Supply the resulting time-dependent deposited power to MOOSE and the live conduction solver.
   Repeat thermal time, space and coupling checks before publishing the extension in the app.

These are separate scientific changes. Filling the missing terms with zero would conceal the remaining physical error.

## Verification and reproduction

Passed: eight Python regression tests, `npm run typecheck`, `npm run build`, and `git diff --check`.
The build retains its large-chunk warning. OpenMC reports a duplicate filter-ID warning while reloading native XML.
The native runs complete; this warning is not treated as a physical verification result.
No application behavior changed in this extension, so no new browser acceptance result is claimed.

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scripts/salamander -v
npm run typecheck
npm run build
git diff --check
```

Run the native scripts from the app root. Supply fresh output directories; they refuse to overwrite an existing case.

```sh
python scripts/salamander/radiation_accounting.py SOURCE OUTPUT --backing copper --particles 100000
python scripts/salamander/decay_photons.py OUTPUT PHOTON_OUTPUT --time 15 --particles 10000
```

Use the Python executable in the isolated `moose` environment.
Repeat for `--backing stainless316`. Use the frozen `film-thermal-source.json` as SOURCE.

Evidence root: `/Users/noahs/Developer/fusion-framework-benchmark`.
Final prompt directories: `radiation-accounting-copper-final-101` and `radiation-accounting-steel-final-101`.
Accepted photon-balance directories: `decay-photons-copper-15-101-r2`, `decay-photons-steel-15-101`,
`decay-photons-copper-10-202` and `decay-photons-steel-10-202`.
Each directory retains native inputs, statepoints, run status and diagnostic JSON.
Regression log: `radiation-accounting-tests-final.log`. Build and typecheck logs use the same `radiation-accounting-` prefix.
