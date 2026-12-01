# Graduate SiC transport study

## Problem and cause

The materials path explained supplied records but did not require an independent transport argument. Its runner also fixed the integration step. Readers could inspect answers without designing a discriminating calculation.

The teaching layer did not connect microscopic dynamics, continuum assumptions, statistical error, and engineering applicability in one study. In simple terms, the path showed calculations without requiring the learner to defend them.

## Fix and choice

The materials chapter now connects lattice vibrations, scattering, conservation, diffusion, and the periodic two-path estimator. Clickable equations explain potential curvature, phonon transport, conservation, the Green–Kubo relation, and correlated-sample error. The Green–Kubo panel identifies linear-response theory as an input; it does not claim a microscopic proof.

A controlled-comparison table connects each numerical change to a question and fixed conditions. The assessment requires a prediction, executable analysis, a technical report, and independent reproduction. It allows a conclusion that no property range is qualified.

The block calculator uses stated teaching observations. It does not calculate uncertainty for the selected MD record. The separate Python analysis refits reservoir slopes and both profile gradients in matched blocks from raw outputs. It retains source hashes, intervals, and all estimator results. It does not change existing screens or exports.

The runner accepts a positive finite timestep. Its default remains 0.075 fs. Metadata and generated LAMMPS input use the same value. The recipe explains matched physical durations and step-based output intervals.

This uses the existing runner, estimator, recorded plots, and equation dialog. A second solver would add an untested scientific implementation. The change stays within reference heat transport; it does not imply graduate depth for the reactor or accelerator.

## Evidence and interpretation

The new analysis ran on retained transport-l12-long-seed829173 raw data. This is a 120 ps record. Block durations of 7.5, 15, and 30 ps gave mean block conductivities of 6.071, 4.333, and 3.924 W/(m K). Conditional standard errors were 0.991, 0.543, and 0.482 W/(m K). These estimates depend on block duration. A mean of block ratios can differ from the full-record estimator. These results do not establish a stable sampling-error plateau.

Files output/antares/graduate-blocks-10.json, graduate-blocks-20.json, and graduate-blocks-40.json retain the results and source hashes. No new production-scale transport campaign was performed.

A 128-atom smoke run completed four 10000-step stages with a 0.0375 fs timestep. Metadata and generated input agree. This checks runner execution, not numerical convergence or physical accuracy.

## Review boundaries

No recorded dataset, existing screen threshold, or persisted learner data changes. No migration applies. The textarea uses numeric parsing and textContent, not HTML insertion. Invalid or incomplete block records fail explicitly. The output writer refuses to overwrite a file.

Block results remain conditional on stationarity and block independence. Independent seeds, longer records, finite-size effects, and experimental agreement remain distinct. No automatic graduate-competence or bulk-property claim applies.

## Verification

- Five focused TypeScript tests passed: block arithmetic, input boundaries, chapter equations, and calculator interaction.
- Nine Python tests passed: matched block estimation, record boundaries, reservoir geometry, existing transport analysis, and CLI rejection.
- Main, contracts, infrastructure, boundaries, and tests typechecks passed.
- Lint, build, site, asset, and glTF checks passed.
- Initial workspace browser suite: 15 passed, one dataset-loading timeout. A separate load completed without a JavaScript error.
- Final targeted desktop and phone browser checks: four passed, including the unchanged check that timed out.
- Final build, main typecheck, lint, and site/assets/glTF checks passed after the last theory edits.
- This local implementation has not been deployed. Independent learning assessment and physical validation remain open.

The system Python lacked NumPy. Python checks used the existing scientific/antares/.venv runtime from the main checkout. The writing review used the project standard and preserved technical terms. This is not a certification of STE compliance.
