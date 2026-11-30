# Lithium thermodynamic source comparison

## Decision

The sampled caloric latent heats agree with JANAF values within 2.23 J/mol.
This difference is much smaller than the retained 2.5–6.8 kJ/mol pressure-slope discrepancy.
The ideal atomic gas heat capacity does not explain that discrepancy at these sampled temperatures.
Keep the pressure/caloric consistency requirement open. No app input changes in this work.

## Sources checked

The [JANAF atomic gas table](https://janaf.nist.gov/tables/Li-005.txt) and [liquid table](https://janaf.nist.gov/tables/Li-003.txt) provide separate caloric checks.
Both use a 298.15 K reference and a 1 bar standard pressure.
The liquid table explicitly labels the phase endpoint as 453.690 K.
It gives an endpoint enthalpy increment of 4.794 kJ/mol.
This is a separate table from the WebBook Shomate display.
It does not prove the temperature used by that display's generator.
The original exact-454 K failed audit remains unchanged.

The [2024 NIST evaluation](https://doi.org/10.6028/NIST.TN.2273), Table 12, gives a newer pressure fit:

`ln(P/atm) = 12.976 − 18302/T − 0.2239 ln(T)`.

The listed range is 730–1970 K, with expanded pressure uncertainty of 5%.
The surrounding text describes contributing pressure data over 950–1860 K.
Do not treat the listed fit range as direct measurements at every temperature.
The diagnostic rejects use at 500 and 574 K.
The report's near-boiling real-gas correction uses high-temperature density data.
It is not an applicable correction for low-pressure separator gas without a separate assessment.

## Execution path and source-reference check

`lithium_caloric.rs` computes a gas/liquid enthalpy difference using one formation-energy reference.
`diagnose_lithium_phase_energy.py` compares that difference with the older Antoine slope.
The new diagnostic compares both against selected JANAF entries.
It preserves all existing equations, coefficients, outputs, and failed checks.

Above melting, JANAF's atomic gas formation enthalpy is relative to the stable liquid reference.
It therefore provides a direct vaporization-enthalpy comparison at the selected temperatures.
The calculation also compares gas enthalpy increments and liquid enthalpy increments separately.
A formation-energy offset error would appear in the latent-heat comparison.
A large ideal gas heat-capacity error would appear in the gas-increment comparison.

| Temperature (K) | Model minus JANAF latent heat (J/mol) | Model minus JANAF gas increment (J/mol) |
| --- | --- | --- |
| 500 | −0.455 | −0.314 |
| 600 | 0.230 | 0.301 |
| 700 | −0.551 | −0.083 |
| 800 | −0.659 | 0.533 |
| 1000 | −1.223 | −0.236 |
| 1500 | 2.225 | −0.158 |

These are source consistency observations, not declared experimental acceptance limits.
The tables and the fitted caloric functions share source history.
Their agreement does not provide an independent measurement of the device.
It does narrow the retained discrepancy to the pressure/phase-equilibrium description and its applicability.
It does not identify one source as wrong.

## Equilibrium pressure comparison

For the stable liquid and an ideal atomic vapor, use `f = p° exp[−ΔfG°/(RT)]`.
Here, `f` is atomic fugacity: the pressure-like quantity in the chemical potential.
Only the ideal gas approximation makes fugacity equal atomic partial pressure.
Total vapor pressure can include molecular species. It is not automatically the atomic fugacity.

| Temperature (K) | JANAF atomic fugacity (Pa) | Older Antoine pressure (Pa) | 2024 fit pressure (Pa) |
| --- | --- | --- | --- |
| 500 | 1.0549e-6 | 6.9652e-7 | outside fit range |
| 600 | 5.1637e-4 | 3.7776e-4 | outside fit range |
| 700 | 0.042007 | 0.033075 | outside fit range |
| 800 | 1.11768 | 0.93404 | 1.13644 |
| 1000 | 106.637 | 98.449 | 104.946 |
| 1500 | 41903.1 | 47344.2 | 42758.6 |

At the three allowed comparison points, the older fit differs from the newer fit by −17.8%, −6.2%, and +10.7%.
These differences can directly change predicted one-way return flux because that flux is proportional to the assumed atomic pressure.
Do not use the source spread as a probability distribution or a complete uncertainty bound.
The molecular composition and thermodynamic consistency still need assessment.

## Verification and reproduction

The parser checks source identity, column schema, selected temperatures, duplicates, and finite values.
It reads only required liquid columns because some later source fields are merged.
Negative controls reject stale schemas, missing cases, duplicate cases, and nonfinite data.
The modern-fit domain checks reject extrapolation below 730 K and above 1970 K.
The output remains DIAGNOSTIC_ONLY; no physical gate receives PASS from these observations.

```sh
mkdir -p output/graduate-lithium-janaf-20261130
curl -L --fail https://janaf.nist.gov/tables/Li-005.txt -o output/graduate-lithium-janaf-20261130/Li-005.txt
curl -L --fail https://janaf.nist.gov/tables/Li-003.txt -o output/graduate-lithium-janaf-20261130/Li-003.txt
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/diagnose_lithium_janaf.py
```

The source snapshots and `evidence.json` remain in that output directory.
The evidence records hashes for both source files, the diagnostic, and its imported calculation helper.
A later source revision requires comparison with the retained snapshots.

## Next physical work

Construct an internally consistent atomic phase-equilibrium law from matched enthalpy and entropy data.
Compare its fugacity with applicable pressure measurements and assess molecular contributions.
Retain the older and newer fits as separate comparison inputs, with their stated domains.
Establish a heat and inventory uncertainty budget before dynamic wall-temperature coupling or app use.

The negative controls also reject a wrong phase identity. Both modern-fit endpoints are accepted.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` pass.
The existing build chunk-size warning remains.
