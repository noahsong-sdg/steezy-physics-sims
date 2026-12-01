# Radial particle weighting: conditional cylinder check

## Result

All 160 native runs completed. All declared global checks pass.
The campaign includes 30 paired refinement groups, four analytic collisionless groups, 40 initial-energy groups, and nine independent-sampling comparisons with unweighted SPARTA.
Each refinement, analytic, and unweighted group checks physical inventory and gas kinetic energy.
Each initial-energy group checks the expected 1.5 kT per initial physical particle.

The final setting starts with 16 computational particles in every cell, including axis cells.
The previous unweighted final setting had an expected initial axis-cell count of 0.178.
The weighted final setting uses 122880 particles; the previous setting used 65536.
This comparison changes both total count and allocation. It does not isolate a speed or accuracy benefit at equal cost.
Observed peak resident memory spans 8994816 to 19152896 bytes.
These are local serial measurements, not a full-density memory estimate.

## Cause and method

Uniform particle weights give a uniform physical density but few particles in small axis-adjacent volumes.
In simple terms, small cells receive few samples.
Increasing all particle counts would also increase sampling far from the axis.
Radial weighting instead assigns smaller physical weights near the axis.
SPARTA clones or deletes particles during cell transitions to maintain the correct expected weighted distribution.
This existing solver feature avoids a new collision implementation or a large uniform count increase.

Raw computational particle count no longer measures physical inventory.
The calculation integrates number density and kinetic-energy density over swept cell volumes.
The audit checks the initial physical inventory against its prescribed value to relative error 1e-12.
It uses independent run keys to include cloning and deletion variation in the global comparison.
It does not assume exact conservation on each weighted trajectory.

## Evidence and reproduction

Use the [declared protocol](../../requirements/studies/S-01-SPARTA-WEIGHTING.md) and [retained evidence](../../../output/graduate-sparta-weighting-20261130/evidence.json).
The evidence contains all checks, input identities, and memory/time ranges.
The native executable identity matches the earlier qualified SPARTA campaigns.
The source trace covers cell weights, initial placement, cloning/deletion, and density normalization.

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_sparta_weighting.py
```

Four malformed campaign controls and four malformed log controls are rejected.
These include missing, duplicate, stale, and nonfinite records.

## Limits and next gate

The checks support the global inventory and energy observables within this conditional model and the declared budgets.
They do not establish local velocity-distribution accuracy, independent clone statistics, or adequate occupancy after removal.
The initial count is not a final count guarantee.
The angular law remains conditional, and the 10 Pa condition remains outside this campaign.

The next sampling gate must measure local particle counts and velocity moments over radius and time.
It must separate independent run sampling from correlated particles produced by cloning.
A full-density campaign also needs independent spatial and temporal resolution checks.
No new physical result is connected to the app by this change.

## Sources

- [SPARTA global weighting](https://sparta.github.io/doc/global.html).
- [SPARTA grid density and energy-density definitions](https://sparta.github.io/doc/compute_grid.html).

## Software checks

The weighted audit passes, including eight malformed-record regression controls.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
The staged whitespace check passes.
