# S-02: Isomer and beta-deposition controls

Preserve the completed current-target inventory and all its numerical criteria.
Use both backings, both neutron seeds, and both generated-product energy grids.

## Same-isotope isomer sensitivity

For each available ground-state neutron evaluation, identify same-isotope metastable states in the retained decay chain.
Give every such state the full total inelastic production rate. This deliberately overcounts competing branches.
Use MT4 when available. Otherwise sum nonredundant MT51–91 cross sections.
Use each energy group's maximum evaluated linear cross section, not its flat-spectrum average.
Keep sampled empty groups and five-standard-error allowances explicit.
Preserve existing MT5 and identified niobium production.

First retain the existing missing-state first-arrival test unchanged.
Then calculate an explicitly conditional decay-only sensitivity for states without neutron evaluations.
Keep their known decays active and record every suppressed neutron channel.
Bound first missing neutron interactions with assumed total cross-section caps of 1, 1000, and 1000000 barns.
Use the positive time-uniform activity envelope and the corresponding lifetime to bound atom-time exposure during irradiation.
Include the original unknown-state gate as a separate result. Do not promote a conditional cap to measured nuclear data.
Report the cross-section cap at which the existing 1e-9 missing-event criterion can pass.

## Tritium beta transport

Use published Geant4 ESTAR tables with a pinned source revision and hash.
Use the LiH electronic-stopping proxy with an explicit isotope-mass correction for the actual LiT composition.
Use actual backing compositions and mass fractions for elemental stopping mixtures.
Keep the LiH-to-LiT proxy and straight-path continuous slowing down separate from measured range validation.
Use the published square-root stopping extrapolation below 1 keV. Also test a constant-stopping extrapolation.
Vary stopping powers by factors 0.5, 1, and 2. This is an assumed sensitivity range, not a confidence interval.
Use an allowed beta shape with point-Coulomb correction and the evaluated tritium endpoint.
Compare its mean energy with evaluated recoverable mean energy. Require agreement within 2% before applying the energy account.

Integrate isotropic directions, uniform source depth, and beta energy with deterministic Gaussian quadrature.
Use energy/direction/depth orders (48,24,4), (96,48,8), and (192,96,16).
Require target-deposition fractions to change by less than 0.005 between the last two levels.
Require emitted energy to equal film deposition, backing deposition, and target escape within 1e-12 relative error.
Treat the emitted sub-1-keV energy and the maximum-range outer-edge source fraction as separate uncertainty indicators.
Do not assign non-tritium charged emission to this electron model.
Keep scattering, backscatter, bremsstrahlung relocation, other charged products, physical qualification, and app admission open.

## Physical benchmark access

Record access to original experimental inputs separately from a published code comparison.
Do not claim a local FNG shutdown-dose reproduction without the irradiation history, material impurities, transport geometry, and measurements.
Keep a reserved comparison and declare its criteria before any fitting or data changes.
