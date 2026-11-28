# Antares experience: evidence and limits

28 November 2026, Pacific time.

## Requirement evidence

| Requirement | Current artifact and direct evidence |
| --- | --- |
| Match the Marathon learning approach | `ANTARES-PLAN.md` records predict, adjust, inspect, explain, compare. `MARATHON-SIMULATOR-SCOPE.md` supplies the reference for separating public architecture, assumptions, calculations, and validation. |
| Broad introduction before the materials study | `antares.html` and `antares-lessons.ts` expose all seven publicly described R1 components. Each component has a question, control, explanation, plot, and model limit. |
| Rendering and linked explanations | `antares-scene.ts`, `antares-ui.ts`, and `antares-learning.ts` connect selection, orbit controls, cutaway, separate components, heat-flow playback, TRISO layers, and atomic views. Scene tests check scale visibility, geometry, and camera framing. |
| Accelerator relevance without an invented reactor coupling | `antares-accelerator.ts` and its lesson distinguish electric acceleration, vacuum, and magnetic charge forces. The separate SBIR program has its own source link and limits. |
| Narrow materials question suited to MD/DFT experience | `ANTARES-MATERIAL-SOURCES.md` traces original potential, defect, transport, and measurement sources. The app connects TRISO SiC to vacancy formation and finite-cell heat transport. DFT values remain source evidence, not new calculations. |
| Reproducible benchmark | Locked Python/LAMMPS dependencies, source hashes, runners, raw records, and analysis scripts retain the calculation. The zero-temperature potential and vacancy checks compare against the original potential paper. The transport method is a declared local NEMD calculation, not a reproduction of Wang's equilibrium method. |
| Defect-dependent transport calculation | Both declared 1920 ps records complete. The raw comparison checks matched settings and vacancy identity. Both pass 15 unchanged local screens. The result is inconclusive as a physical vacancy effect. |
| Atomic rendering from calculated data | The vacancy export contains 161 identified frames, 432 silicon atoms, and 431 carbon atoms. Its trajectory hash matches the raw file. The browser checks playback, duration, sampling interval, download, and switching back to the perfect reference. |
| Separate fact, assumption, illustration, and result | Company architecture links, generic schematic notices, teaching-model limits, source tables, calculated records, and failed numerical screens remain distinct. Vacancy fraction is not an irradiation dose. |
| Verify calculations and the browser learning flow | All 48 Antares TypeScript tests and all 43 Python tests pass. Typecheck and build pass. All 64 desktop and phone browser checks pass in 1.8 minutes. `ANTARES-STATUS.md` records the exact commands. |
| Optimize the work | `ANTARES-PERFORMANCE.md` records force-kernel profiling and isolated MPI benchmarks. No live production run or scientific acceptance criterion changed. |

## Completed vacancy comparison

The perfect reference gives 4.2265165763 W/(m K).
The one-carbon-vacancy cell gives 4.3856519831 W/(m K).
The relative change is +3.765166987 percent.
The vacancy paths give 4.0621225437 and 4.7091814226 W/(m K).
Both records pass every declared local screen.
No effect threshold or statistical-significance criterion was declared.

Each cell has its own equilibrium volume.
Equal seed numbers do not create paired initial velocities after removal and atom-ID compaction.
One trajectory per cell does not establish a physical vacancy effect.
The result must not become a conductivity-versus-dose law or an Antares operating prediction.
The much larger bulk source values remain visible and unresolved.

All 23 public transport records match a fresh canonical export from their raw records.
The public comparison matches the raw comparison report byte for byte.
The vacancy snapshot trajectory hash, complete endpoint, and species counts also match.
A first audit filter used the wrong record kind and checked zero transport records.
The corrected audit requires exactly 23 records and passes.

## Reproduce the declared transport pair

Use the environment and potential download instructions in `ANTARES-MATERIAL-SOURCES.md`.
Keep the locked dependencies and verify the potential hash before execution.
Run from the repository root. Use new output directories.
These full calculations take substantial CPU time.

```sh
scientific/antares/.venv/bin/python scripts/antares/sic_transport.py --output scientific/antares/runs/reproduce-perfect-1920ps --potential scientific/antares/sources/SiC_Erhart-Albe.tersoff --measurement 25600000
scientific/antares/.venv/bin/python scripts/antares/sic_transport.py --output scientific/antares/runs/reproduce-vacancy-1920ps --potential scientific/antares/sources/SiC_Erhart-Albe.tersoff --measurement 25600000 --carbon-vacancy
scientific/antares/.venv/bin/python scripts/antares/analyze_transport.py scientific/antares/runs/reproduce-perfect-1920ps
scientific/antares/.venv/bin/python scripts/antares/analyze_transport.py scientific/antares/runs/reproduce-vacancy-1920ps
scientific/antares/.venv/bin/python scripts/antares/compare_transport_vacancy.py scientific/antares/runs/reproduce-perfect-1920ps scientific/antares/runs/reproduce-vacancy-1920ps --output scientific/antares/reproduced-vacancy-comparison.json
```

The comparator regenerates both analyses from complete raw data.
Its exit status confirms report generation, not a scientifically significant vacancy effect.
Changes in hardware, LAMMPS, or parallel decomposition can change the trajectory.
Retain those versions and all failed checks when comparing a new calculation.

## Verification commands

```sh
node_modules/.bin/tsx --test tests/antares-*.test.ts
scientific/antares/.venv/bin/python -m unittest discover -s scripts/antares -p 'test_*.py'
npm run typecheck
npm run build
PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts
```

Run the preview before the browser command.
Complete the build before browser verification; the preview serves `dist`.
The build retains its existing large-chunk warning.
The desktop and phone vacancy screenshots show readable labels and the rendered periodic cell.
