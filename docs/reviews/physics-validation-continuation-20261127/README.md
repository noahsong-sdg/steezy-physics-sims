# Offline validation continuation

App integration remains blocked. No app data changed in this continuation.

## Synthetic clamp

The new campaign separates depth refinement from load refinement. Both use
96 radial cells, finite radial and axial springs of 1e13 Pa/m, and a 4 mm
smooth support edge. The material and geometry are synthetic.

Relative to the existing 96 x 64, 16-step result:

| Refinement | Peak stress change | Peak plastic strain change | Dissipation change |
| --- | ---: | ---: | ---: |
| 96 depth cells, 16 steps | +0.0442% | +0.4540% | +0.000370% |
| 64 depth cells, 32 steps | +0.0217% | +0.2233% | -0.00369% |

Final free-force residuals are 4.73e-13 and 2.05e-10. These checks support
numerical stability of this explicit synthetic mount. They do not establish
real support geometry, copper/steel failure limits, fracture, fatigue or life.
The existing ideal fixed-edge peak remains unqualified.

Evidence: `output/physics-validation-continuation/clamp/results.json`.
The driver records code hashes and all material and support parameters.

## Detector importance pilot

Problem: the previous hand-shaped windows leave deep threshold responses
unstable. A deeper exponential profile also produced excessive secondary
particle banks. More histories with that profile are not an adequate fix.

Technical cause: the profile has no detector-specific adjoint information.
In simple terms, it spends effort in places that do not help the detectors.
This pilot tests OpenMC FW-CADIS for the last five group-1 detector cells.
It targets multigroup flux, not the IRDFF reaction responses.

The native random-ray solver requires isotropic, discrete-energy sources.
The pilot therefore uses a separate importance surrogate: each original
source keeps its strength and position, becomes isotropic, and has its linear
energy spectrum integrated exactly into CASMO-70 groups. The original
continuous-energy benchmark source is unchanged. This is preferable to
changing the benchmark physics to satisfy the importance solver.

Trials 1-3 record setup failures. Trial 4 exits successfully but all 189,000
window bins are disabled. The log reports high source-region miss rates.
This is not a usable importance result. Trial 5 raises rays per batch from
1,000 to 100,000. A new coverage check reports an all-disabled result as
unusable even when OpenMC exits successfully. Positive bins alone will not
establish coverage or benchmark convergence.

Trial 5 completed and produced 18,480 positive bins out of 189,000.
The subsequent 100,000-history CE pilot used the original source and tallies.
At batch 4 its secondary bank exceeded 1.7 million tracks, with RSS above
1.5 GB. The owned process was stopped after its working directory was
verified. `fng-cadis-ce-1901/termination.json` records the stop. There is no
completed estimate. Large weight changes between regions remain a candidate
cause, not a verified diagnosis. Do not reuse this map for production runs.
The next sampling check must examine window transitions and bound splitting
cost, then use independent CE seeds before assessing detector convergence.

Regression tests cover preservation of the original directional source,
exact linear-spectrum group integration, and rejection of disabled/nonfinite
windows. Snapshots preserve earlier pilot code hashes after corrections.

## Open physical gates

The earlier OKTAVIAN residual and tungsten absolute-production inconsistency
remain open. This continuation does not change their nuclear data or fit
their normalization. The conditional activation omission bound is not a
bound on all omitted decay heat. Both backing cases remain offline.

Before integration: obtain usable detector importance and independent-seed
continuous-energy precision checks; resolve or bound activation production
and heat omissions; qualify actual support/material failure assumptions;
retain the thermal space/time convergence checks.

## Checks

All commands ran from `/Users/noahs/Developer/mass-spinner`. Python denotes
`/Users/noahs/Developer/salamander-env/envs/moose/bin/python`.

- `python -m unittest discover -s scientific/reactor-engineering -p 'test_*.py'`: 48 passed.
- `python -m unittest discover -s scripts/salamander -p 'test_*.py'`: 71 passed.
- `npm run typecheck`: passed.
- `npm run build`: passed; existing chunk-size advisory remains.
- `git diff --check`: passed.
- Clamp result code hashes: verified against the current files.

Review: no app execution path or persisted app data changed. Prior pilot code
snapshots preserve failed-trial provenance. Scientific qualification and
sampling-efficiency gaps remain; no security changes were made.
