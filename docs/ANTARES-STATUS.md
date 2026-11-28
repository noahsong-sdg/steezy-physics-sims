# Antares implementation status

27 November 2026, Pacific time.

## Current verification record

This section supersedes the earlier intermediate records below.

### Completed vacancy lesson and verification

28 November 2026, Pacific time.
The declared vacancy run completes 1920 ps with process exit 0.
All 15 unchanged local checks pass.
The perfect and vacancy means are 4.2265165763 and 4.3856519831 W/(m K).
The vacancy mean is 3.765166987 percent higher. This is not an established physical vacancy effect.
The comparison retains separate equilibrium volumes, both heat paths, block variation, and both measurement halves.
No significance or effect threshold was declared.

The transport selector now uses the explicit vacancy reader for the defect record.
The perfect-crystal reader still rejects vacancy records.
The comparison lesson supplies both records, raw evidence, interpretation limits, and a direct atomic-view link.
The atomic viewer loads 161 actual vacancy snapshots, with 432 silicon and 431 carbon atoms.
The snapshot interval is 12 ps. It does not resolve atomic vibrations or phonon propagation.
The previous 480 ps perfect reference remains separately identified.

Verification commands and results:

- `node_modules/.bin/tsx --test tests/antares-*.test.ts`: 48 passed, zero failed.
- `scientific/antares/.venv/bin/python -m unittest discover -s scripts/antares -p 'test_*.py'`: 43 passed.
- `npm run typecheck`: exit 0.
- `npm run build`: exit 0, with the existing large-chunk warning.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`: 64 passed in 1.8 minutes.

All 23 public transport records match fresh canonical exports from raw data.
The vacancy snapshot hash, final time, and species counts match the raw trajectory.
The public comparison is byte-identical to the raw comparison report.
Desktop and phone vacancy screenshots were inspected; the cell, controls, and labels are readable.
The full requirement audit is `ANTARES-COMPLETION-AUDIT.md`.
Bulk conductivity, irradiation-dose mapping, and statistically established defect effects remain unverified.
No new DFT calculation, exact Wang-method reproduction, deployment, or proprietary Antares design is claimed.

### Explicit vacancy snapshot reader

`readSicVacancyTransportAtoms` revalidates the defect record before matching its snapshot identity.
The expected silicon count comes from the original lattice; the carbon count is one lower.
The existing perfect-crystal snapshot path retains equal species counts.
Both entry points share the existing run, parameter, hash, complete-time, position, and scientific-check matching.
The synthetic reader/renderer test verifies 432 silicon and 431 carbon instances, stale identity rejection,
and rejection of incorrect species counts. It is not evidence of calculated vacancy dynamics.
All 32 focused atom and transport tests pass. Typecheck and build return exit 0.
No defect playback or new calculated result is published in this step.

### Explicit vacancy transport reader

`readSicVacancyTransport` now validates a carbon-vacancy record separately from the perfect-crystal entry point.
It requires lattice dimensions, the one-site atom-count reduction, the removed original ID and position,
the declared selection and ID basis, and hashes for both creation structures.
It applies the existing complete-record transport validation and retains failed scientific screens.
The perfect-crystal reader still rejects explicit vacancies. No defect UI is connected yet.
Synthetic fixtures test reader behavior only and are not vacancy-calculation evidence.
The 24 transport-reader tests pass, including invalid provenance, stale atom counts, and incomplete data.
`npm run typecheck` and `npm run build` return exit 0.

### Full browser verification after the 1920 ps integration

The complete Antares suite passes: 60 desktop and phone cases in 1.7 minutes.
Command: `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`.
Two older assertions still expected the bath screen to fail without naming its duration.
They now require the distinction between the failed 480 ps and passing 1920 ps screens.
The initial suite exposed those four desktop/phone assertion failures; 56 other cases passed.
A subsequent run overlapped a build and had one unsuccessful atomic-data response, with 59 cases passing.
The final complete rerun ran after the build and passed all 60 cases.
`npm run typecheck` and `npm run build` both return exit 0.
Browser verification must follow the build because the preview serves its output directory.
No application behavior or scientific acceptance criteria changed in this correction.
The vacancy trajectory and defect-dependent transport integration remain incomplete.

### Completed 1920 ps bath-sampling study

All three declared runs completed with process exit 0 and 25600000 measurement steps.
Each passes all 15 local checks. Analysis, canonical export, and complete 480 ps prefix checks return exit 0.
The reference conductivity is 4.2265165763 W/(m K), the damping control is 4.1922215168 W/(m K),
and the reduced-gradient control is 4.3983125343 W/(m K).
The symmetric differences from the reference are 0.8147316 percent and 3.9837533 percent.
Both meet the unchanged 10 percent limit. The declared bath comparison returns exit 0.
Its raw report is `scientific/antares/bath-sensitivity-1920ps.json`.

Completed prefix reports are `scientific/antares/prefix-l12-480-to-1920ps-seed829173.json`,
`scientific/antares/prefix-l12-damping02-480-to-1920ps-seed829173.json`, and
`scientific/antares/prefix-l12-delta100-480-to-1920ps-seed829173.json`.
The earlier failed 480 ps results remain retained. The extensions are not independent replications.
This is an initial finite-cell sensitivity screen, not statistical equivalence or material validation.
The browser now exposes all three completed records, their full windows, and the passing bath-screen context.
Typecheck, build, and four targeted desktop/phone browser tests pass.
Canonical public bytes and all raw source hashes match for all three records.
Defect-dependent transport remains pending.

### Single-carbon-vacancy comparison started

The protocol declares one 1920 ps vacancy comparison before execution.
The run is `scientific/antares/runs/transport-l12-carbon-vacancy-1920ps-seed829173`.
It removes one carbon from 864 original sites and uses the reference settings and unchanged local screens.
It follows its own existing pressure-equilibration procedure. Equal seed numbers do not create paired atom velocities.
The finite-cell comparison does not resolve the discrepancy with bulk evidence or represent irradiation dose.
No completed defect-conductivity result is available.
The new raw comparison tool requires the declared ordered perfect/vacancy pair and both creation-structure hashes.
It retains failed checks, both branches, block variation, half stability, and the separate equilibrium volumes.
It reports no effect threshold or scientific pass verdict. Invalid conductivity has no ratio.
All 30 Python transport tests pass, including stale-duration and invalid-vacancy cases.
Typecheck and build pass; the build retains its large-chunk warning.

### Force-kernel performance investigation

The completed 480 ps reference spends 98.21 percent of measurement time in pair forces.
File output accounts for 0.02 percent. Reducing output would remove evidence with negligible speed benefit.
Three interleaved serial tests find no speed improvement from the installed serial `tersoff/omp` kernel.
Its initial forces, initial energy, final temperature, and energy drift match the standard kernel exactly.

A new isolated benchmark compares one, two, and four MPI processes from the same saved state.
MPI means Message Passing Interface. Each process computes part of the atomic system.
Two repeated tests with explicit TCP settings give median rates of 910.31, 1026.73, and 1501.98 steps/s.
The measured gains are approximately 13 percent and 65 percent for two and four processes.
Timings vary substantially under concurrent machine load. These are not guaranteed production speed improvements.
Initial force differences stay below 5.33e-15 eV/angstrom. Initial energy differences stay below 1.19e-11 eV.
The short energy-conserving trajectories do not qualify the reservoir method or conductivity.

The default MPI provider later fails at shutdown on interface `bridge101`.
Explicit subprocess settings `FI_PROVIDER=tcp FI_TCP_IFACE=en0` pass the short test and both longer repetitions.
These settings do not change global network configuration. Failed attempts and their logs remain available.
The benchmark records its inputs, hashes, commands, environment settings, forces, energies, and timings.
It rejects incomplete runs and retains the original scientific runner without modification.
The three 1920 ps trajectories completed without applying the MPI optimization.

Use `scripts/antares/benchmark_transport_mpi.py` as documented in `docs/ANTARES-PERFORMANCE.md`.
The next implementation step must qualify an MPI reservoir runner and record its process count explicitly.
Do not launch the current Python transport runner through MPI: each process would write the same output files.
Do not replace a live serial trajectory with an MPI continuation.

### Earlier live-prefix verification

During execution, all three 1920 ps process handles were confirmed live.
Each run retains byte-identical NPT, NVT, prepared, and measurement-initial files against its 480 ps predecessor.
All 6401 energy samples and 640 complete profile blocks match exactly in each run.
The report is `scientific/antares/prefix-480ps-1920ps-live.json`.
The earlier 120 ps prefix report is retained. The complete 480 ps raw-prefix check has also been repeated successfully.
This check establishes trajectory identity only. It does not analyze partial conductivity or establish a final result.
The completed outcomes now appear above.

### Bath comparison supports both declared durations

The comparison tool previously required the 480 ps reference and could not analyze the declared extension.
It now accepts an explicit `--measurement-steps 25600000` for the 1920 ps study.
The default remains 6400000 steps. Mixed durations and undeclared durations are rejected.
All existing physical matching rules, local checks, and the 10 percent comparison limit remain unchanged.
The report includes measurement steps and picoseconds to identify the selected study.

Five bath-comparison tests pass, including stale-reference, mixed-duration, and undeclared-duration cases.
All 26 Python transport tests pass with `python -m unittest discover -s scripts/antares -p 'test_transport_*.py'` in the scientific environment.
`npm run typecheck` and `npm run build` pass. The build retains its large-chunk warning.
The raw 480 ps comparison still returns exit 1 for its failed scientific screen.
Its report matches the earlier report exactly after removing the two added duration fields.
The completed 1920 ps outcomes now appear above.

### Matched 1920 ps bath-sampling study started

The protocol now declares one fixed extension for the reference and both failed bath controls.
All three runs use 25600000 measurement steps, or 1920 ps, with unchanged physical settings and checks.
The gradient-control block error motivates four times the sampling under unverified stationary-block assumptions.
This estimate does not guarantee convergence. Intermediate estimates will not select the endpoint.
The study must preserve each complete 480 ps prefix and all four preparation files.
If the final screen fails, reassess the method before another extension.

Three live process handles were checked after launch: reference 91854, damping 51642, and gradient 8487.
Their configuration files match the declared settings. Completion metadata is absent for all three.
The raw directories end in `1920ps-seed829173`, with reference, damping02, and delta100 names.
No new public transport result is available yet. The retained 480 ps bath screen still fails.
No simulation code changed for this study. The previous browser and build checks remain the latest code verification.

### Completed 480 ps disjoint-seed repeat

The seed-929173 repeat completed with process exit 0 and retained completion metadata.
Its 6401 energy samples and 640 profile blocks pass all 15 unchanged local checks.
The finite-cell conductivity estimate is 4.180746267196895 W/(m K).
The reference seed-829173 estimate is 4.151208355686171 W/(m K).
Their symmetric relative difference is 0.7090271814395287 percent.
No agreement threshold or material qualification was added.

The four 120 ps block estimates are 5.361970, 3.022771, 4.161105, and 4.895321 W/(m K).
The relative block standard error is 12.1930 percent.
The two half estimates are 3.884445 and 4.548059 W/(m K), with a 15.7394 percent relative change.
The complete earlier 120 ps energy and profile records match the new trajectory prefix exactly.
All four preparation files also match exactly.
This confirms trajectory identity. It does not establish statistical independence.

Retained reports: `scientific/antares/seed-comparison-480ps.json` and `scientific/antares/prefix-l12-120-to-480ps-seed929173.json`.
The completed run contains `analysis.json` and `lesson-record.json`.
Analysis, export, prefix check, and seed-comparison commands each returned 0.
All 24 Python transport tests pass.
The browser selector now exposes the full seed-929173 record beside its failed 120 ps prefix.
The context states both complete seed estimates and their 0.709 percent symmetric difference.
It retains the failed bath screen and does not add a seed-agreement threshold.
The 22 transport unit tests pass, including exact-prefix and completed-record checks.
Raw source hashes and the byte-exact public export pass. Typecheck, build, and focused lint pass.
The complete Antares browser rerun passes: 58 desktop/phone checks in 1.5 minutes.
All 45 Antares unit tests pass.
Commands: `node_modules/.bin/tsx --test tests/antares-*.test.ts`, `npm run typecheck`, and `npm run build`.
Browser command: `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`.
Focused lint: `node_modules/.bin/eslint src/antares-transport-ui.ts --max-warnings 0`.
The first browser run overlapped the build and timed out before the desktop lesson selector appeared.
The same existing phone check passed. The build retains its large-chunk warning.
The bath-sensitivity screen still fails. Bulk conductivity and defect-dependent transport remain unverified.

### Transport snapshots connected to the atom view

The 480 ps seed-829173 reference now has its own record button in the atom viewer.
The transport lesson can open this reference directly, even when another comparison is selected.
The interface names that fixed reference and preserves the selected comparison below.
Species colors do not encode temperature. The interface states this explicitly.
It also states that 3 ps snapshot spacing cannot resolve vibrations or phonon propagation.

The position renderer accepts a shared position record. Stability and transport retain separate scientific readers and status text.
The transport reader matches metadata, source hashes, checks, times, and atom counts against the canonical transport export.
It rejects stale identities, changed hashes, truncated frames, nonfinite positions, and stability records.
The public snapshot record is `web-assets/data/antares-sic-transport-l12-480ps-atoms.json`.
It contains 161 actual frames and 6401 recorded whole-cell temperature samples.
The trajectory loads only when selected. No stability labels are assigned to it.

All 44 Antares unit tests and 24 Python transport tests pass.
The targeted playback, profile, prepared-pair, and transport-atom browser checks pass: eight desktop/phone tests.
The invalid transport-atom download checks pass on desktop and phone: two tests.
The complete Antares browser suite passes after integration: 56 desktop/phone tests.
Command: `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`.
Typecheck, build, focused lint for all four touched TypeScript modules, and whitespace checks pass.
The build retains its large-chunk warning. The phone transport-atom screenshot was inspected.
The seed-929173 repeat remains live. This rendering change does not qualify defect transport.

### Recorded transport atoms exported for integration

The current atom viewer accepts stability records and uses stability-specific status text.
The transport lesson therefore returns to a different trajectory.
A separate exporter now retains reservoir-driven positions under `sic-transport-snapshots-v1`.
It does not reuse stability verification labels.

The completed seed-829173 reference yields 161 of 641 snapshots, including 0 and 480 ps.
The export retains all 864 atoms, exact recorded positions, fixed box, species, source hashes, and original transport checks.
The artifact is `scientific/antares/transport-l12-480ps-atoms.json`.
This export is not yet connected to the browser. It does not establish conductivity or defect effects.

Tests compare both endpoint position arrays with the raw dump.
They check complete displayed times, species counts, truncated input, and invalid snapshot strides.
All 24 Python transport tests pass with `python -m unittest discover -s scripts/antares -p 'test_transport_*.py'` in the scientific environment.
Typecheck and build pass. The build retains its large-chunk warning.
The separate seed-929173 repeat remains live.

### Original-study sampling made explicit

The retained Wang methods text specifies at least 32000000 steps, or 9600 ps, and at least 20 independent calculations.
The evidence table now gives these numbers instead of the less precise phrase “longer sampling”.
The lesson explains natural heat-flow fluctuations and their time correlation in equilibrium MD.
It contrasts this measurement with imposed reservoirs and spatial temperature gradients in the local calculation.
One longer trajectory does not replace independent calculations or reproduce a different method.
This text follows the original methods. It does not attribute the conductivity discrepancy to one cause.

The targeted `material evidence distinguishes` Playwright check passes on desktop and phone: two tests.
Typecheck, build, and whitespace checks pass. The build retains its large-chunk warning.
The seed-929173 extension process remains live; no partial estimate has been selected.

### Full browser regression after transport layout changes

The full Antares Playwright suite passes: 50 tests across desktop and phone.
Command: `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`.
This run includes reactor inspection, accelerator teaching controls, atomic playback, static vacancies, and transport interactions.
It also covers unavailable data, wrong material identity, failed screens, label bounds, and record switching.
All recorded raw-source hashes in the 18 published transport JSON files match their retained files.
These checks establish provenance and browser behavior. They do not establish material-property accuracy.

### Transport plot labels on phones

The phone screenshot showed that 11-unit SVG text became approximately seven screen pixels after scaling.
Transport plots now use 18-unit text and a wider left margin.
The temperature, energy, half-record, and fit-region plots use the same revised horizontal geometry.
Reservoir bands still use physical width divided by cell length.
These changes affect rendering only. The scientific data and estimates stay unchanged.

The first label-bounds check found a small energy-label overflow. The corrected margin passes the same check.
The final browser run passes eight desktop/phone checks for context, profiles, fit regions, and reservoir bands.
Command: `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport context|transport profiles|fit-region exploration|transport reservoir bands'`.
The bounds check requires labels to fit inside each SVG, including cropped screenshots.
The new phone half-profile screenshot shows complete temperature labels and larger axis text.
All 21 transport unit tests pass. Typecheck, build, focused transport-UI lint, and whitespace checks pass.
The build retains its large-chunk warning.

