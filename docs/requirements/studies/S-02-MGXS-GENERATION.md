# S-02: Retained slab-generation data coverage

## Question

Do unsampled outgoing air collisions explain empty scattering rows in this generation path?
Can an equal-group generation source remove these empty rows at the same history budget?
The old generation statepoints were temporary and are not available for checking this hypothesis directly.
Do not claim an exact replay of those unavailable tallies.

## Controlled cases

Use the original seven continuous-energy materials, CASMO-70 groups, and native stochastic slab geometry builder.
Use the official consistent neutron-production scattering and multiplicity tallies, without transport correction.
Use 2000 histories per batch, 30 batches, inactive setting 10, seed 1, and one thread in each case.
Fixed-source transport determines the actual active realization count; record it from the native statepoint.
Keep the same cross-section index and installed executable.
Run cases sequentially and limit each native execution to 180 seconds.

The control uses the original grouped importance-source spectrum at strength 0.99 and the default equal-group component at strength 0.01.
The alternate gives both components the equal-group midpoint energy distribution.
The generation source is a numerical cross-section preparation source, not a changed beam or benchmark source.
Keep the slab, material compositions, tallies, temperature settings, and history budget unchanged.
Retain generation XML, raw statepoints, native logs, library, source identities, and data identities.
Do not alter the original library.

## Checks and limits

Require native completion and inspect the outgoing scattering tallies for every failed incoming group.
Check the existing 1e-8 relative removal-bookkeeping limit for all seven material datasets.
Retain failures without filling missing rows or relaxing that limit.
Compare material scattering coverage and raw collision tallies between cases.
A balanced alternate library only passes this bookkeeping screen.
It does not establish cross-section precision, appropriate spectral weighting, spatial self-shielding, group convergence, or physical agreement.
Keep normalized-source CE work and app admission closed until their separate requirements pass.
