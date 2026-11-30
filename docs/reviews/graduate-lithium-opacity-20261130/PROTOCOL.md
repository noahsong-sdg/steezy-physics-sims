# Lithium resonance-opacity screening protocol

Date: 30 November 2026. Status: declared before source comparison and native calculations.

## Question and sources

At what ground-state neutral column does the resonance doublet require an absorption assessment?
Use the two fine-structure components separately; do not collapse them into one Doppler line.
Use the public [NIST persistent-line table](https://physics.nist.gov/PhysRefData/Handbook/Tables/lithiumtable3.htm).
The table gives both spontaneous coefficients as 0.369 in units of 1e8 inverse seconds.
Its upper energies are 14903.957 and 14903.622 inverse centimetres; the lower energy is zero.
The upper weights are 4 and 2; the lower weight is 2.
Compute vacuum wavelengths from energy differences, not the displayed air wavelengths.

Use the [NIST SI Einstein relation](https://www.nist.gov/pml/atomic-spectroscopy-compendium-basic-ideas-notation-data-and-formulas/atomic-spectroscopy), equation 19.
Use a normalized Gaussian Doppler profile with kinetic temperatures 300, 1000, and 3000 K.
Use mass 7 atomic mass units as an explicit idealization, not an isotope-mass measurement.
Omit hyperfine structure, isotope splitting, velocity gradients, pressure broadening, and magnetic splitting.
The column refers to ground-state atoms along one sightline, not total electron density.

## Calculations and criteria

Implement oscillator-strength conversion and Doppler line-centre absorption in Rust.
Compute column thresholds for optical depths 0.1 and 1 for each component.
Optical depth 0.1 is a screening criterion, not an experimental accuracy claim.

Compare oscillator strengths with the NIST customary-unit formula, using relative tolerance 1e-5 for its rounded constant.
Compare line-centre cross sections with an independent Einstein-coefficient expression, using relative tolerance 1e-10.
Check Gaussian normalization by numerical quadrature to absolute tolerance 1e-12.
Require all six component-temperature cases to pass.
Test temperature, mass, statistical weight, and energy-unit failure controls.

For either component, optical depth above one is sufficient to reject negligible absorption along that sightline.
The sum of component line-centre cross sections bounds the doublet absorption at every frequency within this Gaussian model.
Report a conservative doublet column for optical depth no greater than 0.1 using that sum.
This bound is not a full radiation-transfer solution or an all-lines optical-thinness guarantee.

## Source comparison and limits

Compare the pinned personal-use ADF04 resonance coefficient with the NIST fine-structure coefficient average.
Weight the two upper components by their statistical weights.
Require relative coefficient difference no greater than 5 percent for this component comparison.
Compare the collapsed term energy with the NIST weighted energy, using relative tolerance 1e-3.
These budgets are source-consistency screens, not assigned measurement uncertainties.
Do not expose restricted source values; publish aggregate differences only.
Do not treat two compilations as independent experimental validation without tracing their underlying references.

Keep the previous radiative population model conditional.
No device column is measured or inferred in this study.
Do not connect conditional losses to the app.