### Transport introduction before comparison history

The transport section previously put every comparison note before the first measurement plot.
The mount function inserted all notes as visible paragraphs in one template.
This made the learner cross detailed history before reaching the interactive controls.
The notes now sit in a closed native details element named “How do these records compare?”.
The finite-cell limit stays visible. Selected-record checks and results remain in the main flow.
This change uses the existing details pattern and preserves all comparison text.

The 21 transport unit tests pass.
The targeted `transport context|transport profiles|fit-region exploration` browser checks pass: six desktop/phone tests.
They check keyboard opening and closing, visible controls, record switching, and retained failure text.
Typecheck, build, and focused ESLint for `src/antares-transport-ui.ts` pass.
The build retains its large-chunk warning.

### Matched-duration seed repeat started

The live extension has now passed 120 ps.
Its complete shorter energy record and temperature-profile record match exactly, including all headers and data lines.
This covers 1601 energy samples and 160 spatial-profile blocks.
All four preparation files also match byte for byte.
The prefix evidence is retained in `scientific/antares/seed929173-prefix-120ps-live.json`.
This is a trajectory-identity check. The complete 480 ps result remains pending.

The repeat has entered measurement. All four preparation files now match the earlier run byte for byte.
This includes `measurement-initial.data`; its SHA-256 is `ac7d41732e9b470725f701bcad3eb00c22f178de83b37018f49a86946283ebff`.
The first 50 complete energy file lines and 102 complete profile file lines also match.
The complete 480 ps measurement and comparison remain pending.

The repeat has now finished NVT preparation and written `prepared.data`.
The complete NPT file, NVT file, and prepared structure match the earlier seed-929173 run byte for byte.
The measurement-initial checkpoint and full measurement remain pending.

`check_transport_prefix.py` now provides a reproducible check for completed extensions.
It confirms 1601 energy rows and 160 profile blocks for the completed seed-829173 120-to-480 ps extension.
Its retained report is `scientific/antares/prefix-l12-120-to-480ps-seed829173.json`.
The checker accepts the legacy width-provenance label but requires equal numerical physical settings.
Tests reject modified preparation, energy data, and temperature profiles.
All 21 Python transport tests pass. Typecheck and build pass after this addition.
The build retains its large-chunk warning.

The process handle remains live. NPT preparation has completed.
Its full `npt.dat` matches the earlier seed-929173 file byte for byte.
SHA-256: `9a33225651ab1811a0b5c5f5c4fb8557ee110f9c2fa1e388c918aeb46d9b4a10`.
The first 20 complete NVT file lines also match. Both structure checkpoints remain pending.

The protocol now declares a 480 ps extension of the existing seed-929173 L12 trajectory.
The command uses the unchanged runner, potential, preparation, bath settings, and original fit regions.
Only measurement duration changes from 1600000 to 6400000 steps.
The new output is `scientific/antares/runs/transport-l12-480ps-seed929173`.
The process started and its execution handle was confirmed live.
Its written configuration matches the declared settings. Completion and prefix equality remain unverified.
No partial estimate was selected. Failed bath controls remain unresolved.

The next analysis must compare four preparation files and both shorter measurement prefixes.
It must report both full seed estimates and every original failed screen.
Distinct seed identifiers do not alone establish statistical independence or material accuracy.
The comparison script now recalculates both completed records from raw files.
It rejects shorter measurements, changed bath settings, incorrect seeds, and vacancy records.
It retains all local checks and reports no new pass verdict.
Three tests pass for the difference formula, retained failures, and rejected unmatched inputs.
The test command was `scientific/antares/.venv/bin/python -m unittest discover -s scripts/antares -p 'test_transport_seeds.py'`.
These tests use a synthetic repeat. The actual 480 ps comparison remains pending.
The full Python transport test group passes: 19 tests.
Command: `scientific/antares/.venv/bin/python -m unittest discover -s scripts/antares -p 'test_transport_*.py'`.
Typecheck and build pass after the script addition. The build retains its large-chunk warning.
Direct whitespace checks for both new scripts and both edited documents report no errors.

### Interactive fit-region diagnostic

The lesson now lets the learner fit eight, six, or four interior bins per heat path.
The plot marks selected bins and shows both fitted lines over the same full mean profile.
The result reports both slopes, R-squared values, conductivity, and change from the original estimate.
Changing the region does not change raw data, original screens, or the reserved length prediction.
Changing the record resets the region to the original eight bins.

The browser calculation matches the separate Python diagnostic for all three complete length records.
All 42 Antares unit tests pass. The two Python fit-region tests pass.
`npm run typecheck` and `npm run build` pass.
Focused ESLint passes for `src/antares-transport.ts` and `src/antares-transport-ui.ts`.
The build still reports its large-chunk warning.
The complete Antares browser suite passes on desktop and phone: 48 tests.
Repository lint still fails at the unrelated assertion in `src/coupled-target.ts:247`.
No change was made to that separate work.

Commands checked for this integration:

