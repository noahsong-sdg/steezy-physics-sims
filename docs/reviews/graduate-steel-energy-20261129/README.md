# Full-energy detector-flux importance

Date: 29 November 2026, Pacific time.

## Problem and change

The previous importance target selected neutron flux from 1 to 20 MeV.
The validation tallies use energy-dependent IRDFF foil reaction responses.
The installed random-ray solver rejects the energy-function filter used by those tallies.
Its local FW-CADIS source uses inverse forward group flux, restricted to target tally regions and groups.
Thus, a foil response filter cannot replace the flux target directly.

In simple terms, the sampling model does not give each neutron energy the same importance as the foil measurement.
This mismatch does not prove the cause of the failed precision test.
The full-energy pilot tests one part of that mismatch: the lower energy cutoff.

The preparation function now accepts `energy_min_ev`. Its default remains 1 MeV.
It rejects nonfinite, negative, boolean, and out-of-range values before loading or creating a model.
The full-energy pilot sets the lower bound to zero and keeps the upper bound at 20 MeV.
It preserves the physical source, materials, geometry, integration domain, mesh dimensions, and five detector cells.
This is a small controlled test. Reaction-response weighting requires a separate method and validation.

## Evidence

The pilot uses 5,000 rays per batch, 20 batches, 10 inactive batches, and seed 2601.
The native run completed successfully within its declared 120-second limit.
Forward and adjoint source-region miss rates are 0.1879% and 0.2079%.
Both pass the declared screen below 1%.
Wall time is 24.395 seconds. Peak resident memory is 367.9 MB in decimal units.

Positive weight-window bounds cover 188,863 of 189,000 bins across all 70 energy groups.
The earlier fast-only pilot has 13,500 positive bins.
Positive bounds do not establish useful detector precision or physical accuracy.

The audit checks input hashes, native binary identity, unchanged geometry/materials, and unchanged source terms.
It also checks the integration domain, native exit result, log hash, and window-file hash.
No continuous-energy detector result comes from this pilot.

- [Pilot record](../../../output/graduate-steel-full-energy-20261129/pilot.json).
- [Domain and energy-coverage audit](../../../output/graduate-steel-full-energy-20261129/domain-audit.json).
- [Audit script](../../../output/graduate-steel-full-energy-20261129/audit-evidence.py).
- [Successful launch record](../../../output/graduate-steel-full-energy-20261129-launch-r2.json).
- [Retained failed launch](../../../output/graduate-steel-full-energy-20261129-launch.json).

The first launch used incorrect path arguments and stopped before transport.
The corrected launch used the declared retained multigroup model.
No failed result was overwritten.

## Source review

The native source revision is `a533fcd7f39f9f20bd769a37723c20c009bde079`.
`src/random_ray/random_ray_simulation.cpp` validates supported filters.
`src/random_ray/flat_source_domain.cpp`, function `set_fw_adjoint_sources`, constructs the local inverse-flux source.
The reviewed source belongs to the local SALAMANDER OpenMC checkout.
The audit records the executable hash separately.

## Checks and remaining work

Three `test_steel_fast_importance.py` tests passed, including default behavior and invalid-input checks.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
The build retains its bundle-size warning. Site checks do not test browser behavior.

Next, compare continuous-energy detector responses under the declared follow-up protocol.
Keep the 10% per-run precision and independent-seed criteria unchanged.
Do not combine repeated seeds across importance settings as independent evidence.
S-02.05 and app integration remain open.

## Continuous-energy follow-up

Both declared 100,000-history runs completed successfully with split-counter limit 12.
Seeds 2701 and 2801 sampled 10 and 9 positive deep responses, respectively, out of 19.
Neither run pair passed any of the nineteen detector precision checks.
The earlier fast-only cases sampled 7 and 10 positive responses at these seeds.
These counts do not establish a reliable improvement.

The native wall times are 4.459 and 3.697 seconds.
Peak resident memory is 332.3 and 335.5 MB, using decimal units.
The evidence audit checks unchanged source terms, geometry, materials, and tallies against the earlier fast-only cases.
It also verifies input hashes, statepoint seeds/counts, native exit records, and recomputed precision decisions.

- [Transport campaign](../../../output/graduate-steel-full-energy-ce-20261129/campaign.json).
- [Per-detector precision](../../../output/graduate-steel-full-energy-ce-20261129/precision.json).
- [Transport evidence audit](../../../output/graduate-steel-full-energy-ce-20261129/evidence-audit.json).
- [Transport audit script](../../../output/graduate-steel-full-energy-ce-20261129/audit-evidence.py).

The cutoff change does not resolve sampling at the declared history count.
Retain the default fast-only preparation setting until a comparison supports a change.
Do not interpret these noisy detector estimates as a physical benchmark discrepancy.
Before another campaign, assess the adjoint source construction, detector source-region sampling, and response-weighted source alternatives.
A larger history budget alone does not diagnose those mechanisms.
S-02.05 remains open. App integration remains closed.

The follow-up evidence audit passed.
Positive deep responses have relative MCSE from 68.9% to 100%, compared with the required maximum of 10%.
After the report update, both typechecks, the build, and the site asset check passed again.
`git diff --check` passed. No application code changed during the transport follow-up.
