# Transient lithium reaction reference

## Problem and implementation

The equilibrium calculation does not describe population changes during a finite exposure.
The new Rust command solves four adjacent charge states at fixed electron density and temperature.
It reuses the complete unresolved ADF11 parser without changing the equilibrium command's behavior.

The governing equation is `df/dt = Q f`.
For transition z, the upward rate is `ne S[z]` and the downward rate is `ne A[z+1]`.
Each transfer removes and adds the same number of lithium nuclei.
The generator Q has zero column sums and nonnegative off-diagonal entries.
Electron density in cm^-3 and coefficients in cm³/s give rates in s^-1.

Each step solves `(I - dt Q) f_new = f_old` with tridiagonal elimination.
Backward Euler supports stiff adjacent reactions and preserves nonnegative populations in exact arithmetic.
The command rejects invalid inputs, pivots, and populations. It does not clip or renormalize populations.
Four states require only fixed-size arrays; a general reaction-network framework is unnecessary here.

Effective coefficients assume eliminated excited populations have the required response.
The [ADF11 definition](https://open.adas.ac.uk/adf11) does not establish that assumption for this device's transients.
This work checks the numerical equations at prescribed conditions. Physical applicability remains open.

## Declared campaign and result

Use the same 400 native density–temperature nodes as the equilibrium reference.
Start from either all-neutral or fully stripped lithium.
For each start, use durations 0.1, 1, and 10 divided by the largest outgoing reaction rate.
These durations probe the fast reaction scale. They do not establish full relaxation to equilibrium.
Use 256, 512, and 1,024 steps for each case.

All 2,400 cases completed at all three resolutions, producing 7,200 endpoint records.
A separate Python calculation constructs Q and uses SciPy's matrix exponential for the reference.
It verifies source hashes before reading the rate tables.

| Steps | Maximum absolute charge-fraction error |
| --- | ---: |
| 256 | 0.00145945 |
| 512 | 0.000730187 |
| 1,024 | 0.000365208 |

All case errors decrease or remain below the declared 1e-12 numerical-indifference allowance.
All finest errors pass the declared 1e-3 criterion.
The maximum inventory residual over all steps is 2.44e-13, below the 1e-10 criterion.
Eight Rust tests passed, including inherited parser tests and new zero-rate, analytic-relaxation, equilibrium, and invalid-input tests.

## Evidence and reproduction

The [OPEN-ADAS terms](https://open.adas.ac.uk/terms-and-conditions) restrict redistribution and website incorporation.
Keep input data and numerical tables outside the repository.
Local evidence is in `/Users/noahs/Developer/plasma-private-data/open-adas`.
Files include `lithium-transient.csv`, `audit-transient.py`, and `transient-evidence.json`.
The evidence records source provenance, output hashes, and numerical criteria.

From the repository root, run:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/electron-applicability/lithium_transient.rs -o /tmp/lithium-transient-tests
/tmp/lithium-transient-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/electron-applicability/lithium_transient.rs -o /tmp/lithium-transient
/tmp/lithium-transient /Users/noahs/Developer/plasma-private-data/open-adas/acd96_li.dat /Users/noahs/Developer/plasma-private-data/open-adas/scd96_li.dat > /Users/noahs/Developer/plasma-private-data/open-adas/lithium-transient.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python /Users/noahs/Developer/plasma-private-data/open-adas/audit-transient.py
```

## Remaining scope

Electron balance, quasineutrality, electrical drive, energy balance, and wall losses remain open.
No device measurement comparison follows from the numerical reference.
No new numerical result enters the app.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
`git diff --check` passed. The build retains its existing bundle-size warning.
The rebuilt equilibrium command produced byte-identical CSV output for the retained input files.
This offline change has no browser runtime check.
