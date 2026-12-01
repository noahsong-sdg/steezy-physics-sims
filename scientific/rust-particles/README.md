# Rust particle kernels

This kernel computes Takizuka–Abe Coulomb pair scattering in WebAssembly. It retains the existing collision law. It does not add a new physical model.

The copying adapter retains cell selection, pair order, random streams, observations, and orbit events in TypeScript.
The resident adapter also moves the pair shuffle and cell collision calculations into Rust.
Nanbu scattering remains in TypeScript. Select the TypeScript implementation for Nanbu cases.

## Build

Run these commands from the repository root:

```sh
~/.cargo/bin/rustup target add wasm32-unknown-unknown --toolchain 1.100.1
~/.cargo/bin/cargo +1.100.1 test --locked --manifest-path scientific/rust-particles/Cargo.toml
~/.cargo/bin/cargo +1.100.1 build --release --locked --target wasm32-unknown-unknown --manifest-path scientific/rust-particles/Cargo.toml
node --import tsx --test tests/native/*.test.ts
node --import tsx scripts/benchmark-rust-particles.ts output/fresh-particle-benchmark
node --import tsx scripts/run-rust-particles.ts input-config.json output/fresh-particle-result.json rust
```

The research runner retains TypeScript by default. Append `rust` to select the experimental Rust kernel. Supply a full double-well configuration in the input JSON. The runner preserves existing output files.

The browser keeps its existing TypeScript implementation. Offline WebAssembly measurements do not establish browser performance. Docker is not required locally.

## Buffer and random-stream rules

The loader checks embedded source bytes before execution. Result records include the binary hash. Research output also records input and source hashes.

Phase zero computes relative speed and angular variance for every pair. The caller then draws three uniform values for each nonzero variance. Phase one consumes that metadata and rotates each pair. This order preserves the existing random stream, including zero-variance pairs.

Keep pair inputs and output metadata unchanged between phases. Only the uniform values can change. The adapter owns all buffers and frees them once. A returned view remains valid until the next batch call or disposal.

Batch observers must not draw random numbers or change unprocessed pairs. The double-well observer meets this rule. Call the original implementation for observers with those effects.

## Physical limits

The collision law remains a finite-step approximation. It requires time-step and particle-count convergence. Numerical agreement does not validate finite-time Landau dynamics or company hardware.

## Resident particle steps

Append `rust-resident` to the research command to select persistent particle state.
Run `node --import tsx scripts/benchmark-rust-resident.ts output/fresh-resident-benchmark` to compare three implementations.
The benchmark uses three fresh processes per implementation and case. Run it without other compute jobs.

Rust stores mass, charge, position, velocity, and active state in one buffer.
The caller binds one ensemble per kernel. Particle position and velocity fields become shared typed-array views.
Allocate all buffers before these views. Do not retain views after kernel disposal.

The bulk step uses the existing drift–Boris–drift integration method.
A conservative travel bound excludes wall contact. Axial checks exclude end contact.
Rust advances particles that can reach a boundary and finds the first contact time.
TypeScript retains absorption, reflection, and repeated-event checks.
An event can replace a particle array at zero elapsed time. The adapter restores shared views after each event.

Resident collisions transmit pair indices and uniform draws. They do not transmit particle velocities or material data.
Phase two commits the complete collision batch to the resident buffer.
Observers must not depend on intermediate velocity updates within a batch.
The generic batch observer uses positions to calculate collision torque and meets this rule.
The resident simulation path calculates this torque in Rust and does not invoke a JavaScript pair observer.

Resident collisions currently require Cartesian fixed or adaptive cells.
Axisymmetric collisions and Nanbu scattering require the existing implementations.
Source sampling, event handling, and local-regime classification remain in TypeScript.
This change does not establish experimental validation or full Rust simulation support.

## Resident cell batches

The resident simulation calls Rust twice per cell collision.
The first call shuffles the cell members and computes angular variances.
The second call rotates the pairs, calculates diagnostics, and commits velocities.
JavaScript supplies the existing random stream between these calls.
It draws shuffle uniforms in descending index order, then draws three angular uniforms for each nonzero variance.
Rust preserves the original member order for the canonical-momentum sums.

The adapter allocates member scratch space and a 13-value diagnostic buffer before it creates particle views.
The diagnostic view expires at the next cell call or disposal. Consume it immediately.
Cell members must be distinct particles from the bound ensemble.
Do not change mass or charge after binding the ensemble. Do not replace its shared arrays outside the event adapter.

The norm calculation scales each vector by its largest absolute component before squaring.
This avoids intermediate overflow and underflow without the WebAssembly software fused-arithmetic path in `hypot`.
The physical collision and orbit laws remain unchanged.

## Native partitions and snapshot moments

The resident backend builds fixed and adaptive Cartesian cells in Rust.
It preserves first-encounter cell order, stable adaptive membership, and exact cylinder-cut geometry.
JavaScript receives index views for cell collisions instead of new arrays of particle objects.
These views are read-only and expire at the next partition call.
Indexed collisions reject fabricated or expired views.

Rust also calculates sampled energy, canonical momentum, radius, temperature, and fitted rotation for each source species.
The existing local-regime classification remains in TypeScript.
The partition uses caller-owned scratch space. It does not allocate heap memory after particle views exist.
Allocation-boundary tests verify that partition calls do not grow WASM memory or detach particle arrays.

## Browser artifact

