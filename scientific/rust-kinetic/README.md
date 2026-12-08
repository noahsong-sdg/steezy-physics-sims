# Rust kinetic studies

A dependency-free native research runner for **magnetized electrostatic PIC, elastic DSMC, and their coupling**, plus an open three-dimensional neutral-gas cylinder. The periodic charged cases and finite neutral vessel are complementary experiments; they are not yet one finite plasma separator. The browser centrifuge is unchanged.

## Run

From the repository root:

```sh
cargo test --locked --manifest-path scientific/rust-kinetic/Cargo.toml
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- run coupled runs/ion-neutral 1000 0.02 32 2048 11
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- study runs/kinetic-reference
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- summarize runs/kinetic-reference
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- run magnetized runs/magnetic-drive 1000 0.02 32 2048 11
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- vessel runs/open-cylinder 2000 0.01 4 8 8 256 1 0.2 11
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- vessel-study runs/cylinder-study
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml -- vessel-summary runs/cylinder-study
```

The arguments after `run` are `CASE OUT STEPS DT CELLS PARTICLES_PER_SPECIES SEED`. The output directory must not exist; unique results are never overwritten. `study` runs five cases, four numerical resolutions and three seeds: 60 runs at the same normalized duration, 20. The oscillation case is deterministic; its repeated seeds provide no uncertainty estimate.

| Case | Calculation | Question |
| --- | --- | --- |
| `relaxation` | Two neutral species, masses 1 and 4, opposite transverse drifts and elastic collisions | How does directed motion become heat while total momentum and energy remain fixed? |
| `oscillation` | Cold mobile electrons and ions with a small electron displacement | Does the measured frequency approach sqrt(1+1/25), and does temporal error decrease under refinement? |
| `two-stream` | Warm counter-streaming electrons and mobile ions | Which electric-field modes grow, and how do noise and resolution change the result? |
| `coupled` | Electrons, drifting ions and initially stationary neutrals; ion–neutral collisions and evolving self-fields | Does neutral acceleration agree with lost ion momentum, and what happens to energy? |
| `magnetized` | Electrons, ions and neutrals under prescribed E=[0.05,0,0], B=[0,0,1], ion–neutral collisions and self-consistent Ex | How do magnetic deflection, electric work and collisional transfer interact? |

The coupled case is **initial drift relaxation**, not sustained electrical drive. The warm study is distinct from the independent cold two-stream growth-rate test.

## Equations and numerical choices

PIC deposits charge with cloud-in-cell weights, solves periodic second-difference Poisson, gathers a centered nodal field with the same weights, and uses symmetric Boris half-advances around transport. With B=0 this reduces to kick–drift–kick. Matching deposition/gather removes artificial self-force and preserves net internal force. Field energy uses the edge potential gradient. This momentum-conserving formulation has finite-grid energy error; timestep refinement alone cannot remove it. The direct DFT costs O(cells²), intentionally keeping the reference implementation inspectable.

Magnetic rotation does no work. Electric substeps record external work separately from work by self-fields. The momentum ledger records external electric and magnetic impulse separately from internal field forces. Conservation summaries subtract these imposed transfers. Uniform prescribed fields represent a local drive experiment, not a solved electrode/circuit boundary problem; magnetic induction and displacement current are absent.

DSMC uses equal statistical particle weights, unordered-pair no-time-counter sampling, constant isotropic total cross sections and exact unequal-mass elastic scattering. Unit transverse area makes collision-cell volume `length/cells`. Each cell's conserved peculiar kinetic energy bounds every possible pair's relative speed, including after previous accepted collisions. Only species pairs with a nonzero cross section contribute to the majorant. A small floating-point margin protects an exact bound without clipping probabilities.

The collision operator runs for half a timestep on either side of the PIC update. Its conservative candidate-rate bound must be <=0.2 **per half-step**. This is an algorithmic resolution restriction, not a physical validity boundary. It can tighten as particles per cell increase. A rejected step marks the state terminal; reconstruct the run with refined settings. Never resume or interpret its partially advanced particle state as an accepted solution.

Periodic Poisson requires neutral total charge. The code rejects physical imbalance instead of silently adding a background charge. Those periodic cases have no electrodes, walls, feed or extraction.

## Finite-cylinder transport

Arguments after `vessel` are `OUT STEPS DT NR NTH NZ RATE OMEGA SIGMA SEED`. RATE counts simulation arrivals per normalized time; weight=1/RATE keeps represented incoming number flux fixed at 1. Collision cells are annular wedges with their actual volumes. Cartesian free-flight trajectories resolve every radial-wall or end-plane event, including repeated bounces within a timestep. Half-step collisions bracket flight and time-resolved Poisson injection. Independent random streams keep the feed identical under timestep partitioning.

