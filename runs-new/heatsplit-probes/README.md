# Does the heat split reach the sampling probes?

Question: switching the ion–neutral friction-heat split from 50/50 to the mass rule moves the D temperature profile by 22% (max pointwise). Does that change α where the experiment samples it, on the midplane at r = 8 cm and r = 17 cm?

Short answer: at the probes the change is about a thousand times smaller than the headline 22%. T_D drops 0.03% at 8 cm and 0.28% at 17 cm. Rotation and densities are identical in the two runs. The Eq. 48 equilibrium α between 8 and 17 cm rises by 0.07%. That is about 4 times the timestep-method difference at the same probes (0.016%). The replay has no heat transport, so this tests local heating at the probes only. It does not show what happens after heat could travel there.

No new runs were needed. Every quantity comes from saved per-cell endpoint profiles. No source file, slide or existing run was modified.

## Geometry note

The paper (`~/Developer/marathon/experiments/paper-fit/paper/paper.txt`, lines 289 and 324) simulates half the device. The end plate is at z = 0 and the **midplane is the symmetry plane at z = 42.5 cm**, not z = 0. The cathode occupies r ≤ 2.75 cm, z ≤ 15 cm (`scientific/rust-kinetic/src/discharge.rs`, `Geometry::PUBLISHED`). The probe row used here is the last cell row, z = 41.875 cm, 6.25 mm from the midplane. Values at r = 8 and 17 cm are linear interpolations between the two neighbouring cell centres (7.875/8.125 cm and 16.875/17.125 cm).

The replay window is **10 µs** at a constant 831.88 A from the 1.66703 ms checkpoint (`../ion-neutral-split/equal/config.txt`), not tens of ns. The peak-change cell gets 90% of its heat within the first 16.8 ns (`runs-ref/discharge-adaptive/README.md`).

## Files used

| Role | File |
|---|---|
| Checkpoint (start state) | `runs-ref/discharge-outer-domain/finer-profile.csv` |
| 50/50 split endpoint | `runs-new/ion-neutral-split/equal/profile.csv` (byte-identical to `runs-ref/discharge-adaptive/fine/profile.csv`) |
| Mass-rule endpoint | `runs-new/ion-neutral-split/mass/profile.csv` |
| Adaptive middle tolerance | `runs-ref/discharge-adaptive/middle/profile.csv` |
| Uniform dt = 15.625 ns / 7.8125 ns (finest) | `runs-ref/discharge-shared/accepted/time-4-profile.csv`, `time-5-profile.csv` |
| Eq. 48 | `~/Developer/marathon/experiments/paper-fit/paper/paper.txt`, lines 1337–1352 |

`runs-ref` is a symlink whose original target moved to `~/Developer/marathon/archive/plasma-modeling-original/runs`. Update the symlink before running these commands.

## Commands

From the repository root:

    CARGO_TARGET_DIR=$PWD/runs-new/heatsplit-probes/kappa-tool/target \
      cargo build --offline --release --manifest-path runs-new/heatsplit-probes/kappa-tool/Cargo.toml
    runs-new/heatsplit-probes/kappa-tool/target/release/kappa-tool runs-ref/discharge-outer-domain/finer-profile.csv > runs-new/heatsplit-probes/kappa-checkpoint.csv
    runs-new/heatsplit-probes/kappa-tool/target/release/kappa-tool runs-new/ion-neutral-split/equal/profile.csv > runs-new/heatsplit-probes/kappa-equal-endpoint.csv
    python3 runs-new/heatsplit-probes/probes.py

`kappa-tool` is a separate read-only crate. It links the experiment's `replay-source` crate as a path dependency and calls its `discharge_neutral_diffusion::coefficients`. That function computes the Bruno/Wilke neutral κ and μ, which the replay itself never applies. `probes.py` writes `probes.json` (all numbers below, plus more) and `changed-cells.csv` (per-cell T_D change).

## How α is computed

Eq. 48 of the paper, between the sampling radii: ln α(8→17) = (Δm/k_B) ∫ from 8 to 17 cm of u_θ²/(T r) dr. The integral uses the trapezoid rule on the probe row's cell centres. Because the code has two neutral fluids and the paper has one gas, the main estimate uses a number-weighted T and a mass-weighted u_θ. Two bounding variants use D-only (T_D, u_D) and H-only (T_H, u_H) values. At each probe, the local factor in the integrand is u_θ²/T. The table also gives the solid-body value Δm u_θ²/(2kT) for reference only.

