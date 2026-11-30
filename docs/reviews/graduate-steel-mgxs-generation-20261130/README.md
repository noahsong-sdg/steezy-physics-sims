# Scattering generation: cause and balanced candidate

## Question and retained control

The [data-balance review](../graduate-steel-mgxs-balance-20261130/README.md) identifies 24 incomplete air scattering rows.
This study retains the generation tallies to distinguish missing collision samples from an export-index error.
Use the [slab protocol](../../requirements/studies/S-02-MGXS-GENERATION.md) and the [isolated-air protocol](../../requirements/studies/S-02-AIR-ISOLATED.md).

The beam-weighted slab control reproduces every dataset and attribute of the original multigroup library exactly.
Its track-length scattering estimates are positive in all air groups.
Its sampled outgoing scattering scores are zero in the same 24 groups that fail library bookkeeping.
The audit checks group reversal explicitly between ascending tally energies and descending library indices.

The consistent scattering export uses the sampled outgoing distribution to distribute a track-length scattering estimate.
A group with no sampled outgoing collisions has no measured outgoing distribution for that export.
This establishes the missing-sample mechanism for the reproduced empty rows.
It does not establish the cause of the earlier detector-response drift.

## Controlled generation results

All runs use seed 1, 2000 histories per batch, 30 batches, and one thread.
Each fixed-source statepoint records 30 realizations, despite its inactive setting of 10.
Do not interpret that inactive setting as discarded fixed-source histories.

| Generation case | Empty air rows | Bookkeeping pass | Native elapsed time |
| --- | --- | --- | --- |
| Beam-weighted stochastic slab | 24 | no | 5.233 s |
| Equal-group stochastic slab | 24 | no | 3.550 s |
| Equal-group isolated air | 0 | yes | 1.120 s |

The alternate slab moves the missing rows to different groups; it does not resolve coverage.
The official source builder represents the control through 37 components and the alternate through two components.
Both have total strength one and share the unchanged 0.01 equal-group component.
The remaining strength is 0.99 in each case.
The audit verifies identical spatial distributions, isotropic directions, slab geometry, material XML, tallies, and non-source settings.
The source-energy override changes the generation mixture and its component count; it does not change the benchmark beam.
The elapsed times are observations, not controlled performance claims.

## Candidate and limits

The isolated-air calculation uses the native infinite-medium reference geometry.
It removes competition from the dense slabs while collecting outgoing air collisions.
Its maximum relative removal-balance residual is below 9.35e-16.

Export a candidate containing the entire newly calculated air dataset and the six original material datasets.
The independent audit checks all retained dataset values and attributes exactly.
It also checks the group boundaries and the new air dataset exactly.
All seven candidate materials pass the existing 1e-8 bookkeeping limit.
The original library remains unchanged.

This is a candidate input for further studies.
The generation spectrum and material environment differ for air.
No claim of appropriate spectral weighting, self-shielding accuracy, cross-section precision, or physical benchmark agreement follows from bookkeeping alone.
Do not replace the default library or connect these results to the app.
Source, ray, group, mesh, adjoint, and continuous-energy requirements remain open.

## Analysis recovery and reproduction

The first native control finishes successfully, but its launcher fails during post-processing.
MGXS extraction requires a linked summary; the initial tally-only read omitted it.
A NumPy integer also prevents the exception-state JSON update.
The initial script, log, and last saved manifest remain retained.
Its manifest says started; the launcher is terminal, and its native exit code is zero.

The recovery links the summary and converts the realization count to a Python integer.
It reuses the completed control statepoint without another transport run.
Reconstructed XML hashes match every original control input before extraction proceeds.
The completed recovery manifest is the authoritative campaign result.

The [clean launcher](../../../output/graduate-steel-mgxs-generation-20261130/run-clean.py) includes those two corrections for a fresh run directory.
It was derived from the retained launcher; the completed study used the recorded recovery path.
Copy the clean launcher, isolated-air launcher, and audit into a new output directory before reproducing the study.
Run the clean launcher, then the isolated-air launcher, then the audit with the recorded scientific Python environment.
Do not rerun a launcher over these retained output directories.
The audit can be rerun without native transport.

## Evidence and checks

- [Completed slab campaign](../../../output/graduate-steel-mgxs-generation-20261130/campaign.recovered.json).
- [Isolated-air result](../../../output/graduate-steel-mgxs-generation-20261130/air-isolated.json).
- [Audit script](../../../output/graduate-steel-mgxs-generation-20261130/audit.py).
- [Audit result and raw air scores](../../../output/graduate-steel-mgxs-generation-20261130/audit.json).

Libraries, native XML, raw statepoints, summaries, and native logs remain local with recorded hashes.
The candidate is `output/graduate-steel-mgxs-generation-20261130/candidate-mgxs.h5`.
No HDF5 binary is added to Git.

The evidence audit passes all source identities, native completion, statepoint settings, raw-score comparisons, and candidate checks.
Eight scattering-balance regression tests pass.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
`git diff --check` passes.
