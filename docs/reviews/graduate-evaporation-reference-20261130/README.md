# Lithium evaporation formula and published calculation comparison

## Decision

The formula implementation passes its independent numerical check.
The published calculation comparison remains unresolved.
No physical surface coefficient or app default changes.
The preceding synthetic surface campaigns remain separate.

## Source evidence

[Knaster, Kanemura, and Kondo (2016)](https://pmc.ncbi.nlm.nih.gov/articles/PMC5144822/) provide Equation 5 and Table 1.
They use an evaporation model factor of 1.66.
Their table reports 0.0000373 and 0.000806 g/cm²/day at 523 and 574 K.
The annual calculation uses 70 percent availability, hot area 260 × 230 mm², and cold area 260 × 170 mm².
The reported annual mass is 76.7 g.
These values are calculations, not the unpublished ELTL measurements discussed in that paper.
Full-text equation and table text were inspected through web results.
A later PMC request returned a browser challenge. No challenge was bypassed.

The [NIST lithium record](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7439932&Mask=4&Type=ANTOINE&Plot=on) supplies a separate saturation-pressure fit.
It uses bar and kelvin, with coefficients 4.98831, 7918.984, and -9.52 over 298.14–1599.99 K.
The selected fit comes from Hicks (1963).
The NIST page does not provide a numerical uncertainty for this fit.

## Our calculation and discrepancy

The Rust reference reuses the existing admitted pressure function.
Only its crate-level visibility changes; its formula and domain remain unchanged.
The mass flux is `eta p_sat sqrt(M / (2 pi R T))`.
The conversion from kg/m²/s to g/cm²/day multiplies by 8640.
The model factor can exceed one. It is not a sticking probability.
No incident lithium flux is included in this comparison.
Total chamber pressure cannot substitute for lithium partial pressure.

| Temperature | NIST-based rate, g/cm²/day | Difference from source table |
| --- | --- | --- |
| 523 K | 0.00002661945 | -28.63 percent |
| 574 K | 0.00062859008 | -22.01 percent |

The pressure inputs implied by the table are 5.1598e-6 and 1.1681e-4 Pa.
These are inverse calculations. They are not measurements or newly admitted vapor-pressure data.
Different pressure inputs can explain the areal-rate difference algebraically.
This comparison does not establish which inputs the authors used.

A separate annual arithmetic check gives:

`365 × 0.7 × (598 × 0.000806 + 442 × 0.0000373) = 127.36026 g`.

The same integration with our NIST-based rates gives 99.04781 g.
Dividing the table-based integral by 1.66 gives 76.72305 g.
That proximity suggests a factor inconsistency, but it does not prove the authors' calculation path.
Do not fit our model factor to remove either discrepancy.
A source clarification or traceable original calculation is still required.

## Verification and reproduction

All seven Rust tests pass, including three inherited pressure/applicability tests.
Tests cover units, fit boundaries, invalid inputs, zero factor, factor scaling, and temperature ordering.
The independent Python calculation uses logarithmic pressure and flux expressions.
Its largest relative formula difference is 2.91e-15, below the declared 1e-12 numerical tolerance.
The loader rejects stale, duplicate, missing, and nonfinite inputs.

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/evaporation.rs -o /tmp/lithium-evaporation-tests
/tmp/lithium-evaporation-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/evaporation.rs -o /tmp/lithium-evaporation
/tmp/lithium-evaporation > output/graduate-evaporation-reference-20261130/results.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_evaporation.py
```

The output directory retains rows, audit output, formula checks, annual calculations, and source/input hashes.
The [protocol](../../requirements/studies/S-01-EVAPORATION-REFERENCE.md) records the exploratory status before implementation.
The initial discrepancy was already observed. No physical agreement threshold was predeclared.

## Next physical gate

Obtain applicable evaporation measurements with temperature, area, detector response, and uncertainty.
Separate bulk-film evaporation from substrate-bound desorption.
Establish the local gas distribution before assigning incident particle and energy fluxes.
Keep any measured hot-wall rate, film-area relation, and isotope effect unadmitted until supported.

The preceding applicability executable reproduces its saved six-case CSV byte for byte.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` pass.
The existing build chunk-size warning remains.
No browser execution path changed.