## Results: heat split (mass rule vs 50/50), midplane probes

| Quantity | r = 8 cm, 50/50 | r = 8 cm, mass | change | r = 17 cm, 50/50 | r = 17 cm, mass | change |
|---|---:|---:|---:|---:|---:|---:|
| T_H (eV) | 1.485037 | 1.485283 | +0.017% | 1.135380 | 1.137455 | +0.18% |
| T_D (eV) | 1.488165 | 1.487728 | −0.029% | 1.147316 | 1.144094 | −0.28% |
| T gas, number-weighted (eV) | 1.486463 | 1.486397 | −0.0044% | 1.141113 | 1.140644 | −0.041% |
| u_θ H (m/s) | 12853.48 | 12853.48 | 0 | 9088.31 | 9088.31 | 0 |
| u_θ D (m/s) | 12853.44 | 12853.44 | 0 | 9091.59 | 9091.59 | 0 |
| n_H, n_D (m⁻³) | 5.270e21, 4.418e21 | same | 0 | 9.420e21, 8.705e21 | same | 0 |
| n_e (m⁻³) | 1.60e19 | same | 0 | 9.11e19 | same | 0 |

| Eq. 48, α between 8 and 17 cm | 50/50 | mass rule | change |
|---|---:|---:|---:|
| Gas (number-weighted T, mass-weighted u) | 2.971042 | 2.973108 | **+0.070%** (ln α +0.064%) |
| D-only T and u | 2.946086 | 2.959839 | +0.47% |
| H-only T and u | 2.994193 | 2.984894 | −0.31% |

Rotation and densities are identical because the replay freezes populations and collision rates, so temperature does not feed back into momentum. The α change comes only from T. The split moves heat from D to H at nearly fixed total. So the gas temperature, which is what the paper's single-gas Eq. 48 uses, barely moves. The ±0.3–0.5% D-only/H-only variants are what you would get by wrongly reading α off one isotope's temperature.

## Results: timestep study at the same probes

| Comparison | T_D at 8 / 17 cm | u_θ at 8 / 17 cm | α(8→17), gas |
|---|---:|---:|---:|
| Uniform finest (7.8125 ns) vs adaptive fine | −0.0003% / −0.0013% | −0.0008% / −0.0095% | −0.016% |
| Uniform 15.6 ns vs uniform 7.8 ns (the "10.85%" pair) | −0.0004% / −0.0019% | −0.0015% / −0.018% | −0.033% |
| Adaptive middle vs adaptive fine (the "0.07%" pair) | −0.0001% / −0.0006% | −0.0007% / −0.0085% | −0.016% |

The 10.85% uniform-step error in T_D did not reach the probes. It lived in the same low-density axis cells as the heat-split peak. At the probes every timestep variant agrees to ≤0.002% in T and ≤0.02% in u_θ. The heat-split α change (+0.070%) is about 4 times the uniform-vs-adaptive difference (0.016%) and 2 times the coarse uniform pair (0.033%). It is real in this model, but it is the same order as the numerical differences.

## Where T_D changes by more than 1%

Full per-cell list: `changed-cells.csv`. Of 2316 cells, 189 change by more than 1% locally. The domain median change is 0.08%.

| Radial band | cells | > 1% | max change |
|---|---:|---:|---:|
| 0–2.75 cm (axis column, beyond the cathode tip) | 242 | 146 | 22.05% |
| 2.75–8 cm | 714 | 42 | 4.1% |
| 8–13 cm | 680 | 0 | 0.70% |
| 13–18 cm | 680 | 1 | 1.26% (wall cell on the midplane row) |

- **Over 5%**: 25 cells, all at r ≤ 0.6 cm and z = 15.6–29.4 cm. This is the axis just past the cathode tip, where n ≈ 1–3×10¹⁸ m⁻³, about 5000 times thinner than at the probes. The low density makes the T_D change large.
- **1–4% outside the axis column**: a patch hugging the cathode side and end plate, r = 2.9–5.1 cm and z = 1.9–8.1 cm.
- **Midplane row**: −1.8% at r ≈ 1.1 cm, falling to about −0.02% from 4 to 7 cm. It is −0.03% at 8 cm. Then it rises to −0.7% at 13–14 cm and is −0.28% at 17 cm. The 8–17 cm change is local frictional heating, not leakage from the cathode.
- **Energy**: the mass rule removes 0.0791 J of D heat in total. Cells with more than 1% change account for only 0.0040 J (5%). The other 0.075 J is spread as sub-percent changes through the dense gas. So the 22% headline is a large temperature change in a cell with very little gas.

