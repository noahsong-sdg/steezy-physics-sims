# Excitation threshold-domain audit

Declared before the all-channel audit on 30 November 2026.

The rejected record's two negative entries occur at 1.0 and 1.155 eV.
Its information page gives a transition energy of 1.168 eV.
These entries therefore lie below the stated excitation threshold.
This location does not establish how the source values were generated.

Audit all acquired records attributed to Schweinzer et al.
Use each raw record's stated transition energy and electron-energy column.
Require a finite positive threshold and finite ordered positive electron energies.
Separate entries below the threshold from entries at or above it.
Record negative cross sections in both domains separately.
Do not change, clamp, or delete any source entry.
Keep the original full-record failure unchanged.

For the domain check, require every at-or-above-threshold cross section to be finite and nonnegative.
Report the first in-domain energy and any interval between the threshold and that node.
Do not set the contribution from an unsampled threshold interval to zero.
Do not produce corrected cross sections or integrate a full rate.
The energy boundary follows excitation-energy conservation; it is not a fitted acceptance threshold.

Test negative values below and above the threshold separately.
Test equality at the threshold and invalid threshold or energy inputs.
Keep numerical format checks, physical data accuracy, and complete collision-set admission separate.
