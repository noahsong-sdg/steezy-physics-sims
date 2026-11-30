# Inelastic lithium source acquisition and missing tables

Date: 30 November 2026. Decision: source review advances; collision-data admission remains open.

## Verified source coverage

The [institutional collection](https://pure.mpg.de/rest/items/item_2130751_1/component/file_2130750/content) downloads successfully with a normal browser user-agent header.
The earlier browser-reader failure did not establish that the local download was unavailable.
The file has 190 scanned pages and 165,267,121 bytes.
The [inventory](../../../output/graduate-lithium-inelastic-source-20261130/inventory.json) records its SHA-256 and source locations.

PDF pages 113–121 reproduce journal pages 239–247 of Schweinzer et al., DOI 10.1006/adnd.1999.0815.
The contents page identifies electron-excitation coefficients on journal page 250 and ionization coefficients on page 251.
Both tables are absent from this local excerpt.
The equations are present, but the excerpt cannot supply their coefficient values.

An [author-uploaded full paper](https://www.researchgate.net/publication/237585816_Database_for_inelastic_collisions_of_lithium_atoms_with_electrons_protons_and_multiply_charged_ions) links a 35-page PDF.
The research reader opens that full copy and locates the table headings.
Direct local retrieval returns HTTP 403.
No full local PDF, numeric table transcription, or coefficient qualification is claimed.
The full-paper URL remains recorded for further acquisition.

## Acquisition issue and correction

The previous acquisition record linked an institutional excerpt without checking whether it contained the numerical appendix.
The required fit parameters were therefore not established by that citation.
In simple terms, the paper's introduction and equations were available, but its data tables were missing.

The source inventory now distinguishes the excerpt, full author copy, and separately acquired OPEN-ADAS rate file.
This corrects the source boundary without generating values from plots or substituting temperature rates for cross sections.
It preserves the original source and avoids an unsupported physical-model change.

Text extraction produces only page separators because the local collection has no text layer.
Rendered-page inspection verifies the equations, table references, and excerpt boundary.
The PDF skill was used for this visual check.
A streamed SHA-256 check uses one-megabyte blocks rather than loading the large file into memory again.
No source PDF or rendered page is added to Git.

## Next usable check

The existing ADF04 file can support a bounded local state-convention and detailed-balance check.
See the [prospective protocol](DETAILED-BALANCE-PROTOCOL.md).
This check does not require the missing cross-section coefficients.
It cannot validate a non-Maxwellian collision operator or qualify the complete discharge model.
Source terms, units, state definitions, and physical applicability remain separate requirements.

No app model, raw ADAS file, frozen solver, or physical acceptance threshold changed.

## Verification

- Streamed source hash and exact byte count: pass.
- `pdfinfo`: confirms 190 pages.
- `pdftotext -layout`: confirms the absence of a usable text layer.
- Rendered pages: manually checked against the contents page, equations, printed page numbers, and following-paper boundary.
- `npm run typecheck`: pass.
- `npm run typecheck:infrastructure`: pass.
- `npm run build`: pass, with the existing large-chunk warning.
- `npm run check:site`: pass.
- `git diff --check`: pass.

This change contains source records and a prospective protocol, not a new numerical implementation.
