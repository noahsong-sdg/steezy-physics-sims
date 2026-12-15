# Atom Planetarium — Agent & Engineering Guardrails

These rules govern every AI and human contribution to **Atom Planetarium**. Follow them strictly to preserve taste, clarity, and scientific integrity without accumulating AI slop.

---

## 1. Brand & Editorial Voice ("One Room for Scope, Zero Inline CYA")

- **One brand name everywhere:** **Atom Planetarium**. Do not reintroduce legacy names (`Mass Spinner`, `physics menagerie`) in `<title>`, `<meta>`, headers, or footers.
- **Write like a confident physicist/engineer, not a compliance bot or aircraft manual.** Retire ASD-STE100 staccato prose (`"Thus, ..."`, robotic negations). Write clear, active, human scientific prose (reference bar: Bartosz Ciechanowski, Bret Victor, Distill.pub, Stripe Press).
- **One Room for Scope:** Every machine gets **one** structured `Scope & Trust` drawer or tab (4 tiers: *What this solves / Numerical verification / What is omitted / What measurements would calibrate it*).
- **Zero inline CYA:** Never paste `"does not calculate..."`, `"is not a specification..."`, `"remains unverified"`, `"not temperature"`, `"not particle size"`, or `(assumption)` suffixes onto sliders, legends, playback bars, or plot titles. Every simulator input is already an assumed parameter.
- **No raw hashes or internal flags in UI:** Never display SHA-256 digests, internal boolean gate names (`physicalQualification`, `appAdmission`), or agent sandbox/tool notes in user-facing UI or tutorials. Put provenance hashes in exported JSON metadata.

---

## 2. Anti-Slop Repository & Workflow Invariants

1. **Zero version-stamped filenames (`*-vN`, `*-final`, `*-attemptN`, `*-verified`).**
   - Git is the version history. Never create `foo-v2.ts`, `AUDIT2-*.md`, `verify-v25.py`, or `*-final-verified/`. Edit in place or delete the superseded file in the same commit.
2. **Delete-before-add rule.**
   - Every PR must state files added vs. files deleted. Never bolt a new model, panel, or stylesheet onto the side and hide the old one with `[hidden]` or `!important`. Delete or migrate the superseded path cleanly.
   - Run a mandatory simplification/deletion pass after every 3 feature PRs. Pause for human taste review at ~15–20 commits.
3. **Never assert UI copy or internal DOM structure in unit tests.**
   - `tests/` verifies pure physics math, conservation invariants, numerical parity (Rust/WASM vs. TS), schemas, and build/release integrity **only**—zero JSDOM copy-matching or CSS/SVG-attribute assertions.
   - Interactive UX is verified by a small, stable Playwright suite (`<= 30` specs) using semantic roles (`getByRole`), never brittle text regexes.
4. **Strict public-vs-process boundary.**
   - Internal AI audit reports, stage reviews, diagnostics, and raw multi-MB debugging dumps must **never** be placed in `web-assets/`, `public/`, or linked from user-facing HTML. Keep deployed `release/` lean and intentional.
5. **One shared design-token & shell contract.**
   - No agent may introduce a standalone CSS palette, duplicate KaTeX copy, base64-inlined font blob, or regex-patched external HTML monolith. Every lab consumes the shared design tokens, shared typography, shared header shell, and Vite pipeline.
   - Typography is Michroma for the wordmark and headings (`var(--ap-display)`) and Space Grotesk for all other text (`var(--ap-sans)`). Do not add another font family or a CDN font link. `tests/platform/typography.test.ts` enforces this.
   - Never mount inactive machines' DOM eagerly on another route, and create auxiliary popovers/editors on demand rather than pre-mounting hundreds of hidden elements at boot.
6. **1 worktree = 1 active PR (auto-delete on merge).**
   - Never spawn dated directory copies (`*-attempt1`, `*-delivery`, `*-final`) for experiments. Use git branches, delete worktrees immediately on merge/abandon, and write solver outputs to gitignored `runs/` directories—never loose sibling directories outside the repo.

---

## 3. Scientific Substance Gate

- **Do not wrap 1-line algebra or failed debugging dumps in 3D rigs and 15-slider UIs.** Every interactive control shown in a machine's primary panel must visibly drive a real coupled solver or physical mechanism.
- **Separate numerical verification from experimental validation** honestly inside the machine's `Scope & Trust` sheet—without letting epistemic anxiety bury the physics story.
- **Rust/WASM where profiled hotspots warrant it:** keep the zero-dependency `scientific/rust-particles` crate clean, parity-tested to `<1e-11`, and source-hash-verified by the build plugin.

See [docs/STYLE-GUIDE.md](docs/STYLE-GUIDE.md) for the full editorial, interface, scientific, and workflow guide.

---

## 4. Multi-Model Subagent Orchestration

Agents working on **Atom Planetarium** should delegate heavy work to CLI subagents, matching each model family to its strength:

- **Codex CLI (`codex exec`) — Always use light thinking mode (`-c model_reasoning_effort="low"`):**
  - **`sol` line (`-m gpt-6.1-sol`) — Implementation subagents:** Use for TypeScript/Rust/WASM implementation, refactoring, build/CI plumbing, test suites, and mechanical codebase migrations.
  - **`astra` line (`-m gpt-6-astra`) — Major design & directional consultations:** Use when evaluating major architectural choices, product direction, pedagogical structure, or cross-repo audits before committing to an implementation path.
- **Claude Code CLI (`claude -p --model sonnet`) — Editorial, visual & interactive presentation craft:**
  - Best used for **human editorial voice** (rewriting stiff/robotic prose into clear scientific writing), **interactive visual presentations & scrollytelling exhibits** (slide-deck narratives, interactive SVG diagrams), **frontend aesthetic/typography polish**, and **UX taste critiques**.
- **Workspace discipline:** Subagents run against the active release checkout (never modify unrelated worktrees), and parent agents always run full host verification (`typecheck`, `lint`, `build`, `npm test`, Playwright) once at the final reviewed revision before merging; use narrow checks for intermediate local edits and commits.
