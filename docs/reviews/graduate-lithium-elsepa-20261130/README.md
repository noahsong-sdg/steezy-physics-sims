# Native lithium scattering reproduction and total arithmetic

Date: 30 November 2026. Status: fourteen native cases audited; physical admission remains open.

## Result

The [official ELSEPA 2020 archive](https://data.mendeley.com/datasets/w4hm5vymym/1) is available locally.
Its bytes match the official size and SHA-256 recorded in the [run protocol](PROTOCOL.md).
The full audit verifies all 221 extracted vendor files against that archive.
The official dataset metadata states CC BY-NC 3.0.
Vendor source and data remain local personal research files.

Native gfortran compilation succeeds with the supplied command and unchanged source.
Vendor warnings include numeric conversions, integer division, and arrays placed in static storage.
The calculations use separate sequential processes.
The five supplied 1 keV mercury integrated values reproduce exactly at printed precision.
This establishes a native reference reproduction, not experimental validation.

Both declared absorption models completed at 5, 10, 15, 20, 100, 300, and 1000 eV.
The [completion summary](../../../output/graduate-lithium-elsepa-20261130/completion-evidence-summary.json) records identities, counts, and execution records.
The earlier [partial summary](../../../output/graduate-lithium-elsepa-20261130/partial-evidence-summary.json) remains unchanged as historical evidence.

| Native absorption choice | Candidate channel comparisons within the prospective screen | Interpretation |
| --- | --- | --- |
| LDA-I: electron-hole excitations | 28 of 28 | Reproduces the candidate elastic, momentum-transfer, viscosity, and absorption columns at the seven tested nodes. |
| LDA-II: full dielectric response | 0 of 28 | Does not reproduce those candidate values under the other fixed settings. |

This same-method agreement supports the candidate table's computational origin.
It does not establish that LDA-I is more physically accurate than LDA-II.
No model was selected for app use from this comparison.
The paper does not supply a complete input deck; declared native defaults remain explicit assumptions.
ELSEPA explicitly warns that results below 100 eV have questionable reliability.
The calculation does not remove that warning or modify the low-energy guard.

## Native total discrepancy and its cause

The supplied mercury reference fails the original native total check beyond printed precision.
All fourteen lithium cases also fail that check.
These failures remain recorded; the audit does not replace the total or widen the original criterion.

The source execution path explains why this differs from the candidate workbook's channel-sum conflict.
In `DPWAI0`, ELSEPA calculates elastic scattering from partial-wave amplitudes.
It calculates the total from the forward amplitude and defines absorption as total minus that elastic result.
The outer routine then reports an elastic integral from the tabulated differential cross section through `SMOMLL`.
Thus the displayed elastic and absorption values use different numerical elastic estimates.
Their sum need not equal the displayed total within decimal rounding alone.

The separate [arithmetic protocol](TOTAL-PROTOCOL.md) uses decimal tokens and their exact printed rounding radii.
It checks partial-wave balance, header agreement, and decomposition of the displayed total residual.
All fourteen cases pass all five identities: 70 arithmetic checks pass.
The tabulated elastic estimate differs from the partial-wave estimate by 0.00314–0.00880% for LDA-I.
The corresponding LDA-II range is 0.00422–0.01368%.
These are differences between native numerical estimates, not cross-section uncertainty estimates.
The decomposition explains the retained residual; it does not establish angular convergence or physical accuracy.

In simple terms, the native output combines two numerical ways to calculate elastic scattering.
The earlier candidate workbook instead adds elastic angular moments as additional channels.
Those are different issues and require different assessments.
The auditor records failed numerical checks separately from malformed source data.
Regression tests preserve the original failure while checking its arithmetic explanation.
This retains the evidence without rewriting vendor results or changing existing acceptance limits.

## Interrupted run and reproduction

The first seven-energy batch reached its 300-second process limit during the 1 keV case.
The operating system process stopped; this was not an observation timeout.
The original six completed files, interrupted output, input deck, and terminal record remain unchanged.
A separate 1 keV completion succeeds in 83 seconds with identical physical settings.
The second absorption-model batch succeeds in 310 seconds.
Neither completion reached its separate 900-second process limit.
No native study remains running.

The full auditor requires successful terminal completion records and exact input decks.
It checks output energy, projectile, target, absorption model, source/archive identities, and executable identity.
It uses the separate resumed output explicitly and does not overwrite the interrupted original.
Both auditors refuse to overwrite an existing audit report.
Raw output, detailed comparisons, and arithmetic audits remain in the private source directory.
The public completion summary records their hashes.

Use a Python environment with openpyxl for the full source audit.
Use fresh output names when reproducing these commands:

```sh
python scientific/electron-applicability/audit_elsepa.py /Users/noahs/Developer/plasma-private-data/elsepa-2020 /Users/noahs/Developer/plasma-private-data/lithium-opm-2025 /Users/noahs/Developer/plasma-private-data/elsepa-2020/full-audit.json
python scientific/electron-applicability/audit_elsepa_totals.py /Users/noahs/Developer/plasma-private-data/elsepa-2020 /Users/noahs/Developer/plasma-private-data/elsepa-2020/total-arithmetic-audit.json
```

## Checks and remaining work

- `python3 -m unittest test_audit_elsepa_totals test_audit_elsepa test_audit_lithium_opm`: sixteen tests pass from `scientific/electron-applicability`.
- Tests cover display rounding, preserved failures, stale or duplicate energy blocks, changed absorption, and changed tabulated elastic values.
- Existing native-source tests reject stale target, projectile, absorption model, duplicate channels, and impossible elastic moments.
- Full native audit: fourteen cases, 221 vendor files, five reference checks, and 28 matching candidate channel comparisons.
- Full arithmetic audit: fourteen cases and 70 matching arithmetic identities.
- `python3 -m py_compile scientific/electron-applicability/audit_elsepa_totals.py`: pass.
- `npm run typecheck`: pass.
- `npm run typecheck:infrastructure`: pass.
- `npm run build`: pass, with the existing large-chunk warning.
- `npm run check:site`: pass; this checks assets rather than browser runtime behavior.

The wider momentum-transfer column remains an unqualified theoretical candidate.
Its total-definition conflict remains unresolved for physical use.
Applicable independent comparisons, low-energy coverage, resolved inelastic channels, and distribution/electrical closure remain open.
No app physics, restricted CCC source, or frozen numerical helper changed.
