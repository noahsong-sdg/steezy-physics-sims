# Talk tour: where to jump in Cursor

Use Cmd+P to open a file and Cmd+Shift+O to jump to a function. Line numbers drift while the
discharge code is still being edited, so go by function name.

## 0. Before the call
- `cd scientific/rust-kinetic && cargo build --release --example vessel_live` (so the live run starts instantly)
- Open these tabs, in order: this file, `src/discharge.rs`, `src/discharge_dynamic_grid.rs`,
  `src/discharge_adaptive.rs`, `runs/discharge-shared/README.md`, `examples/vessel_live.rs`
- Plots: `~/omega/learning/marathon-plasma-sim/talk/out/refinement.png`, `heat_trace.png`

## 1. The paper the code follows
- `scientific/rust-kinetic/src/discharge.rs`, lines 1–2: "Cao–Acciarri Eqs. 15,17,18" plus the arXiv link.
  `Geometry::PUBLISHED`: R = 0.18 m, half-length 0.425 m, cathode r = 2.75 cm, 15 cm long.
- Have the paper open at Section III.2 to put the equation next to the code.

## 2. One timestep
`scientific/rust-kinetic/src/discharge_dynamic_grid.rs`
- `advance`: the whole step is `solve` then `apply`.
- `reconstruct`: `forcing[j] = l.mass[j] * l.old[j] / dt`, the backward-Euler term. Friction is taken at
  the END of the step, so it's implicit.
- `solve_with_angular`: builds per-cell blocks, eliminates them onto the faces (Schur complement), then the
  conjugate-gradient loop (`let alpha = rz / pap`).
- `check_continuity`: the per-cell current gate (bug #3's fix). Test
  `reconstructed_continuity_gate_has_no_absolute_floor`.
- `allocate`: splits each pair's friction heat between the two species.

## 3. The surprise and its cause
- `runs/discharge-shared/README.md`: "Interpretation" (0.0813% vs 10.85%) and "Root-cause corrections"
  (the three bugs).
- `runs/discharge-shared/temperature-error-audit.json`: cell 1020, D density 1.9e16 vs H 1.7e18,
  heat capacity ~1.1e-9 J/eV.
- `runs/discharge-shared/accepted-verification.log`: the profile differences.

## 4. The fix
- `scientific/rust-kinetic/src/discharge_adaptive.rs`: `error` (absolute + relative norm, no density
  weighting), `run` (full step vs two half steps; `half_h`; rejection count).
- `runs/discharge-adaptive/README.md`: "Completed convergence result"; `comparison.json` → `sensitive_cell`.

## 5. Limits
- `runs/discharge-evolving/audit.md`: 10 μs, 72×17, the −1.487% term and where it comes from.

## 6. Live demo: does a rotating vessel separate Li-6/Li-7?
`scientific/rust-kinetic/examples/vessel_live.rs`. Edit the constants at the top, then:
`cargo run --release --example vessel_live` (default takes ~10 s; adding sigma 20 takes ~60 s).

Results so far (OMEGA = 2, wall speed 2, T = 1, 3 seeds, window t ≥ 10):

| sigma | Kn | co-rotation | residence | α measured | α ideal |
|---|---|---|---|---|---|
| 0.2 | 2.6 | 0.88 | 6.7 | 0.92 ± 0.17 | 5.12 |
| 2 | 0.36 | 0.84 | 7.1 | 1.04 ± 0.16 | 5.12 |
| 20 | 0.057 | 0.73 | 6.9 | 1.26 ± 0.31 | 5.12 |

What it shows: the gas co-rotates (73–88%) but barely separates. Particles leave after ~7 time units;
radial diffusion across R at sigma = 20 takes ~R²/(λ v̄) ≈ 90. Prediction tested: a 4× longer vessel
(sigma 2, residence 35) gave α = 1.03 ± 0.25, but only ~9 light particles reached the product port, so
the test is too noisy to decide. Next step: more particles (ARRIVAL_RATE) or seeds before believing any
ranking. That's why there's no geometry "winner" yet.

Things to try live if asked: raise OMEGA (ideal α grows as exp(Δm ω² r² / 2T)); set ACCOMMODATION = 0
(specular wall: no torque, so the gas shouldn't spin up); shrink PRODUCT_RADIUS.

## 7. Kernel verification (backup)
- `scientific/rust-kinetic/tests/magnetic.rs`: `uniform_b_preserves_speed_and_converges_in_phase_and_orbit`
- `scientific/rust-kinetic/tests/dsmc.rs`: `elastic_scattering_conserves_multispecies_momentum_and_energy`
