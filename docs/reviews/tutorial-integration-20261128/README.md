# Tutorial integration and language review

## Teaching change

The previous change added a separate course above the existing tutorials.
It created two reading sequences for related material.
The content was accessible, but its organization required the reader to choose between overlapping paths.

The existing seven tutorials now contain the new Practice and evidence sections.
Each section uses the same questions, derivations, source cards, and saved-answer record.
There is no separate course entry in Docs & tutorials.

| Existing tutorial | Integrated practice |
| --- | --- |
| 1. Fusion and fuel supply | System interfaces and processing inventory |
| 2. Rotation and separation | Separation derivation and drive losses |
| 3. Energy and heat | Target thermal constraint |
| 4. Sampling and collection | Purity, recovery, and throughput |
| 5. Fuel processes | Neutron and usable-fuel budget |
| 6. Evidence | Numerical checks and written design review |
| 7. Beam source | Beam power, neutron transport, and activation |

The page contents link to Practice and evidence.
Practice-topic controls leave the tutorial’s current section link unchanged.
The shared progress record retains the earlier answers and notes.
Old course links redirect to the matching tutorial.
The practice styles apply only inside their section, so the existing reader retains its layout.

This change reuses the existing reader and assessment code.
It avoids a second curriculum or a replacement documentation application.
The simulator controls and physical calculations do not change.

## Language measurement

We counted tracked source-file bytes in the current checkout on 28 November 2026.
This count includes tests and research code.
It excludes installed dependencies, untracked Antares files, and local simulation output.
It is not an exact reproduction of GitHub’s language classification.
The byte totals can change after further edits.

| Language | Files | Source bytes |
| --- | ---: | ---: |
| TypeScript | 606 | 4,141,691 |
| Python | 754 | 4,099,344 |
| CSS | 18 | 124,156 |
| JavaScript modules | 24 | 95,238 |
| HTML | 5 | 56,713 |
| C++ | 1 | 12,168 |

A separate extension count also found 8,464 Julia bytes and 3,388 shell-script bytes.

The measurement occurred during the integration edits.
These are source-size measurements, not runtime percentages or performance measurements.
External compiled solver code does not enter these repository totals.

| Python role | Share of Python bytes |
| --- | ---: |
| Scientific studies, excluding identified tests | 64.3% |
| Tests | 26.8% |
| Scripts | 6.6% |
| Blender scripts | 2.2% |
| Other | 0.2% |

Rounded shares need not sum to exactly 100 percent.
The scientific directories include many versioned studies, not one production solver.

TypeScript bytes are 53.9 percent tests and 38.2 percent browser application code.
The remainder contains scripts, scientific comparisons, and other files.
The language bar therefore does not describe only the shipped interface or its calculation cost.

## Where calculations execute

The browser application and its workers use TypeScript compiled to JavaScript.
Python does not execute inside that browser path.

`scripts/salamander/beam_target.py` constructs a model and launches the native `salamander-opt` executable.
OpenMC supplies a Python model API and native transport interfaces.
The repository’s Python file size does not measure the native transport implementation.
See the [OpenMC interfaces](https://docs.openmc.org/en/stable/capi/index.html).

`scientific/reactor-engineering/thermal.py` uses NumPy arrays and SciPy sparse factorization and solves.
`stress.py` also calls sparse factorization.
Compiled library routines perform important numerical work.
Python still assembles matrices and controls iteration.

`plastic_structure.py` includes element and quadrature loops in Python, followed by a sparse linear solve.
These loops are plausible profiling targets.
Their presence does not establish that they dominate current runtime.
No new runtime profile or comparative-language benchmark was performed for this review.

Blender scripts call the application’s Python API.
The native renderer performs the rendering calculation.
Replacing this scripting layer would not replace that renderer.

## Recommendation

Keep Python for solver setup, result analysis, independent checks, and Blender automation where its existing APIs are useful.
Profile expensive assembly and material-update loops before choosing a compiled implementation.
Measure end-to-end time, memory, and numerical agreement after each proposed change.
Do not translate validated workflows solely to change the language bar.

A compiled kernel can be appropriate for a measured bottleneck.
That does not require rewriting model setup, evidence handling, or the web application.

## Verification

- `npm test`: 1,855 tests passed.
- `tsx --test tests/marathon-course.test.ts tests/documentation-page.test.ts`: eight tests passed during integration.
- `npm run typecheck`: passed.
- `npm run build`: passed; the existing main-bundle size warning remains.
- `npm run check:site`: passed.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4193 node_modules/.bin/playwright test e2e/marathon-course.spec.ts`: six desktop/phone tests passed.
- `git diff --check`: passed.

The browser checks cover the existing reader, shared progress, exports, and old course links.
The phone practice section was opened for visual inspection.
No horizontal overflow was found in that inspected path.
The prior course-answer schema remains unchanged.
Separate Antares work remains unstaged.
No deployment was made.
