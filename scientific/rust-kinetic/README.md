# Rust kinetic studies

A dependency-free native research runner for **magnetized electrostatic PIC, elastic DSMC, and their coupling**, plus an open three-dimensional neutral-gas cylinder. The periodic charged cases and finite neutral vessel are complementary kinetic experiments. The separate axisymmetric multifluid pilot below studies finite electrode drive; it does not merge those kinetic cases. The browser centrifuge is unchanged.

## Axisymmetric discharge pilot

`hd_transient` evolves the published H/D electrode geometry, plasma reactions and ambipolar transport, electrical drive, electron/ion energies and two neutral fluids. It adds Bruno/Wilke heat conduction, neutral angular viscosity and thermal force. Neutral conduction/viscosity follows every accepted acoustic/exchange substep. Ion angular viscosity uses the source coefficient and no-slip walls, with conservative stress and heat return. The optional `mixture-slip` wall choice uses a declared mixture mean-free-path approximation; it does not recover unspecified author inputs.

```sh
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_transient -- PRIVATE_MORGAN_FILE 5e-7 1e-4 72 34 760 20 runs/discharge-profile.csv mixture-slip
```

Arguments are the private atomic-H elastic table, maximum outer timestep, stop time, radial/axial cells, peak current, save cadence, optional new profile path and optional gas-wall model (`adiabatic` by default). The cathode must align with mesh faces. Ledgers cover one half-vessel and take the quoted pulse current per cathode, following the paper; static-magnet coil power is outside the plasma-port balance. Profiles refuse overwrite. Supply the source table under its terms; no Morgan data are embedded in this crate. Numerical step rejection retries from the unchanged state at a smaller outer step and reevaluates current at the new midpoint. The runner records accepted steps and rejection counts; unsupported physical inputs still stop the run and preserve its last completed profile. Save cadence counts accepted steps, so use physical-time weighting when comparing sampled histories.

This is a coupling study, not a validated reproduction. The initial ion temperature is explicitly chosen as 300 K. The source split is first order; the SSPRK2 transport and source-stage arrangement differ from the paper. Missing meridional viscous stress, reciprocal Dufour heat flux, qualified cold scattering and author-specific species mean free paths still limit the model. Full-pulse time/mesh convergence and comparison with the experimental sampling window remain required. The conservative variable-viscosity ion stress and return of its kinetic loss to heat extend the printed ion equations; they are declared model choices. The browser model is unchanged.

