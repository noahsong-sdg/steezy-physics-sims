# Documentation library organization

## Problem and cause

The documentation index combined general references, tutorials, a project route table, and model-choice exercises. The machine selector also listed research categories beside physical machines.

The page builder imported every learning route into the entry page. The shared selector treated all destinations as equivalent machines. In simple terms, specialist work appeared before readers understood the main objects.

## Changes and reasons

The library now has two sections: general documentation, then rendered previews of three main machines. Each preview opens its model. The reading links remain with the relevant machine.

The three entries are Marathon centrifuge, Marathon beam reactor, and Antares. Existing render images supply the Marathon previews. An image captured from the existing Antares preview supplies its image. These are illustrative hardware renders, not measured company geometry.

Static images keep the entry page light and work without WebGL. Interactive scenes remain in their model workspaces. Loading three simulation workspaces into the index would add controls and loading work before readers choose a subject.

Supporting studies now have their own page. It explains the fusion plant reference, Laurelin compression study, single-particle mass filter, separation model comparisons, and numerical research records. The existing assessment tasks and model-choice exercises remain there. No scientific model or research record was deleted.

The main selector offers three primary machines. A separate link opens supporting studies. A directly opened supporting study retains its current selection. This preserves direct routes while removing unfamiliar alternatives from the main list.

Old documentation fragments for project routes, practice, and additional tutorials open their new locations. The reader keeps its embedded-document behavior. Model links still open the main workspace.

A visual check found that the reader width constrained the desktop gallery. It also found a squeezed phone header after adding the supporting-studies link. The library now uses its full width. The phone header stacks its controls. A browser check verifies that header links and the selector do not overlap.

## Review boundaries

This change does not alter scientific models, equations, records, or stored learner data. No data migration applies. Existing Antares scene and selector edits were already present in the workspace. This task did not edit those files.

Page markup uses local source strings. The new index loads images rather than scripts for each model. The selector retains the existing fixed destination catalogue and change events.

## Verification

Ten focused unit tests passed. They cover library contents, image existence, supporting destinations, navigation state, retained exercises, and tutorial handoffs.

Ten desktop and phone browser checks passed before the final header layout correction. They covered model links, old fragments, exercises, typography, accessibility, and overflow. Four final desktop and phone checks passed after the header correction. They include a header-overlap check.

Main, contracts, infrastructure, boundaries, and test typechecks passed. Lint, build, site, asset, and glTF checks passed. The final CSS correction was rebuilt and inspected at desktop and phone widths.

The change is local. It has not been deployed. Writing follows the project guidance; this report does not certify STE compliance.

## Release preparation and navbar name

The navbar brand now reads “atom planetarium” on the simulator, Antares, Laurelin, and document readers. The label existed in separate HTML templates and the reader header renderer. Each owning declaration changed; page titles and scientific text keep their existing names.

An isolated release worktree excludes the unrelated Antares scene and custom-selector edits. This keeps the release limited to documentation organization, navigation, and the navbar label.

Existing simulator controls also select supporting models programmatically. Their fixed destination options remain present but hidden from the primary menu. The current supporting model becomes visible when selected. This preserves those control transitions without exposing every study on a first visit.

The production URL and Worker name remain unchanged. A new URL requires a chosen Worker name or custom domain. The release verifier also fixes the current origin in scripts/release-download.ts. Update that origin with a future URL migration, then verify redirects and served files.

Release checks: 63 focused unit tests passed. All typechecks, lint, and the production build passed. Desktop and phone browser checks must pass before qualification.


## Dependency qualification fix

CI rejected GHSA-ghv9-86vm-4v8m in cross-spawn 7.0.6. The locked ESLint tool dependency admitted command injection when untrusted arguments reached Windows batch files. In plain terms, the developer tool could treat input as a command on Windows. The lock now selects patched cross-spawn 7.1.2 within its parent's existing semver range. This removes the affected version without an exception or unrelated upgrades. Fresh npm audit reports zero vulnerabilities, and the dependency-review regression test passes.

The final local browser checks passed: 14 library/navigation checks and two embedded-reader brand checks across desktop and phone. Full isolated CI qualification is required for the new lockfile before publication.


## Embedded reader regression

Browser qualification exposed tutorial links that navigated the top-level window. The library reused the model-card target for reading links. In an attached reader, this replaced the running simulator. Reading links now use their current browsing context; model links retain top-level navigation. This preserves simulator state without special-case routing code. A unit regression checks both link boundaries. Browser coverage follows the supporting-studies link to retained specialist tutorials and exercises the attached tutorial controls.

The full offline suite passed on the previous candidate. Legacy layout assertions were updated to check the requested library structure and retained supporting content. The corrected reader candidate requires fresh full qualification.


## Production clean URLs

Cloudflare serves extensionless page addresses. The old library fragment redirect compared only /learn.html, so an old bookmark at /learn could miss the retained study. The redirect now accepts both explicit page addresses. Regression tests cover all three retained fragments at each address. This fixes the URL boundary without changing unrelated reader paths or adding general URL rewriting. Eleven focused tests, the main and test typechecks, and the build passed before fresh CI qualification.
