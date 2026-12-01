# Upstream ray source diagnosis

## Result

The [declared replay](../../requirements/studies/S-02-UPSTREAM-RAYS.md) exits zero.
All 300 active cumulative detector tally arrays equal the retained candidate arrays exactly.
The independent audit passes for 1770 segments across four rays.
Each retained detector segment matches its incoming flux, local source, distance, position, and angular-flux loss exactly.
No transport acceptance or app result changes.

## Where the rays gain flux

Limit the upstream comparison to segments before each matched detector entry.
Start at the last observed zero incoming flux before that entry, where one exists.
This avoids attributing later ray-path events to an earlier detector score.
A zero incoming flux alone does not identify the boundary event that caused it.

| Ray | Largest upstream flux increase | Flat source there | Native cell index |
| --- | --- | --- | --- |
| 1366 | 2.17577e-4 | 6.17403e-4 | 282 |
| 3255 | 1.24226e-4 | 3.13573e-4 | 282 |
| 3871 | 3.24565e-5 | 5.45325e-5 | 305 |
| 4442 | 2.76128e-5 | 5.45325e-5 | 305 |

These are native internal indices, not public geometry IDs.
The selected increases occur near the detector, at approximately y=63–75 cm.
The observed external source and external-source-present flag are zero at each listed segment.
The large local flat sources therefore exist without direct external source at these locations.
The attenuation step transfers their source contribution into ray angular flux.
This establishes an upstream iterative-source contribution to the detector spike.
It does not establish how those regional sources became large.
It does not establish a solver defect or physical convergence.

The next diagnosis should inspect the source update and prior flux in these upstream regions.
Keep group ordering, scattering production, mesh mapping, and source normalization explicit.
Do not treat additional inactive iterations as proof of adequate sampling.

## Analysis recovery

The first launcher stops before building because a patch marker occurs twice.
The corrected launcher selects the flat-source function explicitly.
A second build stops because the cell accessor needs a function call.
The third build passes. Both native source files are restored after each attempt.
The installed executable is unchanged.

The first audit fails while decoding a message that ends exactly at the 80-character console boundary.
The study decoder uses explicit record tags and validates complete field counts.
Short final fragments terminate records; full-width final fragments can precede a new tagged record.
Three regression tests cover this boundary, truncated records, and unrelated native output.
The full audit then passes without another native run.

The audit checks float32 optical distance and angular-flux-loss arithmetic.
It records incoming and computed outgoing flux, source terms, position, and all three direction components.
It does not yet check full path continuity across boundary events.
The largest-increase lists are descriptive and do not establish an uncertainty distribution.

## Evidence and checks

- [Launcher](../../../output/graduate-steel-upstream-rays-20261130/run.py) and [campaign](../../../output/graduate-steel-upstream-rays-20261130/campaign.json).
- [Ray patch](../../../output/graduate-steel-upstream-rays-20261130/ray-instrumentation.patch).
- [Independent audit](../../../output/graduate-steel-upstream-rays-20261130/audit-evidence.py) and [result](../../../output/graduate-steel-upstream-rays-20261130/evidence-audit.json).
- [Decoder](../../../output/graduate-steel-upstream-rays-20261130/messages.py) and [regression tests](../../../output/graduate-steel-upstream-rays-20261130/test_messages.py).

All reference and replay statepoint hashes, XML identities, and the candidate-library identity pass their checks.
The complete segment table remains local in segments.json with its hash in the audit record.
Raw logs, native binaries, source copy, and HDF5 files remain local.

Three study decoder tests and four native-message decoder tests pass.
The study Python files pass `python -m py_compile`.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
The native patch retains blank context lines required by its recorded hash.