- `node_modules/.bin/tsx --test tests/antares-*.test.ts`: 42 passed.
- `scientific/antares/.venv/bin/python -m unittest discover -s scripts/antares -p 'test_transport_fit_regions.py'`: two passed.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`: 48 passed.
- `npm run typecheck`: passed.
- `npm run build`: passed, with the large-chunk warning.
- `node_modules/.bin/eslint src/antares-transport.ts src/antares-transport-ui.ts --max-warnings 0`: passed.
- `npm run lint -- --no-fix`: failed at the unrelated assertion above.
- `git diff --check`: passed.
- Direct untracked whitespace check for this status document: no errors.

### Interior fit-region sensitivity

The diagnostic was declared in the protocol before calculation.
It recalculates six-bin and four-bin fits from the full mean profiles, with unchanged reservoir powers.
It preserves the original eight-bin estimator, original screens, and reserved prediction.

| Length | Original κ | Six-bin κ | Four-bin κ | Four-bin change |
| --- | --- | --- | --- | --- |
| L12 | 4.151208 | 4.006685 | 3.817691 | −8.03% |
| L24 | 5.226134 | 5.105778 | 4.579405 | −12.37% |
| L48 | 6.504640 | 6.718980 | 6.413360 | −1.40% |

Conductivity units are W/(m K). No new pass threshold was selected.
The L24 result shows material dependence on the fitted interior region.
This diagnostic does not identify its cause or resolve bath sensitivity.
The result is retained in `scientific/antares/interior-fit-sensitivity-480ps.json`.
The script retains source hashes, both slopes, R-squared values, and every region estimate.
Two Python tests passed: exact two-path analytic profiles and reproduction of all three original estimates.

### Complete L48 record and reserved prediction

The original L48 process completed with exit code 0 after 25774.631 seconds.
Its full 480 ps measurement contains 6401 energy rows and 640 temperature profiles.
All 15 local screens pass. The finite-cell conductivity is 6.504640052 W/(m K).
The two branch estimates are 6.414037500 and 6.595242603 W/(m K).
The relative block standard error is 7.31%. The two half estimates are 6.542799239 and 6.372148568 W/(m K).

The declared inverse-length fit uses only L12 and L24.
It predicts 6.003545341 W/(m K) for reserved L48.
The relative prediction error is 7.70365%, below the unchanged 10% limit.
The positive-intercept extrapolation gives 7.052554524 W/(m K).
This is a finite-cell model result. Bulk accuracy and defect transport remain unverified.
The failed bath-sensitivity screen remains a separate unresolved qualification requirement.
The raw comparison is retained in `scientific/antares/length-prediction-480ps.json`.

The lesson now includes the complete L48 record and preserves its failed 30 ps prefix.
The public record matches the retained export byte for byte. All eight raw source hashes match.
The transport unit tests passed (20 tests), including exact shorter-prefix equality.
Typecheck and build passed. The build retains its existing large-chunk warning.
Focused ESLint for `src/antares-transport-ui.ts` passed.
Repository lint failed on an unrelated unnecessary assertion in `src/coupled-target.ts:247`.
An initial browser check loaded the old build while rebuilding; the completed build was then tested again.
The targeted `complete L24 record|complete L48 record` Playwright checks passed on desktop and phone (4 tests).
Tracked and direct untracked whitespace checks passed.

### Complete L24 record integrated into the lesson

The record selector now includes the complete fixed-width L24 480 ps measurement.
The lesson preserves the failed 30 ps record and explains their nested relationship.
It keeps the reserved L48 prediction and bulk conductivity explicitly unverified.
The new public JSON matches the retained export byte for byte. All raw source hashes match.

`tsx --test tests/antares-transport.test.ts` passed all 19 tests, including exact equality
of the shorter energy and profile prefixes. The targeted Playwright test
`complete L24 record` passed on desktop and phone (2 tests).
`npm run typecheck`, `npm run lint -- --no-fix`, and `npm run build` passed.
The build retains its existing large-chunk warning. Whitespace checks passed.

### Complete fixed-width L24 extension

The original L24 extension process finished with exit code 0 after 11406.533 seconds.
The complete 480 ps record contains 1728 atoms, 6401 energy samples, and 640 profiles.
`analyze_transport.py` passed all 15 unchanged local checks. `export_transport.py`
retained `lesson-record.json` beside the raw record. No interim endpoint was selected.

The finite-cell estimate is 5.226134249 W/(m K). The two branches give
5.694323371 and 4.757945127 W/(m K), with profile R-squared values
0.976240960 and 0.992099822. The four block estimates are 5.100882044,
4.936043085, 5.547840361, and 5.248960121 W/(m K).
Relative block standard error is 2.4863%; the half-record difference is 12.1337%.
Reservoir power imbalance is 0.01819%.

These local checks do not establish bulk conductivity. The original L48 extension
handle remains live, with 214.725 ps observed before L24 completion.
The reserved-length prediction remains pending. The failed bath-sensitivity screen
also remains a separate unresolved qualification requirement. Earlier statements that
both length handles remain live are superseded by this completed L24 result.

### Reproducible raw-data bath comparison

`compare_transport_baths.py` now repeats the declared three-record sensitivity screen.
It recalculates analyses from raw files through the exporter, checks matched settings,
and retains source hashes, actual bath differences, reservoir powers, and both interior gradients.
It rejects stale durations, vacancy records, and changed bath widths.
The resulting `scientific/antares/bath-sensitivity-480ps.json` retains the failed screen.
The actual command returned exit code 1 for this expected scientific failure.
`test_transport_baths.py` passed all three tests, including stale-duration rejection and
failed local screens despite small mean differences. Typecheck and build passed.
No browser behavior changed in this addition.

### Full browser verification after bath-control integration

All 42 Antares browser tests passed on desktop and phone with the rebuilt preview.
Command: `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`.
All 39 Antares unit tests passed with `tsx --test tests/antares-*.test.ts`.
The browser suite covers the broad reactor route, accelerator foundations, atomic playback,
static vacancy views, failed data loads, record changes, transport plots, and completed bath controls.
These checks verify the implemented learning flow. They do not qualify material conductivity.

Both new public bath exports match their retained lesson records byte for byte.
Every recorded source hash matches its raw run file, including final checkpoints.
Both length-extension handles were confirmed live during this check.
L24 had reached 288.15 ps and L48 had reached 122.4 ps of their declared 480 ps measurements.
No partial conductivity was analyzed. The remaining scientific gates remain open.

### Complete 480 ps bath controls: sensitivity screen failed

Both original bath-control processes finished with exit code 0. Analysis used each
complete 480 ps measurement, with no endpoint selection. Each run retains
`analysis.json`, `lesson-record.json`, and `bath-comparison.json` beside its raw data.

| Record | Conductivity (W/m K) | Difference from reference | Failed local checks |
| --- | ---: | ---: | --- |
| Reference, damping 0.1 ps, 1600/1400 K | 4.151208 | — | None |
| Damping 0.2 ps, 1600/1400 K | 4.312260 | 3.8058% | Half stability: 21.6796% |
| Damping 0.1 ps, 1550/1450 K | 3.873996 | 6.9085% | Block standard error: 26.2327%; half stability: 28.7291% |

Differences use the symmetric relative difference. Both are below the declared 10%
limit, but both controls fail required local checks. The combined sensitivity screen
therefore fails. This result does not qualify bath insensitivity or bulk conductivity.
The thresholds remain unchanged. No production defect transport run is qualified.

The reference measured bath difference is 155.213838 K. Its hot/cold energy slopes
are -4.575701/+4.577452 eV/ps. Its two interior temperature slopes are
-4.759344/+5.294727 K/angstrom (see the retained analysis for full precision).
The damping control measured 127.735429 K, -3.672772/+3.673546 eV/ps,
and -3.806643/+3.941709 K/angstrom. The smaller-gradient control measured
77.692474 K, -2.086740/+2.086508 eV/ps, and -2.649315/+2.276933 K/angstrom.
These changes describe the records; they do not establish the cause of instability.

The interactive selector now includes both complete bath controls beside the older
120 ps records. It exposes all 640 profile windows, full energy traces, failed checks,
and downloadable records. The shared note states why the sensitivity screen fails.

Verification for this addition: `tsx --test tests/antares-transport.test.ts` passed all
18 tests. The targeted Playwright test `complete bath controls` passed on desktop and
phone (2 tests). `npm run typecheck`, `npm run build`, and
`npm run lint -- --no-fix` passed. The build retains its existing large-chunk warning.
The new duration assertion uses a numerical tolerance for floating-point time conversion.

Both fixed-width length-extension handles remain live. Their complete 480 ps
records and reserved-length prediction remain pending. Earlier statements that all
four handles remain live describe earlier observations and are superseded here.

### Full L48 prefix verified

The live fixed-width L48 extension passed measurement step 400000. Direct comparison
verified all 401 original energy rows numerically exactly and all 40 spatial profile
blocks at retained text precision. `prefix-comparison.json` retains the checked extent
and original SHA-256 hashes. This completes preparation and original-prefix identity
checks for all four extensions: 30 ps for both length runs and 120 ps for both bath
controls. These are nested trajectories, not independent replicates.

All four original process handles remain live. The complete 480 ps measurements,
local physical checks, reserved-length prediction, and bath sensitivity results remain
pending. No partial conductivity was analyzed or exported.

### Both bath-control 120 ps prefixes verified

Both live 480 ps bath extensions passed measurement step 1600000. Direct comparisons
verified all 1601 original energy rows numerically exactly and all 160 spatial profile
blocks at retained text precision for each extension. Each run retains a
`prefix-comparison.json` with the checked extent and original file SHA-256 hashes.
Together with their four byte-identical preparation files, these checks establish that
the original 120 ps records are nested prefixes of their respective extensions.
They do not establish independent replication or qualify conductivity. The full 480 ps
records and declared sensitivity screens remain pending. All four original process
handles were confirmed live. No partial conductivity was analyzed or exported.

### L48 measurement starting state verified

The original L48 extension handle remains live and has entered measurement. Its
NPT, NVT, prepared structure, and measurement-initial structure match the original
fixed-width L48 run byte for byte. `preparation-comparison.json` now retains all four
SHA-256 hashes. All four extensions therefore have verified matching preparation.
The full original L48 30 ps prefix remains pending. The bath-control 120 ps prefixes
and all four complete 480 ps records also remain pending. No partial conductivity
was analyzed or exported. All four original handles were confirmed live this turn.

### Full L24 prefix and bath starting states verified

The live fixed-width L24 extension passed measurement step 400000. Direct comparison
verified all 401 original energy rows numerically exactly and all 40 original spatial
profile blocks at retained text precision. `prefix-comparison.json` retains the extent,
checks, and original file hashes. This verifies the first 30 ps as a nested trajectory;
it does not establish independent replication or qualify its eventual conductivity.

Both bath extensions entered measurement. Their measurement-initial checkpoints also
match their respective originals byte for byte. Each preparation comparison now covers
all four files. Their full original 120 ps prefixes remain pending. All four process
handles were confirmed live this turn. No partial conductivity was analyzed or exported.

### Bath-extension preparation verified

All four extension handles were polled and confirmed live. Both 480 ps bath controls
have completed preparation. Their NPT, NVT, and prepared checkpoint files match their
respective original 120 ps controls byte for byte. Each run retains the three SHA-256
hashes in `preparation-comparison.json`. Measurement-initial checkpoints and original
120 ps measurement prefixes remain pending.

The fixed-width L24 extension reached measurement step 314000 (23.55 ps). Its four
preparation files remain byte-identical to the original run. The full original 30 ps
prefix remains pending. L48 retains its three verified preparation files and remains
in the driven stage. No partial conductivity was analyzed or exported.

### Full browser verification with vacancy-record rejection

`node_modules/.bin/tsx --test tests/antares-*.test.ts` passed all 38 tests.
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`
passed all 40 desktop/phone cases in 1.1 minutes. The added case injects vacancy
metadata into a selected record. The perfect-crystal lesson hides the previous result,
rejects the vacancy record, and recovers when a completed perfect record is selected.
The complete run also covers the source comparison, broad route, atomic/static views,
all completed transport controls, missing records, and passed/failed transitions.
Both length and both bath/gradient extension handles were confirmed live during verification.
The goal remains scientifically incomplete. These browser checks do not qualify conductivity.

### Equal-duration bath and gradient extensions started

The protocol now declares 480 ps extensions of the original damping-0.2 ps and
1550/1450 K controls. Both new handles were confirmed live, alongside both length
extensions. Configuration assertions verified the intended damping/target differences,
three transverse cells, length 12, seed 829173, 6400000 measurement steps, and no vacancy.
The protocol requires matched preparation and exact original 120 ps prefixes.
It declares a 10% symmetric sensitivity screen against the original 480 ps record,
conditional on both records passing local checks. Failures remain retained; this
screen cannot select a preferred bath setting or establish statistical equivalence.
No partial record was exported or used as a qualified result.

### Length-extension preparation identity

Both length-extension handles remain live. L24 has entered measurement. Its NPT,
NVT, prepared checkpoint, and measurement-initial checkpoint match the original
fixed-width L24 run byte for byte. The run retains `preparation-comparison.json`
with the four SHA-256 hashes. L48 has matching complete NPT/NVT records and a
byte-identical prepared checkpoint. Its measurement-initial checkpoint remains pending.
No partial transport estimate was used for a length or material claim.

### Explicit single-carbon-vacancy workflow

The runner now supports `--carbon-vacancy`. It removes one carbon near the first
heat-path midpoint before relaxation. It records the original site identity, coordinates,
species, original site count, and fraction. Original and defective initial structures remain retained.
The analyzer uses this explicit one-vacancy definition for atom-count checks. The exporter
retains vacancy metadata and hashes both creation structures. The perfect-crystal browser
reader and length-prediction checker reject vacancy records instead of mislabeling them.

The first smoke run stopped before dynamics because nonconsecutive IDs were incompatible
with the unchanged default velocity initializer. ID compaction fixes that mismatch while
preserving the original identity in the creation record. The failed attempt remains retained.
The corrected smoke completed with 383 atoms from 384 original sites. Its count/profile
checks pass, but five physical screens fail. No defect conductivity claim follows from it.
The eight default raw smoke records match the pre-feature run byte for byte.

Checks for this addition:

- `scientific/antares/.venv/bin/python scripts/antares/test_transport_vacancy.py`: two passed, including actual LAMMPS species/site checks and velocity creation.
- `scientific/antares/.venv/bin/python scripts/antares/test_transport_analysis.py`: two passed.
- `scientific/antares/.venv/bin/python scripts/antares/test_transport_lengths.py`: three passed, including rejection of vacancy records.
- `node_modules/.bin/tsx --test tests/antares-transport.test.ts`: 17 passed, including the perfect-lesson boundary.
- Both corrected vacancy and unchanged default smoke processes completed with exit 0.
- Smoke export retained the explicit vacancy and both creation hashes; physical failures remain visible in its analysis.
- `npm run typecheck`, `npm run lint -- --no-fix`, and `npm run build`: passed; the existing large-chunk warning remains.
- Direct touched-file whitespace checks: passed.

No production defect run has started. Perfect-control qualification remains incomplete.

### Material evidence in the rendered source view

The source view now compares the local 864-atom 480 ps record, Wang's reported
1728-atom equilibrium-MD result, and the retained Goela Figure 2 reading at 1500 K.
Each row identifies its method and limits. The Goela record includes source hash,
pixel bounds, temperature conversion, and a local pixel-reading envelope. The text
distinguishes that envelope from experimental uncertainty and a confidence interval.
The public digitization export matches the retained record byte for byte.
The material-path note now reflects both passed and failed completed local screens.

The first phone render broke values across lines because cells allowed arbitrary
word breaks. The value column now prevents wrapping, and record labels have a minimum
width. This preserves numeric readability while allowing method text to wrap.
The final phone screenshot was visually inspected. The viewport check finds no horizontal overflow.

Checks for this addition:

- `scientific/antares/.venv/bin/python scripts/antares/test_goela_digitization.py`: three passed.
- `npm run typecheck`: passed.
- `npm run build`: passed after the final CSS change; the existing large-chunk warning remains.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport extension'`: both desktop/phone cases passed after the final change.
- Direct whitespace checks and digitization export byte identity: passed.

These sources provide material context. They do not validate the local conductivity or establish a defect effect.

### Reserved-length prediction checker

`scripts/antares/compare_transport_lengths.py` implements the declared two-point
inverse-length fit and reserved L48 prediction check. It recalculates exports from
raw files, requires matched transport settings and physical bath widths, and rejects
failed local screens. It retains source hashes, fit identifiers, and the reserved identifier.
Changing the reserved conductivity cannot change the fit. A nonpositive intercept
cannot produce an accepted bulk extrapolation. This tool has not produced a material result.

Checks for this addition:

- `scientific/antares/.venv/bin/python scripts/antares/test_transport_lengths.py`: three tests passed.
- An analytical resistivity fixture recovers its known intercept, slope, and conductivity.
- Synthetic failed-screen, unequal-duration, changed-width, and missing-metadata cases reject comparison.
- The actual existing unequal-duration L12/L24/L48 records reject comparison.
- `npm run typecheck` and `npm run build`: passed; the existing large-chunk warning remains.
- Direct whitespace checks for both new Python files: passed.

Both length-extension process handles remain live. Their completed results remain pending.

### Equal-duration length extensions started

The protocol now declares 480 ps extensions for the fixed-width L24 and L48 runs,
matching the completed L12 duration. Both original failed 30 ps records remain retained.
Both new processes were confirmed live. Configuration assertions verified three transverse
cells, the requested lengths, seed 829173, width 4.424484495483921 angstrom, 0.1 ps damping,
1600/1400 K targets, and 6400000 measurement steps. Inputs exist for both runs.
The protocol requires matched preparation and exact original prefixes before interpretation.
It reserves L48 for a 10% prediction check of any positive-intercept L12/L24 extrapolation.
No partial record was exported. No length or material-property conclusion follows from launch.

### Five-cell width control in the rendered lesson

The selector now loads the completed 2400-atom control through the existing reader,
plots, checks, and download link. The lesson reports the 2.09% symmetric difference
and the declared 10% limit. It distinguishes this finite-cell check from statistical
equivalence and bulk conductivity. The public and retained exports match byte for byte.

Checks for this addition:

- `node_modules/.bin/tsx --test tests/antares-transport.test.ts`: 16 passed.
- `npm run typecheck`: passed.
- `npm run lint -- --no-fix`: passed.
- `npm run build`: passed; the existing large-chunk warning remains.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport wider transverse'`: both desktop/phone cases passed.
- Direct whitespace and export byte-identity checks: passed.

### Second transverse-size control completed

The 5 by 5 by 12 seed-829173 run completed with process exit 0 and a final checkpoint.
The unchanged analyzer passes all 15 local screens over 120 ps, with 2400 atoms,
1601 energy rows, and 160 profiles. Its finite-cell conductivity is
3.85564756364 W/(m K). Relative block standard error is 0.0761966514. Half-record
estimates are 3.47365475918 and 4.16992316660 W/(m K), with relative change 0.1821838972.

The four-cell and five-cell transverse means differ by 2.09135503% of their symmetric
mean. Both pass local screens. Thus the declared 10% width-sensitivity screen passes.
The run retains `analysis.json`, `lesson-record.json`, and `width-comparison.json`,
including source analysis hashes. This screen does not establish statistical equivalence
or bulk conductivity. Length, bath, gradient, independent material evidence, and defect
transport qualification remain incomplete. No transport process remains active from
the three controls monitored here.

### Full learning-flow verification after both new records

`node_modules/.bin/tsx --test tests/antares-*.test.ts` passed all 36 tests.
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`
passed all 38 desktop/phone cases in 59.7 seconds. The full run includes the broad
learning route, atomic/static views, all completed transport controls, the wider-cell
repeat, the 480 ps extension, failed-record transitions, and missing-data behavior.
The 5 by 5 transverse process handle was confirmed live during this verification.
These checks verify the implemented learning flow, not the remaining scientific qualification.

### Sampling extension in the rendered lesson

The selector now includes the completed 480 ps export. It uses the existing reader
and plots. The lesson identifies the shorter records as nested trajectory prefixes.
The new unit case verifies exact energy/profile prefixes, dimensions, seeds, all
15 passed screens, and the retained failure in the 120 ps record. The browser case
checks the full duration, final measurement window, download, and return to that failure.

Checks for this addition:

- `node_modules/.bin/tsx --test tests/antares-transport.test.ts`: 15 passed.
- `npm run typecheck`: passed.
- `npm run lint -- --no-fix`: passed.
- `npm run build`: passed; the existing large-chunk warning remains.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport extension'`: both desktop/phone cases passed.
- Direct whitespace checks and public export byte identity: passed.

### Fourfold sampling extension completed

The 480 ps seed-829173 run completed with process exit 0 and a final checkpoint.
The unchanged analyzer passes all 15 local screens on 6401 energy rows and 640 profiles.
Its finite-cell conductivity is 4.15120835569 W/(m K). Relative block standard error
is 0.0569305443. Half-record estimates are 4.34439075608 and 4.18901454203 W/(m K),
with relative change 0.0364159931. The four 120 ps block estimates remain retained.
Preparation files match the original run byte for byte. All first 1601 energy rows
match the original 120 ps record exactly. The retained prefix comparison also covers
its 160 spatial profiles. This is an extension of the same trajectory, not an independent repeat.
The original 120 ps record retains its failed half-stability check. Analysis and export
completed successfully and remain in the run directory. Bulk validation and defect
transport remain incomplete. The 5 by 5 transverse control remains active.

### Wider-cell repeat in the rendered lesson

The selector now loads the completed seed-929173 wider-cell export through the
existing reader, plots, diagnostics, and download link. The public export matches
the retained run export byte for byte. Both wider-cell records retain all 15 passed
local screens. The lesson states that these records do not establish transverse
convergence or bulk conductivity. Switching back to the original failed record
restores its four failures.

Checks for this addition:

- `node_modules/.bin/tsx --test tests/antares-transport.test.ts`: 14 passed.
- `npm run typecheck`: passed.
- `npm run lint -- --no-fix`: passed.
- `npm run build`: passed; the existing large-chunk warning remains.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport wider transverse'`: both desktop/phone cases passed.
- Direct whitespace checks for the four changed text files: passed.
- Export byte identity and actual seed-block assertions: passed.

### Wider-cell disjoint-seed repeat completed

The 4 by 4 by 12 seed-929173 run completed with process exit 0 and 120 ps
measurement. The unchanged analyzer passes all 15 local screens. Its finite-cell
conductivity is 4.26714398855 W/(m K), compared with 3.93713493804 for seed 829173.
The relative block standard error is 0.0963859322; half-record estimates are
4.09545801182 and 4.59741224965 W/(m K), with relative change 0.1154864211.
The run retains `analysis.json` and the complete `lesson-record.json` export.
This supports repeatability at this cell size, not transverse convergence, a bulk
conductivity benchmark, or defect-dependent transport. The 480 ps extension and
5 by 5 transverse control remain active.

### Complete Antares unit suite

`node_modules/.bin/tsx --test tests/antares-*.test.ts` passed all 34 tests.
This covers teaching-model limits, scene and learning-route invariants, recorded
atomic and static structures, and completed transport records with their failed
screens. It does not qualify the three transport calculations still in progress.

### Full browser flow after the passing record and overlay

`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`
passed all 36 desktop/phone cases in 1.1 minutes. This includes the broad learning route,
atomic/static views, all completed transport controls, the half-profile overlay,
passing-to-failed record transitions, and missing-data behavior.
The 480 ps, wider-cell disjoint-seed, and 5 by 5 transverse process handles were
confirmed live during verification. The full scientific qualification remains incomplete.

### Second transverse-size control started

A 5 by 5 by 12 seed-829173 control was declared before launch to test the apparent
improvement at four transverse cells. It retains 120 ps measurement and all original
preparation, drive, time-step, bath, and analysis settings. The protocol declares a
10% symmetric-mean width-sensitivity screen for the two widest means, conditional
on both passing local screens; this is not statistical equivalence or bulk validation.
Command: `scientific/antares/.venv/bin/python scripts/antares/sic_transport.py --potential scientific/antares/sources/SiC_Erhart-Albe.tersoff --output scientific/antares/runs/transport-t5-l12-long-seed829173 --transverse 5 --length 12 --seed 829173 --measurement 1600000`.
The new process was confirmed live, and configuration/executed-geometry assertions passed.
Its NPT trace contains samples. The different size needs its own preparation.
The 480 ps extension and disjoint-seed wider-cell repeat were also confirmed live.
No partial transport record was exported or used as a qualified result.

### Half-record profile overlay

The expandable half-record diagnostic now plots both retained mean temperature profiles
on a shared kelvin/angstrom axis. Gold solid identifies the first half; blue dashed identifies
the second. It uses raw analysis means without interpolation, new fits, or changed thresholds.
The reader rejects truncated/nonfinite half profiles before rendering.
`node_modules/.bin/tsx --test tests/antares-transport.test.ts` passed thirteen tests,
including malformed half-profile cases. `npm run typecheck`, `npm run lint -- --no-fix`,
and `npm run build` passed. The existing large-chunk warning remains.
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport profiles expose'`
passed both desktop/phone cases. The phone plot screenshot at
`output/antares/transport-half-profiles-phone.png` was visually inspected; both
curves, their distinct line styles, and axis labels are visible.
This visual supports inspection of variation, not a causal or convergence claim.

### Full 120 ps prefix verified for the sampling extension

The live 480 ps run has passed measurement step 1600000. Direct numerical comparison
verified all 1601 raw energy rows against the original 120 ps record. Direct text
comparison verified all 160 spatial-profile blocks, including their retained precision.
`prefix-comparison.json` records the compared extent, identity checks, and reference hashes.
Together with the four matching preparation/measurement-start files, this confirms that
the run extends the original trajectory. It is not an independent trajectory.
The full 480 ps record and analysis remain pending. Neither partial conductivity nor
qualified material results were exported. Both active process handles were confirmed live.

### Disjoint-seed wider-cell repeat started

After the seed-829173 wider cell passed local screens, a repeat with the disjoint
929173/929174/929175 seed block was declared before launch. It retains the 4 by 4
by 12 geometry, 120 ps measurement, and all preparation, bath, time-step, and analysis settings.
Command: `scientific/antares/.venv/bin/python scripts/antares/sic_transport.py --potential scientific/antares/sources/SiC_Erhart-Albe.tersoff --output scientific/antares/runs/transport-t4-l12-long-seed929173 --transverse 4 --length 12 --seed 929173 --measurement 1600000`.
The process was confirmed live; configuration assertions checked dimensions, initial seed,
measurement duration, bath settings, and stage durations. The executed velocity seed was
checked in `input.lmp`; NPT had reached step 10000. Actual bath commands await the driven stage.
The new seed requires its own preparation, not coordinate identity with the first wider cell.
The original 480 ps extension is also live. No partial transport result was exported.

### First transverse-size control completed

The 4 by 4 by 12, 1536-atom record exited successfully after 2943.14 seconds.
Analysis and export retained all 1601 energy samples and 160 spatial profiles.
All 15 unchanged local screens pass. The diagnostic mean is 3.93713 W/(m K),
with branches 4.08205/3.79222 and profile R-squared 0.985668/0.991822.
Relative block standard error is 8.73124%; halves 3.54118/4.10365 differ by 14.7151%.
The four block estimates remain 4.32610, 2.93773, 4.09693, and 4.42994 W/(m K).
Power imbalance is 0.385092%. Prepared box lengths are 17.6969241, 17.6969241,
and 53.0907723 angstrom; mean prepared pressure is -186.114 bar and temperature 1502.167 K.
This cell required its own preparation; it is not a coordinate-identical comparison.
The complete analysis/export remain in `transport-t4-l12-long-seed829173`.
This is the first completed record to pass every declared local transport screen.
It does not establish transverse or length convergence, independent-seed reproducibility,
bulk conductivity, or defect effects. The browser now exposes this record and its data download.
Its success state explicitly says local screens passed while bulk conductivity remains unverified.
Switching back to the original record restores its four failed screens.
`node_modules/.bin/tsx --test tests/antares-transport.test.ts` passed thirteen tests.
`npm run typecheck`, `npm run lint -- --no-fix`, and `npm run build` passed.
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport wider transverse'`
passed desktop and phone cases, including success/failed-state transitions,
material-property limits, download identity, no overflow, and no page errors.
The 480 ps original-width extension remains active.

### Sampling-extension preparation verified

The 480 ps run has completed NPT and NVT preparation. Direct byte comparisons
verified that `npt.dat`, `nvt.dat`, and `prepared.data` match the original seed-829173
120 ps run exactly. Per-file identities and SHA-256 hashes are retained in its
`preparation-comparison.json`. Its process remains live. Measurement-initial and
120 ps trajectory-prefix comparisons still await those retained records; preparation
identity alone does not prove trajectory identity or transport convergence.
The run subsequently completed its driven stage. Direct byte comparison also verified
`measurement-initial.data` against the original 120 ps record, and the retained
comparison now includes its SHA-256 hash. The full first-120-ps energy/profile prefix
still awaits enough measurement output; no prefix or convergence claim follows yet.
The transverse-size process was also confirmed live and had retained measurement
step 855000/1600000 at this observation. No partial scientific record was exported.

### Full browser flow with completed control series

`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`
passed all 34 desktop/phone cases in 56.1 seconds after the damping, disjoint-seed,
fixed-width L48, and applied-temperature-difference records were integrated.
The broad reactor/accelerator route, atomic and static vacancy views, transport
comparisons, downloads, and missing-data behavior remain covered by this suite.
The transverse-size and 480 ps process handles were confirmed live during the check.
The 480 ps prepared checkpoint was not yet available; no preparation identity was claimed.
Browser success does not qualify the failed scientific transport records.

### Fourfold sampling extension started

Completed 120 ps controls retain sampling failures. A 480 ps extension of the original
seed-829173 setup was declared in the protocol before launch, without changing thresholds.
Command: `scientific/antares/.venv/bin/python scripts/antares/sic_transport.py --potential scientific/antares/sources/SiC_Erhart-Albe.tersoff --output scientific/antares/runs/transport-l12-480ps-seed829173 --length 12 --seed 829173 --measurement 6400000`.
The process was confirmed live. Configuration assertions verified measurement duration,
seed, dimensions, time step, targets, damping, and original stage durations; its NPT trace
had reached step 17000. No preparation/prefix identity is claimed until those files exist
and can be compared with the completed 120 ps original. Four analysis blocks will each
span 120 ps, with the original screens unchanged. This adds duration, not independent runs.
The transverse-size control also remains live. No partial result was exported.

### Applied temperature-difference control completed

The 1550/1450 K run exited successfully after 1690.35 seconds. Analysis and export
retained all 1601 energy samples and 160 profiles. It passes 11 of 15 unchanged screens,
failing branch agreement, linear profiles, block sampling, and half stability.
The measured bath difference is 67.0998 K. The diagnostic conductivity is 5.52610 W/(m K),
with branch estimates 7.04957 and 4.00264, and profile R-squared 0.780355/0.872745.
The halves are 4.33859 and 9.41220, differing by 73.7937%; relative block standard
error is 35.1543%. All blocks remain: 9.12142, 3.50300, 7.25878, 12.83596 W/(m K).
Reservoir power imbalance is 0.273322%, which passes but does not establish stationarity.
The complete `analysis.json` and `lesson-record.json` are retained in
`transport-l12-long-delta100-seed829173`; its preparation identity was previously verified.
This paired comparison does not establish linear response or a material conductivity.
The control is now exposed in the browser selector, retaining failed checks and downloads.
The explanation distinguishes target from measured bath differences and does not claim linear response.
`node_modules/.bin/tsx --test tests/antares-transport.test.ts` passed twelve tests.
`npm run typecheck`, `npm run lint -- --no-fix`, and `npm run build` passed.
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport temperature-difference'`
passed desktop and phone cases, checking targets, measured difference, failed screens,
download identity, switching back to the original targets, no overflow, and no page errors.
The transverse-size run remains active.

