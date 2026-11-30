# Coupled direct-sweep comparison protocol

Declared before candidate solves, 30 November 2026.

Keep the active spatial campaign sources and executable unchanged. Build a
separate archived candidate from the current sources, replacing only the
matrix/source contraction in the three-level evaluator with the checked direct
field and boundary flux. Retain the same initializers, Newton settings, input
domain, physical equations, and diagnostics. No larger mesh is introduced here.

Repeat all 108 retained eight-cell inputs, including their exact initial vectors.
Each candidate solve must independently pass the existing residual,
normalization, bound-distance, and energy criteria. Require maximum absolute
cell-population disagreement <=1e-6 and relative escaped-power disagreement
<=1e-5 against each retained result. Compare physical populations, not log
coordinates. Keep every attempted result, failure, source identity, and command.
Do not substitute optimizer success for physical qualification.

After the spatial campaign is terminal and its identities verified, repeat all
its 16/32-cell and final-grid quadrature inputs under the same criteria. Retain
the original convergence failures; algorithm agreement cannot remove them.
Only then consider replacing the production scientific evaluator.

Record elapsed time and peak RSS for each candidate call. Historical baseline
timings are descriptive only. For a speed claim, perform seven alternating paired
repetitions of both executables on the same retained inputs for tau 1 and 100000,
theta 1, q 0.001, at 32 cells. Compare median times and process peak RSS, disclose
concurrent work, and preserve samples. A speedup does not relax accuracy limits.
Physical validation and app admission remain open.
