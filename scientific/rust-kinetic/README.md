# Rust kinetic studies

A dependency-free native research runner for **self-consistent electrostatic PIC, elastic DSMC, and their coupling**. All cases have one periodic spatial coordinate and three velocity components. The browser centrifuge is unchanged.

## Run

From the repository root:

```sh
cargo test --locked --manifest-path scientific/rust-kinetic/Cargo.toml
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- run coupled runs/ion-neutral 1000 0.02 32 2048 11
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- study runs/kinetic-reference
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- summarize runs/kinetic-reference
```

The arguments after `run` are `CASE OUT STEPS DT CELLS PARTICLES_PER_SPECIES SEED`. The output directory must not exist; unique results are never overwritten. `study` runs four cases, four numerical resolutions and three seeds: 48 runs at the same normalized duration, 20. The oscillation case is deterministic; its repeated seeds provide no uncertainty estimate.

| Case | Calculation | Question |
| --- | --- | --- |
| `relaxation` | Two neutral species, masses 1 and 4, opposite transverse drifts and elastic collisions | How does directed motion become heat while total momentum and energy remain fixed? |
| `oscillation` | Cold mobile electrons and ions with a small electron displacement | Does the measured frequency approach sqrt(1+1/25), and does temporal error decrease under refinement? |
| `two-stream` | Warm counter-streaming electrons and mobile ions | Which electric-field modes grow, and how do noise and resolution change the result? |
| `coupled` | Electrons, drifting ions and initially stationary neutrals; ion–neutral collisions and evolving self-fields | Does neutral acceleration agree with lost ion momentum, and what happens to energy? |

The coupled case is **initial drift relaxation**, not sustained electrical drive. The warm study is distinct from the independent cold two-stream growth-rate test.

## Equations and numerical choices

PIC deposits charge with cloud-in-cell weights, solves the periodic second-difference Poisson equation, gathers a centered nodal electric field with the same weights, and advances with kick–drift–kick. Matching deposition/gather removes artificial self-force and preserves net internal force. Field energy uses the edge potential gradient. This momentum-conserving formulation has finite-grid energy error; timestep refinement alone cannot remove it. The direct DFT costs O(cells²), intentionally keeping the reference implementation inspectable.

DSMC uses equal statistical particle weights, unordered-pair no-time-counter sampling, constant isotropic total cross sections and exact unequal-mass elastic scattering. Unit transverse area makes collision-cell volume `length/cells`. Each cell's conserved peculiar kinetic energy bounds every possible pair's relative speed, including after previous accepted collisions. Only species pairs with a nonzero cross section contribute to the majorant. A small floating-point margin protects an exact bound without clipping probabilities.

The collision operator runs for half a timestep on either side of the PIC update. Its conservative candidate-rate bound must be <=0.2 **per half-step**. This is an algorithmic resolution restriction, not a physical validity boundary. It can tighten as particles per cell increase. A rejected step marks the state terminal; reconstruct the run with refined settings. Never resume or interpret its partially advanced particle state as an accepted solution.

Periodic Poisson requires neutral total charge. The code rejects physical imbalance instead of silently adding a background charge. Periodic boundaries have no electrodes, wall accommodation, feed or extraction.

## Units and interpretation

These are abstract normalized reference cases: epsilon0=kB=1; each active species has number density 1; charged masses are [1,25,25] and charges [-1,+1,0]. The mass ratio is artificial. No unique SI mapping is implied. Equal macro weight is `length/particles_per_species`.

Warm initial thermal spreads correspond to T=0.0625. In `two-stream`, the combined electron second-moment temperature also includes the opposing beam velocities; it starts near 0.146. The electron thermal-width Debye reference is about 0.25, not a unique equilibrium screening length for two beams. Base/grid cell lengths are 0.196/0.098; dt*omega_pe=0.02. Cold oscillations are an analytic zero-temperature limit and are judged against their mode frequency. DSMC cross sections are normalized model inputs, not measured hydrogen or lithium data.

To introduce SI scales, choose n0,m0,q0,L0, then t0=sqrt(epsilon0*m0/(n0*q0²)), v0=L0/t0, E0=m0*L0/(q0*t0²), and T0=m0*v0²/kB. In this density normalization, the collision coefficient is sigma'=n0*L0*sigma_SI. Specify transverse area when translating simulation weights to represented particles.

## Evidence and outputs

Every run writes a configuration/seed/source-fingerprint manifest, complete time history and final particle phase space. CSV includes species bulk speeds and temperatures, field/kinetic/total energy, momentum, collision count and four electric Fourier-mode amplitudes. `particle_storage_bytes` counts particle-array payload only; it is not peak process memory. A manifest whose last status is not `complete` identifies an unfinished or failed run. The FNV-1a source fingerprint is a reproducibility identifier, not a security signature.

Regression tests check analytic discrete fields, neutrality, self-force, total force, unequal-mass collision invariants, collision frequency, plasma oscillations, time refinement, cold two-stream growth, coupled momentum transfer and rejected-state ownership. These establish numerical evidence for the stated models, not experimental validation.

The Rust summary rejects incomplete runs, stale source fingerprints, malformed histories and mismatched end times. It reports seed means, maximum energy/momentum drift and a Student-t 95% interval for final neutral speed. That interval covers seed scatter only; absent populations and deterministic repeats have undefined intervals.

The resolution matrix is an initial convergence investigation, not a universal certificate. Compare the output of interest across dt, grid and particle refinements; account for seed variability separately. Three seeds are a screening ensemble. Longer evolution, additional refinements and independent-code comparisons may be necessary.

### Recorded reference study

The retained [summary](reference-summary.csv) and [manifest](reference-manifest.txt) record 48 completed runs. Cold-oscillation maximum energy drift changes from 0.651% to 0.171% on mesh refinement; timestep halving alone gives 0.643%. This exposes spatial error rather than establishing full convergence. Coupled final neutral mean speed is 0.3063 ±0.0140 at base resolution and 0.3055 ±0.0223 on the finer mesh (three-seed Student-t intervals, normalized units). Its maximum relative energy drift is below 7.6e-6 across the matrix. These intervals measure seed variability, not model or material uncertainty.

## The research program this enables

1. Replace the periodic slab with finite neutral geometry, wall laws, feed and measured outlet fluxes; benchmark rarefied Couette/thermal transport before rotating-vessel claims.
2. Add imposed magnetic fields, external circuit and electrode/sheath boundaries; benchmark PIC–MCC discharge heating before claiming electrical-drive efficiency.
3. Introduce energy-dependent measured cross sections, charge exchange, ionization and molecular pathways with reaction-energy accounting.
4. Compare matched kinetic and fluid cases, quantify closure error, then investigate selected three-dimensional disturbances.
5. Connect differences to delivered purity, recovery, throughput, power and a discriminating experiment.

Each extension must change or test a named engineering conclusion. The present runner resolves kinetic reference dynamics; it does not yet predict a Marathon device or separator output.