### Fixed-width L48 control completed

The 3456-atom control exited successfully after 3413.45 seconds. Analysis and export
completed for all 401 energy samples and 40 profiles. Direct byte comparison again
verified identical NPT, NVT, and prepared checkpoints against the original L48 record.
The full estimate is 4.81720 W/(m K), with branches 4.56698 and 5.06741.
It passes 13 of 15 existing screens, failing block sampling and half stability.
Relative block standard error is 25.5077%; the halves differ by 21.2809%.
The four block estimates are 6.62306, 7.93827, 2.96151, and 3.30679 W/(m K).
Reservoir power imbalance is 5.71700%, below the unchanged 10% limit.
All results remain in `transport-l48-fixed-width-seed829173`, including `analysis.json`,
`lesson-record.json`, and source-hashed preparation in `bath-width-comparison.json`.
The fixed-width L12/L24/L48 series retains failed screens and does not establish
length convergence. The browser selector now exposes this control and its data download.
The paired-width explanation covers both L24 and L48, without claiming convergence.
`node_modules/.bin/tsx --test tests/antares-transport.test.ts` passed eleven tests.
`npm run typecheck`, `npm run lint -- --no-fix`, and `npm run build` passed.
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport fixed-width L48'`
passed desktop and phone cases, verifying physical slab width, failed screens,
sampling values, download identity, switching to the original width, no overflow,
and no page errors.
Two other simulations remain active.

### Disjoint-seed repeat completed

The seed-929173 record exited successfully after 1783.76 seconds. Analysis and export
retained 1601 energy samples, 160 profiles, and executed velocity/hot/cold seeds
929173/929174/929175. These identifiers do not overlap either earlier seed block.
It passes 12 of 15 existing screens, failing `branch_agreement`, `linear_profiles`,
and `block_sampling`. The diagnostic mean is 5.36197 W/(m K), with branches
4.62993 and 6.09401; profile R-squared values are 0.980744 and 0.772165.
The halves are 5.15778 and 5.59038, differing by 8.04969%, so half stability passes.
Four blocks are 4.24327, 7.33024, 9.22098, and 4.41170 W/(m K);
relative block standard error is 22.4505%. Power imbalance is 0.255945%.
All failures and raw inputs are retained in `transport-l12-long-seed929173/analysis.json`
and `lesson-record.json`. The successful export establishes record completeness,
not transport validity. This control is now in the browser selector, with the
executed seed block, failed screens, diagnostic profiles, and source download.
The explanation distinguishes disjoint seed identifiers from convergence.
`node_modules/.bin/tsx --test tests/antares-transport.test.ts` passed ten tests.
`npm run typecheck`, `npm run lint -- --no-fix`, and `npm run build` passed.
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport disjoint'`
passed desktop and phone cases, including failed checks, seed provenance,
download link, no horizontal overflow, and no page errors.
Three other simulations remain active. No material-property or defect-effect claim follows.

### Production damping control completed

The 0.2 ps damping run exited successfully after 1884.24 seconds and retained
the complete 120 ps record: 1601 energy samples and 160 spatial profiles.
Raw-record analysis and export both completed. The existing screens pass 13 of 15;
`block_sampling` and `half_stability` fail. Half estimates are 4.69622 and
6.14923 W/(m K), differing by 26.7949%. Relative block standard error is 72.9595%.
All four block estimates remain: 4.34816, 4.27951, 20.00147, and 4.91289 W/(m K).
The full diagnostic estimate is 5.31060 W/(m K), compared with 3.65209 for 0.1 ps damping.
Reservoir power imbalance is 1.44661%; both full-average profiles pass linearity.
The three preparation files were rechecked byte-identical against the original.
`analysis.json`, `lesson-record.json`, and source-linked `damping-comparison.json`
are retained in `transport-l12-long-damping02-seed829173`.
This one paired-seed comparison does not establish a preferred damping time,
stationarity, independent uncertainty, or bulk conductivity. No outlier was removed.
The completed control is available in the public browser selector, with source data download,
actual damping, failed screens, and all block/half estimates preserved. The explanation states
that the paired comparison does not select a preferred damping time.
`node_modules/.bin/tsx --test tests/antares-transport.test.ts` passed nine tests.
`npm run typecheck`, `npm run lint -- --no-fix`, and `npm run build` passed.
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport damping'`
passed desktop and phone cases, including switching back to the original control,
download identity, no horizontal overflow, and no page errors. The phone screenshot
`output/antares/transport-damping-phone.png` was visually inspected; plots, limits,
and failed-screen text are legible. Four other simulations remain active.

### Full browser flow reverified

`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`
passed all 26 desktop/phone cases after the half-record diagnostic changes.
The suite covers connected component and scale views, the guided reactor route,
accelerator controls, playback, prepared-record switching, static vacancies,
transport comparisons, and missing-data handling. This is browser-flow evidence,
not scientific transport qualification. The five scientific process handles were
also confirmed live during this run; none was restarted.

### Verified gradient-control preparation

The 1550/1450 K gradient control completed preparation. Direct byte comparisons
verified that `npt.dat`, `nvt.dat`, and `prepared.data` match the original
1600/1400 K seed-829173, 120 ps record exactly. The new run retains
`preparation-comparison.json` with per-file identities and SHA-256 hashes.
This establishes the matched starting state for the imposed-temperature comparison;
it does not establish linear response or qualify transport. The process remains live.
All five simulation handles were confirmed live in this verification step.

### First transverse-size control started

The protocol now declares a 4 by 4 by 12 transverse-size control before execution.
The existing 3 by 3 by 12, 120 ps seed-829173 record remains the comparator.
Command: `scientific/antares/.venv/bin/python scripts/antares/sic_transport.py --potential scientific/antares/sources/SiC_Erhart-Albe.tersoff --output scientific/antares/runs/transport-t4-l12-long-seed829173 --transverse 4 --length 12 --seed 829173 --measurement 1600000`.
The four earlier process handles were confirmed live before launch. The host reports 10 logical CPUs.
The new process was confirmed live after launch. Assertions against its configuration and
executed input verified the intended dimensions, seed, measurement duration, bath difference,
and damping. Its retained NPT trace had reached step 5000. No final metadata exists yet.
This enlarged cell requires its own preparation; identical preparation with the smaller cell
is neither expected nor claimed. Actual prepared dimensions remain to be measured.
No code changed; validation used process polling and executed input/configuration inspection.

### Applied temperature-difference control started

The next paired control was declared in `ANTARES-TRANSPORT-PROTOCOL.md` before launch.
It uses 1550/1450 K bath targets, retaining the original L12 seed-829173 preparation,
0.1 ps damping, fractional bath width, 0.075 fs step, and 120 ps measurement.
Command: `scientific/antares/.venv/bin/python scripts/antares/sic_transport.py --potential scientific/antares/sources/SiC_Erhart-Albe.tersoff --output scientific/antares/runs/transport-l12-long-delta100-seed829173 --length 12 --seed 829173 --measurement 1600000 --half-difference 50`.
The live process was polled after launch; its executed configuration records half-difference 50 K,
and the retained NPT trace had reached step 11000. Preparation identity remains to be checked.
The three earlier process handles were also confirmed live. At this observation, L48 fixed-width
had retained measurement step 44000/400000, damping 0.2 had 1086000/1600000,
and disjoint seed 929173 had 628000/1600000. These are progress observations, not final analyses.
No incomplete trajectory was exported. No code changed in this step; validation used actual
process polling and executed configuration/trace inspection.

### Retained half-record inputs

The analyzer now retains both complete half-record estimates, including reservoir powers,
temperature gradients, measured bath differences, and mean spatial profiles.
Previously it discarded these inputs after extracting the two conductivity estimates.
This is an inspection change; no estimator, split boundary, or acceptance threshold changed.
For all six completed production records, direct Python dictionary comparison proved that
the new analysis, excluding the added `half_estimates` field, equals the retained analysis exactly.
Each run now has a source-hashed `half-diagnostics.json`; existing analysis and public exports were preserved.
The independent SI fixture checks each half's power, opposite gradients, bath difference,
conductivity, and profile. `scientific/antares/.venv/bin/python scripts/antares/test_transport_analysis.py`
passed both tests. `npm run typecheck` and `npm run build` passed; the existing large-chunk warning remains.
The browser now exposes each half's mean reservoir power, both signed interior gradients,
and measured bath temperature difference in an expandable explanation. It explicitly distinguishes
within-trajectory variation from independent uncertainty or causal diagnosis.
The reader requires two finite half records consistent with the displayed conductivity estimates;
stale, truncated, nonfinite, and inconsistent half data are rejected.
All six public exports were regenerated, with exact dictionary comparison proving every prior field unchanged.
`node_modules/.bin/tsx --test tests/antares-*.test.ts` passed 29 tests.
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport'`
passed 12 desktop/phone cases, including expanded half inputs and preserved failed screens.
`npm run typecheck`, `npm run lint -- --no-fix`, and `npm run build` passed after the UI changes.
Direct whitespace checks passed for the seven touched source, test, and status files.
These diagnostics do not resolve the failed stability screens.

### Verified production damping preparation

The 120 ps, 0.2 ps damping control has completed preparation.
Its NPT record, NVT record, and prepared checkpoint match the original seed-829173 120 ps run byte for byte.
A direct byte comparison passed for all three files. `preparation-comparison.json` retains the checks and SHA-256 hashes.
The directory is `scientific/antares/runs/transport-l12-long-damping02-seed829173`.
This verifies the shared-preparation condition for the damping comparison. It does not qualify transport.
The damping control, fixed-width L48 control, and disjoint-seed repeat are still active.
No partial record was exported or interpreted as a completed result.

### Seed provenance correction and rendered repeat

Earlier entries called the seed-829174 repeat independent. That label was too strong for its bath driving.
The executed inputs show velocity/hot/cold seeds 829173/829174/829175 for the first run and 829174/829175/829176 for the repeat.
Both runs use bath seed 829175, in different roles. LAMMPS uses the supplied bath seed to initialize its random-number stream.
The known initialization overlap prevents an unqualified independence claim. It does not establish the cause of a failed screen or prove a particular measured correlation.
Source command behavior: https://docs.lammps.org/fix_langevin.html.

The root cause was planning adjacent initial seeds while the runner derives bath seeds as base+1 and base+2.
The correction preserves the runner and completed numerical records. Changing the old derivation would break reproduction of existing controls.
A new 120 ps repeat uses the disjoint seed block 929173/929174/929175.
Its settings were recorded before launch in the protocol. It is active in `transport-l12-long-seed929173`.
All original physical checks remain required. Distinct seed identifiers do not prove convergence.

The exporter now reads all three seeds from executed commands and checks the initial seed against metadata.
It does not reconstruct bath seeds from an assumed offset. Tests use bath seeds that differ from those offsets.
The browser requires the explicit seed map and shows all three values.
All six completed public exports retain their actual seed maps and unchanged physical results.
The selector now offers the seed-829174 repeat, with its shared-seed limitation and all four failed screens.
The 81.699494 W/(m K) final block remains included. The first seed's half-stability failure also remains visible.

The fixed-width L48 preparation has completed. Its NPT, NVT, and prepared checkpoint files match the original L48 files byte for byte.
The retained `preparation-comparison.json` records all three identity checks and hashes.
The fixed-width L48 and damping controls remain active alongside the new disjoint-seed repeat.

- `scientific/antares/.venv/bin/python scripts/antares/test_transport_analysis.py`: two tests passed, including actual seed extraction, missing/nonpositive seed rejection, and metadata consistency.
- `node_modules/.bin/tsx --test tests/antares-*.test.ts`: 28 tests passed, including the seed overlap and retention of failed results.
- `npm run typecheck`: passed.
- `npm run lint -- --no-fix`: passed.
- `npm run build`: passed, with the existing large-chunk warning.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport'`: all 12 desktop and phone cases passed.
- The second-seed screenshots were inspected. The shared seed, all failed screens, and large final block remain visible without horizontal overflow.

### Completed second-seed 120 ps record

The seed-829174 repeat completed with 160 profiles and 1601 energy samples. The seed-provenance correction above limits its independence claim.
The raw process returned exit 0. The unchanged analysis returned exit 1 because four physical screens failed.
The export completed with all failures and source hashes retained in the scientific run directory.

Failed checks are branch agreement, linear profiles, block sampling, and half stability.
The gradient diagnostic is 5.184114 W/(m K). Its branches are 3.571309 and 6.796919 W/(m K).
Their R-squared values are 0.878915 and 0.828812, below the original 0.90 requirement.
The two half estimates are 4.262298 and 8.038518 W/(m K), a 61.40% relative half change.
The four block estimates are 6.747005, 4.087693, 4.933059, and 81.699494 W/(m K).
The last block remains included. Relative block standard error is 368.80%.
Reservoir power balance passes. Mean bath conductance is 1.160365e9 W/(m² K); it does not replace the failed gradient-based screens.
The prepared temperature and pressure pass the original limits: 1501.963 K and 1512.805 bar.

