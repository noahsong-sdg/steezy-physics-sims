# Rust particle collision kernel

This kernel computes Takizuka–Abe Coulomb pair scattering in WebAssembly. It retains the existing collision law. It does not add a new physical model.

The TypeScript caller retains cell selection, pair order, random streams, observations, and orbit events. Nanbu scattering remains in TypeScript. Select the TypeScript implementation for Nanbu cases.

## Build

Run these commands from the repository root:

```sh
~/.cargo/bin/rustup target add wasm32-unknown-unknown --toolchain 1.100.1
~/.cargo/bin/cargo +1.100.1 test --locked --manifest-path scientific/rust-particles/Cargo.toml
~/.cargo/bin/cargo +1.100.1 build --release --locked --target wasm32-unknown-unknown --manifest-path scientific/rust-particles/Cargo.toml
node --import tsx --test tests/native/rust-coulomb.test.ts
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
The TypeScript event solver advances particles that can reach a boundary.
It retains contact-time search, absorption, reflection, and repeated-event checks.
An event can replace a particle array at zero elapsed time. The adapter restores shared views after each event.

Resident collisions transmit pair indices and uniform draws. They do not transmit particle velocities or material data.
Phase two commits the complete collision batch to the resident buffer.
Observers must not depend on intermediate velocity updates within a batch.
The simulation observer uses positions to calculate collision torque and meets this rule.

Resident collisions currently require Cartesian fixed or adaptive cells.
Axisymmetric collisions and Nanbu scattering require the existing implementations.
Source sampling, cell construction, random streams, and result calculations remain in TypeScript.
This change does not establish experimental validation or full Rust simulation support.
