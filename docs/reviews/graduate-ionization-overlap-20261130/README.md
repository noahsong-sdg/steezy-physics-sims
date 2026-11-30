# Lithium ionization overlap comparison

**Date:** 30 November 2026, Pacific time.\
**Result:** The comparison completes at all 13 retained CCC energies, from 6 to 15 eV.\
**Admission:** No physical acceptance or app integration.

## Problem and comparison

The [Younger reference](../graduate-electron-data-20261129/README.md) reproduces its source equations and published calculation table.
That check does not assess disagreement with a separate scattering theory.
The retained CCC inventory supplies a ground-state lithium ionization response that overlaps the reference.

The new [auditor](../../../scientific/electron-applicability/audit_ionization_overlap.py) compares the existing Rust fit at the exact CCC energies.
It verifies the original response hash, target state, continuum channel, units, reference, and parsed CSV.
It converts cm² to m² and checks the Rust values against a separate evaluation of the published equation.
It checks that the inner-shell result is zero over this overlap.
No interpolation, extrapolation, or Maxwellian rate integration occurs.
This restricted comparison avoids adding another collision model before assessing the existing sources.

The Younger fit is higher at every retained energy.
Seven points are below 10 eV, where the paper reports disagreement with experiments.
These are two theoretical sources, not two independent measurements.
Their difference is a model discrepancy, not an experimental error bar or a probability distribution.
The comparison does not select a preferred source or qualify the full discharge calculation.
It also does not supply the missing wider elastic momentum-transfer data.

## Source definitions and limits

[Younger (1982), equations 1–2](https://doi.org/10.6028/jres.087.006) gives distorted-wave exchange fits for 2s and 1s ionization.
Its 2s threshold is 5.393 eV; the 1s threshold is 64.9 eV.
The original paper was reopened and its equation page was inspected visually.
The existing Rust coefficients and unit conversion agree with that page.

The retained [CCC response](https://atom.curtin.edu.au/cgi-bin/c4nick.in?element=Li&charge=I&process=ELECTRON_IMPACT&low=2s_dSz2szX2YS&upp=tics_TICSzticszTICS&data_type=cross&cs_unit=cm2) identifies Li I, initial 2s doublet S, final continuum, and cross sections in cm².
It cites [Bray (1994)](https://doi.org/10.1103/PhysRevA.49.1066).
The comparison uses that retained response, not a newly retrieved wider dataset.
Its native energy interval lies below the Younger inner-shell threshold.
Residual-ion branching and a complete kinetic collision set remain separate admission requirements.

## Reproduction and evidence

Source-dependent numerical values and their hashes remain in the existing restricted directory:
`/Users/noahs/Developer/plasma-private-data/ccc-lithium/ionization-overlap-evidence.json`.
This file records each ratio, source and executable hashes, and the absence of physical acceptance.
Neither the raw table nor the numerical comparison is added to the app or repository.
The auditor creates a new evidence file and refuses to overwrite an existing one.
Preserve the current evidence before a deliberately revised study.

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/electron-applicability/lithium_ionization.rs -o /tmp/lithium-ionization-overlap-20261130
python3 scientific/electron-applicability/audit_ionization_overlap.py /Users/noahs/Developer/plasma-private-data/ccc-lithium /tmp/lithium-ionization-overlap-20261130
```

Four synthetic Python controls pass: source conversion with stale persisted CSV rejection, changed raw-response rejection, exact energy and inner-shell checks, and stale fit-output rejection.
Three existing Rust tests pass, including the twelve published fit-table comparisons.
The first synthetic fixture used a separately rounded decimal after unit conversion and failed exact source-chain equality.
The fixture now writes the actual conversion result; the auditor keeps exact equality with the parsed source.
No physical criterion changed.

## Remaining requirement

Acquire applicable wider collision data and compare source definitions before joining datasets.
Assess electron-distribution shape, missing-energy contributions, and inelastic channel consistency before discharge coupling.
Retain the observed theory disagreement in any later sensitivity study.

## Repository checks

`python3 -m unittest discover -s scientific/electron-applicability -p test_ionization_overlap.py -v` passes all four controls.
The existing `lithium_ionization.rs` test binary passes all three tests.
The native 13-node comparison completes and writes its local evidence file.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
Both documents' local evidence links exist, and `git diff --check` passes.
The build retains its existing large-chunk warning.
No browser behavior changes or new browser runtime verification occurs.
