# Project style and working guidelines

This guide consolidates the user's feedback in this project conversation.
It covers writing, teaching, interface design, scientific claims, implementation, and workflow.
The sections below distinguish explicit preferences from their practical application.
Use the current user instruction when it changes an earlier preference.
Use [AGENTS.md](AGENTS.md) for the project writing rules.
Follow the working instructions supplied for the active task.
This guide does not replace the scientific acceptance requirements.

For a concise, self-contained brief to give another agent, use [Interface style guidelines](docs/INTERFACE-STYLE-GUIDELINES.md). It distinguishes user preferences from project-specific design choices and includes a copy-and-paste prompt.

## 1. Keep the original objective clear

**Explicit feedback:** Develop graduate-level understanding of Marathon's work, with physically meaningful engineering calculations.

- Prioritize the end-to-end separator study, then the target study for both backings.
- Connect electrical drive, transport, delivered purity, recovery, throughput, and power.
- Connect beam delivery, film/backing deposition, heat transfer, cooling, and operating limits.
- Explain which physical or engineering decision each calculation supports.
- Distinguish a plasma simulator from a complete nuclear power plant simulator.
- Add deeper solvers when their missing physics can change the study conclusion.
- Do not treat more code, more detail, or a professional solver name as evidence of higher fidelity.

## 2. Write like a confident physicist ("One Room for Scope, Zero Inline CYA")

**Explicit feedback (updated):** Retire ASD-STE100 as a house style. Use one unified brand (**Atom Planetarium**) and adopt the editorial clarity of `smes.html` across the suite.

- Give every machine and page a sharp physical question or thesis. In the immersive centrifuge workspace, explain it in the existing tutorial under the fourth inspector tab, **Learn**, rather than over the scene.
- Write clear, active, human scientific prose (reference bar: Bartosz Ciechanowski, Bret Victor, Distill.pub, Stripe Press). Avoid staccato `"Thus, ..."` boilerplate and defensive compliance-bot disclaimers.
- Quarantine all epistemic boundaries into **one** structured `Scope & Trust` drawer/tab per machine (*What this solves / Numerical verification / What is omitted / What measurements would calibrate it*).
- Do not repeat `"does not calculate..."`, `"remains unverified"`, `"not temperature"`, `"not particle size"`, or `(assumption)` tags on sliders, legends, playback bars, or plot headers.
- Never leak raw SHA-256 hashes, internal audit booleans, or agent sandbox logs into public UI or tutorials; keep provenance digests in exported JSON metadata.
- Define technical terms cleanly and preserve units, equations, and source citations.

## 3. Make scientific status explicit

**Explicit feedback:** Keep unresolved limits visible and check convergence before app integration.

- Separate verified facts, calculations, assumptions, and inference.
- Separate numerical verification, experimental agreement, and authority to make an engineering decision.
- State the source, geometry, material, boundary, and exposure assumptions.
- Separate numerical error, sampling error, input uncertainty, and model discrepancy.
- Call assumed parameter ranges sensitivity scenarios, unless evidence supports probability distributions.
- Preserve failed results and report excluded cases.
- Do not treat an empty detector score as zero physical response.
- Do not treat a conserved energy ledger as validation of the physical model.
- Do not fit away a benchmark discrepancy or relax a failed criterion after seeing the result.
- Keep scenario calculations separate from measured Marathon performance.

## 4. Teach through a connected investigation

**Explicit feedback:** Integrate the guided course into existing Docs and tutorials, with derivations, prediction questions, and published evidence.

- Keep the learning sequence in the existing documentation structure.
- Do not create a separate “understand Marathon” destination that duplicates Docs and tutorials.
- Start with prerequisites and the question the learner will answer.
- Derive the model from its balances and state each approximation.
- Explain equations, symbols, units, boundary conditions, and limiting cases.
- Ask for a prediction before showing the calculation or answer.
- Provide an investigation with a specific observation and interpretation.
- Link the investigation to published evidence and the applicable project study.
- Explain where evidence supports the model and where it disagrees.
- Include unseen cases, error diagnosis, and engineering judgment.
- Keep answer criteria separate from the initial learner task.
- Do not record a generated answer key as independent learner performance.

## 5. Make navigation and controls clear

**Explicit feedback:** A document contents list must look like a table of contents, rather than unrelated links.

**Application of the feedback:**

- Label the contents list and give it a clear visual group.
- Use section names that explain the reader's next question.
- Keep headings, anchors, and navigation consistent.
- Explain what a control changes and when the change takes effect.
- Make numerical entry discoverable.
- Distinguish starting from rest, continuing a run, and changing an existing run.
- State the expected observation for each tutorial action.
- Explain model failures and out-of-domain inputs in physical terms.
- Review the complete learning flow on desktop and phone.
- Check overflow, equation dialogs, answer panels, and navigation through the complete task.

## 6. Make renders detailed and connected to the simulation

**Explicit feedback:** Improve the simple reactor graphics and Blender assets to match the supplied polished engineering renders.
The reference uses detailed metallic assemblies, a dark background, strong rim highlights, and close component views.

- Use readable geometry, plausible materials, and lighting that reveals the assembly.
- Add physical detail where it helps explain construction or operation.
- Use component and exploded views to explain relationships.
- Connect renders and animations to simulation runs and their results.
- Make particle transport and collection legible enough to inspect.
- Explain what the animation represents and what it omits.
- Distinguish a visual illustration from a resolved physical field or particle trajectory.
- Do not use realistic appearance as evidence of simulation accuracy.

## 7. Use Rust where it improves the numerical work

**Explicit feedback:** Move as much suitable numerical code to Rust as practical.
Keep comparing correctness, speed, and memory with the existing implementation.

