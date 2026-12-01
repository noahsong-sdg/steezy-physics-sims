# Multilevel populations under prescribed radiation

Date: 30 November 2026. Status: declared numerical controls pass; transport and physical admission remain open.

## Problem and root cause

The earlier population generator adds spontaneous downward decay only.
It has no directed radiative upward rate or stimulated downward rate.
In simple terms, atoms can emit light in that model, but cannot respond to a supplied radiation field.
This is appropriate for its zero-occupation assumption, but incomplete for a future coupled radiation calculation.

Add optional `J upper lower occupation` input records to the existing generator.
The occupation is a dimensionless line-profile mean, not intensity in SI units.
The upward rate is `(g_upper/g_lower)*A*J`; the downward rate is `A*(1+J)`.
The [Einstein relations and multilevel equations](https://lweb.cfa.harvard.edu/~avrett/nonltenotes.pdf), PDF pages 4–6 and 15–16, supply the basis.
The change reuses the existing population solve and collision conversion.
It checks these necessary rate terms without adding an unqualified escape multiplier or a separate population implementation.
It does not solve the radiation field.

## Execution path and boundaries

The native reader stores each supplied occupation once.
With a density record, the generator requires a matching Einstein A transition, checks nonnegative finite occupation, and adds both directed rates and diagonal outflows.
Without density, radiation and occupation records are rejected.
Nonfinite total frequencies are rejected before normalization.
At exactly zero occupation, the original spontaneous-rate operations are retained.
The original input records and output columns are unchanged.

## Completed evidence

All 39 prospective synthetic cases pass: twelve analytic two-state comparisons and 27 independent three-state assemblies.
The nine equal-temperature three-state cases also match Boltzmann equilibrium.
All populations satisfy the declared physical interval and normalization criteria.
The [case table](summary.csv), [summary](summary.json), and [protocol](PROTOCOL.md) distinguish the checks.
All 78 retained synthetic input/output identities were verified after completion.

All 25 earlier private zero-occupation radiation inputs and five collision-only inputs reproduce byte-identical outputs; see [compatibility](compatibility.json).
No restricted source values or populations are added to public evidence or app assets.

| Measure | Maximum across synthetic cases |
| --- | ---: |
| populationError | 3.05311332e-16 |
| analyticError | 1.11022302e-16 |
| boltzmannError | 2.22044605e-16 |
| normalizationError | 1.11022302e-16 |
| energyError | 5.36993667e-16 |
| columnResidual | 2.39201932e-16 |
| stationaryResidual | 1.73472348e-16 |
| scaleError | 2.22044605e-16 |

The energy residual sums collision exchange and net prescribed-field exchange.
Its denominator sums absolute directed energy fluxes.
It verifies a conservative ledger, not relative accuracy in a small net energy exchange.
Externally prescribed radiation can heat or cool the maintained electron bath through the atoms.
This exchange is not spontaneous luminosity or escaped boundary power.

## Checks and limits

The scientific Python environment runs these checks:

```sh
python -m unittest discover -s scientific/electron-applicability -p 'test_*radiation.py'
python -m unittest discover -s scientific/electron-applicability -p 'test_lithium_populations.py'
python scientific/electron-applicability/check_prescribed_radiation.py /tmp/prescribed-radiation docs/reviews/graduate-prescribed-radiation-20261130/summary.json /Users/noahs/Developer/plasma-private-data/prescribed-radiation-20261130
```

Six radiation tests and six earlier population tests pass.
Three Rust tests pass after compiling `lithium_populations.rs` with `rustc --edition=2021 --test`.
Regression controls cover nonzero occupation, explicit zero compatibility, duplicate/orphan/reversed/invalid-index/negative/nonfinite records, missing density, and overflow.
The synthetic campaign uses a fresh directory to preserve previous inputs and outputs.
Do not rerun into the completed directory.

This separate native path changes no app calculation, persisted schema, network request, or data permission.
Self-consistent multilevel transport, spatial qualification, missing charge channels, electron-energy feedback, applicable rates, device evidence, and app admission remain open.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
The changed generator and reader paths were reviewed for matching transitions, conserved column sums, physical rate signs, overflow, and unchanged zero-occupation behavior.
