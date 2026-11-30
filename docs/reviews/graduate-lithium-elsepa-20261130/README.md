# Native lithium scattering reproduction: partial evidence

Date: 30 November 2026. Status: seven of fourteen lithium cases audited; remaining cases pending.

## Result and limits

The [official ELSEPA 2020 archive](https://data.mendeley.com/datasets/w4hm5vymym/1) is available locally.
The downloaded bytes match the official size and SHA-256 recorded in the [protocol](PROTOCOL.md).
The official dataset metadata states CC BY-NC 3.0.
Vendor source and data remain local personal research files.
The archive contains the 2020 update and RADIAL source, rather than only the original 2005 solver.

Native gfortran compilation succeeds with the supplied command and unchanged source.
Vendor warnings include numeric conversions, integer division, and arrays placed in static storage.
The calculations use separate sequential processes.
The five supplied 1 keV mercury integrated values reproduce exactly at printed precision.
This establishes a native reference reproduction, not experimental validation.

The declared LDA-I lithium runs completed at 5, 10, 15, 20, 100, 300, and 1000 eV.
All 28 candidate channel comparisons pass the prospective reproduction screen.
The compared channels are elastic, momentum-transfer, viscosity, and absorption cross sections.
The [partial summary](../../../output/graduate-lithium-elsepa-20261130/partial-evidence-summary.json) preserves values, tolerances, source identities, and file hashes.
The same-method agreement supports the candidate table's computational origin.
It does not establish physical accuracy or resolve the candidate total-definition conflict.

ELSEPA explicitly warns that results below 100 eV have questionable reliability.
The calculation does not remove that warning or modify the low-energy guard.
Missing low-energy coverage and resolved inelastic channels remain open.
The app's physical admission gate remains closed.

## Separate native total check

The supplied mercury reference fails the declared native total check beyond printed precision.
All seven completed lithium cases also fail that check.
These failures remain recorded; the audit does not replace the total or widen the criterion.

The source execution path explains why this is distinct from the candidate workbook's channel-sum conflict.
In `DPWAI0`, ELSEPA calculates elastic scattering from partial-wave amplitudes.
It calculates the total from the forward amplitude and defines absorption as total minus that elastic result.
The outer routine then reports an elastic integral from the tabulated differential cross section through `SMOMLL`.
Thus the displayed elastic and absorption values use different numerical elastic estimates.
Their sum need not equal the displayed total within decimal rounding alone.
The retained arithmetic therefore requires an integration-error assessment before a stronger numerical acceptance claim.
This trace does not prove that every remaining discrepancy is harmless.

In simple terms, the native output combines two numerical ways to calculate elastic scattering.
The earlier candidate workbook instead adds elastic angular moments as additional channels.
Those are different issues and require different assessments.
The auditor records the native failed check separately from source parsing.
A regression retains the supplied mercury example, so successful parsing cannot hide the failed total check.
This preserves usable comparison evidence without treating numerical disagreement as a malformed source file.

## Interrupted run and continuation

The first seven-energy batch reached its 300-second process limit during the 1 keV case.
The operating system process stopped; this was not an observation timeout.
The original six completed files, interrupted output, input deck, and terminal record remain unchanged.

`run_elsepa_followup.py` starts a separate 1 keV completion with the same physical settings.
It then runs all seven declared LDA-II energies.
Each native process has a 900-second limit and a separate execution record.
The separate 1 keV completion succeeds in 83 seconds.
The second model is still running; no complete fourteen-case result is claimed here.

The full auditor requires both successful terminal records and exact input decks.
It checks output energy, projectile, target, absorption model, channel identities, and source/archive identities.
It refuses to overwrite an existing audit report.
It uses the separate resumed output explicitly and does not overwrite the interrupted original.

After the follow-up is terminal, run:

```sh
python scientific/electron-applicability/audit_elsepa.py /Users/noahs/Developer/plasma-private-data/elsepa-2020 /Users/noahs/Developer/plasma-private-data/lithium-opm-2025 /Users/noahs/Developer/plasma-private-data/elsepa-2020/full-audit.json
```

Use a Python environment with openpyxl.
Keep all failed criteria and report both absorption choices.
Do not choose a model to improve agreement after seeing its results.

## Checks

- `python3 -m unittest test_audit_elsepa test_audit_lithium_opm`: twelve tests pass.
- Tests reject stale target, energy, projectile, absorption model, duplicate channels, and impossible elastic moments.
- The native total regression preserves failure separately from valid parsing.
- `python3 -m py_compile audit_elsepa.py run_elsepa_followup.py`: pass.
- `npm run typecheck`: pass.
- `npm run typecheck:infrastructure`: pass.
- `npm run build`: pass, with the existing large-chunk warning.
- `npm run check:site`: pass; this is an asset check, not a browser runtime check.

No app physics, restricted CCC source, or frozen numerical helper changed.
