# Response-shaped deep-steel importance test

## Question and decision

The retained all-energy importance target differs from the foil reaction responses.
A user-defined adjoint source can represent response energy shapes without changing the continuous-energy benchmark.
The [declared test](../../requirements/studies/S-02-RESPONSE-IMPORTANCE.md) evaluates an equal-weight response-shaped surrogate.
It does not test full response-normalized FW-CADIS.

Both continuous-energy runs complete, but zero of nineteen detector pairs pass the unchanged precision criteria.
Do not replace the current preparation method with this surrogate.
Do not admit these results to the app.

| Importance preparation | Positive responses, seed 2701 | Positive responses, seed 2801 | Precision pairs passed |
| --- | ---: | ---: | ---: |
| Retained all-energy flux | 10/19 | 9/19 | 0/19 |
| Equal-weight response shape | 6/19 | 4/19 | 0/19 |

These counts do not estimate a general performance difference from only two runs.
They provide no support for adopting the new surrogate.

## Source construction and implementation

The retained CE XML contains four linear-linear IRDFF energy-function filters.
The new helper integrates each response exactly within each CASMO-70 group under that interpolation rule.
It divides the integral by group width, then normalizes each foil vector to unit sum.
The combined source uses equal foil weights and the same source density in each of five deep detector cells.
Zero response applies outside each supplied energy range.
This is a declared heuristic; no forward reaction-rate denominator is used.

The native solver supports user-defined cell-local adjoint sources with discrete group energies.
This path avoids a native solver patch.
It also skips the forward importance solve, so it cannot construct response normalization automatically.
Source shapes, group edges, input identities, and cell identities remain in the [pilot record](../../../output/graduate-steel-response-importance-r3-20261130/pilot.json).
The helper is separate from the default preparation path.

The first pilot retained FW-CADIS target IDs, which conflict with user-defined adjoint sources.
In simple terms, the input selected two mutually exclusive source construction methods.
The correction clears target IDs with the supported `None` API value.
An empty list is rejected by the Python API; that failed preparation remains recorded separately.
A regression test checks the cleared targets and detector constraints.
This fix preserves the mesh and physical inputs rather than changing native validation.

The first CE launch omitted the cross-section environment variable and stopped before transport.
The second launch supplies the existing library path in a separate run directory.
All failed attempts remain retained.

## Numerical evidence

The accepted importance pilot uses 5000 rays, 20 batches, 10 inactive batches, and seed 2601.
It completes in 9.810 seconds and produces 188827 positive window bins out of 189000.
This coverage is a preparation check, not a detector precision check.

Both CE runs use 100000 histories and the existing split controls.
Their wall times are 3.372 and 2.444 seconds.
Their peak resident memory is 332.0 and 336.3 MB, in decimal units.
These are individual observations, not timing distributions.

The [evidence audit](../../../output/graduate-steel-response-importance-r3-20261130/evidence-audit.json) checks input hashes, source serialization, detector domains, and unchanged CE physics.
It also checks native exit codes and recomputes the retained precision decisions.
The [precision report](../../../output/graduate-steel-response-importance-r3-20261130/precision.json) preserves every detector result.
Large HDF5 and native log files remain local with recorded hashes.
The audit requires these local files.

Six focused regression tests pass.
They cover analytic response integrals, redundant knots, malformed inputs, inherited target removal, and detector constraints.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
No app code changes, and these checks do not establish browser behavior.

## Next physical and numerical questions

Response shape alone does not resolve detector sampling under this test.
This result does not reject a correctly response-normalized importance method.
A further comparison must obtain energy-resolved forward response estimates with their own resolution checks.
It must normalize each detector/foil source by its forward response and check the resulting adjoint solution.
Group collapse, within-cell source variation, and random-ray convergence remain separate uncertainties.
The physical shielding discrepancy and S-02.05 remain open.
