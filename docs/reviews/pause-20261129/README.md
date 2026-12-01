# Pause cleanup review

29 November 2026, Pacific time.

## Decision and scope

The requested pause point is a preserved education and research workbench.
It does not require complete physical qualification or further performance optimization.
The cleanup retains existing work, checks learning paths, corrects confirmed documentation drift, and records restart steps.
No new scientific production run, remote publication, or deployment is part of this pass.

## Preservation

The local preservation directory is `/Users/noahs/Developer/project-preservation/mass-spinner-20261129`.
The workspace ZIP contains 20,055 files and 5,750,360,824 uncompressed bytes.
Its compressed size is 2,822,201,548 bytes.
The SHA-256 is `d0f3f8100fb01279064ad74aece0b8745a14443f42215dace4221411b49c3a2f`.
Verification reopened each member and matched its SHA-256 against the embedded manifest.

The archive includes tracked and untracked source, raw scientific records, public exports, and retained output evidence.
A complete Git bundle preserves existing history and retained worktree references.
A separate verified ZIP preserves three untracked SALAMANDER result files.
Environments, caches, and rebuildable target directories are excluded.
The external native checkout and cross-section library remain in place.
The library inventory records 968 files and 6,242,481,673 bytes, with per-file hashes and copied XML indexes.
Their exclusion is recorded; this archive is not a full native-environment image.

A final incremental bundle preserves cleanup commits.
The closeout directory preserves final checks and screenshots.
This local copy is on the same disk. It does not establish an off-machine backup.
No original scientific record was deleted or replaced during the cleanup.

## Confirmed documentation fix

The README said that TypeScript remained the particle default and that the measured WASM path did not improve speed.
The worker now selects resident Rust for supported Cartesian-cell Takizuka–Abe runs.
The README had not followed the measured rollout.
In simple terms, the introduction described an earlier version.

The README now states the supported Rust boundary, the TypeScript reference role, and explicit loading errors.
It links the latest measured comparison and the restart memo.
This corrects the source of confusion without changing solver selection or adding a second status mechanism.
The Antares introduction also states its learning scope and physical limits.

## Traced learning paths

The review follows generated Docs pages through tutorials and practice into simulator actions and calculated outputs.
The Marathon path includes current, equilibrium, heating, collection, accepted-run export, and calculated animation.
Existing tests check prediction answers, retained answers, old course-link migration, and same-tab tutorial actions.
They also check saved panel placement, keyboard controls, result scope, missing data, and desktop/phone overflow.

The Antares path follows component selection through teaching controls, TRISO layers, SiC snapshots, vacancy checks, and transport records.
The browser tests cover record switching, playback, downloads, failed-screen transitions, missing data, and explicit illustration limits.
Source tracing confirms that readers validate finite values, geometry, source identity, and required scientific screens before plotting.
The app uses fixed local record URLs and introduces no credentials or external write path.

The generated-page audit checks 226 local HTML links and fragment targets across Docs, seven tutorials, methods, systems, equilibrium, and qualification.
It found no missing page or anchor.
`output/pause-20261129/learning-links.json` records the checked page hashes.
The script is retained beside that report.

Two browser evidence checks required correction.
The geometry test expected old text and omitted the current illustration disclosure.
The test now expects the complete disclosure; dimension, source, and overlap checks remain unchanged.
This updates the stale expectation without changing the interface.

The Tutorial 1 actions passed, but full-page screenshot capture failed on a 14,619-pixel desktop document.
A standalone reproduction failed at the same capture and passed with a viewport capture.
The attachment now captures the visible exercise section. All behavior checks remain unchanged.
The exact browser renderer failure mechanism is not established.
A bounded capture provides useful review evidence without changes to tutorial content.

Two other initial failures occurred during recorded macOS lid sleep.
The unchanged cases passed again in the resumed matrix.
The original traces, error contexts, and sleep events remain in the evidence directory.

The resumed matrix exposed two further test timing defects.
The spin pause assertion sampled transforms before pending CSS pause operations finished.
The test now checks the paused state and waits for each animation's `ready` promise before taking its exact stability sample.
This uses the same synchronization as the existing energy animation check, without an arbitrary delay or relaxed comparison.

The phone scene-label check could run after calculation acceptance but before asynchronous geometry loading finished.
The label passed unchanged in the focused reproduction.
The test now waits for the existing renderer canvas, then retains every visibility, model, and shared-clock assertion.
This makes the calculation and render boundaries explicit without changing the interface or increasing timeouts.