- Profile complete execution paths before selecting the next migration.
- Prioritize measured numerical hotspots and copying overhead.
- Move particle arrays and complete steps together when boundary crossings dominate cost.
- Compare short runs as well as long runs.
- Retain the previous implementation as an independent reference where useful.
- Report regressions and mixed results as well as improvements.
- Keep browser interface code in the appropriate web language.
- Use Python for scientific orchestration or library interfaces when it remains the practical choice.
- Do not migrate an unsuitable component only to increase the Rust percentage.
- Do not call the project fully optimized without workload-specific evidence.

## 8. Keep the workflow proportionate

**Explicit feedback:** This is a personal project. Avoid unnecessary process and infrastructure.

- Prefer a modern local installation when it satisfies the task.
- Use isolated environments when they prevent dependency conflicts.
- Avoid Docker when native execution provides the required capability with less memory or complexity.
- Reuse capable open-source tools when they fit the scientific problem.
- Compare tools on relevant inputs, outputs, correctness, runtime, and memory.
- Exclude unavailable proprietary tools when no public distribution or access is available.
- Keep setup, review, and approval steps simple.
- Continue through routine errors within the authorized task.
- Preserve unique outputs before changing or removing an environment.
- Do not interrupt running work during cleanup.
- Explain a disagreement with the user's proposed simplification when there is a concrete reason.

## 9. Make small, reviewable changes

**Explicit working rules:** Trace the relevant execution path before editing and state the root cause.

- Make the smallest coherent correction.
- Avoid unrelated refactors, speculative abstractions, and unexplained fallback behavior.
- Add guards for actual physical or data invariants.
- Preserve public behavior unless the task changes it.
- Use readable code and direct names.
- Keep each PR single-purpose and below 700 lines of non-test code.
- Split broader architecture work into reviewable changes.
- Inspect adjacent invariants and edge cases after the correction.
- Add a regression test for a corrected bug.
- Include a stale-data case when persisted data or conversion is involved.
- Run narrow checks while iterating and required build/typechecks at the final gate.
- Report the exact checks and results.

## 10. Preserve work and explain its status

**Explicit feedback:** Keep development history clean, preserve solver runs, and write a clear restart memo before a pause.

- Use focused commits that explain one change or scientific study.
- Preserve the current run and unique results before redirecting the project.
- Retain inputs, source/data identities, commands, seeds, raw results, and rejected attempts.
- Make the next action and unresolved condition easy to find.
- Distinguish implemented, tested, committed, and deployed states.
- Report the problem, technical cause, plain-language cause, correction, and reason for choosing it.
- Do not describe a whole requirement as complete when only supporting evidence is complete.

## 11. Write scope memos about what we know

**Explicit feedback:** A project-status memo must cover epistemic ground, rather than only recent software activity.

- State which physics and engineering topics the project covers.
- Assess foundation, undergraduate, graduate, and research depth separately where applicable.
- Explain whether the learner can derive, calculate, verify, and challenge the model.
- Compare simulation capability with actual engineering and physics uses.
- Identify the intended observable and the decision the result can support.
- State missing inputs, unresolved discrepancies, and limits on real-world claims.
- Separate learning coverage, numerical fidelity, physical validation, and professional design authority.
- Explain the highest-value remaining gaps and why they matter.
- Include software status only where it affects those conclusions or reproducibility.

## 12. Anti-slop engineering, taste, and repo-hygiene guardrails

**Explicit feedback:** Prevent AI-assisted accretion, multi-agent fragmentation, test cement, and public shipping of internal agent exhaust. Enforce these invariants alongside [AGENTS.md](AGENTS.md):

- **No version-stamped filenames (`*-vN`, `*-final`, `*-attemptN`, `*-verified`).** Git is version history; edit in place or delete superseded files in the same commit.
- **Delete before adding.** Never bolt a new model, panel, or CSS override beside a dead one and hide the corpse with `[hidden]` or `!important`. Every PR accounts for files added vs. deleted, with a mandatory simplification pass after every 3 feature PRs.
- **No JSDOM UI-copy cement in unit tests.** `tests/` verifies physics math, conservation invariants, Rust/WASM parity, schemas, and release integrity only. UI behavior is verified by a lean Playwright suite (`<= 30` specs) using semantic roles.
- **Strict public-vs-process boundary.** Internal AI audit reports, stage memos, and multi-MB raw debug dumps never live in `web-assets/` or get linked from user-facing HTML.
- **One shared design-token & shell contract.** All labs share one brand (**Atom Planetarium**), one header shell, one typography/color token system, and one Vite build pipeline—no standalone regex-patched HTML monoliths or duplicate font bundles.
- **Two typefaces only.** Michroma sets the wordmark and headings (`--ap-display`). Space Grotesk sets everything else: tabs, labels, prose, numbers and plot text (`--ap-sans`). Both are self-hosted from `web-assets/fonts` with pinned hashes. Use the tokens or name these two faces; add no other family. KaTeX keeps its own math fonts. `tests/typography.test.ts` fails on any other font declaration.
- **1 worktree = 1 active PR.** Auto-delete worktrees and branches after merge; put experiment outputs in gitignored `runs/`, never as dated clones in `~/Developer/`.

## Quick review before completion

1. Check that every visible control drives real coupled physics—no slider theater or dead hidden DOM.
2. Check that prose opens with a clear thesis and keeps caveats in one place.
3. Check that no version-stamped files, internal audit docs, or JSDOM copy-cement tests were introduced.
4. Check visual cohesion against the shared Atom Planetarium design tokens and shell.
5. Check correctness, speed, and memory when numerical implementation changes.
6. Verify narrow checks while iterating and required build/typechecks at the final gate.
7. Delete superseded code/files in the same commit and state what changed cleanly.
