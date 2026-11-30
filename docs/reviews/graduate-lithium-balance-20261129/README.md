# Effective lithium charge-state balance reference

## Problem and method

The earlier direct-ionization reference cannot determine charge-state balance because it lacks effective recombination.
The new offline Rust command reads complete unresolved lithium ADF11 tables for ionization and recombination.
It calculates four charge fractions at prescribed electron density and temperature.
It uses every shared native node without interpolation or extrapolation.

The [ADF11 definition](https://open.adas.ac.uk/adf11) distinguishes effective coefficients from state-resolved direct rates.
The [format specification](https://open.adas.ac.uk/man/appxa-11.pdf) defines logarithmic grids and density-fastest coefficient storage.
Inputs are [ACD96 lithium](https://open.adas.ac.uk/element/detail/adf11/acd96/acd96_li.dat) and [SCD96 lithium](https://open.adas.ac.uk/element/detail/adf11/scd96/scd96_li.dat).
The caller supplies ACD first and SCD second. Source URLs and hashes establish their roles.
The numeric table headers alone do not identify the coefficient class.

For adjacent charges, equilibrium requires `f[z] S[z] = f[z+1] A[z+1]`.
The common electron-density factor cancels; effective coefficients still depend on density.
The command accumulates logarithmic ratios and normalizes after subtracting the largest logarithm.
This prevents intermediate ratio overflow without introducing a fictitious fraction floor.
Synthetic extreme-ratio tests permit underflow to zero; the data audit separately checks every adjacent flux pair.
The calculation does not establish transient behavior, quasineutrality, electron temperature, wall losses, or electrical closure.

A four-state reference is necessary because excluding higher charge states could change the equilibrium fractions.
The small logarithmic solver avoids a general reaction-network framework for this bounded reference.
The parser rejects incomplete coverage, unequal grids, nonfinite data, and unexpected metastable or charge indices.

## Numerical evidence

All 400 shared nodes completed.
Four Rust tests passed, including analytic fractions, extreme ratios, parser ordering, and invalid inputs.
A separate Python parser and four-by-four linear solver checked every result.

| Check | Maximum observed | Criterion |
| --- | ---: | ---: |
| Fraction normalization residual | 8.51e-14 | below 1e-12 |
| Balance residual after scaling each rate pair | 7.82e-14 | below 1e-12 |
| Relative adjacent flux difference | 3.00e-13 | below 1e-12 |
| Absolute fraction difference from linear solver | 4.98e-14 | below 1e-10 |

These are numerical checks. They do not establish physical accuracy or experimental validation.
No new result enters the app.

## Local evidence and reproduction

The [OPEN-ADAS terms](https://open.adas.ac.uk/terms-and-conditions) restrict redistribution and website incorporation.
Raw tables and numerical outputs remain in `/Users/noahs/Developer/plasma-private-data/open-adas`.
That directory contains `balance-input-provenance.json`, `balance-evidence.json`, `audit-balance.py`, and `lithium-balance.csv`.
The provenance record retains each source URL and download hash.

From the repository root, run:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/electron-applicability/lithium_balance.rs -o /tmp/lithium-balance-tests
/tmp/lithium-balance-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/electron-applicability/lithium_balance.rs -o /tmp/lithium-balance
/tmp/lithium-balance /Users/noahs/Developer/plasma-private-data/open-adas/acd96_li.dat /Users/noahs/Developer/plasma-private-data/open-adas/scd96_li.dat > /Users/noahs/Developer/plasma-private-data/open-adas/lithium-balance.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python /Users/noahs/Developer/plasma-private-data/open-adas/audit-balance.py
```

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
The build retains its existing bundle-size warning. `git diff --check` passed.
This offline change has no browser runtime check.
