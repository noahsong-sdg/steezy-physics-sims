# Shared-window excitation-rate protocol

Declared on 30 November 2026 before calculation.

Compare the same five ground-state excitation channels as the retained overlap study.
Use the original CCC tables and NIFS records 232033 through 232037.
Verify the retained overlap source identities and complete acquisition manifest.
Require ordered finite positive energies and nonnegative cross sections.
Require the same initial and final states and the recorded cross-section units.

For each channel, use only the intersection of the two supplied energy ranges above the NIFS excitation threshold.
Do not fill the interval between the threshold and the first supplied energy.
Do not extrapolate or join the sources.
Calculate separate Maxwellian rate contributions at temperatures 0.5, 1, 2, 5, 10, and 20 eV.
These contributions are not complete excitation rates.

Use interpolation linear in energy and cross section as the primary method for both sources.
Also use interpolation linear in log energy and cross section for both sources.
Integrate each source separately over its native interpolation segments, clipped to the common window.
Use 64-point Gauss-Legendre quadrature per segment.
Require agreement with 128-point quadrature within relative 1e-9 or absolute 1e-30 m³/s.
Check the primary method independently with adaptive integration over the same segments and limits.
Apply the same numerical tolerance.

With energy and temperature in eV, use

`k_window = sqrt(8 e / (pi m_e)) T^(-3/2) integral[sigma(E) E exp(-E/T) dE]`.

Here `e` converts eV to joules, `m_e` is electron mass, and cross section uses m².
Test the normalization against the analytic full-window constant-cross-section integral.
Test unequal source grids, clipped endpoints, and rejection outside supplied support.

Retain all thirty channel-temperature cases and both interpolation choices.
Report source ratios and interpolation sensitivity separately in the private result.
Do not define a physical agreement criterion from the observed differences.
Related theoretical provenance does not establish independent experimental validation.
Keep source-dependent values private and publish identities, counts, and numerical-check outcomes only.
Keep complete collision-set admission and app integration closed.
