# Ion–neutral friction heating

## Decision rule (recorded before running)

Compare both endpoints at the archived fine adaptive tolerances. Score 100 max|T_D(mass) − T_D(equal)| / max|T_D(equal)| across all retained cells. Below 2% confirms weak sensitivity on this checkpoint. Above 5% breaks the 5% criterion and above 10% also breaks the stricter materiality threshold. From 2% through 5% the result is inconclusive. Use the unchanged archived fine endpoint as the default reproduction control.

## Provenance and method

The five pair dissipations already exist when the shared-grid solver calls `allocate` for perpendicular and parallel heating. The first species gets its assigned fraction and the second gets its complement. The pair ledger adds the original dissipation. The Cargo feature `ion-neutral-mass-split` changes only the allocation of i–H and i–D in this function. With the feature off, ions receive half. With it on, ions receive m_neutral/(m_ion + m_neutral). Electron pairs retain their previous rule. Total pair heat at a fixed endpoint is invariant. The adaptive controller also observes temperatures, so independent runs can choose different timesteps and accumulate slightly different total friction heat.

Local evidence for the half share comes from `scientific/rust-kinetic/src/discharge_dynamic.rs`, `evaluate` (comment attributing equal resonant ion–neutral sharing to Eq. 42), and `discharge_transient.rs` (comment attributing the neutral half to Eq. 35). The archived `discharge-adaptive/analyze.py` also reconstructs D heat using half of i–D dissipation. The repository gives an exact section pointer. `docs/PLASMA-MODELING.md`, paragraph beginning “The middle term becomes physical heat”, links [Cao & Acciarri, Sec. III.7](https://arxiv.org/html/2611.37058v1#S3.SS7) and describes equal sharing as the mean-ion resonant-pair approximation. `runs-ref/discharge-dynamic/README.md` gives the same rationale. Sec. III.2 concerns the electrical equations. This is a verified attribution in repository documentation. The primary text was unavailable offline, so its exact wording and applicability to unlike-isotope collisions remain unverified. The mass rule is a sensitivity hypothesis. A history search with `git log --all -S 'let share = if s == 1' -- scientific/rust-kinetic/src/discharge_dynamic_grid.rs` returned no commit. The current grid source is untracked in the supplied working tree.

From the repository root, run `bash runs-new/ion-neutral-split/replay.sh` with fresh equal/mass output paths. Both builds use the retained `runs-ref/discharge-adaptive/source`, copied under this experiment with the same feature and allocation test as the current crate. The archived source omits compile-time crate data, supplied from `scientific/rust-kinetic/data`. The old checkpoint has no ion-composition column. Its solver uses the local neutral-density-weighted ion mass (`replay-source/src/discharge_state.rs`, `ion_mass`). Using its reader and original solver preserves this historical assumption. The script lists both input files and all solver arguments. Input SHA-256 values are checked against the archived manifest by `analyze.py`.

The experiment replays a 10 µs window from a checkpoint at 1.66703125 ms with 831.880052 A held constant (`equal/config.txt`, start_s and current_A). Grid, local tolerances, initial step, field gate and trial limit match `runs-ref/discharge-adaptive/fine/config.txt`. Frozen rates and populations isolate redistribution. The evolving run separately starts cold, reaches 10 µs at 8.67 A on a 960 A pulse (last row of `runs-ref/discharge-evolving/cold-coarse/ledger.csv`, time_s and current_A; pulse amplitude in `examples/hd_adaptive.rs`). Neither run measures a heat-split effect at peak current.

## Results

**Breaks both thresholds.** The D profile shifts **22.0507%**. Cell 1020 is both the location of the largest absolute change and the equal-split D temperature maximum. The H profile shifts **0.5442%** by the same metric, with its largest change at cell 1236. The complete aligned profiles are in [profiles.csv](profiles.csv), one row per grid cell, with coordinates, both temperatures in each mode, and signed mass-minus-equal differences.

| Quantity | Equal split | Mass rule | Evidence |
|---|---:|---:|---|
| All-species physical heat, J | 2.355455011644077 | 2.355455011644076 | Each mode's `summary.csv`, heat_J |
| Whole-grid D heat, J | 0.543544717 | 0.464456583 | `results.json`, D_J |
| Cell 1020 D heat, nJ | 3.688792 | 2.478194 | `results.json`, cell_D_trace_J × 10⁹ |
| Cell 1020 share of i–D heat going to D | 50.0000% | 33.5907% | `results.json`, cell_iD_neutral_fraction |
| Cell 1020 H temperature, eV | 3.276385 | 3.285316 | `profiles.csv`, TH_equal_eV and TH_mass_eV |
| Cell 1020 D temperature, eV | 4.962990 | 3.868615 | `profiles.csv`, TD_equal_eV and TD_mass_eV |

Run `python3 runs-new/ion-neutral-split/analyze.py` from the repo root to regenerate the profile CSV and print the contents of [results.json](results.json). Whole-grid D heat sums (3/2)n_D V ΔT_D in joules using the input and endpoint nD_m3, TD_eV and r_m, the SI eV conversion in discharge_state.rs and the annular volumes in discharge.rs. Cell 1020 is at r = 1.25 mm, z = 206.25 mm (trace.csv, r_m and z_m). Independently summing its parallel and perpendicular iD_J and eD_J columns with their respective shares agrees with its D thermal-energy gain in each run (cell_D_trace_J and cell_D_storage_J).

The mass rule reduces whole-grid D heat by **14.5504%**. The ion mass at the probe is dominated by H because the historical checkpoint has nH_m3 = 1.7073×10¹⁸ and nD_m3 = 1.8754×10¹⁶ (input row for cell 1020). That makes the neutral D share close to one third. With frozen D population, its temperature rise is proportional to the heat it receives.

The change in the D profile is about **2.03 times** the old uniform-step D refinement difference of **10.85%** and **316 times** the fine adaptive D difference of **0.0697%** (22.0507 divided by each published percentage). The old **0.0813%** refinement difference measures integrated heat. For that observable, the mode-to-mode difference here is about 1.3×10⁻¹⁵ J, at roundoff. The two adaptive runs accepted the same timestep sequence, with identical probe pair-dissipation histories before allocation. Sources for the refinement scales are `runs-ref/discharge-shared/README.md`, “Interpretation”, and `runs-ref/discharge-adaptive/README.md`, “Completed convergence result”.

## Verification

- Both `status.txt` files say completed. Each `summary.csv` records 3,076 accepted and 37 rejected trials. The archived fine profile and probe trace are byte-identical to the default replay (`cmp` on each CSV against `runs-ref/discharge-adaptive/fine/`). The default exactly reproduces the archived heat_J, 2.35545501164407689 J.
- From the repository root, with `d=runs-new/ion-neutral-split`, ran `cargo test --locked --offline --manifest-path scientific/rust-kinetic/Cargo.toml --target-dir "$d/current-target" --lib`. Result in current-tests.log: 252 passed, one ignored. The allocation test isolates each pair, compares the unchanged pair ledger and exact total species allocation, and checks the expected unequal-mass ion fraction and unchanged electron split.
- Ran the same test command with `--features ion-neutral-mass-split --lib split_preserves_each_pairs_heat` in place of `--lib` for the current crate and copied archive (archive target directory `$d/target`). Both passed. See feature-test.log and replay-feature-test.log.
- Ran `cargo build --locked --offline --release --example hd_adaptive --manifest-path scientific/rust-kinetic/Cargo.toml --target-dir "$d/current-target"`. Passed (current-build.log). Replay builds and invocations are in replay.sh. Ran `npm run typecheck` and `npm run build` in a disposable local clone of this tree with locally installed mass-spinner dependencies. Both passed (site-typecheck.log and site-build.log).

## For the interview

Changing how the ions share friction heat leaves the total at 2.3555 joules, but the deuterium receives about 15 percent less of it. In the most sensitive cell, that lowers its temperature from 4.96 to 3.87 electronvolts. The 22 percent profile change is much larger than the 0.07 percent difference we saw when we refined the adaptive timestep.

**Caveats:** This tests sensitivity on a frozen historical checkpoint, with the archived composition model and fixed collision rates. The cited refinement differences are empirical comparisons for the default closure. The experiment cannot select the physically correct split, establish spatial convergence, or predict a 960 A pulse result. The separate 8.67 A evolving run has no heat-split comparison here.
