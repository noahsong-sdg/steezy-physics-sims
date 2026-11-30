# Annular electrical reference — 30 November 2026

## Result and scope

The [declared study](../../requirements/studies/S-01-ANNULAR-ELECTRICAL.md) tests 81 synthetic homogeneous annuli.
Each implementation uses three resolutions, which gives 243 rows per campaign.
The Rust quadrature passes the closed-form and refinement criteria.
The default TypeScript comparison fails 18 absolute-error checks.
The separately declared comparison at relative tolerance 2e-13 passes all original output criteria.
The app default remains unchanged.

These results verify numerical response under prescribed conductivity and rotation.
They do not establish lithium conductivity, discharge closure, radial equilibrium, or experimental device performance.

## Physical interpretation

Charge continuity fixes radial current as I/(2 pi r L).
The voltage includes the motional field from rotation.
Electrode power equals resistive heat plus signed mechanical power.
Generator cases retain negative mechanical power and can return electrical power.
Open-circuit rotation produces voltage without resistive heat.

The azimuthal Hall current has zero divergence in this axisymmetric reference.
Thus, it does not change potential at fixed perpendicular dissipative conductivity.
Its radial magnetic force can require a pressure contribution.
That contribution is not total pressure or net vector thrust.
The reference does not solve radial force balance.

## Precision finding

The solver scales its residual target by the full electrical forcing.
Net current depends on cancellation between electrical and motional fields.
A small residual relative to the forcing can therefore exceed an absolute target for the remaining current.
In simple terms, two larger terms nearly cancel; their small difference needs more precision.

The existing public tolerance option resolves the observed errors.
This is the smallest supported change for this study.
Changing the default for every app calculation would require evidence about its cost and required output precision.
Changing the physical equations would not address this numerical cause.
No acceptance budget was widened.

| Observable | Default maximum absolute error | Tight maximum absolute error | Budget |
|---|---:|---:|---:|
| Current, A | 5.5082e-10 | 1.4746e-12 | 1e-10 |
| Potential, V | 9.0380e-10 | 1.0310e-11 | 1e-8 |
| Heat, W | 3.3307e-16 | 2.2204e-16 | 1e-9 |
| Torque, N m | 1.8038e-13 | 6.6830e-16 | 1e-9 |
| Mechanical power, W | 1.8038e-9 | 6.6835e-12 | 1e-9 |
| Electrode power, W | 1.8051e-9 | 4.1970e-11 | 1e-9 |
| Energy residual, W | 3.3976e-11 | 3.5330e-11 | 1e-9 |

The largest finest-grid Rust relative error is 1.1847e-11 against a 1e-8 budget.
The largest normalized Rust power residual is 2.7942e-15 against a 1e-10 budget.
Four Rust tests cover open circuit, signed power, Hall-force reversal, and invalid inputs.
Ten persisted-output controls reject stale headers, missing rows, duplicate rows, nonfinite values, and undeclared grids.
The current-solver regression checks the rotating open-circuit case with explicit precision.

## Evidence and reproduction

The [original evidence](../../../output/graduate-annular-electrical-20261130/evidence.json) retains the default failures.
The [comparison evidence](../../../output/graduate-annular-electrical-tight-20261130/comparison-evidence.json) records both campaigns separately.
Original executed source snapshots remain beside the original CSV files.
Their hashes must match the original evidence before the comparison audit runs.
The snapshots preserve execution history; their relative imports assume their original source locations.

Build `scientific/electrical-boundaries/annular.rs` with `rustc -O`.
Run the binary without arguments to reproduce the Rust CSV.
Run `tsx scripts/study-annular-electrical.ts NEW_DIRECTORY 2e-13` to reproduce the tighter TypeScript campaign.
Use a new directory because the runner refuses to replace an existing directory.
Run `scientific/electrical-boundaries/audit_annular.py` with the scientific Python environment to audit retained outputs.
The audit requires NumPy and writes only the follow-up comparison evidence.

Electron energy, ionization, physical collision data, species extraction, and experimental validation remain open.

## Repository checks

The four focused current-solver test files pass all 13 tests.
`rustc --test scientific/electrical-boundaries/annular.rs` passes all four tests.
The comparison audit passes its follow-up criteria and retains the failed default status.
`npm run typecheck`, `npm run typecheck:infrastructure`, and `npm run typecheck:tests` pass.
`npm run build`, `npm run check:site`, and `git diff --check` pass.
The build retains its existing large-chunk warning.
No browser check was required for this offline study and test-only app change.
