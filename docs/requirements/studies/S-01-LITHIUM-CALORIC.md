# Lithium caloric properties before wall-energy coupling

## Purpose and sources

Supply a traceable liquid energy function for the finite-film balance.
Do not substitute a desorption activation barrier for phase internal energy.
Use the NIST lithium record and its liquid Shomate table:

- https://webbook.nist.gov/cgi/cbook.cgi?ID=C7439932&Mask=FFFF
- https://webbook.nist.gov/cgi/cbook.cgi?ID=C7439932&Mask=FFFF&Table=on&Type=JANAFL

The liquid intervals are 453.69–700 K and 700–1620.12 K.
The listed gas Shomate interval starts at 1620.12 K.
Do not extrapolate that gas polynomial into the separator reference range.

## Model definitions

Use t = T/1000, liquid Cp in J/mol/K, and liquid enthalpy in J/mol.
The Shomate enthalpy increment has units kJ/mol.
Add the listed formation reference consistently before converting to joules.
Use the fit's H parameter 2.380002 kJ/mol for that common reference.
Then absolute referenced liquid enthalpy is 1000 times the integrated polynomial plus F.
This is a reference convention, not a new precision claim for formation enthalpy.

Record liquid internal energy only under the explicit negligible-condensed-pV approximation, Uliquid approximately Hliquid.
Do not treat this as a measured equation of state at arbitrary pressure.

For a separate ideal atomic gas approximation, use Hg(298.15 K) = 159300 J/mol and Cp = 5R/2.
Then Ug(T) = Hg(298.15) + (5R/2)(T - 298.15) - RT.
The atomic crossing-energy moment uses the same energy zero plus 2RT, rather than bulk 3RT/2.
Restrict this approximation to 298.15–1600 K for this reference.
This range is a study restriction, not proof of negligible excitation, ionization, dimers, or nonideal effects.
The CODATA gas formation value has stated uncertainty 1 kJ/mol.
Do not invent a probability distribution or isotope correction from it.

## Declared numerical checks

Check source-table Cp and enthalpy increments at 454, 500, 600, 700, 800, 1000, and 1500 K.
Use 0.0051 J/mol/K and 5.1 J/mol as display-rounding tolerances, not physical-accuracy budgets.
Check both sides at 700 K and retain any discontinuity without smoothing.
Check fit endpoints, phase-domain rejection, and nonfinite input rejection.
Use independent numerical integration of Cp to check enthalpy changes within each interval to relative tolerance 1e-10.
Check gas internal-energy derivative and the crossing-versus-bulk energy difference.
Reject stale, duplicate, missing, and nonfinite persisted rows.
Keep physical wall heat, temperature feedback, pressure/caloric consistency, and component validation open.