Both 120 ps seeds fail half stability. The repeat does not qualify conductivity or erase the seed-829173 failure.
Its scientific directory is `scientific/antares/runs/transport-l12-long-seed829174`.
`analyze_transport.py` retained `analysis.json` and exited 1. `export_transport.py` retained `lesson-record.json` and exited 0.
The browser now offers this seed as a repeat. The fixed-width L48, 0.2 ps damping, and disjoint-seed controls remain active.

### Reservoir damping execution check and active control

The runner now accepts `--reservoir-damping-ps`. The default remains 0.1 ps.
Both Langevin commands use the selected value. The configuration and final metadata retain it.
The exporter reads damping from the actual hot and cold commands, including older records without a damping metadata field.
It rejects missing, duplicated, mismatched, nonfinite, or nonpositive bath times and disagreements with metadata.
The browser now requires an explicit finite positive damping value. Stale exports without it are rejected.
All five completed public records were regenerated from retained raw records. Their executed damping is 0.1 ps.
The parameter line shows damping separately from integration time step. The method note links to the LAMMPS command.

The default 384-atom smoke run completed in `transport-damping-default-smoke`.
Eight raw outputs match the earlier `transport-fixed-width-smoke` byte for byte: NPT, NVT, prepared structure, measurement initial structure, energy, profiles, trajectory, and final structure.
The 0.2 ps smoke run also completed. Its three preparation records match the default exactly; its transport energy record changes.
Both exports retain their physical failures. The default has seven failed screens; 0.2 ps has eight.
These runs verify execution and default preservation. Their short preparation does not qualify conductivity.
`transport-damping-default-smoke/damping-comparison.json` retains the identities, hashes, and failed-screen lists.

A production 120 ps L12 damping control is active in `transport-l12-long-damping02-seed829173`.
Its settings were recorded before launch. Only damping changes from the existing seed-829173 120 ps L12 settings.
Prepared-state identity must pass before interpretation. The previous 0.1 ps half-stability failure remains unchanged.
The independent seed completed as recorded above. The fixed-width L48 calculation remains active.

- `scientific/antares/.venv/bin/python scripts/antares/test_transport_geometry.py`: four tests passed, including CLI rejection before output creation.
- `scientific/antares/.venv/bin/python scripts/antares/test_transport_analysis.py`: two tests passed, including legacy command extraction, changed damping, and inconsistent command/metadata rejection.
- `node_modules/.bin/tsx --test tests/antares-*.test.ts`: 27 tests passed.
- `npm run typecheck`: passed.
- `npm run lint -- --no-fix`: passed.
- `npm run build`: passed, with the existing large-chunk warning.
- Direct whitespace checks passed for all nine touched source, test, and protocol files.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport'`: ten desktop and phone checks passed.
- The completed 120 ps seed-829173 record also has retained `half-diagnostics.json`, with the same half split and estimator as the original analysis.
- The first and second half reservoir-power estimates differ by 36.38% relative to the first half. Their measured bath-temperature differences change by −0.245%.
- Both branch gradients also change. These are descriptive estimates from one trajectory, not a causal diagnosis or independent uncertainty estimate.
- The diagnostic retains both full half estimates, source hashes, intervals, and mean temperatures. The declared half-stability failure remains unchanged.

### Inspectable vacancy-energy calculation

The vacancy lesson now exposes the actual total energies and chemical references behind each formation energy.
The export reads the defect and matched perfect-cell energies directly from the unchanged verification record.
It derives the removed-species reference from the elemental bulk references and SiC energy per formula unit.
It checks that these terms reproduce the recorded formation energy before writing an export.
The browser repeats that arithmetic check. Missing terms and inconsistent signs or formation energies are rejected.
The formula distinguishes elemental bulk references from the effective removed-species reference.
The display states that printed terms are rounded; the arithmetic check uses full recorded precision.
The detail panel explains why an extensive reference assembled from rounded energy per atom can cause an error.

- `scientific/antares/.venv/bin/python scripts/antares/test_vacancy_export.py`: two tests passed, including independent synthetic species references and rejection of a missing screen or altered formation energy.
- `scientific/antares/.venv/bin/python scripts/antares/export_vacancies.py scientific/antares/runs/vacancy-source-check-r3 web-assets/data/antares-sic-vacancies.json`: passed.
- An independent inspection checked exact total energies, elemental references, formation energies, and the unchanged verification hash against the original report.
- `node_modules/.bin/tsx --test tests/antares-*.test.ts`: 27 tests passed, including stale records without raw terms.
- `npm run typecheck`: passed.
- `npm run lint -- --no-fix`: passed.
- `npm run build`: passed, with the existing large-chunk warning.
- Direct whitespace checks passed for all six touched source and test files.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'static vacancy'`: all four desktop and phone checks passed.
- Both raw-energy detail screenshots were inspected. Equations and units are readable without horizontal overflow.

### Active fixed-width L48 control

The next L48 control started after its settings were recorded in the protocol.
It changes only the physical bath width to 4.4244844954839211 angstrom.
Seed, transverse size, potential, time step, stage durations, targets, bins, and analysis limits remain the original L48 settings.
The output directory is `scientific/antares/runs/transport-l48-fixed-width-seed829173`.
The original L48 result remains intact. Prepared-state identity must pass before interpreting a width effect.
The independent 120 ps L12 seed also remains active.
No pending record is available in the browser selector.

### Rendered length and bath-width comparisons

The transport selector now offers the L24 physical-width control and the L48 fractional-width run.
The parameter line shows actual physical reservoir width for every record.
The comparison text separates duration, length, and bath-width changes.
The L48 power-balance failure has a readable label. All original analysis thresholds remain unchanged.

- `node_modules/.bin/tsx --test tests/antares-transport.test.ts`: six tests passed.
- `npm run typecheck`: passed.
- `npm run lint -- --no-fix`: passed.
- `npm run build`: passed, with the existing large-chunk warning.
- Both public exports are byte-identical to their retained scientific lesson records, checked with `cmp`.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport length and bath-width'`: two tests passed.
- Desktop and phone screenshots were inspected. Width, failed screens, plots, and downloads are readable without horizontal overflow.
- Direct whitespace checks passed for all three touched source and test files.
- `node_modules/.bin/tsx --test tests/antares-*.test.ts`: all 26 tests passed.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`: all 24 desktop and phone cases passed in four minutes.
- The full browser suite covers reactor components, guided learning, accelerator foundations, TRISO layers, atomic playback, prepared records, transport profiles, bath-width geometry, vacancy structures, downloads, and missing-data behavior.

### Completed length and bath-width controls

The L48 fractional-width run and L24 physical-width control both completed their 30 ps measurement stages.
Both raw processes returned exit 0. Each retained 40 profiles and 401 energy samples.
Both analyses returned exit 1 because declared physical screens failed. Both lesson-record exports completed with those failures retained.

| Record | Gradient diagnostic, W/(m K) | Failed screens |
| --- | ---: | --- |
| L24, original fractional width | 6.272413 | Branch agreement; block sampling |
| L24, physical width 4.4244845 angstrom | 3.498854 | Branch agreement |
| L48, original fractional width | 4.537825 | Reservoir power balance; block sampling |

The physical-width control passes 14 of 15 screens. Its branch values are 4.038384 and 2.959323 W/(m K).
Its relative block standard error is 12.51%. Its half change is 8.38%.
The original and physical-width L24 NPT, NVT, and prepared checkpoint files were checked again after completion. All three remain byte-identical.
Only the declared bath width changes between these two settings. The retained finite records show substantial sensitivity to that setting.
`bath-width-comparison.json` retains 13 matching settings, three exact preparation identities, both analysis hashes, and the diagnostic change.
The change in this one-seed diagnostic is −44.22%. It does not measure an ensemble effect.
This is not an independent-seed uncertainty estimate or a validated material conductivity.

The L48 run passes 13 of 15 screens. Its power imbalance is 12.32%, above the original 10% limit.
Its relative block standard error is 21.54%, above the original 15% limit.
Its two branches give 4.263933 and 4.811717 W/(m K). Both profile R-squared values exceed 0.95.
The failed screens still prevent a convergence claim. The fractional-width length series also changes physical bath width.
The independent 120 ps L12 seed remains active. Defect transport and further qualification remain open.
The two exports remain in their scientific run directories and are now also available in the browser selector.

For each completed directory, `scripts/antares/analyze_transport.py` retained `analysis.json` and exited 1.
`scripts/antares/export_transport.py` retained `lesson-record.json` and exited 0.
The directories are `scientific/antares/runs/transport-l48-seed829173` and `scientific/antares/runs/transport-l24-fixed-width-seed829173`.

### Rendered static vacancy lesson

The materials path now includes a separate static vacancy view before transport.
It loads the verified static export, not the MD trajectory contract.
Selectors show the perfect cell, initial vacancy, and relaxed vacancy for carbon or silicon removal.
The renderer uses the actual coordinates and cell bounds. It does not interpolate between configurations.
A fixed-plane cutaway exposes the removed site. A wireframe marker identifies its perfect-cell reference position.
Mouse, touch, and keyboard controls turn or enlarge the structure. Reset restores the camera.
The view states the zero-temperature scope, formation energy, potential check, and source-reported DFT discrepancy.
The source link and download retain the original evidence route.
The scene renders on interaction and resize. A static structure does not require a continuous animation loop.

- Four focused test files: 18 tests passed, including three static-reader and renderer tests.
- `npm run typecheck`: passed.
- `npm run lint -- --no-fix`: passed.
- `npm run build`: passed, with the existing large-chunk warning.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'static vacancy'`: four desktop and phone checks passed.
- The browser checks cover species and structure selection, cutaway, keyboard controls, reset, missing-data behavior, and horizontal overflow.
- Desktop and phone screenshots were inspected.
- Direct whitespace checks passed for all seven touched source and documentation files, including untracked files.

### Static vacancy export

The completed zero-temperature benchmark now has a separate browser-data export.
`antares-sic-vacancies.json` contains six actual structures: perfect, initial vacancy, and relaxed vacancy for each removed species.
Each structure retains its own cell bounds and file hash. The export also retains the verification hash, formation energies, and all eight checks.
Each perfect structure has 1000 atoms. Each vacancy structure has 999 atoms and the verified species counts.
These are static configurations. The export adds no time frames, temperatures, or synthetic motion.
Rendering this separate record remains open.

- `scientific/antares/.venv/bin/python scripts/antares/test_vacancy_export.py`: one test passed, including malformed counts, duplicate identities, and nonfinite coordinates.
- `scientific/antares/.venv/bin/python scripts/antares/export_vacancies.py scientific/antares/runs/vacancy-source-check-r3 web-assets/data/antares-sic-vacancies.json`: passed.
- An independent inspection checked both species, all six structure counts, exact formation energies, eight retained checks, and the verification hash.

### Rendered sampling comparison and learning order

The transport selector now offers the original 30 ps L12 record, its 120 ps extension, and the 30 ps L24 record.
The longer export retains all 160 profile windows and 1601 energy samples.
Its first 30 ps matches the original exported profiles and energy traces exactly.
The selector resets each profile to its full average and updates the window range and download.
The longer run retains its failed half-stability screen.
The lesson shows the first and second 60 ps estimates beside the unchanged 20% limit.
Time labels preserve two decimal places where needed, including the final 119.25–120 ps window.
The exported floating-point times remain unchanged.

The static page originally placed accelerator foundations after the focused materials section.
Moving that section before materials restores the required broad-first learning order.
The stage labels now follow the same order. No accelerator equation or control changed.
A source-DOM regression checks the order and labels. The browser check also tests the dynamically inserted transport section.

- The six focused Antares test files: 22 tests passed.
- `npm run typecheck`: passed.
- `npm run lint -- --no-fix`: passed.
- `npm run build`: passed, with the existing large-chunk warning.
- `cmp web-assets/data/antares-sic-transport-l12-long.json scientific/antares/runs/transport-l12-long-seed829173/lesson-record.json`: identical.
- `git diff --check`: passed.

`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport|accelerator'`: eight desktop and phone checks passed.
The longer-record desktop and phone screenshots were inspected. Both show the half-stability failure and readable controls without horizontal overflow.
Direct whitespace checks also passed for all 49 new Antares files. These checks cover untracked files omitted by ordinary `git diff --check`.

### Completed vacancy check and 120 ps transport record

The zero-temperature vacancy check passes all eight declared checks.
The lowest 1000-site energies are 1.9046399 eV for carbon removal and 4.5550466 eV for silicon removal.
The maximum retained force norm is 4.24e-9 eV/angstrom. The maximum absolute pressure is 1.12e-6 bar.
Both vacancy types pass the declared 0.02 eV size-convergence limit and 0.05 eV potential-table tolerance.
All 18 defect minima, five bulk structures, inputs, and final configurations remain in `scientific/antares/runs/vacancy-source-check-r3`.
This is a potential implementation check. The discrepancy with the source-reported DFT energies remains.
It does not validate vacancy populations or defect transport.

The first attempt stopped on an invalid LAMMPS command argument order.
The lattice generator now places `box` before the basis options.
A LAMMPS regression checks pure Si, pure C, and binary SiC atom and species counts.
The second attempt matched the energy table but failed force and pressure checks.
Its minimizer stopped on energy tolerance before force convergence.
The final command disables energy stopping and retains force-based stopping and the original acceptance limits.
This fixes the stopping cause without adding a different optimizer or weaker checks.
The force-residual regression rejects the previous command and passes with the corrected one.