## Could heat from the hot spot reach the probes? Transport times

The frozen replay has **no neutral heat conduction, no advection of energy, no viscosity and no H–D thermal exchange** (`replay-source/src/discharge_dynamic_grid.rs` line 318: “no reactions, transport, viscosity or H-D exchange”). Each cell's temperature responds only to its own friction heat. So in this replay the answer “no change at the probes” partly means “cannot happen here”, not “settled”.

The estimates below use checkpoint values and the replay crate's own Bruno/Wilke κ (`kappa-checkpoint.csv`), with χ = κ_total / ((3/2) n k_B).

| | peak cell (r = 0.125 cm, z = 20.6 cm) | probe 8 cm | probe 17 cm |
|---|---:|---:|---:|
| n_H + n_D (m⁻³) | 1.73e18 | 9.44e21 | 1.78e22 |
| κ_H + κ_D (W m⁻¹ K⁻¹) | 5.96 | 4.62 | 3.32 |
| χ (m² s⁻¹) | 1.7e5 | 23.7 | 9.0 |
| distance from peak cell (m) | — | 0.232 | 0.276 |
| conduction time L²/χ, using probe χ | — | 2.3 ms | 8.4 ms |
| conduction time, using peak-cell χ (lower bound) | — | 0.32 µs | 0.46 µs |
| distance from nearest >1% cell (m) | — | 0.062 (r = 1.9 cm, midplane) | 0.011 (wall cell) |
| conduction time from that cell, probe χ | — | 0.16 ms | 13 µs |
| advection at domain-median meridional speed 2.1 km/s | — | 0.11 ms | 0.13 ms |
| advection at domain-max meridional speed 32 km/s | — | 7.2 µs | 8.5 µs |

The dense gas between the axis and the probes sets the conduction time, which is milliseconds. Advection by the secondary flow takes about 0.1 ms. Both are much longer than the 10 µs window, so the replay cannot answer the transported part of the question. Both are shorter than the 2.5 ms sampling time, so in a real pulse the transported part would have time to arrive.

**Upper bound on the transported part.** The hot spot (cells with more than 1% change) holds only 0.0040 J of D-heat difference. The gas heat capacity in the probe-row annulus within ±1.25 cm of r = 8 cm is 0.75 J/eV. Dumping all of it there would change T by at most 5 meV, about 0.36%. At 17 cm (2.4 J/eV) the most is about 0.1%. Real transport would spread it far more thinly.

H–D thermal equilibration at the probes is fast. With mean free path about 1.1 mm and H thermal speed about 1.9×10⁴ m/s, the collision time is about 60 ns, so T_H and T_D equalize in about 0.1–1 µs. The replay omits this coupling. In a real gas, the probe T_D change would shrink toward the gas-temperature change, −0.004% at 8 cm and −0.04% at 17 cm.

## Slide-ready conclusion

In this frozen 10 µs replay, the heat split changes T_D by 22% only in thin gas on the axis past the cathode tip. At the sampling radii it changes T_D by at most 0.3% and the equilibrium α(8→17 cm) by 0.07%. The replay has no heat transport, and transport takes about 0.1–8 ms, so the effect on a full 2.5 ms pulse is not settled. A simple energy bound limits it to well under 1% in temperature.

Caveats:
- This is a frozen-coefficient sensitivity test on one historical checkpoint. Populations, collision rates and current are fixed, and temperature does not feed back into rotation, viscosity or composition. α here is Eq. 48's equilibrium reference, which the paper itself says ignores the secondary flow (the simulated α is 60–64% of it). It is not a predicted separation factor.
- The replay drifts. Over 10 µs at constant 832 A with no viscosity or wall stress, u_θ at 17 cm grows from 3.9 to 9.1 km/s and α(8→17) from 1.79 to 2.97. Only the *difference* between paired runs from the same checkpoint is meaningful, not the absolute α.
- The probe row is 6.25 mm from the midplane, and the probe values are linear interpolations on a 2.5 mm × 12.5 mm mesh, which is not spatially converged.
- The transport times are order-of-magnitude estimates. They use a straight-line distance, one χ per region and the checkpoint state. The energy bound assumes no additional heat-split effect accumulates over the ms pulse. In a real run the friction-heat difference keeps accruing locally, at the probe-level rate seen here, so that local part could grow beyond the 10 µs value.
- `kappa-tool` is new diagnostic code. It calls the replay crate's coefficient function but was not separately validated against the paper's transport values.