## Visual review

The final captures cover Docs, Tutorial 1, practice, the attached workspace, calculated results, and the beam-source lesson on both layouts.
Desktop captures show the attached reader, rendered geometry, controls, and calculated plot.
Phone captures check controls, the separate stage, and the result plot through the actual panel buttons.
The scene and plot both identify the same 1 s coupled state.
The tutorial prompt can be dismissed to expose more of the phone stage.
The captured pages have no horizontal document overflow or recorded page/HTTP errors.

The first capture script used calculation acceptance before renderer readiness and produced premature result images.
The final script uses explicit Apply, waits for the motion bar and rendered frames, and asserts both clocks before capture.
The final captures supersede that first set.
This was an evidence-script correction; it did not require an application change.

## Antares evidence checks

All 31 public JSON records match their retained evidence or declared source calculation:

- 23 transport records regenerate from raw run inputs and fresh canonical analysis.
- Three stability records match trajectory exports, with the original pre-stride schema retained.
- Two atom snapshots match raw positions, source hashes, species counts, and full endpoints.
- The static vacancy record matches its source check.
- The Goela source reference matches the pixel specification and retained source PDF hash.
- The vacancy comparison regenerates from both complete raw records.

The Python test set passes all 43 tests.
The engine opens and closes successfully with the locked compute versions.
A dependency dry run resolves the three pinned packages.
It would remove unrelated helpers from the reused environment, so the restart memo requires a new environment for reproduction.

The source inventory records ten local source or derived files, their hashes, byte counts, and retained URLs.
Upstream availability was not checked again.
Unique ignored source files are now retained in Git: `scientific/antares/PLAN.md` and the historical force benchmark script.
Do not execute that historical script in place; it writes to its own retained evidence directory.
The current MPI benchmark script requires a fresh output directory.

These checks establish record consistency and implementation behavior.
They do not establish a physical vacancy effect, bulk conductivity, or company reactor performance.

## Physical acceptance

The fresh enforced checker returns exit 2.
Five requirements remain failed: deep steel sampling, OKTAVIAN agreement, activation completeness, support/failure evidence, and delivered-source target convergence.
Three remain pending: source/material measurements, centrifuge device validation, and independent human physics review.
The checker and registry remain unchanged.
No unresolved coupled or delayed result was integrated into the app.

The restart memo gives the next checks in order and retains the 0.05 K temperature criterion.
Numerical implementation checks remain separate from experimental accuracy.

## Checks and evidence

Raw cleanup evidence is under `output/pause-20261129/` and is copied to the preservation closeout directory.
`checks.json` records exact commands, exit codes, and log names.
`antares-review.md` records the independent source and record review.
`preservation-commits.json` records the source-preservation commits.

- `npm test`: 1,857 tests passed.
- `npm run lint`: passed.
- `npm run typecheck`: passed, including worker contracts.
- `npm run typecheck:tests`: passed.
- `npm run typecheck:infrastructure`: passed.
- `npm run typecheck:boundaries`: passed.
- `node --import tsx --test tests/native/*.test.ts tests/rust-particle-build.test.ts`: 31 tests passed.
- `PATH="$HOME/.cargo/bin:$PATH" cargo +1.100.1 test --manifest-path scientific/rust-particles/Cargo.toml`: 13 tests passed.
- `python3 -m unittest discover -s tests -p test_project_evidence.py`: two tests passed.
- `OMP_NUM_THREADS=1 /Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scientific/reactor-engineering -p 'test_*.py'`: 67 tests passed.
- `scientific/antares/.venv/bin/python -m unittest discover -s scripts/antares -p 'test_*.py'`: 43 tests passed.
- `npm run check:site`: passed.
- `npm run build`: passed; the existing large-chunk warning remains.
- Browser checks: all 226 distinct cases passed across desktop and phone after focused corrections.
  The interrupted run supplied 96 passes; the resumed run supplied 127 more.
  A final four-case run checked both corrected timing tests on both layouts.
  Three cases in that final run completed the previously failed coverage.
- Final infrastructure typecheck: passed after the timing fixes.
- Generated local-link audit: all 226 links and fragment targets passed.

## Remaining limits

Phone checks use an emulated Chromium phone layout. They do not constitute a physical iPhone or Safari test.
The source inventory does not verify current external-link availability.
The preservation copy does not protect against loss of the local disk.
Physical acceptance remains incomplete, as specified above.
These limits do not require more feature work before a personal-project pause.
