# S-02 electron scattering check

## Purpose

The retained straight-path beta model cannot calculate backscatter or recipient depth after scattering.
Use native Geant4 electromagnetic transport to test these effects.
Keep the retained source geometry and material densities.
Use uniform tritium births in the film as an explicit source hypothesis.
Do not describe this source hypothesis as a measured depth distribution.

## Checks before comparison

- Use Geant4 11.4.3 with the option4 and Livermore physics lists.
- Use a 70 mm radius, a 1 micrometre film, and a 1 mm backing.
- Use the retained film density, 0.016658615458168068 g/cm3, with equal Li7 and H3 atom counts.
- Use the retained backing elemental mass fractions. Natural elemental masses remain an approximation in the electromagnetic model.
- Sample the allowed tritium spectrum at 192 quadrature energies. Its endpoint is 18590 eV.
- Score deposition in 16 film depth bins and 16 backing depth bins.
- Use uniform film bins and logarithmic backing bins. The first backing bin starts at the surface.
- Make each bin a physical slab. Score each step in its starting slab.
- Score material totals per event. Use their covariance with source energy for ratio standard errors.
- Set the production-cut energy floor to 100 eV. Record effective cut values in each log.
- Score escaping electrons and photons. Include secondary energy in the balance.
- Require each event energy residual below one part per million.
- Compare production cuts of 0.1 and 0.01 micrometres.
- Compare backing step limits of 1 and 0.1 micrometres. Limit film steps to 0.01 micrometres or less.
- Use independent seeds and increased event counts. Report Monte Carlo uncertainty separately from model differences.
- Screen compatibility with a 0.005 fraction difference plus three summed standard errors.
- Claim half-percent resolution only when the difference plus three summed standard errors is below 0.005.
- These screens are not simultaneous confidence intervals. Keep insufficient sampling visible.
- Keep qualification and app admission false.

## External comparison

Use the published database [DOI 10.5281/zenodo.7810951](https://doi.org/10.5281/zenodo.7810951).
Preserve each original reference identifier and each measured value.
Do not fit a model to the database mean.
The CSV tables alone do not give all surface conditions, detector thresholds, or measurement uncertainties.
Until those conditions are checked, report the comparison as a screening check, not experimental validation.
Use a 50 eV electron counting threshold for this explicit scoring hypothesis.
Do not confuse a backscatter electron count with an energy fraction.

## Limits

Geant4 electromagnetic transport does not establish the LiT stopping power or the actual film condition.
Uniform film births do not replace an inventory-dependent source map.
The two main physics lists share some scattering methods. Their agreement does not establish independent validation.
This check does not transport non-tritium decay electrons, alpha particles, or recoils.
Depth scores do not establish a new coupled thermal result.
