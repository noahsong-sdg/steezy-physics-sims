# Lithium inelastic data: local acquisition and admission limits

## Finding

The [OPEN-ADAS entry](https://open.adas.ac.uk/element/detail/adf04/lilike/lilike_aug99%5D%5Bli0.dat) links a neutral-lithium dataset to Schweinzer et al., 1999.
The local download succeeds; the raw file contains 10036 bytes.
Its SHA256 is ab476d2df05c674c1369d25b09901963f16c6fe026b8baa44c1318a12203ec0a.
The inventory checks nine levels, all 36 distinct excitation pairs, and nine ionization rows.
Each row has values for 14 temperatures, from 100 to 2000000 K.
This corresponds to about 0.008617–172.347 eV in temperature units.
It is not an incident-electron energy interval.

The [ADF04 manual](https://open.adas.ac.uk/man/appxa-04.pdf) defines type 3 as temperature-dependent effective collision strengths.
Its S records contain exponentially scaled ionization rate coefficients.
These quantities must not be read as energy-resolved cross sections.
They do not supply elastic momentum transfer or a non-Maxwellian collision operator.
The local file has no optional uncertainty block.
That absence does not establish zero uncertainty.

## Admission decision

The [data terms](https://open.adas.ac.uk/terms-and-conditions) restrict downloaded files to personal use.
Redistribution, website incorporation, and other listed uses require prior written permission.
Keep the raw file local and ignored by Git.
Do not place its values in app assets, a managed database, or a redistributed solver.
No permission request or external message was sent.

A local data-format inventory does not qualify the rates or the discharge model.
The temperature range covers the planned 0.5–20 eV temperatures, but this does not establish applicability to our electron distribution.
Overlap comparisons, detailed-balance checks, rate conventions, uncertainty, and state-population closure remain open.
Wider elastic momentum-transfer data remain a separate acquisition requirement.
The inaccessible manuscript and this downloaded rate table are distinct source artifacts.

## Verification

The [inventory script](../../../output/graduate-lithium-adas-20261130/inventory.py) checks format, row identities, unique pairs, field counts, and finite nonnegative values.
It verifies a strictly increasing temperature grid and converts its endpoints using scipy.constants.
The [inventory record](../../../output/graduate-lithium-adas-20261130/inventory.json) retains metadata and hashes without collision values.
The raw file remains local; it is required to rerun the inventory.
The script does not download missing data or silently replace a file.

The native transport sampling campaign continues separately.
No physical gate or app result changes.

The local inventory and `python -m py_compile` pass.
`git check-ignore` confirms that the raw file is ignored.
`git ls-files --error-unmatch` returns nonzero, as expected for this untracked file.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.
`git diff --check` passes.

Follow-up: the [source review](../graduate-lithium-inelastic-source-20261130/README.md) now acquires the institutional excerpt.
It confirms that the fit tables are absent and locates a separate full author copy.
This does not change the ADAS format, personal-use terms, or physical admission decision above.
