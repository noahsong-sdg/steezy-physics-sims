# Guided Marathon course

## Problem and execution path

The existing tutorials explain individual controls and models.
They do not provide one assessed path from company architecture to engineering decisions.
A learner can operate controls without explaining the equations or evidence limits.

The app opens `learn.html` inside its existing tutorial reader.
`scripts/documentation-page.mjs` supplies that index.
The new course uses this path, with a separate Vite entry and a small teaching module.
The simulator equations and worker paths do not change.
This keeps course state separate from accepted simulation state.

## Teaching sequence

The course has ten lessons and a final design review:

1. Separate the systems and derive a processing-inventory estimate.
2. Derive the ideal rotating-mixture separation bias.
3. Explain drive torque, collision transfer, and resistive losses.
4. Distinguish purity, recovery, and throughput.
5. Connect beam current, incident power, and reaction probability.
6. Derive a target thermal constraint.
7. Distinguish attenuation from full neutron transport.
8. Check a neutron and usable-fuel budget.
9. Follow activation products after shutdown.
10. Separate numerical checks, sampling error, and experimental evidence.
11. Conduct a written design review with a human reviewer.

Each lesson includes a derivation, defined symbols, a worked example, and explicit assumptions.
It also includes a prediction, a numerical exercise, feedback, and a simulator task.
The simulator tasks state what to compare and what to keep fixed.
They do not apply hidden presets or replace an accepted run.

The system map identifies inputs, outputs, and missing evidence.
The evidence cards distinguish company statements, a published physics tutorial, and a company-authored simulation study.
Each card names the source section and its limits.
The course links the company’s blanket study without treating it as measured plant performance.

## Assessment and saved data

The course checks predictions and numerical answers.
It shows the correct reasoning after a submitted answer.
The calculation tolerance is 0.5 percent, with a small absolute limit for zero-scale values.
This is a teaching tolerance, not a physical acceptance limit.

Progress uses the course edition and current lesson identifiers.
Older editions and unreadable records do not award completion.
The reader restores valid answers and recalculates their status.
An unavailable browser store leaves the course usable and reports the storage limit.

The final review asks for system reasoning, a backing-selection decision, and an evidence-based claim assessment.
Review notes have no automatic pass mark.
Users can export answers, notes, source links, and lesson-check results as JSON.
The course does not certify deep understanding or independent device validation.

## Source check

The following primary sources were opened on 28 November 2026:

- [Marathon system overview](https://www.marathonfusion.com/).
- [Marathon beam-driven fusion](https://www.marathonfusion.com/beam-driven-fusion/).
- [Marathon fusion fuel cycle](https://www.marathonfusion.com/fusion-energy/).
- [Zweben, Gueroult and Fisch, Plasma mass separation](https://w3.pppl.gov/~fisch/fischpapers/2018/Zweben_PMF_POP18.pdf), especially Section II C and practical limits.
- [Rutkowski, Harter and Parisi, Scalable Chrysopoeia](https://www.marathonfusion.com/alchemy.pdf), Sections 4.1–4.1.2.

The course states the assumptions of its reduced teaching equations.
These equations do not reproduce private company geometry, complete discharge physics, or plant operation.
The existing failed delivered-target convergence checks remain failed.
No new physical result enters the app through this course.

## Writing and verification

The text follows the project’s ASD-STE100 writing rules.
A sentence-length check found no lesson or evidence sentence above 25 words.
This check does not establish full dictionary or standard compliance.

Final command results follow below.

- `npm test`: 1,854 tests passed, zero failures.
- `node_modules/.bin/tsx --test tests/marathon-course.test.ts tests/documentation-page.test.ts`: seven tests passed after the final text and layout changes.
- `npm run typecheck`: passed.
- `npm run build`: passed. The existing main-bundle size warning remains.
- `npm run check:site`: passed, including the new course entry and its built resources.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4192 node_modules/.bin/playwright test e2e/marathon-course.spec.ts`: four desktop/phone tests passed.
- `git diff --check`: passed.

The browser tests cover wrong-answer feedback, correct answers, reloads, source links, saved notes, exported JSON contents, and the embedded reader.
The storage tests cover older editions, corrupt data, invalid answer values, unknown lesson identifiers, and unavailable storage.
The render check found no horizontal overflow at 1280 px or 390 px width.
The phone screenshot was opened for visual inspection.
That inspection found duplicate navigation numbers; the final CSS removes the duplicate list markers.

The first full test run found an outdated two-section documentation expectation.
The course adds a third section, so the corrected test checks that section and its link.
It retains the existing tutorial and reference requirements.

The test workspace also contains separate, uncommitted Antares work.
This course does not modify or claim completion of that work.
No deployment or independent learning study was performed.
