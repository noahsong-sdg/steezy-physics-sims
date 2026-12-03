# Graduate accelerator transport study

The accelerator page retains its broad introduction and adds `#graduate-beam-study`.
The study uses a generic, declared proton channel. It does not specify Antares hardware or beam requirements.

## Execution path

`antares-accelerator-page.ts` mounts the existing workspace, then `beam-study.ts`.
`beam-transport.ts` supplies all calculated coordinates, moments, losses, and comparisons.
`beam-scene.ts` uses those same lattice positions and particle paths. It enlarges transverse coordinates 80 times.
`beam-reading.ts` supplies the chapter and registers four clickable derivations with the existing dialog.
The production build embeds its exact Git revision in the exported study.

## Physics and limits

The channel has five hard-edge segments: 0.25 m drift, 0.15 m QF, 0.50 m drift, 0.15 m QD, 0.25 m drift.
Rigidity uses relativistic proton momentum. Transverse maps use paraxial slopes and fixed particle momentum.
Each particle has an independent Gaussian momentum error. Both magnetic centers can move in x; the aperture remains centered.
The injected population has RMS geometric emittance 1 mm mrad. Twiss beta and alpha set its size and position–angle correlation.
Sampling uses a specified xorshift32 generator and Box–Muller normal draws. Larger counts retain the earlier draws.

The loss boundary is a constant circular aperture, checked at injection and each sampled position.
A particle cannot re-enter after loss. A crossing between samples can be missed; refine sampling before interpreting transmission.
Exact maps have no segment integration error, but aperture sampling and finite ensembles still need convergence checks.
Survivor covariances are population moments with denominator N. Scraping changes their interpretation.
Fewer than two survivors cannot define an emittance or clearance; the interface omits that envelope and labels the summary. These undefined numerical values export as JSON null.

This model excludes fringe fields, nonlinear fields, coupling, acceleration, collisions, RF, and self-fields.
The round-KV perveance estimate at an assumed 1 μA is a screening calculation, not a collective simulation.
Three-sigma projected clearance is not a circular containment guarantee.
The 99% transmission target is a teaching choice, not a company specification.
The field at the aperture does not establish coil current, power, cooling, saturation, or cost.

## Independent numerical reference

`web-assets/beam-reference.json` contains five raw injection and exit states from Xtrack 0.119.4.
The reference uses CPU JIT compilation, expanded drifts, and mat-kick-mat quadrupoles.
It compares zero-spread, zero-offset, lossless transport only. It does not qualify aperture losses or error scans.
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
Run `node --import tsx --test tests/beam-transport.test.ts` for maps, invariants, loss accounting, convergence, and the reference.
The UI also compares a second-order split integrator with exact maps and repeats four fixed seeds for two settings.
The browser caps the workload at 2,048 particles and 64 samples per segment after measured large-ensemble latency.

## Engineering report

Keep setting A, change setting B, and compare both planes, transmission, seed sensitivity, aperture clearance, and aperture field.
Download the report to retain its exact source revision, lattice, SI inputs, raw particles, sampled paths, losses, reference, and written decision.
The report must identify the missing measurement or higher-fidelity calculation before applying the choice to hardware.
The remaining research gates are measured-data comparison, independent reproduction, learner review, and optional collective modeling.

The five recorded Xtrack comparison probes cover lossless, monoenergetic, zero-offset paraxial transport and do not independently qualify aperture-loss predictions.
