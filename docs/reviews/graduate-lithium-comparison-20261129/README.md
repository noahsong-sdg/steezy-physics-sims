# Independent lithium rate comparison

## Purpose and result

The existing Younger reference verifies numerical integration but lacks an independent theory comparison.
The new Rust command compares its 2s rate with a state-resolved OPEN-ADAS ground-to-ground rate.
All seven declared native temperature nodes were available. The comparison completed without interpolation.
Ten Rust tests passed. A separate Python parser checked all seven selected rates and CSV arithmetic.
No physical agreement threshold was declared. This report therefore makes no physical acceptance decision.

## Physical definitions

Use [the dataset description](https://open.adas.ac.uk/element/detail/adf07/szd02%5D%5Bli/szd02%5D%5Bli_li0.dat) for transition identity and provenance.
ISEL 1 connects neutral lithium ground state to the lithium-ion ground state.
The source describes a ground-to-ground cross section scaled to a time-dependent calculation.
This is a theoretical comparison, not an independent experimental measurement.

The [ADF07 format](https://open.adas.ac.uk/man/appxa-07.pdf) specifies temperatures in eV and rate coefficients in cm³/s.
The parser converts rate coefficients to m³/s by multiplying by 1e-6.
It checks charge states, initial and final state indices, transition index, table size, positivity, and increasing temperatures.
It reads only the first transition. It is not a general ADF07 reader.
Synthetic tests check units, state mismatch, repeated nodes, missing values, and nonpositive or nonfinite values.
The original rate command retains its public CLI behavior.

This restricted parser avoids an unnecessary general atomic-data framework.
Exact native nodes avoid an additional interpolation assumption.
The comparison uses the previously checked threshold-scaled integration at the declared resolution.
It does not compare inner-shell ionization or infer net charge-state production.

## Local evidence and reproduction

The [OPEN-ADAS terms](https://open.adas.ac.uk/terms-and-conditions) restrict data redistribution and website incorporation.
Downloaded data, numerical results, and their hashes remain outside this repository.
Their local directory is `/Users/noahs/Developer/plasma-private-data/open-adas`.
The evidence record is `comparison-evidence.json`; the table is `lithium-comparison.csv`.
These local artifacts are not distributed with the app.

From the repository root, run:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/electron-applicability/lithium_comparison.rs -o /tmp/lithium-comparison-tests
/tmp/lithium-comparison-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/electron-applicability/lithium_comparison.rs -o /tmp/lithium-comparison
/tmp/lithium-comparison /Users/noahs/Developer/plasma-private-data/open-adas/szd02-li_li0.dat > /Users/noahs/Developer/plasma-private-data/open-adas/lithium-comparison.csv
```

## Remaining requirements

Review theoretical differences and source applicability before selecting reaction data.
Effective recombination requires its own density-dependent definition and admission checks.
Electron energy balance, wall losses, excited states, and applicable observations remain open.
This comparison does not establish discharge closure or permit new app claims.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
`git diff --check` passed. The build retains its existing bundle-size warning.
No browser behavior changed. No browser runtime check was run for this offline command.
