# S-01: Wall sensitivity at the conditional operating inventory

## Mapping and scope

Use a closed cylinder with radius 0.12 m and length 0.8 m.
Fix the initial gas number density at `10/(kB × 500 K)`.
Thus the initial gas pressure at a prescribed temperature Tg is `10 Tg/500 Pa`.
This follows the existing synthetic separator mapping. It is not a measured device condition.
Include both end faces in the uniform capture area.
Use the existing 7 u atom mass and fixed-temperature wall/phase account.
Do not add flow, rotation, plasma drive, or measured surface claims.

## Campaign

Compare both existing laws at identical physical initial atoms, area, volume, and elapsed time.
Use wall temperatures 500, 574, and 800 K; gas/wall ratios 0.75, 1, and 2.
Set the initial film to 0 or 0.1 times initial gas atoms.
These are inventory scenarios, not measured film thicknesses.
Use exchange probabilities 0.01 and 1; scaled durations 1 and 10; step counts 128, 512, and 2048.
The campaign has 432 rows.
Reuse the paired reference solver and its phase-energy account.

## Numerical gates declared before the run

Use 1e-12 for atom/energy residuals, physical count scales, geometry, pressure mapping, and elapsed-time relative errors.
Use 0.005 for independent final inventories and integrated energy, and their 512-to-2048-step changes.
Normalize inventory by initial total atoms and energy by the larger initial phase-energy scale or reference magnitude.
Use the analytic continuous-time wet/dry reference and independent source-law formulas.
Check the prior sensitivity CSV for exact identity after visibility changes.
Reject stale, missing, duplicate, nonfinite, and undeclared-law rows.

## Applicability diagnostic

Use the existing Bouledroua viscosity proxy `mu = 3.14e-8 Tg^0.863 Pa s`, within its 100–3000 K range.
Compute `lambda_mu = (mu/p) sqrt(pi kB Tg/(2m))` and bulk `Kn = lambda_mu/0.12 m` at both endpoints.
Use the same 7 u mass as the count model; isotope-specific transport data remain absent.
Record Kn above 0.1 as a review trigger, not a universal model-validity threshold.
Small bulk Kn does not establish a local Maxwellian distribution or uniform temperature.
Do not treat a numerical pass as physical admission when the regime changes.

Sources: [transport fit](https://www.jspf.or.jp/JPFRS/PDF/Vol7/jpfr2006_07-217.pdf),
[mean-free-path convention](https://srd.nist.gov/jpcrdreprint/1.556019.pdf).
