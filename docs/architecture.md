# Architecture

Atom Planetarium is a static, browser-computed physics workbench. Cloudflare Pages serves `release/` at https://atom-planetarium.pages.dev. No backend, database, login, or remote scientific computation is required. Historical decisions and implementation reports are retained in Git at `32b4ccd0`; dated hosting URLs, old release counts, and old verification reports are not current acceptance evidence.

## Website ownership

`scripts/render-site.mjs` renders all 20 delivered HTML pages into ignored `.site/` before development or production builds. Root HTML templates remain at the repository root; guide templates remain in `scripts/`. Vite owns every delivered HTML entry, its module graph, shared styles, KaTeX fonts, worker bundles, and the output directory. `/src` resolves to the existing source directory. There is no post-build compiler, HTML bundle-tag extraction, Antares route-copy step, or development route rewrite.

The root, Marathon, course, SMES, four Antares URLs, Docs, studies, start, guide, five numbered tutorials, equilibrium, qualification, and methods routes remain public. Antares subject selection and legacy hashes remain owned by `src/antares-workspace.ts`; the renderer preserves the same template and URLs. `web-assets/_redirects` preserves retired reader links. KaTeX still renders mathematics at build time; Vite processes its stylesheet and fonts.

## Calculation and rendering

Controls produce typed configurations in SI units, including species, geometry, seed, timestep, and model version. Dedicated workers advance physical state and return immutable samples and event counts. Three.js consumes downsampled visual data; rendering never advances the physics. CPU physics remains independent of graphics initialization. Accessible HTML controls, plots, and exports remain separate from illustrative meshes.

Collection uses explicit analytical surfaces, not rendered mesh intersections. A visible glow, enlarged marker, cutaway, or metal finish does not establish a physical observable. Keep field and collection geometry consistent with solver inputs. Preserve reproducible seeds, source identities, losses, uncollected inventory, and energy ledgers. Reject unsupported models and invalid physical domains rather than substituting illustrative results.

## Integrity boundaries

1. `scientific/rust-particles/` remains a zero-dependency kernel. Its browser binary embeds the Rust source, and `scripts/rust-particle-plugin.mjs` rejects stale or corrupt binaries during worker builds. Native/TypeScript parity remains independent evidence; retain the `<1e-11` requirement.
2. `scripts/worker-identity-plugin.mjs` binds the worker graph, supplementary producing sources, package lock, and build configuration to SHA-256 identities. Renderer-only changes must not masquerade as different physics.
3. `scripts/release-manifest.ts` seals the exact release inventory. Browser qualification consumes the immutable candidate before deployment. Retained generations support old open clients.
4. Deployment admits only a same-repository successful Verify artifact. Credentials exist only in the deployment step. `scripts/verify-deployed-release.ts` compares every served artifact against the sealed bytes on the live host and checks redirects; publication alone is not verification.
5. The retained centrifuge GLB is already qualified and committed. Normal builds validate it and check its recorded source binding, without re-optimization. `npm run qualify:gltf` remains the explicit optimization/qualification experiment; review its output and the retained asset together. The binding records source identity, not a claim that the current build reproduced Blender geometry.

## Scientific obligations

The learning loop remains predict, change one control, run reproducibly, inspect trajectories and composition, explain, and compare. Reference mechanisms include Zweben, Gueroult & Fisch (2018), DOI 10.1063/1.5042845. Collisionless prescribed fields, equilibrium centrifugation, finite-time collisional transport, beam/target heating, and reactor engineering have distinct assumptions and acceptance gates.

Preserve particle balance per species, first-hit collection, charge/sign conventions, field-free and zero-collision limits, timestep and particle refinement, and independent analytic/reference comparisons. Purity, recovery, throughput, and source-to-product energy are separate observables. Undefined endpoint quantities stay explicit. Numerical conservation and benchmark agreement do not establish experimental calibration, plant performance, or manufacturing authority.

The current scientific acceptance requirements live in `docs/PROJECT-ACCEPTANCE.md`, `docs/LIVE-MODEL-QUALIFICATION.md`, the model-scope registry, and individual study reports. Historical pass counts and deployment statements from the deleted root reports do not replace those gates. Present scope in each machine's single Scope & Trust sheet, following the shared shell, tokens, brand, and editorial rules in `AGENTS.md`.
