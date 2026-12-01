# Local-block preconditioner diagnostic

Declared before implementation on 30 November 2026.

The restart-64 diagnostic fails three of four larger-state calls. Test a different hypothesis: local coupling between each cell's two population variables slows the unpreconditioned iteration.

Use right preconditioning with each exact diagonal 2-by-2 Jacobian block. A right preconditioner transforms the trial step; the full directional operator still calculates its effect. Solve `J*P^-1*w=-R`, then recover `x=P^-1*w`. Reject singular or nonfinite inverse blocks.

For this diagnostic only, extract blocks from the full analytic Jacobian. This is not a low-memory implementation. It tests whether deriving the same blocks without the dense matrix is useful. Do not add a fallback or alter the qualified candidate.

Use the four inputs from the larger restart diagnostic. Keep restart size 32, maximum linear iterations 256, relative linear tolerance 1e-10, and all original nonlinear and output checks. Record separate source and executable identities. Retain failures. No full-replay, memory, or physical acceptance follows from these four calls.

## Result

All four selected calls pass the unchanged balance and reference-comparison checks. The larger restart diagnostic passed only one of these four calls. Local-block preconditioning therefore resolves these four tested nonlinear failures. It does not qualify the other retained calls.

The block candidate uses the dense Jacobian only to obtain the preconditioner. It uses the complete directional product in GMRES. Thus, this diagnostic does not demonstrate lower total memory use.

All thirteen raw hashes, the executable identity, and the baseline identity were verified. All four input byte comparisons and all population/power comparisons were independently recomputed. Candidate source identities and compile flags are in [the source record](gmres-block-source.json). The preparation script is archived beside the exact source files. See [the result summary](gmres-block-diagnostic-summary.json).

Next, derive the diagonal blocks with local formal-sweep sensitivities. Compare every block with the full Jacobian before testing a memory-saving solver. Keep the original replay and its failures unchanged.

Checks pass: `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site`. The build retains its existing large-chunk warning. Diff checks pass. These checks do not establish physical acceptance.
