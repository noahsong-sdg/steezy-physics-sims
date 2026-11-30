# Restart-size diagnostic

Declared during the unchanged 244-input replay, before this diagnostic runs.

The 32-cell calls at depth 1000 and 100000, inverse temperature 1, and collision scale 0.001 reach the linear iteration limit. Use their retained 64-angle, 128-frequency inputs. Test the hypothesis that a restart size of 32 discards directions needed by these 64-variable systems.

Copy the frozen candidate into a separate diagnostic directory. Change only the restart argument from 32 to 64. Keep the 256-iteration limit and 1e-10 relative residual tolerance. Keep all nonlinear and output acceptance criteria unchanged. Compile with `--cfg newton_gmres`. Do not modify the running candidate or its archive.

Compare both diagnostic outputs with their original spatial references using the existing population, power, and balance criteria. Retain source hashes, the exact replacement, inputs, outputs, timing, and failures. A pass would support this explanation for these two calls only. It would not establish the best restart size or qualify the larger-grid solver.

## Result

Both selected cases pass all original balance and comparison criteria. The maximum population difference is 4.434230760352875e-13. The maximum relative power difference is 4.221067939624845e-13. Both nonlinear solves require five Newton iterations.

The diagnostic changes only the restart size. Keeping the complete 64-variable basis permits convergence in these two cases. This supports loss of useful basis directions at restart as a cause of the original failures. It does not prove that every original failure has the same cause.

All six raw input/output/timing hashes, eleven candidate/change-record hashes, and executable identity were verified. Every source file matches the original candidate, except the single declared argument replacement. See [the summary](gmres-restart-diagnostic-summary.json). The original replay continues unchanged. No broader performance or physical claim is made. Concurrent local work prevents an isolated-machine timing interpretation.

## Declared larger-state diagnostic

Before further execution, extend the diagnostic to four retained fine inputs. Use depths 1000 and 100000, inverse temperature 1, collision scale 0.001, and 64 and 128 cells. Keep 64 angular nodes and 128 frequency nodes. Use the same frozen restart-64 executable and all original comparison criteria. This tests whether the two small-grid passes extend to these larger states. Preserve failures. It does not replace the full replay.

### Larger-state result

One of four larger-state cases passes: depth 1000 at 64 cells. The other three reach the unchanged linear iteration limit. Increasing restart size alone does not qualify this candidate. See [the larger-state summary](gmres-restart-larger-summary.json).

All thirteen raw artifact hashes pass verification. The archived runner, executable, and baseline summary identities match. The runner verifies the baseline raw manifest before execution. The raw directory is `/Users/noahs/Developer/plasma-private-data/three-level-gmres-restart64-larger-20261130`.

A next test should assess preconditioning. A preconditioner approximates the linear operator to help iteration converge. It must not replace the full residual or weaken the final acceptance checks. This remains proposed work, not an implemented result.
