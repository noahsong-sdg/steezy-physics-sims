# Machine selection and lesson sequence

## Problem and cause

The interface had several controls for the same destination. Global links, playground buttons, an Advanced menu, and an apparatus selector changed the study context. Antares added component buttons, stage cards, and scale tabs. In simple terms, the reader had to plan a route before each lesson.

## Changes and reasons

### One machine selector

A shared list supplies one native selector. Each machine page keeps its simulation and related reading. Existing experience and scenario handlers still apply the selected apparatus. Standalone documents use the same selector. Embedded documents use the selector in the parent workspace.

The native control supplies browser keyboard and phone controls. A custom menu would need separate focus, keyboard, and open-state logic.

### One Antares lesson sequence

The sequence starts with seven reactor components. It then continues through fields, reasoning checks, material evidence, and an engineering choice. Back and Continue change the current lesson. Component selection in the 3D view also updates the sequence position.

The former stage cards made three different destinations look like competing starting points. The sequence now supplies one next action. Existing reasoning checks retain their answers and reassessment rules. Navigation does not grant a passed check.

### Contextual 3D views

The component sidebar duplicated selection controls. Its removal gives the renderer the full page width. Material lessons open the TRISO particle and recorded atoms at the relevant point. Return to reactor supplies the reverse action.

The Assembly, TRISO particle, and SiC atoms tabs are removed. The introductory number and subtitle are removed. The controls for camera movement, cutaway, and separated components remain available.

### Tutorial actions and shared links

A tutorial action formerly clicked a global playground button before selecting its apparatus. That button no longer exists. The action now sends the existing apparatus change event. This event enters the correct experience without a second navigation interface.

A direct machine link records the apparatus in the URL. A saved scenario takes precedence over this shortcut. Successful restoration and rollback update the URL to the actual apparatus. Legacy scenario versions retain their interpretation.

### Lesson links and phone layout

The course position follows lesson anchors on first load and on hash changes. A hash is the part of a URL after the number sign. Browsers can change this part without loading the page again. An initial-load check alone would leave the lesson position unchanged.

The old phone header reserved space for navigation buttons. This could put Reset and Copy link over the new selector. The phone layout now puts these actions on a second row. Browser checks test selector visibility, pointer access, and page width.

## Review boundaries

The change does not modify physics equations, simulation records, material estimates, scene materials, or lighting. Scenario schemas and stored workspace layouts do not change. Machine destinations come from a fixed local list. Embedded readers do not create another machine selector.

## Local verification

- `node --import tsx --test --test-concurrency=1 tests/*.test.ts`: 1,898 passed.
- `npm run typecheck`: passed, including contracts.
- `npm run typecheck:infrastructure`: passed.
- `npm run typecheck:boundaries`: passed.
- `npm run typecheck:tests`: passed.
- `npm run lint`: passed.
- `npm run build`: passed. The existing large-chunk notice remains.
- `npm run check:site`: passed. This is a resource and module check, not a browser check.
- `npm run check:assets`: passed.
- `npm run check:gltf`: passed.
- `git diff --check`: passed.
- `PLAYWRIGHT_BASE_URL=http://127.0.0.1:4185 node_modules/.bin/playwright test e2e/machine-navigation.spec.ts e2e/antares-onboarding.spec.ts e2e/antares-processes.spec.ts`: 18 passed across desktop and phone.

Browser checks cover the lesson sequence, material controls, engineering decisions, machine changes, direct anchors, and embedded-reader boundaries. The release must also pass the isolated build and complete desktop and phone browser suites before publication.

## Browser test follow-up

The first isolated run found test actions that still selected the removed Next button or the hidden apparatus bridge. These actions now use the current course control and public machine selector. The lesson, geometry, and physics assertions remain unchanged.

- Full `e2e/antares.spec.ts`: 68 passed across desktop and phone.
- `e2e/playgrounds.spec.ts --grep 'reference geometry|reactor internals'`: 4 passed across desktop and phone.
- Rendering and Laurelin learning suites: 10 passed across desktop and phone.
- Infrastructure typecheck and diff whitespace check: passed after the test corrections.
