# Wider lithium collision-data candidate and definition conflict

Date: 30 November 2026. Decision: acquired and inventoried; not physically admitted.

## Source and decision

Balajee R, Yurekha S.P., Snigdha Sharma, and Dhanoj Gupta published an optical-potential calculation using ELSEPA.
Their [2025 paper](https://www.mdpi.com/2218-2004/13/5/37#supplementary) links an Excel supplement with electron and positron tables.
The source article states CC BY 4.0 terms.
The acquired `electron-Li` sheet has 73 numeric rows from 5 eV to 100 keV.
This is a theoretical candidate, not a measured complete collision set.

Equation 29 defines total scattering as elastic plus absorption.
Section 3 also describes a total that adds momentum-transfer and viscosity cross sections.
The workbook follows the latter sum in all 729 rows across ten sheets.
These two definitions conflict.

Momentum-transfer and viscosity cross sections weight elastic scattering angles.
They are not additional disjoint event channels.
Adding them as separate collisions counts the same elastic events again.
The physical total column is therefore not admitted under Equation 29.
The source remains unchanged; this audit does not silently replace its total values.

The separately extracted momentum-transfer column remains an unqualified candidate.
The total-definition conflict alone does not prove that every momentum-transfer value is wrong.
It also does not establish their accuracy.
Independent comparison and applicability review remain necessary.

## Acquisition and independent checks

The publisher supplement redirects to a ZIP archive with one workbook.
The audit verifies archive identity and exact workbook-member bytes.
It reads formulas as formulas, so a cached number cannot hide a formula in a required source cell.
It requires the exact ten projectile/target sheet names and six source headers, including units.
It checks finite numeric entries, positive ordered energies, and nonnegative cross sections.

The total-identity check uses decimal arithmetic on source values.
Its absolute tolerance is 0.000015 square Bohr radii for three rounded quantities.
The four-column-sum check uses 0.000025 for five rounded quantities.
These are display-rounding allowances, not estimates of physical cross-section uncertainty.

All 729 rows fail the elastic-plus-absorption total check.
All 729 match the sum of the four supplied cross-section columns within rounding.
All rows pass the basic elastic angular bounds: MTCS <= 2 ICS and VCS <= 1.5 ICS.
The latter bound uses the paper's 3 pi convention in Equation 27.
These necessary bounds are not sufficient tests of a physical differential cross section.

The audit converts only the lithium electron momentum-transfer column to square metres in a separate candidate file.
It uses a0 = 5.29177210544e-11 m from [NIST CODATA 2022](https://physics.nist.gov/cuu/pdf/RevModPhys.97.025002.pdf).
The source sheet, column, conversion constant, package version, and file hashes remain recorded.
An independent ZIP/XML extraction reproduces all 73 converted candidate rows exactly without openpyxl.
Six energies match the retained CCC grid exactly.
The comparison uses only those nodes; it does not interpolate, extrapolate, splice, or choose a preferred source.
Restricted CCC values and the source-dependent comparison remain private.

## Runtime issue and fix

The first inventory attempt imported the earlier tensor auditor to read its retained CCC data.
That module also imports SciPy for numerical integration.
The bundled spreadsheet Python has openpyxl but lacks SciPy, so the import stopped before output creation.
In simple terms, reading a table unnecessarily required a solver package.

The source auditor now checks the CCC raw-response identity and exact CSV conversion with standard-library operations.
This keeps source verification independent and avoids a new installation or a change to frozen numerical helpers.
A regression checks the original conversion, a changed CSV, and a changed raw response.
The original numerical files and all prior evidence identities remain unchanged.

## Reproduction and verification

Use the bundled spreadsheet Python with openpyxl:

```sh
python scientific/electron-applicability/audit_lithium_opm.py SOURCE_DIRECTORY CCC_DIRECTORY NEW_PRIVATE_INVENTORY_DIRECTORY
```

The source is `/Users/noahs/Developer/plasma-private-data/lithium-opm-2025`.
The inventory is its `inventory-20261130` directory.
The [public summary](../../../output/graduate-lithium-opm-inventory-20261130/evidence-summary.json) records source identities and aggregate checks.
The original archive and workbook remain private local research files.

Checks completed:

- `python -m unittest test_audit_lithium_opm` in `scientific/electron-applicability`: six tests pass.
- Tests include physical versus four-column totals, angular bounds, rounding, invalid numbers, exact-node units, and no-interpolation behavior.
- Synthetic workbook controls reject changed units, formula cells, and stale projectile labels.
- Persisted CCC controls reject changed source and conversion values.
- Full source audit: ten sheets, 729 rows, 73 electron-lithium rows, six exact overlap nodes.
- `npm run typecheck`: pass.
- `npm run typecheck:infrastructure`: pass.
- `npm run build`: pass, with the existing large-chunk warning.
- `npm run check:site`: pass.
- `git diff --check`: pass.

## Remaining physical work

Keep the original 0.05–15 eV calculations and their limits intact.
Do not splice this candidate above 15 eV until overlap, state definitions, angular conventions, and uncertainty receive review.
Low-energy coverage below 0.05 eV remains missing for the planned range.
Resolved inelastic channels, energy sharing, distribution response, and electrical boundaries remain open.
The absorption sum cannot supply individual excitation or ionization kernels.
No simulation behavior, app format, or physical acceptance threshold changes.
This adds acquisition and reproducibility evidence; it does not close S-01.03 or graduate acceptance.
