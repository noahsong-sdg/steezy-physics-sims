# Project map

This map describes the published application lineage. Other worktrees can contain later research or unfinished features.

## Application and tools

| Path | Purpose |
| --- | --- |
| `src/` | Browser application, reduced physics models, and interactive scenes. |
| `web-assets/` | Published documents, fonts, data exports, models, and render previews. |
| `assets/` | Selected Blender and qualification inputs. Most generated files are ignored. |
| `blender/` | Offline scene generation, rendering, and asset checks. |
| `scripts/` | Build, qualification, data export, and release tools. |
| `scripts/antares/` | Antares materials preparation, simulation analysis, and exports. |
| `tests/`, `e2e/` | Unit, Python, and browser checks. |
| `schemas/`, `ci/`, `.github/`, `security/` | Data contracts, isolated images, workflows, and deployment controls. |

The HTML entry points are `index.html`, `antares.html`, and `laurelin.html`.
The build creates additional public pages. Start with `scripts/build.mjs` and `vite.config.mjs` to trace those pages.

## Antares execution paths

- Entry and subject routing: `src/antares-entry.ts` → `src/antares-workspace.ts`.
- Reactor and materials: `src/antares-ui.ts` → lessons, chapters, transport records, and `src/antares-scene.ts`.
- Graduate accelerator transport: `src/beam-study.ts` → `src/beam-transport.ts`, `src/beam-scene.ts`, and `src/beam-reading.ts`. See [model and verification protocol](ANTARES-BEAM-TRANSPORT.md).
- Accelerator introduction: `src/antares-accelerator-page.ts` → `src/antares-accelerator-ui.ts` → `src/antares-accelerator.ts` and `src/antares-accelerator-scene.ts`.
- Derivations: `src/antares-derivations.ts` and graduate materials modules.
- Visual design: `docs/design/3D-RENDERING-STYLE-GUIDELINES.md`.

## Documentation and research evidence

- `docs/DEVELOPMENT.md` and `docs/DEPLOYMENT.md` are operating instructions.
- `docs/design/` contains design guidance.
- `docs/reviews/` contains dated reviews and study reports. Some contain evidence files.
- `scientific/` contains retained campaigns, inputs, raw results, and independent checks.
- Versioned root reports and most versioned `docs/` reports describe historical work. They are not a current release dashboard.
- `docs/ANTARES-STATUS.md`, `docs/ANTARES-COMPLETION-AUDIT.md`, and `docs/ANTARES-TRANSPORT-PROTOCOL.md` describe materials evidence and its limits.

Preserve historical paths until all source, build, and report links have been checked.
A passing application build does not establish physical validity.

## Local generated files

`node_modules`, `release/`, `output/`, `test-results/`, `playwright-report/`, and `deployed-manifest.json` are local dependencies or generated output.
They are ignored, not deleted. Export unique release receipts before removing local output.
Ignoring a directory does not remove files that Git already tracks.

## Organization audit — 2026-12-01

The inspected release checkout has 6,563 tracked files, 60 root files, and 42 root Markdown files.
It contains 592 documentation files and 4,930 scientific files. The source directory has 239 files before this polish.
These counts describe the release checkout before this change, not every worktree.

The primary research checkout, `mass-spinner` at `7bab1364`, has 10,817 tracked files and 43 root Markdown files.
It contains 1,099 documentation files, 5,367 scientific files, and 3,137 tracked files under `output/`.
Its local `output/` and `scientific/` directories occupy approximately 5.6 GB and 3.8 GB.
Its tracked status was clean during inspection. Clean status does not establish clear organization.
Some output files are research records. Ignore rules do not remove them or establish redundancy.
Archive decisions must distinguish these records from disposable build output.

The project is usable but not pristine. Main issues are a stale entry README, many historical reports beside current instructions, flat source naming, and several worktrees.
This change repairs navigation and ignores generated local output. It does not establish that all research files are necessary or unused.

Use separate, reviewable changes for further cleanup:

1. Inventory every root report's incoming links and build consumers. Move historical reports by topic only after updating those references.
2. Separate current instructions from dated evidence in `docs/`. Preserve stable historical links or update every known consumer.
3. Audit scientific campaigns for exact duplicates, ownership, and unique outputs. Remove only demonstrated redundant copies after checksum verification.
4. Group source files by feature after tracing imports, build boundaries, and tests. Do not combine this with a visual release.
5. Review worktree ownership and uncommitted changes before retiring a checkout. Existing branches are not proof of redundancy.

Acceptance requires working links, unchanged public routes, reproducible studies, and the required build and test checks.
A clean Git status alone is insufficient.
