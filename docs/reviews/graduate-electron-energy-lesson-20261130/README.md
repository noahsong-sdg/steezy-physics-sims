# Electron energy and electrical-response lesson

Date: 30 November 2026. Scientific reference revision: `4ebb3b6481e4a8648665f4dec56ec94795c51ae1`.

## Problem and cause

The existing thermal tutorial did not connect changing charge inventory to electron temperature and electrical power.
The recent offline studies contained this evidence, but the reader topic list did not expose a connected lesson.
A learner could confuse constant stored electron-plus-potential energy with constant electron temperature.
The learner also needed a concrete example where numerical agreement did not establish physical validity.

## Change and choice

[Tutorial 3](../../UNDERSTANDING-MASS-SPINNER-03.md#electron-energy) now derives both energy accounts and the changing-electron-number product rule.
It includes a worked lithium example, three prediction questions, initially closed answers, and an unseen recombination exercise.
The lithium energy comes from the linked [NIST table](https://physics.nist.gov/cgi-bin/ASD/ie.pl?format=0&spectra=Li&units=1).
The lesson links the [coupled thermal evidence](../graduate-reaction-thermal-20261130/README.md) and [electrical regime evidence](../graduate-electrical-power-regime-20261130/README.md).
It separates live thermal controls from the offline charge model.

The existing topic registry supplies the contents link and section address.
Tutorial 6 links back to the derivation and approximation exercise.
This uses the existing reader, static equations, and native answer disclosures.
It avoids a second course interface or learner-progress format.
No simulation equations, persisted data, or physical admission gates change.

An adjacent regression initially found seven existing bold instruction labels in Tutorials 4 and 6.
The existing copy rule excludes these prefixes.
The fix removes only their bold markup; their words and instructions remain unchanged.

## Verification

The following commands completed successfully on this worktree:

```sh
npm exec tsx -- --test tests/electron-energy-lesson.test.ts tests/wall-energy-lesson.test.ts tests/understanding-guide.test.ts tests/guide-learning.test.ts tests/extraction-evidence-lesson.test.ts
npm run typecheck
npm run typecheck:infrastructure
npm run build
npm run check:site
npm exec playwright -- test e2e/electron-energy-lesson.spec.ts e2e/wall-energy-lesson.spec.ts e2e/electron-shape-lesson.spec.ts --workers=1
git diff --check
```

All 20 focused tests and 12 desktop/phone browser checks pass.
The build retains its existing warning about JavaScript chunks above 500 kB.
The site checker verifies built resources, not browser behavior; the browser suite supplies the separate runtime checks.
The tests independently calculate the worked values and check the actual reader output.
They check four rendered equations, contents navigation, closed answers, evidence links, and cross-tutorial addresses.
Browser checks find no page errors or horizontal page/table/equation overflow in these cases.
The desktop approximation screenshot was inspected for readable text and answer layout.
Screenshots remain in `output/graduate-electron-energy-lesson-20261130/` as local review artifacts.

## Limits and acceptance

This adds partial G-10 learning evidence for S-01.
It does not establish independent learner performance, named human scientific review, or a physically qualified discharge model.
G-10, G-11, and G-12 remain open pending their complete evidence review.
The app receives explanatory content only; no new physical calculation is admitted.
No deployment was performed.