The reference cylinder has radius 1, length 2, an outlet product disk of radius 0.4, fixed wall/feed thermal energy 1, neutral masses 6 and 7, and equal incoming species flux fractions. The inlet plane admits particles and counts returning particles as backflow. The downstream annulus collects waste. These are normalized transport cases, not measured lithium operating points.

Feed and diffusely reflected wall particles use flux-weighted normal velocities; two tangential components are Maxwellian in the local wall frame. For a rotating wall, mechanical work into gas is Omega*deltaLz and heat into gas is deltaE−Omega*deltaLz. A specular cylindrical wall transfers neither torque nor work. The imposed wall temperature acts as a thermal reservoir; material cooling and mechanical-drive efficiency remain external to this study.

Histories retain feed/product/waste/backflow species counts, inventory, energy and axial angular momentum balances, wall work/heat, collision count and finite-cell angular-momentum defect. Resident snapshots retain entry times. Purity and recovery are cumulative transient ratios; rates are elapsed-time averages. Zero-flow purity is undefined. Use differences in counts over a late window to investigate whether a stationary operating state has formed.

`vessel-study` runs 54 cases: three rotation rates, six numerical settings and three seeds, each to time 20. The finest mesh and joint mesh/particle cases use dt=0.001 instead of 0.01 to satisfy the collision-rate limit in tiny near-axis cells; these are coupled mesh/time checks. `vessel-summary` checks source identity, settings, complete histories and every ratio against its underlying counts before reporting seed intervals and late-window output. It also reports occupied-cell populations and the fraction of particles with no partner in their cell. Finer cells with too few particles are not automatically a better resolved DSMC calculation.

Finite cells conserve collision energy and linear momentum but can introduce angular-momentum error because partners occupy different positions. This defect is recorded explicitly and included in the angular ledger, not attributed to physical wall torque. Both its size and its effect on delivered output require mesh/particle studies. Exact accounting alone does not make it negligible.

The reported defect fraction is the absolute **net signed** collision increment divided by the absolute signed wall transfer. Opposite errors can cancel; it is not a sum of absolute per-collision errors. At zero rotation, the wall-transfer denominator is noise-sensitive and the fraction is not a useful convergence criterion. Late-window purity is a separate diagnostic; its mean alone is not evidence of a statistically significant change.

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

The retained [periodic summary](reference/reference-summary.csv) and [manifest](reference/reference-manifest.txt) record 60 completed runs. Cold-oscillation maximum energy drift changes from 0.651% to 0.171% on mesh refinement; timestep halving alone gives 0.643%. This exposes spatial error rather than establishing full convergence. Coupled final neutral mean speed is 0.3063 ±0.0140 at base resolution and 0.3055 ±0.0223 on the finer mesh (three-seed Student-t intervals, normalized units). Its maximum relative energy drift is below 7.6e-6 across the matrix. These intervals measure seed variability, not model or material uncertainty.

The [cylinder ensemble](reference/vessel-reference-summary.csv), [individual runs](reference/vessel-reference-runs.csv) and [manifest](reference/vessel-reference-manifest.txt) record 54 completed runs. At rotation 2, the net signed collision angular defect relative to wall transfer falls from 11.7% (base) to 1.6% (joint refinement). Mean occupied-cell population there is only 2.61, with 21.6% of particles alone in their cell, so this does not establish transport convergence.

In the joint refinement, cumulative light purity is 0.526 [0.507,0.545] at zero rotation and 0.521 [0.482,0.561] at rotation 2. A purity benefit from rotation is not established. Mean product throughput falls from 0.0616 to 0.0284. At rotation 2, inventory still increases by 1.23 represented particles during time [15,20], versus approximately 5 incoming particles: these are transient outputs. The nonrotating vessel's late-window purity mean is 0.508, illustrating how startup timing can bias cumulative purity. Power and flow use normalized units; these observations are not Marathon performance estimates.

## The research program this enables

1. Establish joint mesh/particle convergence of the finite neutral vessel and compare transport against an independent solver or measured benchmark. Test inlet and extraction geometry rather than assuming radial enrichment becomes product purity.
2. Couple charged particles to that finite geometry with a spatial field solve, external circuit and electrode/sheath boundaries; benchmark PIC–MCC discharge heating before claiming electrical-drive efficiency.
3. Introduce energy-dependent measured cross sections, charge exchange, ionization and molecular pathways with reaction-energy accounting.
4. Compare matched kinetic and fluid cases, quantify closure error, then investigate selected three-dimensional disturbances.
5. Connect differences to delivered purity, recovery, throughput, power and a discriminating experiment.

Each extension must change or test a named engineering conclusion. The present runner resolves kinetic reference dynamics and idealized neutral-vessel output; Marathon device performance still requires matched geometry, collision/surface inputs and experimental validation.