Acceptance should cover separate outputs: particle inventory, actual electrical/storage/loss balance, temperature and velocity profiles, then two-radius separation over 2.5–3.5 ms. Check successive time and mesh refinements before scoring experiment agreement. Never turn measured storage corrections into energy sources to make an error ledger vanish. See the [guided investigation](../../docs/PLASMA-MODELING.md#follow-the-discharge-through-one-timestep).

## Role in the engineering workflow

Use PICLas for the next coupled kinetic separator backend and OpenMC with the existing SALAMANDER/MOOSE target path for nuclear deposition and thermal coupling. This crate remains the inspectable reference for controlled physics tests, collision-data investigations and independent comparisons. Its tests and historical campaigns remain valid within their declared scope; they do not establish a migrated finite discharge. The [modeling guide](../../docs/PLASMA-MODELING.md#selected-engineering-stack-and-company-evidence) records the company evidence and selection rationale.

## Connection to Marathon

The target is electrically driven isotope separation. The periodic `magnetized` case tests charged-particle drive and neutral momentum transfer; the open cylinder tests transport, collection and wall accounting. Those kinetic cases remain separate. The multifluid pilot supplies a finite discharge study with the qualification limits stated above.

The [modeling guide](../../docs/PLASMA-MODELING.md#how-the-kinetic-work-connects-to-marathon) maps each experiment to a separator question and defines a public H/D closure challenge before lithium extrapolation. Prioritize stationary-wall electrical drive, physical collision/reaction data and matched sampling before interpreting these cases as device performance. The normalized reference cases and retained results remain unchanged.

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

## H/D rarefied-core closure challenge

```sh
cargo test --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_core
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_core -- runs/hd-core
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_core -- runs/hd-core-resolved --resolved
```

This neutral local slab uses physical H/D masses and SI units with an assumed 1 eV thermal energy, gradient length 0.01 m and isotropic constant cross section 1e-19 m². It tests composition-mode relaxation rather than reconstructing the published discharge. The [tutorial](../../docs/PLASMA-MODELING.md#measure-kinetic-mixing-in-the-hd-core) derives the collisionless limit, flux measurement and interpretation.

The coarse sweep has 108 runs; the longer refined sweep has 24 runs and 21 observations per run. Refined contrasts are **cell/base** (64→128 cells), **dt/cell** (half timestep) and **particle/cell** (8192→16384 particles). Compare those pairs, rather than comparing every setting with base. Read the exported cell-width/mean-free-path ratio: dense coarse runs do not resolve collision locality.

The initial hard-sphere pilot remains under ignored `runs/hd-core-resolved-history`, with all histories and executed-source snapshots. Its generic refinement metadata wording was corrected after execution; `campaign.txt` gives the correct contrasts and `metadata-erratum.txt` records the correction. The retained [ensemble summary](reference/hd-core-reference.csv) and [manifest](reference/hd-core-reference-manifest.txt) now describe the atomic precision campaign below.

Maximum relative energy drift was 1.31e-14 and scaled momentum error 2.93e-16. At Kn=1, the high-particle setting shows different early/late slopes, but seed variation and remaining resolution dependence prevent a converged diffusion claim. Neither conservation nor these slopes establish agreement with H/D separation measurements. Heat/stress exports are global-bulk-frame moments, not local constitutive fluxes. The tutorial gives the three-seed exploratory intervals and remaining physical inputs.

### Atomic transport calibration and convergence

`--convergence` uses five independent seeds and cell128/cell256/cell512 at fixed 16,384 particles; `dt/cell256` halves the timestep and `particle/cell256` doubles particles. `mode-slopes.csv` reports OLS log-mode slopes from 21 observations. `--quiet` pairs opposite initial thermal velocities at each spatial sample; run seeds provide uncertainty, since markers are correlated. The local mole-fraction mode uses a fixed 64-bin observation mesh and is separate from species density modes.

`--atomic` selects `hydrogen::Maxwell`, calibrated at 1 eV to Bruno2010 equation 11/table I Q11 and Q22. The source fit returns π Å², converted to m²; coefficients and units were cross-checked against Mutation++ commit `40267651f7057609f8b1e9fb9de9b0764befc9a1` (`data/transport/collisions.xml`, `src/transport/CapitelliIntegrals.{h,cpp}`). Primary DOI: https://doi.org/10.1063/1.3495980. The author-posted PDF is accessible from https://www.researchgate.net/publication/234852143_Transport_Properties_of_High-Temperature_Jupiter-Atmosphere_Components . Source retrieval records remain under ignored `runs/collision-sources`.

This is a fixed-temperature, two-moment Maxwell/VSS surrogate, not the full physical differential cross section. Its bounded constant sigma*g permits NTC sampling without an arbitrary low-speed cutoff. At other temperatures the frozen surrogate does not reproduce the Bruno fit; recalibrating a new equilibrium study is distinct from predicting an evolving non-equilibrium discharge. Classical isotope scaling preserves the integrals while pair kernels scale with inverse square root of reduced mass.

Use `--convergence --quiet` for the hard-sphere control and add `--atomic` for the calibrated model, with fresh output directories. Density is unchanged across laws at equal nominal Kn; atomic `actual_kn` uses the smaller initial species mean flight length/Lg, with lambda_s=mean thermal speed/[n sum(x_j C_sj)] at equal initial composition. Exported frame moments remain distinct from local constitutive stress and heat flux.


### Atomic precision result

The retained `reference/hd-core-reference.csv` summarizes the 100-run, twenty-seed atomic precision campaign. Its manifest identifies raw inputs, executed solver and summary source, and output hashes. Raw histories remain under ignored `runs/hd-core-atomic-ensemble`; the initial unresolved five-seed campaign remains under `runs/hd-core-atomic-precision`.

Run `hd_core runs/NEW_DIRECTORY --precision --atomic --quiet --seeds 20`, then `hd_summary --precision runs/NEW_DIRECTORY`. The summary requires the declared complete matrix and refuses missing, duplicate or nonfinite results and overwritten output. The primary observable is the late cosine-mode slope of `2 x_H - 1`, with a numerical tolerance of 10% of the 512-cell mean. All four paired 95% refinement intervals must lie entirely within that tolerance.

The reference mean is 11.206 m²/s, with a twenty-seed 95% interval of 10.781–11.631. The 1,024-cell, half-timestep and doubled-particle means are 11.276, 11.190 and 11.197 m²/s. All paired refinement intervals lie inside ±1.121 m²/s, so the declared criterion passes. This bounds tested contrasts, not observation-bin bias or physical error. The Chapman–Enskog reference is 11.524 m²/s; matching two thermal moments at 1 eV and numerical refinement do not establish discharge validation.


### Physical D–H scattering and discharge reference

`cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_scattering -- runs/hd-scattering` audits the historical IAEA Volume 8 differential fits at exact CM energies 0.1, 1 and 10 eV. The retained [scattering summary](reference/hd-scattering-reference.csv) and [manifest](reference/hd-scattering-reference-manifest.txt) preserve the fine-quadrature result and source provenance. Raw angular/cutoff sweeps stay under ignored `runs/`. Correct angular weights recover the independent total, momentum and viscosity tables within 0.33%; this is source consistency, not experimental validation or an admitted full-energy collision law.

`cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_discharge -- runs/hd-discharge` converts all 25 [published Table 3 samples](reference/hd-discharge-reference.csv) to gradient lengths, preserving strict outer composition bounds. It records the 3 ms simulated reference separately from 2.5 ms experimental sampling. Full density, velocity and temperature fields remain request-only; the example neither invents profiles nor equates viscosity mean free path with DSMC mean flight.

Precision campaigns accept `--seeds N` for 5–100 independent seeds; default 5 preserves the pilot. `hd_summary --precision` checks the exact declared matrix and uses Student-t intervals with N−1 degrees of freedom. The 20-seed expansion preserves the collision law, physical state, primary observable and 10% numerical tolerance.

The scattering runner also imports isotope-resolved H–H, D–D and D–H integral vectors from [the source table](data/neutral-scattering.csv) over 0.1–100 eV, with bounded common-weight log-energy interpolation. It exports supported-window Maxwell moment rates, energy-grid sensitivity, and a separate full-grid angular-mixture audit (31 nodes per pair, 93 fits) using [the differential coefficients](data/neutral-differential.csv). Angular failures remain in `angular-failures.csv`; they do not trigger clipping or substitution. The full grid reduces the 5.012 eV D–H momentum discrepancy from44.5% to0.0043%. Rational tails, high-energy source-fit discrepancies and missing sub0.1eV data still block a complete thermal operator. Identical-particle momentum-transfer conventions must not be interpreted as tagged-particle drag.

`hd_discharge` now exports the published candidate current pulse and Maxwell pair-energy coverage at 300 K, 1 eV and 1.4 eV. These complement the 25 Table 3 gradient samples; they do not reconstruct unpublished profiles or a measured current waveform. See the [modeling tutorial](../../docs/PLASMA-MODELING.md) for derivations, results and assessment exercises.

`transport-closure-comparison.csv` integrates source and surrogate Q11/Q22 over the same0.1–100eV window, with quadrature refinement and independent hard-sphere/incomplete-gamma checks. At1–1.4eV the supported D–H Q11 differs by3–4% and all three viscosity Q22 values by about1–2%; these are moment comparisons, not experimental validation. Identical-particle Q11 conventions are not scored as a classical drag error.

The thermal leave-one-out export shows D–H Q11 changes of6–10% at1–1.4eV when the5.012eV source node is removed. This exceeds the3–4% surrogate difference; it is a source-grid sensitivity diagnostic, not a confidence interval or physical error bound.

`hd_scattering` now exports `cold-hh.csv`, `cold-hh-overlap.csv`, and `angular-tail-budget.csv`. KN1D is a bounded historical H-H candidate down to0.015eV CM, not an admitted extension: its viscosity disagrees with IAEA by2.79x at0.1eV. The tail audit tests necessary nonnegative endpoint-moment budgets with source rounding and observed quadrature refinement; it never fabricates a repaired DCS.

`hd_discharge` exports the matched input inventory and sampling contract, plus [digitized Figure6 separation targets](reference/hd-separation-reference.csv) and `published-model-comparison.csv`. The latter compares the publication's reconstructed model line with its experimental markers, not new output from this project. Digitization±0.01, plotted experimental accuracy±15%, and transient min/max are distinct quantities. The atomic factors must not be square-rooted again.

### Cold neutral partial-wave candidate

Run `cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_quantum -- runs/NEW_DIRECTORY` (or append `--pilot` for 0.1 eV only). The zero-dependency Numerov solver uses published singlet/triplet BO potentials and NIST isotope masses. Outputs include phase shifts, moments, numerical refinements, exact-node IAEA overlap residuals and executed-source snapshots. The retained [baseline table](reference/hd-quantum-reference.csv), [overlap residuals](reference/hd-quantum-overlap.csv) and [manifest](reference/hd-quantum-reference-manifest.txt) preserve the completed result. Existing output directories are refused.

The completed 198-case isotope campaign tests 0.001–1 eV. Largest sampled numerical change is 0.0081%; singlet interpolation sensitivity reaches 9.13%, and the largest overlap disagreement is −7.28% for D–H momentum transfer at 0.1 eV. Numerical convergence does not establish physical validity. Conventional electron atomic units with neutral atomic masses are an approximate BO convention, not exact Cline reduced-electron-unit replication. Hyperfine/nonadiabatic corrections remain absent. No automatic DSMC or app admission occurs. See the tutorial for derivation and assessment.


### Independent two-fluid closure

`hd_closure` integrates a linear isothermal H/D Fourier-mode model using collision-law momentum exchange, alongside an independently parameterized Fick reference. It fits no coefficients to the native histories. Input columns are `time,a_h,a_d,b_h,b_d`; flux amplitudes are lab-frame number flux divided by mean species density.

```sh
cargo test --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_closure
cargo build --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_closure
scientific/rust-kinetic/target/release/examples/hd_closure INPUT.csv OUTPUT.csv 32 nominal
```

Use `matched` in place of `nominal` for a measured-initial-moment sensitivity replay. The [PICLas workflow](../piclas/README.md#fluid-closure-comparison) exports verified native inputs and compares all resolution cases. The [lesson](../../docs/PLASMA-MODELING.md#test-a-fluid-closure-against-the-kinetic-history) derives the equations and interprets the resolved closure discrepancy.

Energy and anisotropic stress use nine-column inputs `time,a_h,a_d,b_h,b_d,p_hx,p_ht,p_dx,p_dt`. Run `energy` or `stress` instead of `nominal`; `matched-energy` and `matched-stress` use measured initial moments. The scalar energy mode projects the initial pressure trace onto an isotropic state; stress retains both longitudinal and transverse components. H–H, H–D and D–D collision moments come from the same Maxwell/VSS law, with energy conservation and equilibrium checks. Streaming closes at zero central third moment, so the model does not reproduce the full kinetic hierarchy. `hd_discharge` also exports `local-closure-contract.csv`, a conditional viscosity/gradient match to the published 0.96 kA, 8 cm diagnostic, not a discharge simulation.

### Electrode-resolved electrical component

`cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_electrical`
solves conservative axisymmetric current continuity on the published protruding-cathode half-domain. Four meshes and three declared synthetic conductivity ratios test electrode voltage sensitivity. `discharge` closes current, boundary electrical power, Joule power, mechanical work and torque; its manufactured solution checks second-order spatial accuracy. Current boundary integration preserves the Gaussian annular measure. The prescribed-current cathode includes its half-cell resistance in the power ledger.

`discharge_material` solves reciprocal electron/ion drift balances, with independent mobility, Hall and Spitzer limits. `discharge_rates` evaluates official AMJUEL H4/H10 ionization/recombination tables in SI, including their density scaling, and integrates H1 charge exchange with the paper's g³ transport weight and laboratory-energy convention. Constant-cross-section analytic moments and quadrature refinement check that integral. These source-fit checks are separate from physical validation.

The three electrical meshes change voltage on the last refinement by about0.78%,0.095%,0.019% for parallel/Pedersen ratios1,10,100. Smooth manufactured convergence does not remove electrode-edge sensitivity. These fixed-material results are component verification, not a new transient discharge or isotope-separation prediction. The separate `hd_transient` pilot now couples ambipolar density, electron/ion energy, two-species neutral transport, sheath/surface fluxes and conductivity feedback. Its full-pulse qualification remains open, as described above. The current official Morgan table is now retained privately and parsed at runtime; its exact author-download hash and the physical neutral collision law remain qualification gaps. See the [tutorial](../../docs/PLASMA-MODELING.md#close-the-discharge-current-and-power-balances) for the derivation and investigation.

The 264-case potential interpolation study leaves the H–D0.1eV momentum discrepancy near−7.32%. IAEA's historical private potential construction differs from the present public construction. Numerical refinement and interpolation sensitivity do not qualify that physical law; the default remains unchanged and no new collision law is admitted to DSMC.

`discharge_electrons` reads the official Morgan atomic-H ELASTIC table at runtime and integrates Maxwellian rates over its declared energy support. No restricted source table is embedded. `discharge_exchange` advances implicit neutral momentum/thermal exchange with exact discrete kinetic-energy recovery; its Bruno constructor evaluates momentum and thermal coefficients at their distinct temperatures. `hydrogen::Transport` now includes Q12/Q13 and the published first-approximation thermal-diffusion factor, including its temperature-dependent sign reversal. The spatial transient pilot uses these components; their individual checks do not qualify the full coupled model.

`discharge_coefficients` connects runtime electron data and AMJUEL CX to mean ion mass, conductivity, ambipolar diffusion and electron heat conduction. It returns electron table support/coverage separately. The density update in `discharge_plasma` applies the grid-dependent inertial mobility cap; it is not hidden in the material coefficients.

`cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_material -- /path/to/private-Morgan-H-elastic.txt`
runs three electrical meshes with these source-based local coefficients. The published cold fill/seed electron state is included; ion temperature300K is a declared diagnostic choice. The1A test probes frozen-state linear resistance; it is not a pulse solution or a prediction at760A.

### Hall work and dynamic-source qualification

The discharge pilot now uses the full gas-frame Hall response for face current, species heat and cell force. Half-face work weights are paired with the motional voltage, and angular exchange receives laboratory-frame species currents. The former independent radial brake/heating is removed. `hd_transient` appends angular constitutive mismatch, angular friction, radial temporal work mismatch and radial work residual columns; existing columns remain in place. `hall_work_J` now uses the frozen field-stage velocity, while total radial work also includes magnetic braking. Historical files retain their original meaning and must be read with their saved source manifest.

Component work identities pass, but full source-energy qualification remains open: algebraic drift heating is not generally compatible with independent dynamic ion/neutral angular slip. A zero-field relaxation regression preserves this counterexample. An initial explicit-brake experiment stopped on an unsupported trial. Whole-step retry classification and full implicit radial braking now allow the 10 μs historical-checkpoint recovery to complete at six refinements; profile and energy trends improve, but individual work mismatches still need qualification. See the tutorial's Hall-current derivation and source-stage exercises; no full-pulse convergence or experimental validation is claimed.

### Local dynamic current and friction heat

`discharge_dynamic` solves the eight perpendicular laboratory velocities in one frozen-coefficient backward-Euler block. Electrons and ion radial momentum are algebraic; ion rotation and H/D radial/azimuthal momenta retain inertia. It returns affine radial current, nonnegative pair-resolved friction heat, numerical damping and the work residual. Physical heat is allocated by declared pair fractions, and stale endpoints cannot be applied to a different cell. No old static Joule term is added.

Run `cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_dynamic -- PRIVATE_MORGAN [CHECKPOINT_CSV]` for local relaxation and optional historical-checkpoint samples. The example holds density, electric field and rates fixed, omits H-D drag/spatial transport/reactions, and does not replace the existing spatial discharge path. The thirteen-step-size local study meets 0.5% heating-refinement and numerical-dissipation targets in all five cases. Shared cell momenta, electrical adjoints and a justified field solver must be qualified before spatial integration; substituting independent face solves would duplicate cell inertia.

### Shared-cell electrical and momentum component

`discharge_dynamic_grid` couples conservative spatial current continuity to one retained momentum endpoint per cell. Floating cathode-side junctions preserve insulation, and transpose work weights pair half-face electric response with force and torque. The radial Schur response is checked for symmetry before PCG; reports expose true cell/junction current residuals, pair and parallel heat, stored kinetic change, backward-Euler damping and boundary work. Endpoint application is transactional and tests independently check actual stored energy.

`cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_shared -- PRIVATE_MORGAN 72 34 DT_S DURATION_S CURRENT_A NEW_PROFILE_CSV frozen CHECKPOINT_CSV` runs the fixed-population, fixed-rate component. Omit the checkpoint for a uniform cold state. This prototype does not replace the existing transient operator; follow the tutorial for its derivation, numerical investigations and remaining integration gates.

The final six-level shared-grid checkpoint replay passes the current and energy acceptance checks throughout. Finest-pair total heating differs by 0.0813%, but H/D temperature-profile differences remain 7.84%/10.85%; global conservation does not qualify local temperature accuracy. Resolve that error with local heating diagnostics and a controlled timestep investigation before coupling this operator into the full transient.

### Adaptive local-heating investigation

`discharge_adaptive` compares a full shared-grid BE step against two half-steps using every cell's four species temperatures and five retained velocities. It commits only the two-half-step state and physical ledgers. It reports accepted/rejected counts, true current residual maxima and accumulated local temperature defects. Errors leave caller cells unchanged across the full requested window; accepted observer diagnostics can persist as explicitly partial records.

`cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_adaptive -- PRIVATE_MORGAN CHECKPOINT RTOL ABS_K ABS_V DURATION_S INITIAL_DT_S NEW_OUTPUT_DIR` runs the historical 72×34 frozen component and writes a near-axis pair-heating trace. Initial dt may grow. Local tolerance is not a global accuracy claim: compare successive tighter runs against the tutorial's declared 0.5% temperature-profile criterion. `discharge_dynamic_grid::Report::cell_dissipation` exposes cell-integrated perpendicular pair heat, passive parallel pair heat and BE loss; summed cell diagnostics reproduce the existing global ledger without changing endpoint physics.

The three-run 10 μs adaptive campaign passes the declared 0.5% temperature-profile refinement target: finest-pair H/D differences are 0.0520%/0.0697%, and differences shrink. It directly resolves the short initial heating layer: 90% of the sensitive cell's D heat arrives within 16.8 ns. All field/current gates stay enforced, and actual stored energy closes within 1.3e-13 J. This closes the identified temporal-heating discrepancy for the frozen component, before evolving-rate/transient/spatial qualification.

### Evolving discharge investigation

`discharge_transient::advance_shared_with_walls_checked` replaces the legacy electrical heating and independent momentum kicks together. It retains separate thermal exchange, chemistry and spatial operators, refreshing coefficients at each declared split stage. The legacy APIs and ledger meanings stay unchanged for historical comparison.

`discharge_evolving` compares complete full-step and two-half-step trajectories, including fresh rates and each trial's midpoint pulse. The norm includes four temperatures, three densities and seven retained velocities. Typed candidate timestep failures retry; model failures stop. Caller state commits only after the entire requested window succeeds. Accepted observer records can persist independently as labeled partial results.

```sh
cargo run --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml \
  --example hd_evolving -- PRIVATE_MORGAN cold 72 17 \
  1e-5 2.5e-7 0.001 0.05 0.01 1e12 default NEW_OUTPUT_DIRECTORY
```

Replace `cold` with a 17-column checkpoint and specify its matching mesh for a conditional restart. Arguments after the mesh are duration, initial timestep, relative tolerance, absolute K, absolute m/s, absolute density in m⁻³, and peak current (`default` means 960 A). Defaults bound execution to 20,000 trials and 900 wall seconds at accepted observer boundaries; `HD_MAX_TRIALS` and `HD_MAX_WALL_SECONDS` set those resource budgets.

The runner refuses existing output directories. `status.txt` identifies running/completed/failed state, accepted time and completed/partial profile status. `ledger.csv` contains cumulative accepted energies, inventories and solver errors. `observations.csv` records initial and accepted separation, peak rotation, density, temperature and neutral counts. `profile.csv` is a rolling accepted-state checkpoint, including on handled failure; failed setup does not invent an accepted state. Unhandled termination can leave the previous checkpoint, whose own time is authoritative.

The first cold 10 μs evolving pilot completed, but its nanosecond steps expose stiff splitting between source heating and plasma thermal exchange. A heated diagnostic additionally exposes source torque opposed by neutral viscous transport. The [investigation protocol and result](../../docs/requirements/studies/H-D-DISCHARGE.md) explain the coupled-stage method change needed before an economical full-pulse campaign. Passing current residuals or the frozen-source refinement does not qualify that evolving split.

The optional `HD_STEP_MODEL=coupled` mode selects the common momentum/thermal endpoint and conservative reaction/population-energy path; the default retains the historical split for comparison. It adds `step-model.txt`, `coupled-ledger.csv` and compile-time source receipts. The resource budget is checked during coefficient evaluation as well as at accepted-state observation. Typed thermal trial failures can retry; invalid accepted inputs and field conflicts remain terminal.

The retained cold common-angular/thermal calculation now reaches 10 μs through an explicitly recorded checkpoint continuation after a local number-convergence fix: 608 accepted intervals across both phases, raw energy defect −0.001361% of supply, with source BE damping reported separately. This is one policy/mesh and the earlier operator ownership, not admission of the later common-vector-force model. Exact old/new replays show that moving meridional H–D forces alone does not remove the heated transport/source timestep limit. The investigation records that negative result, rarefied-core applicability and the represented-ion isotope-inventory defect before any app integration.

### Current explicit-isotope discharge and batch workflow

The `coupled` and opt-in `spatial` paths carry independent charged H/D counts through one shared ion velocity/temperature, chemistry, transport and wall recycling. The adaptive norm checks both charged isotope densities as well as total electron density. These changes fix isotope creation caused by inferring ions from the receiving neutral mixture; they do not make charge exchange species resolved or include gross equilibrium reaction turnover. The historical `shared` path remains a comparison, not an isotope-qualified solver.

New checkpoints have18columns, including `ion_H_fraction`. Reading17column history requires explicit `HD_LEGACY_ION_COMPOSITION=local-neutral` or a numeric fraction; the runner saves a conversion receipt. The two choices are different initial conditions. Neither recovers missing historical ion data.

Small complete numerical workflow, from the repository root:

```sh
cargo build --release --locked --manifest-path scientific/rust-kinetic/Cargo.toml --example hd_evolving --example hd_collection
HD_STEP_MODEL=coupled scientific/rust-kinetic/target/release/examples/hd_evolving PRIVATE_MORGAN cold 72 17 1e-7 2e-9 .001 .05 .01 1e12 960 NEW_RUN
scientific/rust-kinetic/target/release/examples/hd_collection CASE.txt NEW_COLLECTION
```

Define `CASE.txt` using the [delivery study](../../docs/requirements/studies/S-01-DELIVERY-SCORECARD.md#executed-hd-batch-collection-bridge). Match its initial/end profiles and complete accepted-state energy interval. Unknown auxiliary energy stays unknown. This is an ideal instantaneous batch cut, not a feed/outlet model. The newest driver appends integrated torque and all angular wall channels, so full-window angular momentum can be independently audited alongside particles and energy.

`HD_STEP_MODEL=spatial` joins conservative neutral spatial residuals to the common source endpoint. A variable-mass work identity preserves physical friction heat and separates true-old BE loss from the artificial RHS used inside the solve. Tests pass; replay does not establish a practical heated timestep improvement. Keep the option experimental until the whole-stage and full-window gates pass. The [published-discharge protocol](../../docs/requirements/studies/H-D-DISCHARGE.md) retains the actual results and limits.

For a public reproduction without licensed electron data, replace `PRIVATE_MORGAN` in the100ns command with `scientific/rust-kinetic/data/synthetic-electron-H-elastic.txt`. This explicitly synthetic constant-cross-section fixture tests the complete numerical/data/collection workflow; it cannot reproduce the paper or qualify physical collision data. Its database header identifies the parser's format, not data provenance. Keep its output separate from the Morgan cases.

A complete public workflow can use these fixed output names (both must be new):

```sh
mkdir -p runs
HD_STEP_MODEL=coupled scientific/rust-kinetic/target/release/examples/hd_evolving scientific/rust-kinetic/data/synthetic-electron-H-elastic.txt cold 72 17 1e-7 2e-9 .001 .05 .01 1e12 960 runs/hd-public-reproduction
cat > runs/hd-public-case.txt <<'CASE'
schema=hd-batch-collection-1
nr=72
nz=17
initial_profile=published-cold
end_profile=runs/hd-public-reproduction/profile.csv
source_ledger=runs/hd-public-reproduction/ledger.csv
auxiliary_j=unknown
ion_composition=explicit
evidence_status=conditional-current
core_radii_m=0.04,0.08,0.12,0.16,0.175
CASE
scientific/rust-kinetic/target/release/examples/hd_collection runs/hd-public-case.txt runs/hd-public-collection
```

The retained execution of this public input and collection checks is in `runs/discharge-isotope-study/public-{reproduction,collection}`. That verifies execution in the current environment; no clean-environment or measured-physics claim follows.

#### Saved-state transverse stress investigation

`hd_stress_budget PROFILE NR NZ NEW_DIR` exports the existing frozen cylindrical angular operator: signed edge torques, dissipation, and the wall split into gas heat and energy out. It evaluates both existing boundary policies without advancing the state.

`hd_shear PROFILE NR NZ CELL LG_M A_M_S N CELLS DT_S DURATION_S SEEDS free|maxwell NEW_DIR` tests a periodic uniform 1D3V transverse perturbation matched to one saved cell's densities and temperatures. It exports independent-seed paired ±A responses, exact discrete free streaming, Gaussian ensemble streaming, and coupled continuum amplitude references. Resource, population rounding, elastic conservation and free-streaming gates are enforced. Compare timestep, cell count, particle count and half amplitude before interpreting differences. Run `cargo test --example hd_shear` for its manufactured checks.

The Maxwell/VSS law is a thermal-moment surrogate. The patch omits cylindrical geometry, forcing, chemistry, walls and the saved relative drift; its initially zero kinetic shear stress differs from the Newtonian comparator's instant stress. It cannot establish discharge torque, delivered purity or differential-scattering qualification. See the centrifuge tutorial's stress-law investigation and the H/D study protocol for the device-level context.
