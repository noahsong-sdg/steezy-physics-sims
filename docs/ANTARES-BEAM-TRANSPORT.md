# Graduate accelerator transport study

The accelerator page opens `#graduate-beam-study`, with broad field prerequisites available inside the reading pane.
The study uses a generic, declared proton channel. It does not specify Antares hardware or beam requirements.

## Execution path

`antares-accelerator-page.ts` mounts the existing workspace, then `beam-study.ts`.
`beam-transport.ts` supplies all calculated coordinates, moments, losses, and comparisons.
`beam-scene.ts` uses those same lattice positions and particle paths. It enlarges transverse coordinates 80 times.
`beam-reading.ts` supplies the chapter and registers five clickable derivations with the existing dialog.
The production build embeds its exact Git revision in the exported study.

## Physics and limits

The channel has five hard-edge segments: 0.25 m drift, 0.15 m QF, 0.50 m drift, 0.15 m QD, 0.25 m drift.
Rigidity uses relativistic proton momentum. Transverse maps use paraxial slopes and fixed particle momentum.
Each particle has an independent Gaussian momentum error. Both magnetic centers can move in x; the aperture remains centered.
The injected population has RMS geometric emittance 1 mm mrad. Twiss beta and alpha set its size and position–angle correlation.
Sampling uses a specified xorshift32 generator and Box–Muller normal draws. Larger counts retain the earlier draws.

The loss boundary is a constant circular aperture, checked continuously by conservative enclosures in exact-map mode.
A particle cannot re-enter after loss. Ambiguous near-wall bands count conservatively as lost; see the tolerance below.
Exact maps have no segment integration error, but envelope sampling and finite ensembles still need convergence checks.
Survivor covariances are population moments with denominator N. Scraping changes their interpretation.
Fewer than two survivors cannot define an emittance or clearance; the interface omits that envelope and labels the summary. These undefined numerical values export as JSON null.

This model excludes fringe fields, nonlinear fields, coupling, acceleration, collisions, RF, and self-fields.
The round-KV perveance estimate at an assumed 1 μA is a screening calculation, not a collective simulation.
Three-sigma projected clearance is not a circular containment guarantee.
The 99% transmission target is a teaching choice, not a company specification.
The field at the aperture does not establish coil current, power, cooling, saturation, or cost.

## Independent numerical reference

`web-assets/beam-reference.json` contains five baseline and four expanded raw probes from Xtrack 0.119.4.
The reference uses CPU JIT compilation, expanded drifts, and mat-kick-mat quadrupoles.
The baseline compares zero-spread, zero-offset, lossless transport. The expanded probes additionally test offset and momentum errors, loss classification, and sliced-aperture loss brackets; see the scope below.
Position and slope tolerances were each set to 1e-9, in metres and radians respectively.
The recorded maximum errors are approximately 1.08e-19 m and 2.17e-19 rad.
The record includes the generator script hash, package versions, complete lattice, and raw probes.
Tests compare the browser maps against those recorded states and check the script hash.
These are numerical checks. No experimental validation or independent learner review has been established.

Reproduce in an isolated Linux guest with Python 3.11, a C compiler, Python headers, BLAS, and a virtual environment:

```sh
python3 -m venv /work/beam-python
/work/beam-python/bin/pip install -r scripts/antares/beam-reference-requirements.txt
/work/beam-python/bin/python scripts/antares/beam-reference.py /tmp/beam-reference.json
```

Compare all raw coordinates, tolerances, and script hashes. Package versions alone do not establish identical compiler output.
Run `node --import tsx --test tests/antares/beam-transport.test.ts` for maps, invariants, loss accounting, convergence, and the reference.
The UI also compares a second-order split integrator with exact maps and repeats four fixed seeds for two settings.
The browser caps the workload at 2,048 particles and 64 samples per segment after measured large-ensemble latency.

## Engineering report

Keep setting A, change setting B, and compare both planes, transmission, seed sensitivity, aperture clearance, and aperture field.
Download the report to retain its exact source revision, lattice, SI inputs, raw particles, sampled paths, losses, reference, and written decision.
The report must identify the missing measurement or higher-fidelity calculation before applying the choice to hardware.
The remaining research gates are measured-data comparison, independent reproduction, learner review, and optional collective modeling.

The original five comparison probes qualify centered lossless transport. The four expanded probes qualify the specific offset/momentum-error and sliced-aperture cases described below.


### Continuous aperture and sampling statistics

The primary accelerator workspace is the computed transport study; introductory field prerequisites are a disclosure within its reading pane. The segment selector is keyboard accessible and couples the housing, envelope band and field explanation. Hardware geometry changes only when aperture or alignment changes.

Exact-mode aperture checking bounds radial deviation from each chord by `hypot(max|x″|, max|y″|) h²/8`. Hyperbolic absolute majorants bound each acceleration over the interval. A chord whose maximum endpoint radius plus that bound is inside the aperture is safe; ambiguous intervals subdivide chronologically. Unresolved radial bands of 10 nm count conservatively as losses (with a 1 nm longitudinal termination floor). This removes endpoint-only exit-and-reentry misses; it is a bounded numerical classification, not an exact surface intersection. Split-map mode retains endpoint checks as a separate integrator diagnostic. Gaussian momentum tails beyond the paraxial model's regime remain a model limitation.

Transmission includes survivor counts and a 95% Wilson score interval for independent draws from the declared distribution, including zero/full transmission. Sampled target satisfaction is labeled separately from a lower-confidence-bound population target. Intervals per seed do not provide simultaneous coverage over seeds, parameter sweeps or a physical machine. A/B differences use common random draws and export paired discordant counts over the common prefix. The displayed paired range is sensitivity across seeds, not a confidence interval.

Independent analytic regressions check a straight drift crossing, sinusoidal exit-and-reentry, displaced-center equilibrium and hyperbolic loss boundaries with momentum-dependent strength. These supplement the original five Xtrack probes. The expanded record adds four deterministic probes with ±3% momentum errors, a 0.5 mm magnetic offset and a 1.5 mm circular aperture sampled at 32 slices per element. Independent Xtrack survival must match and continuous-model loss positions must fall within the corresponding slice bracket. This qualifies these specific cases, not an ensemble distribution or exact wall timing. Canonical transverse momenta are converted to slopes by division by (1 + delta).

Xtrack CPU reproduction requires matching Python development headers and a C compiler; the pinned madng-tpsa dependency also requires the platform OpenBLAS shared library (for example Debian `libopenblas0-pthread`).
