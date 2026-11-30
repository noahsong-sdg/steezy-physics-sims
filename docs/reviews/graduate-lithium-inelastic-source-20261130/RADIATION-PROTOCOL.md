# Optically thin lithium population protocol

Date: 30 November 2026. Status: declared before implementation and acceptance runs.

## Scope

Extend the local population calculation with spontaneous radiative decay.
Keep the Maxwellian electron temperature and electron density prescribed.
Keep nine neutral levels and a fixed total neutral inventory.
Omit ionization, recombination, photon absorption, stimulated emission, transport, and electron-energy feedback.
Assume all emitted photons escape.
These assumptions define a conditional optically thin model, not a discharge prediction.

Use the pinned ADF04 source and native temperature selection from the [closed protocol](DETAILED-BALANCE-PROTOCOL.md).
Use its first transition value as the Einstein spontaneous decay coefficient in inverse seconds.
Use electron densities 1e14, 1e16, 1e18, 1e20, and 1e22 per cubic metre.
These are study controls, not measured company conditions.
Keep source values, populated rates, and inferred populations private.

## Equations and acceptance

Form `Q = n_e C + R`, where `C` contains collision coefficients and `R` contains spontaneous decay frequencies.
Use population columns for outflow and inflow.
Normalize by the largest total outward frequency before solving `Q p = 0` with unit population.
Preserve the collision-only command behavior when no radiation or density records are supplied.
Reject radiation records without an electron-density record.
Reject negative, nonfinite, duplicate, reversed, or invalid-index radiation records.

Compare Rust with an independent directed-edge SciPy assembly for every retained temperature and density.
Require maximum absolute population difference no greater than 1e-10.
Require normalization error no greater than 1e-12 and no population below -1e-12.
Require normalized column and stationary residuals no greater than 1e-12.
Require relative absolute-frequency-scale difference no greater than 1e-12.

At stationarity, net collisional energy input must equal escaped radiative power.
Compute both terms independently from directed transition fluxes and level-energy differences.
Divide their difference by the sum of absolute collision energy fluxes plus escaped power.
Require this normalized energy residual no greater than 1e-10.
This denominator avoids cancellation of large opposing collision fluxes.
Do not interpret it as relative accuracy in a small net power.

## Controls and limits

Test a two-level system against `p_u = n_e k_up / (n_e(k_up+k_down)+A)`.
Test zero radiation against the unchanged collision-only equilibrium.
Test both the low-density and high-density analytic limits in that two-level system.
Test invalid density and radiation records through the actual native command.
Repeat the earlier collision-only and absolute-scale checks after the extension.
Keep their historical evidence unchanged and record the new executable identity separately.

A passing result verifies the declared numerical population and energy calculation.
It does not establish optical thinness, complete level coverage, physical rate accuracy, or real radiation losses.
App admission remains closed.