The browser uses the resident backend for TA scattering with Cartesian cells.
Nanbu and axisymmetric cases select the existing TypeScript solver by their support boundary.
An explicit `typescript-reference` worker request retains the reference path.
Failed loading does not select another solver.

The repository retains a small compiled browser artifact so Node-only builds can run offline without Rust or Docker.
After a Rust change, run `npm run build:particles` with Cargo on PATH.
This command uses Rust 1.100.1 and the `wasm32-unknown-unknown` target.
The build plugin checks the artifact against all embedded Rust source bytes.
The Rust workflow rebuilds the artifact and compares its bytes with the retained file.

Vite emits a content-hashed WASM URL. The loader checks its SHA-256 digest before execution.
Worker producing-code identity includes the binary, Rust sources, lockfile, toolchain, and build plugin.
The release retention tests cover hashed WASM through release changes and rollback.

## Buffered Philox streams

The resident backend calculates Philox4x32-10 blocks in Rust. Each stream has a 256-value buffer.
Initialization and collisions use the same separate seed/tag keys as the TypeScript reference.
Each value is exactly the unsigned word divided by 2³². Buffering does not change the returned sequence.
The TypeScript adapter retains source sampling and the existing conditional draw order.
Omitted legacy selectors retain the historical TypeScript generator.

Create the two native streams once, before binding particles.
The adapter refreshes random-buffer views after particle allocation.
After binding, random refills do not allocate or grow WASM memory.
The last counter block remains available. A further draw reports exhaustion.
Dispose the kernel to release particle and stream buffers. Draws after disposal fail.

## Local-regime samples

The resident backend calculates species counts, charge sums, mean velocities, and unbiased residual temperatures in Rust.
It reads the current Cartesian partition directly. It does not construct arrays of particle objects for each snapshot.
Species identity uses mass and charge, as in the TypeScript reference. Identical physical species merge.
A present species needs four representatives. Otherwise the complete cell remains unresolved.

The TypeScript reference retains its object-based sampler.
Both samplers use the same TypeScript screening, coupling, encounter, status, and reason calculations.
This split moves the particle scans without a second implementation of the diagnostic rules.
Axisymmetric velocity conversion retains its existing path.

The output buffer has 17 values: total count, charge sum, resolved group count, then two seven-value species rows.
Each species row contains mass, charge, count, temperature, and three mean-velocity components.
One reusable 136-byte output buffer serves all cells. It exists before shared particle views.
Sampling uses stack storage in Rust and does not allocate or grow WASM memory.
Returned sample objects contain copies. Later cells cannot overwrite them.
A regime sample call replaces the current partition and expires its previous index views.

## Resident contact solver (v6)

The resident kernel uses the same partial Boris path and wall polynomial as the TypeScript reference.
It isolates derivative roots before wall roots. It checks the full impact state again.
Axial events win exact ties. Unresolved grazing contacts remain explicit errors.
The TypeScript reference remains available for comparison.

Fixed polynomial storage and reusable root buffers remove recursive array allocation.
The kernel reserves 160 KiB for root candidates and scratch space before it binds particle views.
This bound includes near-zero candidates from roundoff, as well as true roots.
No contact call grows WASM memory or allocates Rust heap storage.

See [the contact review](../../docs/reviews/rust-contact-20261128/README.md) for correctness, speed, memory, and limits.

## Resident boundary candidate lists (v7)

The bulk step returns only active particle indices that need boundary checks.
Indices retain particle order. Consume the returned view before the next advance call.
The count resets at each step. Cumulative bulk and boundary counters remain separate.
The candidate list reuses the former per-particle flag buffer and adds one 8-byte count field.
TypeScript processes these candidates instead of scanning every particle after each Rust bulk step.
The integration method, travel bounds, contact solver, and event order remain unchanged.

See [the hotspot review](../../docs/reviews/rust-hotspots-20261128/README.md) for profile evidence and comparisons.

## Rust kernel work (v8)

Bulk travel bounds use direct squared norms when the squared value is normal and finite.
Zero, subnormal, and overflowing squared values use the existing scaled norm.
The conservative 64-epsilon wall margin remains. Contact geometry retains the scaled norm.

Resident collisions share the pair routine with the copying adapter.
Each resident batch validates control values once. Each pair retains finite-state, mass, charge, and draw checks.
The pair payload has 13 values; it no longer repeats the three batch controls.
The scattering equations and random draw order remain unchanged.

Fixed partitioning checks finite positions during cell assignment.
It no longer fills an active-index list that it immediately overwrites.
Adaptive partitioning retains its active-index collection and cylinder checks.

See [the kernel review](../../docs/reviews/rust-kernels-20261128/README.md) for retained and rejected changes, measurements, and checks.

## Browser startup

The worker requests the resident loader module and WASM binary in parallel.
Model validation and backend selection occur before either request.
TypeScript and unsupported modes do not fetch the binary.
The loader retains HTTP, binary-integrity, and embedded-source checks.
Each request creates a separate resident instance. No mutable kernel state is cached.
The numerical Rust binary is unchanged by this startup change.

See [the short-run review](../../docs/reviews/rust-short-20261128/README.md) for repeat trials, timing limits, and failure checks.

## Fixed-cell scans

The v9 resident backend uses direct loops for both fixed-cell particle scans.
Inactive rows are skipped before cell assignment and member output.
Cell order, member order, volumes, validation, and scratch buffers remain unchanged.

See [the fixed-scan review](../../docs/reviews/rust-fixed-scan-20261128/README.md) for profiles, rejected experiments, comparisons, and checks.
