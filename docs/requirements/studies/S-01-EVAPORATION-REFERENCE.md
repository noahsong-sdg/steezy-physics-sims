# Lithium evaporation reference comparison

## Purpose

Compare an explicit bulk evaporation formula with published calculations.
This study does not validate evaporation measurements or separator walls.
The existing surface sensitivity rates remain unchanged.

## Source and exploratory status

Use Knaster, Kanemura, and Kondo, Heliyon 2 (2016), e00199.
The full text is available at https://pmc.ncbi.nlm.nih.gov/articles/PMC5144822/.
Equation 5 and Table 1 define the comparison.
Use the current NIST Hicks vapor-pressure fit separately.

An exploratory calculation already found a 22–29 percent rate difference.
This protocol therefore does not claim a predeclared physical agreement threshold.
Preserve the discrepancy without fitting a new coefficient.

## Calculation

Use mass flux `j = eta p_sat(T) sqrt(M / (2 pi R T))`.
Use M = 0.006941 kg/mol and eta = 1.66 for the published calculation comparison.
Eta is a model factor. It is not a probability bounded by one.
Use zero incident lithium flux for this comparison.
A total vacuum pressure is not necessarily lithium partial pressure.

Use NIST `log10(p/bar) = 4.98831 - 7918.984 / (T - 9.52)`.
Restrict this function to 298.14–1599.99 K.
Check 523 K and 574 K against the published areal rates.
Calculate annual mass with separate hot and cold areas and 70 percent availability.
Compare the implied saturation pressure with the NIST value.
Do not call an inferred pressure an independently measured quantity.

## Numerical checks

Compare Rust with a separately written logarithmic Python formula to relative tolerance 1e-12.
Test units, fit boundaries, invalid input, zero model factor, and linear factor scaling.
Reject stale, duplicate, missing, and nonfinite persisted inputs.
Preserve source inputs, formula identities, outputs, and source hashes.
Keep physical acceptance open if the published calculation does not reproduce.
