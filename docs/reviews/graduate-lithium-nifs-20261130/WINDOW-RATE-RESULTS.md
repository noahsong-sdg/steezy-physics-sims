# Shared-window excitation-rate result

Date: 30 November 2026. Decision: all thirty numerical checks pass; complete-rate admission remains open.

The study follows the [declared protocol](WINDOW-RATE-PROTOCOL.md).
The [summary](window-rate-summary.json) records five channels at six temperatures.
Source-dependent integrals, ratios, and interpolation results remain in the private archive.

The calculation verifies the retained CCC channel identities and exact parsed values.
It verifies the NIFS ground-state acquisition manifest and the original overlap source identities.
Each source uses its own interpolation segments inside the same channel-specific energy window.
The lower endpoint includes the reported excitation threshold and both sources' lower energy limits.
The upper endpoint is the smaller supplied maximum energy.
No source supplies values outside its own support.

For each source and temperature, both interpolation methods pass 64/128-point quadrature comparison.
The primary linear-energy integrals also pass comparison with adaptive integration.
These tests establish numerical integration agreement for the chosen interpolants.
They do not establish cross-section accuracy or a preferred physical source.
The two theories have related provenance.

The missing threshold intervals and high-energy contributions remain excluded and unbounded.
The results therefore cannot replace complete excitation rates in a discharge calculation.
The study does not merge sources, change source values, or establish experimental agreement.
Complete collision-set admission and app integration remain closed.

Two tests pass.
They check analytic constant-cross-section normalization, unequal grids, clipped endpoints, adaptive agreement, and invalid support or inputs.
The private archive retains results, checking code, tests, protocol, and a hash manifest.
The separate solver replay continues during this small calculation; no timing comparison is claimed.
The two existing raw-source and stale-CSV rejection tests also pass.
Both repository typechecks, build, site check, and diff checks pass.
The existing bundle-size warning remains.