`scientific/antares/.venv/bin/python scripts/antares/test_vacancy_reference.py`: four tests passed.
`check_sic_vacancies.py --potential scientific/antares/sources/SiC_Erhart-Albe.tersoff --output scientific/antares/runs/vacancy-source-check-r3`: completed; eight checks passed.
The earlier failed directories remain intact.
Final `npm run typecheck`, `npm run build`, and `git diff --check` passed.
The build retains the existing large-chunk warning. No browser source changed in this step.

The 120 ps L12 transport run also completed, with 160 spatial profiles and 1601 energy samples.
It passes 14 of 15 original screens. Half stability still fails: the halves differ by 31.4%, above the declared 20% limit.
The diagnostic gradient estimate is 3.6521 W/(m K). Its relative four-block standard error is 13.2%.
The mean reservoir conductance is 1.2183e9 W/(m² K). These values remain unqualified finite-cell diagnostics.
`analyze_transport.py scientific/antares/runs/transport-l12-long-seed829173`: exit 1, correctly retaining the failed screen.
`export_transport.py scientific/antares/runs/transport-l12-long-seed829173 scientific/antares/runs/transport-l12-long-seed829173/lesson-record.json`: completed.
The browser now offers this longer record, with its failed screen retained.

An independent 120 ps L12 run with seed 829174 is active in `scientific/antares/runs/transport-l12-long-seed829174`.
The protocol records its settings before the result. It cannot replace or erase the failed first seed.
The L48 run and L24 physical-width control remain active.
The width control's NPT record, NVT record, and prepared checkpoint match the original L24 run byte for byte.
The retained `preparation-comparison.json` records their hashes and all three identity checks.

### Bath-width control and independent figure reading

The L24 physical-width control is running in `scientific/antares/runs/transport-l24-fixed-width-seed829173`.
It uses width 4.4244844954839211 angstrom and preserves the original seed, preparation, drive, and measurement duration.
The protocol records this comparison before its result. Prepared-state identity remains to be checked when preparation finishes.
The larger L48 run has entered measurement. The 120 ps L12 sampling extension is also still running.
No live run was restarted or treated as complete.

The original CVD-SiC Figure 2 now has a retained pixel-coordinate reading near 1500 K.
Source PDF page 4 and the specimen table on page 3 were inspected.
The source PDF hash is checked before generating `scientific/antares/runs/goela-figure2-reference.json`.
The nominal reading is approximately 64 W/(m K). Its selected pixel-corner envelope is approximately 56–71 W/(m K).
This envelope excludes experimental and interpolation-model error. It is not a confidence interval.
The specimens are polycrystalline CVD material. The reading does not qualify the local perfect-crystal finite cells.
No simulation parameter was selected from this reading.

- `scientific/antares/.venv/bin/python scripts/antares/test_goela_digitization.py`: three tests passed.
- `scientific/antares/.venv/bin/python scripts/antares/digitize_goela.py scientific/antares/sources/goela-high-heat-flux.pdf scientific/antares/runs/goela-figure2-reference.json`: completed with the retained source hash.
- `npm run typecheck`: passed.
- `npm run build`: passed, with the existing large-chunk warning.
- `git diff --check`: passed.

The tests check inverted image axes, an independent linear interpolation, Celsius conversion, the pixel envelope, and source-hash rejection.
No browser code changed in this step. The six transport browser checks remain the latest UI evidence.

### Physical reservoir width

The original runner set each bath width to one twelfth of the prepared box length.
That convention changed bath width during the length series. It did not isolate length alone.
The runner now accepts `--reservoir-width-A` and stores the effective physical width.
Its default preserves the completed pilot geometry. The original L12 width is 4.4244844954839211 angstrom.
Use that width for later controlled length comparisons.

The export retains physical width and identifies the legacy convention for older records.
Both completed browser records were re-exported. Their physical results and failed checks remain unchanged.
The profile bands now use recorded width divided by box length.
The data reader rejects widths outside the declared fit geometry.
The original fit indices and acceptance thresholds remain unchanged.

`scientific/antares/.venv/bin/python scripts/antares/test_transport_geometry.py`: three tests passed.
They cover translated boxes, fixed width across lengths, the legacy default, and invalid widths.
`scientific/antares/.venv/bin/python scripts/antares/test_transport_analysis.py`: two tests passed.
The export checks include old metadata, recorded width, and rejection of a width outside the fit geometry.

The 384-atom integration run completed in `scientific/antares/runs/transport-fixed-width-smoke`.
Command: `sic_transport.py --transverse 2 --length 12 --reservoir-width-A 4 --equilibration 10000 --relaxation 10000 --drive 10000 --measurement 40000`, with the locked potential and a new output directory.
Its input and metadata retain 4 angstrom hot and cold regions at a nonzero box origin.
The export retains 41 energy samples and four spatial profiles.
Seven physical checks fail, including preparation pressure. This is an integration check, not a transport result.

Four transport unit tests, typecheck, lint, and build passed after the width change.
The build retains the existing large-chunk warning.
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport'`: six checks passed across desktop and phone.
The narrow-width fixture checks both rendered band widths against the physical width and box length.
The existing selection, failed-download, and atom-context checks still pass.
An independent input check confirmed both 4 angstrom regions and their half-box separation in the retained smoke input.
`git diff --check`: passed.

### Second length and reservoir conductance

The 1,728-atom, 24-cell transport run completed all stages and its 30 ps measurement.
Its retained records pass completeness, preparation, energy balance, profile linearity, and half-stability checks.
Branch agreement and block sampling fail. The diagnostic gradient estimate is 6.2724 W/(m K).
The relative block standard error is 11.9102. Do not treat this as a converged material result.

The analysis now also reports measured reservoir conductance per area.
It uses the hot and cold fixed-group temperatures, rather than the thermostat targets.
The two periodic paths supply the factor of two. No assumed transport length enters this observable.

| Cell | Conductance, W/(m² K) | Four-block standard error, W/(m² K) |
| --- | ---: | ---: |
| 12 longitudinal cells | 1.17301e9 | 1.72508e8 |
| 24 longitudinal cells | 1.26248e9 | 2.04735e8 |

These are finite-cell diagnostics. Four blocks do not establish independent sampling or physical convergence.
The current length series also changes the physical reservoir width. It does not isolate length alone.
The original failed gradient checks remain unchanged.
Both completed runs retain the additional results in their local `analysis.json` records.
Both browser exports now include measured reservoir conductance and four-block sampling diagnostics.
The cell selector updates profiles, energy traces, failed screens, and the source download together.
Each selection resets the profile to the full average. Failed downloads hide the previous cell result.
The interface states that length and reservoir width change together. It makes no bulk-conductivity claim.

`scientific/antares/.venv/bin/python scripts/antares/test_transport_analysis.py`: two tests passed.
The independent SI fixture checks measured temperature difference, periodic area, unit conversion, and block estimates.
Zero and reversed bath differences return no conductance estimate.
The export regression still rejects truncated records and retains failed physical screens.
Final checks for the rendered cell comparison:

- `node_modules/.bin/tsx --test tests/antares-accelerator.test.ts tests/antares-atoms.test.ts tests/antares-lessons.test.ts tests/antares-learning.test.ts tests/antares-scene.test.ts tests/antares-transport.test.ts`: 20 passed.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts --grep 'transport'`: four passed across desktop and phone.
- `npm run typecheck`: passed.
- `npm run lint -- --no-fix`: passed.
- `npm run build`: passed, with the existing large-chunk warning.
- `git diff --check`: passed.

The first browser run passed all control assertions but failed the phone section screenshot capture.
The section measured 351 by 2996 CSS pixels, with device pixel ratio three.
CSS-scale capture succeeded for both cell records. The test now uses CSS-scale capture and retains all flow assertions.
Both phone records and the desktop transport screenshot were inspected.
The missing-download regression checks that the previous cell result stays hidden until a valid selection loads.
The record-reader regression rejects the older export without conductance fields.

### Selectable atomic records

The atom view now offers the original failed pilot and both completed prepared-state runs.
Changing the record stops playback, resets the frame, updates the download, and fits the camera to the new box.
The renderer releases the previous geometry, materials, and instance buffers.
The original single-record restriction no longer applies because the lesson compares recorded runs.
The prepared pair shares an initial state. The original pilot has a different density and box.
The interface states that distinction instead of attributing every difference to the time step.

Both prepared exports contain 101 actual snapshots at 0.3 ps display intervals.
The exporter selects every fourth or eighth raw frame and preserves the final frame.
It retains all 4001 or 8001 temperature samples and the raw trajectory hash.
It records the selection stride and original frame count.
It does not create intermediate positions.

- The six focused Antares test files: 19 tests passed.
- `scientific/antares/.venv/bin/python scripts/antares/test_snapshot_export.py`: one passed, including terminal-frame preservation and invalid stride.
- `npm run typecheck`: passed.
- `npm run lint -- --no-fix`: passed.
- `npm run build`: passed, with the existing large-chunk warning.
- `git diff --check`: passed.

`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`:
all 14 desktop and phone cases passed. Both prepared-record screenshots were inspected.
The longer transport repeat matches the original NPT record, NVT record, and prepared checkpoint byte for byte.
Its first 30 ps energy samples and spatial profiles also match the original numerical arrays exactly.
The extension therefore preserves the original trajectory through that interval. It is not an independent seed.

### Rendered transport lesson

The material section now links to a completed 864-atom transport record.
Its controls switch between 40 measured temperature windows and the full average.
The full average shows both declared bulk fits and the initial reservoir slabs.
A second plot shows the recorded hot and cold reservoir energies.
The lesson shows all four failed transport screens before the diagnostic conductivity estimates.
It does not present those estimates as validated material properties.
The data download includes profiles, energy traces, analysis, parameters, and source hashes.
The return control opens the separate recorded stability trajectory and states that distinction.

The published JSON is byte-identical to the export from the completed scientific run.
The record reader rejects truncated traces, missing scientific screens, and nonfinite values.
Tests check the declared fit-bin exclusions and reported slopes.
The complete desktop and phone browser flows passed, and both transport screenshots were inspected.

Checks so far:

- The six focused Antares test files: 17 tests passed.
- `npm run typecheck`: passed.
- `npm run lint -- --no-fix`: passed.
- `npm run build`: passed, with the existing large-chunk warning.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`: 12 passed against the production build.
- `cmp` between the published transport JSON and the scientific lesson export: passed.
- `git diff --check`: passed.

The prepared-density 0.075 fs NVE run completed and passed all local checks.
Mean temperature was 1510.59 K, and mean pressure was 416.51 bar.
The sampled energy range was 0.009242 meV/atom.
Energy drift was −0.0001399 meV/(atom ps).
The finer-step run and both larger transport cells remain active.
This numerical result does not remove the failed transport screens.

### Static force-model baseline

The original potential paper was downloaded, hashed, and inspected at Table XII.
The new `check_sic_static.py` compares its perfect 3C-SiC properties with that table's potential column.
The 216-atom check passed all declared tolerances.
The local lattice parameter is 4.359328 angstrom, and cohesive energy is −6.339174 eV/atom.
The bulk modulus from pressure is 224.2026 GPa.
Halving the volume strain changes this result by less than 0.001 GPa.
The separate energy-curvature estimate is 224.2044 GPa.
The source record contains the declared tolerances and raw-file locations.

- `check_sic_static.py --potential scientific/antares/sources/SiC_Erhart-Albe.tersoff --output scientific/antares/runs/static-source-check`: passed; all five checks true.
- `scientific/antares/.venv/bin/python scripts/antares/test_static_analysis.py`: one independent SI-reference test passed.
- Python compilation for the new runner and test: passed.
- `npm run typecheck` and `npm run build`: passed after this addition; the existing large-chunk warning remains.
- `git diff --check`: passed.

This supports the perfect-crystal force-model setup, not the transport result.
The source's vacancy formation energies differ substantially from its cited DFT results.
The material-source record now states that limitation before the vacancy study.

### Completed prepared-density comparison and sampling follow-up

The 0.0375 fs NVE run completed after 1329.99 seconds and passed every declared raw-record screen.
The common-state comparison also passed all four invariants.
It verifies identical starting atoms, box, initial energy, and 30 ps duration.
The material-source record contains both results and the shared checkpoint hash.
This completes the declared local integration-stability comparison at the prepared density.
It does not establish convergence of the transport coefficient.

- `check_sic_pilot.py scientific/antares/runs/prepared-l12-dt00375`: exit 0; all ten checks passed.
- `compare_sic_pilots.py scientific/antares/runs/prepared-l12-dt0075 scientific/antares/runs/prepared-l12-dt00375 --output scientific/antares/runs/prepared-comparison.json`: exit 0; all four invariants passed.
- `git diff --check`: passed.

The longer L12 sampling run is active in `transport-l12-long-seed829173`.
It repeats the same preparation, drive, and seed with a 120 ps measurement instead of 30 ps.
The protocol records this follow-up and keeps every original threshold.
The original 30 ps pilot remains the equal-duration length control.
The follow-up must match its first 30 ps before it is treated as a sampling extension.
The L24 and L48 runs remain active. Their handles were polled at this checkpoint.
No browser source changed in this step.

The accelerator introduction now provides electric-field, vacuum, and magnetic-field lessons.
Each lesson connects a control, a teaching plot, and an explicit model limit.
The schematic uses normalized scales and does not represent Antares engineering dimensions.
The public award and CERN source links appear beside the lessons.

Atomic playback previously advanced only when the WebGL render callback ran.
Slow or stopped rendering could therefore stop the snapshot clock.
Playback now advances from elapsed time through a separate timer.
The renderer still displays discrete recorded positions without interpolation.
This fixes the clock dependency without changing the recorded dynamics or adding a second simulation.
A browser regression stops render callbacks and checks playback advance and pause.

