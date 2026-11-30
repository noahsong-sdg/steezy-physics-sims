# Native lithium scattering reproduction protocol

Date: 30 November 2026. Status: declared before lithium runs.

## Question and scope

Can the released ELSEPA calculation reproduce the candidate lithium elastic moments under the stated optical-potential settings?
This is a same-method reproduction, not independent physical validation.
The wider candidate remains unqualified.
Do not change the retained CCC data or connect these results to the app.

Use the [official 2020 source](https://data.mendeley.com/datasets/w4hm5vymym/1), DOI 10.17632/w4hm5vymym.1.
The archive has SHA-256 `1066d4d4a008d4e65c087f1bdf5e348e5c0a8b2d0dc088748f403ea9fdbaa7e5` and 1,658,774 bytes.
The official metadata states CC BY-NC 3.0.
Keep vendor files local for this personal research calculation.
Use native gfortran, unchanged source, and sequential processes.

## Controls and inputs

First run the supplied `elscata.in` and compare its 1 keV mercury output with the supplied reference.
Check all five integrated cross sections within relative tolerance 0.00002.
This allowance covers printed precision; it is not physical uncertainty.
The supplied input also calculates mercury at 100 eV.

For lithium, set IZ=3, NELEC=3, IELEC=-1, MNUCL=3, MELEC=4, and MUFFIN=0.
Set MEXCH=1, MCPOL=2, VPOLA=2.43e-23 cm^3, VPOLB=-1, VABSA=2, VABSD=1.85 eV, and IHEF=0.
These select an isolated neutral atom, Fermi nucleus, Dirac-Fock density, Furness-McCarthy exchange, and LDA correlation-polarization.
The [candidate paper](https://www.mdpi.com/2218-2004/13/5/37) specifies the principal potential ingredients and absorption strength.
It does not provide a complete input deck.
The native default supplies the polarization cutoff and first-excitation absorption threshold.
Record these assumptions rather than calling the input an exact author-supplied configuration.

Run both MABS=1 and MABS=2 separately.
These are the native electron-hole and full dielectric absorption choices.
Treat them as declared model alternatives, not fitted parameters.
Use energies 5, 10, 15, 20, 100, 300, and 1000 eV.
The source accepts 5 eV; do not remove its low-energy guard or calculate below 5 eV.
The source warns that optical approximations are less accurate at low energies.

## Comparison and decision

Compare only exact candidate energy nodes.
Compare elastic, momentum-transfer, viscosity, and absorption cross sections separately in square Bohr radii.
Use absolute difference <= max(0.001 times candidate value, 0.000015 square Bohr radii) as a reproduction screen.
This is a reproducibility criterion, not an accuracy estimate or an app-admission criterion.
Record failures without changing the criterion or selecting a model after the comparison.
Check the native total equals elastic plus absorption within printed rounding.
Do not use the conflicting candidate total as an acceptance reference.

Retain input decks, stdout, native tables, source/database hashes, compiler identity, and elapsed time.
A matching result cannot resolve missing low-energy data, resolved inelastic channels, or independent experimental agreement.
A mismatch requires assessment of input definitions and model differences before collision-data use.
