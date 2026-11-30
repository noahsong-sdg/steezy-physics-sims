# Independent finite-region continuum check — 30 November 2026

## Result

All nine physical cases pass the [declared continuum comparison](../../requirements/studies/S-01-OUTLET-CONTINUUM.md).
The largest finest-grid Rust relative difference is 5.5779e-5, against a 0.002 budget.
All observable errors decrease with Rust cell refinement.
The largest independent continuum resolution difference is 3.4803e-9, against a 1e-6 budget.
Species removal balance is below 7.6983e-13 relative.
The largest interface or boundary residual is 2.2205e-16 in normalized model units.

The [evidence file](../../../output/graduate-outlet-continuum-20261130/evidence.json) records each comparison and its source identities.
The original Rust results and original outlet-region evidence remain unchanged.
This adds independent spatial verification for discontinuous prescribed removal.
It does not qualify a physical extraction system.

## Why separate domains are necessary

The removal coefficient jumps at collection-region edges.
A single smooth approximation can blur these edges and alter outlet rates.
The new solver uses separate collocation domains with explicit density and flux continuity.
It retains the exact cylindrical axis through a singular-term matrix.
It does not remove an inner cylinder or smooth the removal coefficient.
This tests a different numerical method without changing the Rust transport code.

## Corrected physical control

The initial test assumed half recovery at zero rotation for equal inner and outer collection volumes.
That assumption was wrong.
The cylindrical diffusion operator contains the radial-volume coordinate x = r squared / R squared.
It is not invariant under reflection about x = 0.5.
Thus, equal collection volumes do not give equal diffusive access to a distributed source.
In simple terms, inner and outer collection regions have different radial transport geometry.

The failed control found recovery 0.3986965 instead of 0.5 at tau = 0.05 s and width = 0.125.
The initial protocol, executed test, and failure log remain beside the evidence.
Trailing whitespace was removed from the captured failure log; its error text is unchanged.
The corrected controls require unchanged species composition and total species balance at zero rotation.
Half recovery remains an exact test for the uniform-removal limit.
No numerical acceptance threshold changed.

Four Python tests pass: zero-rotation composition/balance, uniform-limit agreement, equal-mass composition, and rejection of undeclared settings.
The uniform limit also agrees with the earlier independent continuum solver.

## Limits and next physical work

The source, diffusivity, temperature, rotation, and removal regions remain prescribed.
Wall capture and physical feed/outlet flow remain absent.
Throughput remains normalized to initial inventory per second.
Discharge coupling and physical inventory applicability remain open.
Independent experimental comparison is still required before interpreting these results as device predictions.

## Reproduction

Run `scientific/continuous-extraction/test_outlet_continuum.py` with the scientific Python environment.
Run `scientific/continuous-extraction/audit_outlet_continuum.py` to compare the retained Rust campaign.
The scripts require NumPy and SciPy.
The auditor checks the retained Rust CSV against its original evidence hash before analysis.
It writes a separate continuum evidence file and preserves the original campaign.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes.
The build retains its existing large-chunk warning.
No production app or Rust code changed in this comparison.