Current checks:

- `node_modules/.bin/tsx --test tests/antares-accelerator.test.ts tests/antares-atoms.test.ts tests/antares-lessons.test.ts tests/antares-learning.test.ts tests/antares-scene.test.ts`: 14 passed.
- `npm run typecheck`: passed after the playback correction.
- `npm run build`: passed after the playback correction. The existing large-chunk warning remains.
- `npm run lint -- --no-fix`: passed after the playback correction.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`: 10 passed against the local production build.
- `scientific/antares/.venv/bin/python scripts/antares/test_transport_analysis.py`: two passed.

Desktop and phone screenshots were inspected, including the recorded atoms and accelerator lessons.
The browser checks cover the learning route, views, controls, plots, downloads, and playback.
These checks do not validate thermal conductivity.

The transport protocol now uses reservoir energy transfer and two periodic heat-flow paths.
The analysis regression checks the path factor, SI conversion, profile fits, and zero-gradient case.
The short 128-atom smoke run produced readable records but failed physical screens.
It is an input/output check, not a material result.

Two perfect-crystal runs are active at this checkpoint:

- `scientific/antares/runs/transport-l12-seed829173`: 864 atoms; preparation passed; measurement is running.
- `scientific/antares/runs/transport-l24-seed829173`: 1728 atoms; preparation is running.

The first fixed-volume preparation gave mean temperature 1501.62 K and mean pressure −482.01 bar.
The run handles were polled and confirmed active. Check their current state before starting another run.
No full-run conductivity result is available yet.
The protocol still requires numerical, length, transverse-size, gradient, damping, seed, and independent-material checks.
The material-source record now includes an inspected primary CVD-SiC measurement paper and its specimen limitations.
The next material step is to analyze the completed transport records before introducing one vacancy comparison.

### First completed transport pilot

The 864-atom L12 run completed with process exit 0 after 1283.81 seconds.
The scientific analyzer returned exit 1 because four declared transport screens failed.
The full time records, atom counts, preparation, energy balance, and heat-flow direction passed.
Reservoir-power imbalance was 1.75%.
Conserved-energy drift was 0.0001753 meV/(atom ps).

The two branch estimates were 5.593 and 3.532 W/(m K), with R-squared values 0.778 and 0.832.
Their average, 4.562 W/(m K), is a diagnostic estimate, not a qualified material property.
Relative block standard error was 23.4%, and the measurement halves differed by 54.6%.
Branch agreement, profile linearity, block sampling, and half stability failed.
Finite size and insufficient sampling are possible causes. Their contributions remain unverified.
Do not compare this value with the paper as a reproduced conductivity result.

The completed run now has `analysis.json` and `lesson-record.json`.
The export contains 40 profiles, reservoir-energy traces, parameters, all failed screens, and source hashes.
It remains in the scientific run directory until the rendered result lesson is added.
The exporter recomputes the analysis rather than trusting a saved analysis file.
It rejects incomplete raw records and retains failed physical screens.

The L24 preparation passed at mean 1505.53 K and 237.16 bar.
Its transport stages remain active.
The declared L48 comparison has started in `transport-l48-seed829173`.
The two prepared-density stability runs also remain active.

Checks for this addition:

- `scientific/antares/.venv/bin/python scripts/antares/test_transport_analysis.py`: two passed, including export and truncated-record cases.
- `scientific/antares/.venv/bin/python scripts/antares/analyze_transport.py scientific/antares/runs/transport-l12-seed829173`: exit 1, as required by the failed physical screens.
- `export_transport.py` for the completed smoke and L12 records: passed.
- Python compilation for the exporter and its regression file: passed.
- `npm run typecheck`: passed.
- `npm run build`: passed, with the existing large-chunk warning.

No browser source changed in this step.

### Prepared-density numerical check

The stability tools now record three cell counts in `cell_shape`.
The previous cubic assumption could not describe the rectangular transport state.
The atom-count check uses the product of these counts.
Older records retain their original cubic interpretation through the existing `cells` field.
The change preserves all existing cubic commands and records.
It avoids changing the prepared structure to fit the checker.

`scientific/antares/.venv/bin/python scripts/antares/test_pilot_io.py`: two integration regressions passed.
The checks cover rectangular counts, incorrect shape metadata, older cubic records, numeric output, and energy recovery.
Two 30 ps NVE runs now use the same prepared transport state at 0.075 fs and 0.0375 fs.
Their directories are `prepared-l12-dt0075` and `prepared-l12-dt00375` under the scientific run directory.
Both process handles returned active status at launch. No stability result is claimed yet.
After this change, Python compilation, `npm run typecheck`, and `npm run build` passed.
The build retains the existing large-chunk warning.
No browser source changed; the ten production-browser cases remain the latest browser evidence.

## Implemented

The separate antares.html entry uses the existing Vite multipage structure.
The main navigation links to it. Seven component buttons select sourced lessons.
The scene provides orbit controls, keyboard controls, cutaway, and exploded views.
The TRISO view exposes five generic layers with illustrative thicknesses.
The lessons provide analytic response curves and saved-case comparison.
A guided route connects the seven components.
An explicit playback control advances an explanatory energy-flow sequence.
The sequence uses illustration time, not reactor time or a calculated heat flow.
Component labels use fixed positions and projected leader lines.
TRISO layer buttons and direct surface picking select the same material description.
Sources, assumptions, and material-benchmark limitations appear on the page.

## Verification performed

- `node_modules/.bin/tsx --test tests/antares-lessons.test.ts tests/antares-scene.test.ts`: four passed.
- `npm run typecheck`: passed after the production edits.
- `npm run build`: passed after the production edits. Existing large-chunk warnings remain.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4181 npm exec playwright -- test e2e/antares.spec.ts`:
  desktop passed; phone screenshot capture failed before the remaining assertions.
- Screenshot capture was restricted to the visual region to avoid full-page mobile capture.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4181 npm exec playwright -- test e2e/antares.spec.ts --project=phone`:
  passed. Component coverage, controls, comparison, scale changes, keyboard input,
  and no horizontal overflow were checked. No page errors were observed.
- Desktop and phone screenshot inspection confirmed the exposed particle layers.
- `git diff --check`: passed.

Browser checks used the local Vite development server, not a published deployment.
No remote deployment, measured-material validation, or complete goal verification is claimed.

## Visual correction

The first particle opening faced away from the starting camera.
The sphere azimuth and missing layer-boundary faces caused the problem.
The opening now faces the initial camera, with explicit boundary faces.
Tests check opening angles, finite geometry, and assembly/particle visibility.
This preserves opaque coatings rather than hiding the issue with transparency.

## Remaining goal work

- Add a separately sourced introductory accelerator view.
- Select and reproduce an original SiC materials benchmark, including raw-data analysis,
  potential suitability, convergence, independent comparison, and uncertainty.
- Connect atomistic simulation results to the material view and plots.
- Verify the full production-build learning flow after those additions.

The active goal is not complete. The broad first slice is a foundation, not the final scope.

## Guided learning and rendering verification

- `node_modules/.bin/tsx --test tests/antares-lessons.test.ts tests/antares-scene.test.ts tests/antares-learning.test.ts`: nine passed.
- `npm run typecheck`: passed.
- `npm run build`: passed. Large-chunk warnings remain.
- `npm run lint -- --no-fix`: passed.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`:
  four passed against the local production build, across desktop and phone.
- `git diff --check`: passed.

The browser tests exercise guided navigation, playback advance and pause,
scrubbing, layer selection, mode changes, control availability, saved comparison,
keyboard input, and absence of page errors or horizontal overflow.
Desktop and phone visual-region screenshots were inspected.

The assembly opening previously faced away from the camera.
Its cylinder azimuth excluded the wrong sector for the starting view.
The opening now faces the camera, and the home view exposes the core.
A regression test checks the opening azimuth.

Projected component labels overlapped near the core.
Component centers have similar screen positions at the starting view.
Fixed label positions and projected leader lines separate names from their anchors.
This preserves component positions and opaque geometry.

Mesh identities now use explicit maps instead of untyped userData reads.
The maps give picking a typed identity without parsing mesh names.
Tests verify identities for every component and layer surface.

The focused material benchmark remains incomplete.
Its candidate source trail is recorded in ANTARES-MATERIAL-SOURCES.md.

## Materials protocol and completed stability runs

The original SiC paper and potential file have been inspected and hashed.
ANTARES-MATERIAL-SOURCES.md records the method settings and local setup assumptions.
An isolated environment runs LAMMPS 20250722 with the source potential.
The transport method gate remains open because stock centroid stress does not support Tersoff.
No local thermal conductivity is claimed.

The new scripts/antares/sic_pilot.py records inputs, logs, trajectories, and stability statistics.
Two 512-atom runs completed at a target of 1500 K, with equal physical durations and different time steps.
Their directories are scientific/antares/runs/stability-dt030 and stability-dt015.
Both process handles returned terminal status 0. No scientific process remains active from this pair.
Use check_sic_pilot.py to compare the raw records against the screening criteria.
The checker also examines atom identities, species counts, and nearest-neighbor structure.
The structure screen requires four opposite-species neighbors within 2.4 angstrom for at least 99% of atoms.
This is a local crystal-stability screen, not validation of thermal transport.

After these script additions, Python compilation, typecheck, build, and git diff --check passed.
No browser code changed in this step. The existing browser evidence does not validate the new scientific scripts.

## Camera and phone layout correction

The fixed camera distance clipped the assembly on narrow viewports.
The fit now uses all bounding corners and the horizontal and vertical view angles.
A regression test projects every corner in portrait and landscape.
Phone labels use a width relative to the canvas to keep their text inside it.

After this correction, the nine focused tests, typecheck, build, lint,
and all four production-browser cases passed again.
Desktop and phone screenshots were inspected after the final browser run.


## Recorded atomic view

The SiC layer links to a recorded 512-atom view in the main canvas.
The view supports orbit, keyboard camera controls, discrete snapshot selection, and playback.
A linked cursor marks the snapshot time on the recorded temperature plot.
The downloadable record includes the source trajectory hash and numerical-screen results.
The view states that the 0.3 fs run failed the energy screen.
The source record also reports the 0.15 fs comparison and its remaining drift failure.
These results do not establish defect-dependent conductivity.

The first browser check failed because the data used the wrong static directory.
Vite uses web-assets, so the public directory was not copied into the release.
The missing JSON request received the HTML page instead.
The record now uses web-assets/data, which follows the existing deployment path.
The browser regression checks the actual JSON response before exercising the view.
No alternate asset loader or server path was added.

Final checks for this addition:

- `node_modules/.bin/tsx --test tests/antares-atoms.test.ts tests/antares-lessons.test.ts tests/antares-scene.test.ts tests/antares-learning.test.ts`: 12 passed.
- `npm run typecheck`: passed.
- `npm run build`: passed. Existing large-chunk warnings remain.
- `npm run lint -- --no-fix`: passed.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4183 npm exec playwright -- test e2e/antares.spec.ts`: six passed against the production build.
- `python -m py_compile` for the three scripts: passed with the isolated Python environment.
- `check_sic_pilot.py` for both runs: exit 1, as required by the failed declared energy screens.
- `export_sic_pilot.py` for the completed 0.3 fs record: passed; 101 frames and 1001 temperatures exported.
- `git diff --check`: passed.

Desktop and phone atomic screenshots were inspected after the final browser run.
The scientific method, transport convergence, defect comparison, and accelerator introduction remain incomplete.
The next numerical comparison must use an identical initial state and density.

## Common-state numerical comparison

Three additional 30 ps runs now use the same saved positions, velocities, and box.
The comparison verifies identical initial energy and duration as well as atomic records.
The 0.075 fs run passes every declared local screen on the retained snapshots.
The 0.3 fs run fails the energy-range screen. The 0.15 fs run fails the drift screen.
The material-source record contains the results and pressure limitation.
No process remains active from these runs.

The custom high-precision output format initially omitted spaces between numeric columns.
The dynamics completed, but NumPy could not read the malformed energy records.
The writer now includes a leading space in each numeric format.
This changes the text boundary without changing the simulation forces or integration.
Snapshot reruns recovered the energies without repeating the dynamics.
The original malformed files remain available.
Recovered records have fewer samples, which limits the energy-range claim.

The new integration regression creates a checkpoint, runs the writer, reads four numeric columns,
and compares direct energies with independently recalculated snapshot energies.
It tests both the corrected writer and the recovery method against actual LAMMPS output.

Checks for this step:

- `scientific/antares/.venv/bin/python scripts/antares/test_pilot_io.py`: one integration regression passed.
- `recover_pilot_energy.py` for all three common-state runs: passed; retained coordinates were recalculated.
- `check_sic_pilot.py` for common-dt030 and common-dt015: exit 1 for the declared failed energy screens.
- `check_sic_pilot.py` for common-dt0075: exit 0; all local screens passed on retained samples.
- `compare_sic_pilots.py` for the three common-state runs: exit 0; initial-state and duration invariants passed.
- Python compilation for all six Antares scripts: passed.
- `npm run typecheck`: passed.
- `npm run build`: passed, with the existing large-chunk warning.
- `git diff --check`: passed.

No browser source changed in this step. The prior six browser cases remain the latest UI evidence.
The next transport pilot will use reservoir energy transfer, with explicit finite-length and gradient checks.
The full goal remains incomplete.
