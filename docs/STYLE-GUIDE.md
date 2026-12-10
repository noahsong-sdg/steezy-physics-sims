# Atom Planetarium — Style & Interface Guide

Editorial, scientific, pedagogical, and UX standards for **Atom Planetarium**. Pairs with [AGENTS.md](../AGENTS.md), which holds the repository, anti-slop, and multi-agent invariants.

---

## 1. Editorial Voice & Scientific Honesty

- **Write like a confident physicist, not a compliance bot.** Use clear, active scientific prose (reference bar: Bartosz Ciechanowski, Bret Victor, Distill.pub, Stripe Press). Do not use ASD-STE100 staccato phrasing or defensive inline disclaimers.
- **One Room for Scope, zero inline CYA.** Quarantine epistemic boundaries into **one** structured **Scope & Trust** location per machine: *What this solves*, *Numerical verification*, *What is omitted*, and *What measurements would calibrate it*. Never paste `"does not calculate..."`, `"remains unverified"`, or `(assumption)` tags onto sliders, legends, playback bars, or plot titles.
- **Separate facts, calculations, assumptions, and inference.** Numerical convergence or a conserved energy ledger is not experimental validation. Call assumed parameter ranges sensitivity scenarios unless evidence supports probability distributions. Preserve failed or excluded cases rather than relaxing criteria after seeing results.
- **Keep provenance in exports, not in UI chrome.** Record exact inputs, source hashes, data identities, and seeds in exported JSON metadata; keep raw SHA-256 digests and internal audit flags out of public pages and tutorials.

---

## 2. Interface & Workspace Craft

- **Calm, distinctive, readable.** Give every lab a considered visual identity using softer corners, restrained tonal variation, purposeful linework, and clear visual hierarchy. Avoid generic boxed buttons, noisy borders around every element, and floating prose over the apparatus.
- **Shared design system.** Reuse the project's shared design tokens, header shell, and two self-hosted typefaces — Michroma for the wordmark and headings (`--ap-display`), Space Grotesk for UI, prose, numbers, and plots (`--ap-sans`). KaTeX keeps its own math fonts.
- **One understandable simulation.** Present one unified physical run when mechanisms are coupled. Show complementary field and tracer layers together rather than multiplying overlapping mode selectors. Every visible control must drive a real physical input, presentation property, or useful inspection.
- **Discoverable precision & clear states.** Support exact numerical entry, distinguish starting from rest vs. continuing or editing a run, keep primary and secondary actions clearly differentiated (hover, focus, active, disabled, selected), and pair relevant live telemetry beside playback controls. Make failure states and out-of-domain inputs understandable in physical terms.
- **Adaptable desktop analysis.** Support keyboard-accessible resizing and clean desktop navigation without pre-mounting hidden DOM. Desktop is the primary verification target; verify pointer and keyboard operation, tab order, overflow, wrapped footers, and consistency across the 3D scene, plots, controls, and telemetry.

---

## 3. Plots, Renders & Animation

- **Plots that explain the physics.** Give every plot explicit titles, axis labels, species names, units, and time/state labels tied to the controls that move them. Keep low-abundance species legible on clearly labeled separate axes rather than silently rescaling. Distinguish live trajectories, endpoints, equilibrium references, and display clocks.
- **Detailed hardware renders connected to physics.** Use readable metallic assemblies, dark grounds, rim lighting, and exploded or component views that reveal construction. Changing physical dimensions must keep the assembly coherent.
- **Honest illustration.** Connect animations to accepted simulation runs, explain the display clock, and distinguish illustrative tracers from resolved physical trajectories. Never treat realistic rendering as evidence of physical accuracy.

---

## 4. Connected Teaching & Documentation

- **Integrate lessons into existing docs and tutorials.** Avoid parallel destinations that duplicate learning material.
- **Make navigation read as a table of contents.** Label the contents list explicitly, group it visually, and keep section headings and anchors aligned with the reader's next question.
- **Teach by investigation.** Open with prerequisites and the physical question. Derive models from balances, state approximations and limiting cases, ask for a prediction before showing the answer, and tie observations to published evidence — noting both agreement and discrepancy. Keep answer keys separate from learner prompts.

---

## 5. Numerical Work & Proportionate Workflow

- **Profile before migrating to Rust/WASM.** Move numerical hotspots and tightly coupled particle loops to `scientific/rust-particles` where profiling shows real gains; keep TypeScript as an independent parity reference and Python for scientific orchestration where practical. Report regressions alongside wins.
- **Keep changes small, reviewable, and proportionate.** Prefer modern native local tools over unnecessary container overhead. Trace execution paths before editing, preserve unique solver outputs in gitignored `runs/` directories, use focused commits, and write status memos that cover epistemic ground (topic coverage, fidelity, decisions supported, and unresolved limits) rather than only software diffs.
- **Distinguish verification states.** Always separate what was implemented, exercised, visually inspected, committed, and scientifically validated.

---

## Portable Agent Prompt

> Follow the Atom Planetarium style guide: make the interface calm, readable, and distinctive using the shared design tokens and typography (Michroma headings, Space Grotesk UI/prose/numerals). Keep prose out of the apparatus scene and give the objective a clear home. Present one coherent coupled run with meaningful controls, complementary visual layers, honest plots with explicit scales and units, and relevant telemetry beside playback. Put scientific limitations in one **Scope & Trust** drawer, preserve exact provenance in JSON exports, keep raw hashes and inline disclaimers out of the UI, and distinguish numerical verification from experimental validation. Verify real desktop pointer and keyboard interaction and report what was actually checked.
