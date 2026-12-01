# Native SPARTA cylinder reference and dense-grid cost

## Problem and method choice

The Rust spatial pilot had no independent spatial solver comparison.
Its equal-volume three-dimensional sectors also have large central radial cells.
Increasing density without resolving collision locality would produce unsupported results.
A faster executable alone would not correct that error.

[SPARTA](https://sparta.github.io/doc/Section_howto.html) supplies an established axisymmetric particle method with three velocity components.
Its cell volume is the swept volume of a two-dimensional cell.
This gives a separate spatial implementation and a potential reduction in memory.
[Particle weighting](https://sparta.github.io/doc/global.html) can address unequal cell populations, but requires its own verification.
Do not reproduce axisymmetry by simply merging azimuthal sectors in our Cartesian-velocity collision code.

## Native setup

A sparse public checkout is at `/Users/noahs/Developer/sparta`.
Source revision: `dc8edf99b9d7c626e6bb48808a7868a0800ffa1a`.
The native release executable uses serial MPI stubs, Apple Clang 17, and no image packages.
The checkout and native build occupy about 67 MB together at this review.
The project does not vendor SPARTA or require Docker.
The run manifest records the clean source state and executable hash.

Two setup failures remain in the evidence directory.
The first CMake configuration lacked `tools/paraview` in the sparse checkout.
Adding that required build directory allowed configuration to pass.
The first input requested `create_particles ... global yes`.
The native source parses that option but explicitly rejects it as unimplemented.
The default local volume-creation path meets the requested count and samples radius by swept volume.
All successful runs check their initial count exactly. No physical parameter or error budget changed.

## Collisionless comparison

The [protocol](../../requirements/studies/S-01-SPARTA-CYLINDER.md) matches radius, length, mass, temperature, initial distribution, and removal boundaries.
[SPARTA boundary definitions](https://sparta.github.io/doc/boundary.html) support axis symmetry and outflow removal.
The gas is collisionless in all 16 runs.
Counts 16384 and 65536, steps 40 and 80, and four independent keys give four sampling groups.

All four groups pass independent analytic survival, remaining-energy, and initial-energy checks.
Both timestep comparisons pass the declared screen.
All runs have zero collisions and zero reported axisymmetric bad moves.
Four stale, incomplete, duplicate, and nonfinite log controls are rejected.
The exact comparisons and statistical limits are in `output/graduate-sparta-cylinder-20261130/evidence.json`.

As a separate diagnostic, the matched Rust and SPARTA group means differ by 0.000946 in survival and 0.003362 in energy.
The pooled standard errors are 0.001690 and 0.002171, respectively.
These differences are not a complete collisional validation or a new formal acceptance decision.
The initial position samplers differ in their cell-wise stratification.

Native peak resident memory ranges from 5.62 MB to 11.97 MB across these runs.
Elapsed times range from 0.01 to 0.07 seconds, measured with macOS `/usr/bin/time -l`.
These are local short-run measurements, not a speed comparison with Rust or a dense-gas cost measurement.

## Dense-grid planning diagnostic

The existing conditional initial state has bulk lambda/R about 0.005394 under the viscosity convention.
A uniform cell-side target lambda/3 gives about 2.07 million axisymmetric cells.
At a planning population of 20 particles per cell, six double coordinates alone need about 1.98 GB.
The corresponding three-dimensional volume estimate needs about 3.60 billion cells and 3.46 TB for the same phase arrays.
These estimates omit IDs, weights, grid storage, workspace, allocation overhead, and local refinement.
They are not peak-memory measurements or universal numerical requirements.
The evidence JSON records every planning assumption.

This identifies a real cost problem before launching a dense full-volume three-dimensional campaign.
Use the native axisymmetric reference for the next matched collisional comparison.
Increase density in stages while checking local mean free path, collision time, occupancy, and gradients.
Assess weighting, adaptive cells, or a separately verified continuum/kinetic method before the full dense case.
Axisymmetry does not resolve the physical angular-law ambiguity or missing wall-emission data.

## Reproduction

Configure the public checkout with `cmake -S cmake -B build-native -DCMAKE_BUILD_TYPE=Release -DBUILD_MPI=OFF -DPKG_MPI_STUBS=ON -DBUILD_JPEG=OFF -DBUILD_PNG=OFF -DSPARTA_MACHINE=serial`.
Build with `cmake --build build-native --parallel 2`.
Run `benchmark_sparta_cylinder.py`, then `audit_sparta_cylinder.py`, using the local MOOSE environment Python.
The project scripts are under `scientific/continuous-extraction`.
The output directory retains inputs, successful/failed logs, build logs, executable metadata, timings, and source/data hashes.
Retained text logs have trailing whitespace removed without changing their diagnostic content.
No collisional result or new physical result enters the app.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes. The web build retains the existing large-chunk warning.
