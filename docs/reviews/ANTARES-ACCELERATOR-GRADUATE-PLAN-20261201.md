# Graduate accelerator study: scope and acceptance

## Current content

The deployed accelerator lesson has three normalized relations: electric energy gain, transverse magnetic force, and collision survival.
`src/antares-accelerator.ts` supplies the scalar responses. `src/antares-accelerator-ui.ts` draws the plots.
`src/antares-accelerator-scene.ts` builds illustrative hardware. Neither the 3D beam axis nor the SVG bend is a tracked trajectory.
The model excludes relativistic motion, radiofrequency timing, collective forces, and dimensional vacuum predictions.
This is introductory content. Additional derivations alone would not make it a graduate simulation study.

## Recommended first investigation

Retain the broad introduction. Add one deep study: transport a specified charged beam through a generic focusing channel with a finite aperture.
Ask how focusing strength, momentum spread, alignment error, and aperture affect transmitted current and beam quality.
Do not assign company-specific beam species, energy, geometry, or purpose without a public source.
The learning objective is an independently reproducible engineering decision, not a more detailed decorative beamline.

## Theory, computation, and figures

| Stage | Required depth | Interactive evidence |
| --- | --- | --- |
| Particle motion | Derive Lorentz dynamics, relativistic momentum, magnetic rigidity, and the paraxial approximation. State coordinates and units. | Calculated reference orbit, energy and curvature; equation derivations. |
| Beam ensembles | Define covariance, root-mean-square emittance, Twiss parameters, and normalized versus geometric emittance. | Phase-space ellipse, particle distribution, and beam envelope along the same lattice. |
| Linear optics | Derive drift and quadrupole maps and the envelope relation. Explain focusing in one plane and defocusing in the other. | Adjustable focusing/defocusing cell; matched and mismatched injection. |
| Engineering errors | Add momentum spread, apertures, and alignment errors. Distinguish beam loss, centroid motion, and emittance change. | Loss locations on 3D hardware, envelope/aperture plot, transmitted fraction. |
| Collective effects | Establish a dimensionless space-charge criterion. Compare independent-particle and self-field calculations only when justified. | Beam-current scan with declared model limits and computational convergence. |
| Decision report | Compare two candidate settings against a declared transmission and aperture-margin target. | Exported lattice, initial distribution, results, tolerances, and sensitivity report. |

Use actual lattice coordinates to connect text, hardware highlights, trajectories, and plots.
Keep the existing dark-metal rendering style. Clearly distinguish mechanical geometry from particle data and exaggerated drawing scales.
The browser can run a small matrix-based ensemble model. Run larger reference calculations offline and publish immutable records.
Each record needs input units, code version, seed, solver settings, checksums, and validity limits.

## Methods and tools

Start from a source-controlled lattice and particle distribution, not a screenshot or an already reduced curve.
Use dimensional Lorentz equations and analytical drift/quadrupole maps as the first independent references.
Use Python/NumPy for analysis and TypeScript for the browser implementation.
Cross-check the noncollective lattice with [Xsuite tracking](https://xsuite.readthedocs.io/en/doc-theme/track.html).
If space charge is necessary, use [ImpactX](https://impactx.readthedocs.io/en/latest/) for an independent calculation.
Its reference-trajectory formulation and self-field models must match the intended comparison.
Do not start with a full electromagnetic particle-in-cell solver when linear transport answers the first question.

The [CERN Accelerator School proceedings](https://cds.cern.ch/record/2941357/files/2107.02614.pdf) provide a theory reference.
Introductory linear optics is a foundation, not the graduate acceptance criterion.
The graduate work is the derivation, controlled approximation, numerical study, uncertainty analysis, and defended decision.

## Acceptance gates

Declare numerical tolerances before comparing results.

1. Recover analytical drift and quadrupole solutions. Check map composition and symplecticity in declared canonical coordinates.
2. Preserve the appropriate phase-space invariant in uncoupled, lossless linear transport. Compare normalized emittance correctly during acceleration.
3. Show convergence with integration step, ensemble size, and, if used, space-charge mesh. Report error against each declared tolerance.
4. Compare orbit, covariance, envelope, and transmission against an independently configured reference solver.
5. Scan distribution seeds, energy spread, and alignment errors. Separate Monte Carlo error from model and input uncertainty.
6. Use an external measured dataset before claiming physical validation. Solver agreement alone is numerical verification.
7. Have another person reproduce a report from raw inputs and explain the selected setting's limits.
8. Test model/text/plot synchronization, equation derivations, keyboard use, and phone reading order.

RF phase stability, bunching, realistic vacuum/charge exchange, target heating, and radiation transport require separate investigations.
Add each only when the learning question needs it. They are outside the first graduate transport release.

## Reviewable delivery sequence

1. Theory chapters, dimensional input contract, and analytic test cases.
2. Browser transport model, synchronized 3D/plots, and independent solver records.
3. Error scans, engineering comparison, reproducibility bundle, and learner review.
4. Optional space-charge extension after the independent-particle baseline passes.

The bounded linear beam-transport study is now implemented. See [the implementation and verification protocol](../ANTARES-BEAM-TRANSPORT.md) for its numerical evidence and remaining gates. This study does not establish Antares's accelerator requirements.
