# Detector ray-segment diagnosis

## Result

The [declared replay](../../requirements/studies/S-02-RAY-SEGMENTS.md) finishes with native exit code zero.
All 300 active cumulative detector tally arrays equal the retained candidate arrays exactly.
The independent audit passes.
No physical acceptance or app result changes.

Five active segments from five rays cross cell 308 in batch 385, native group 0.
Their angular-flux losses are:

| Ray | Angular-flux loss | Share of signed total |
| --- | --- | --- |
| 1366 | 5.5453125e-07 | 39.740% |
| 3255 | 5.118672e-07 | 36.682% |
| 4442 | 2.9665682e-07 | 21.260% |
| 3871 | 3.2353295e-08 | 2.319% |
| 2743 | -5.0892888e-12 | -0.000% |

These shares describe one iteration. They are not uncertainty estimates or independent sample counts.
The two largest rays supply 76.422% of the net transport contribution.
Four rays give positive contributions. One gives a small negative contribution.

The four positive rays enter with angular flux between 2.05965e-5 and 1.65835e-4.
Their detector flat sources are between 5.07529e-10 and 2.02178e-9.
Thus the large incoming flux exists before detector attenuation.
This narrows the next trace to the upstream paths of rays 1366, 3255, 3871, and 4442.
It does not establish whether upstream source development or rare geometric paths control the result.
It does not establish a native solver defect.

## Arithmetic and provenance

The audit widens each printed float32 observation before checking native arithmetic.
It checks optical distance and angular-flux loss with explicit float32 rounding.
The normalized sum of segment losses is 2.284378866886983e-13.
The retained source-addition trace gives 2.284378866886982e-13.
The normalized segment length and retained iteration-volume sum both equal 2.963683481777967e-07.
These comparisons retain the existing relative tolerance of 1e-12.

The native parent-region field is -1 for these unsubdivided handles.
It does not identify the two detector regions.
The audit compares their aggregate contribution and uses ray identity and position for the segment records.
The record contains two direction components. It does not claim a complete ray trajectory.

The launcher preserves XML, random sampling, and arithmetic.
It records the diagnostic binary, library, patch, and input hashes.
Both native source files are restored after building. The installed executable is unchanged.
Raw logs, source copy, binaries, and HDF5 files remain local.

## Evidence and checks

- [Launcher](../../../output/graduate-steel-ray-segments-20261130/run.py) and [campaign](../../../output/graduate-steel-ray-segments-20261130/campaign.json).
- [Ray patch](../../../output/graduate-steel-ray-segments-20261130/ray-instrumentation.patch).
- [Independent audit](../../../output/graduate-steel-ray-segments-20261130/audit-evidence.py) and [result](../../../output/graduate-steel-ray-segments-20261130/evidence-audit.json).

The audit checks all reference and replay statepoint hashes, exact arrays, XML identities, and candidate-library identity.
Four native-message decoder tests pass.
Both study scripts pass `python -m py_compile`.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
`git diff --check` passes for the working tree.
The staged check reports one blank context line in the retained native patch.
The patch remains byte-identical to its recorded input hash.
