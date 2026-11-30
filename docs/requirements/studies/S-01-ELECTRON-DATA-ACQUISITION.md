# S-01: Electron collision data acquisition requirements

**Review date:** 30 November 2026.\
**Status:** A wider theoretical candidate is acquired; physical admission remains open.

## Decision

Keep the current elastic cooling and conductivity calculations conditional on their supplied energy window.
Do not extend them by holding the last cross section constant or substituting total elastic cross sections.
Prioritize applicable momentum-transfer data and a consistent inelastic set before coupling the discharge model.

The [cooling study](../../reviews/graduate-elastic-cooling-20261130/README.md) establishes numerical agreement inside 0.05–15 eV only.
The original [CCC database](https://atom.curtin.edu.au/CCC-WWW/) offers lithium electron-impact channels through its data-selection form.
The form has no energy-range selection.
The retained ground-state elastic, momentum-transfer, excitation, and ionization responses all end at 15 eV.
This statement concerns the inspected responses; it does not establish that wider lithium data do not exist.

## Sources checked and remaining access

| Source | Evidence inspected | What remains |
| --- | --- | --- |
| CCC lithium database | Live index and lithium channel-selection form; retained channel inventory and raw momentum-transfer response. | No wider momentum-transfer response acquired. Keep the original raw responses and hashes. |
| Bray, Fursa, and McCarthy, 1993 | [Publisher abstract](https://journals.aps.org/pra/abstract/10.1103/PhysRevA.47.1101) describes electron–lithium calculations from 1 to 200 eV, including differential elastic scattering. | Full numerical angular data, normalization, and uncertainty are not verified. The publisher page requires authorization for full content. |
| Williams, Trajmar, and Bozinis, 1976 | Crossref identifies the exact title and [DOI](https://doi.org/10.1088/0022-3700/9/9/018): electron scattering from lithium at 5.4, 10, 20, and 60 eV. | The primary article was not accessible in this check. Its numerical momentum-transfer data and uncertainty remain unverified. Do not ingest secondary summaries as measurements. |
| Schweinzer et al., 1999 | The [source review](../../reviews/graduate-lithium-inelastic-source-20261130/README.md) acquires an institutional excerpt and locates a full author copy. The excerpt omits the coefficient tables. | Acquire and verify the complete tables; no numeric coefficients are admitted from the excerpt. Inelastic data do not replace elastic momentum transfer. |
| ELRAT / PRORAT, CPC 1995 | [Official repository metadata](https://api.datacite.org/dois/10.17632/vxc5vzp5mn.1) identifies archive ADBL_v1_0 and links the exact collision-rate paper. [Local inventory](../../reviews/graduate-lithium-inelastic-source-20261130/cpc-1995-inventory.json) retains metadata identity and access outcomes. | Landing page and public metadata endpoint return HTTP 403. No code or coefficient values acquired. Check licence terms, inputs, units, fit provenance, and relation to the later 1999 assessment before use. |
| OPEN-ADAS lithium ADF04 | A [local inventory](../../reviews/graduate-lithium-adas-20261130/README.md) acquires the type-3 table: nine levels, 36 excitation pairs, nine ionization rows, 14 temperatures. | These are Maxwellian temperature-rate quantities, not elastic momentum-transfer cross sections. Redistribution and app incorporation require permission under the stated terms. Physical admission remains open. |
| Lithium optical-potential candidate and ELSEPA 2020 | The [workbook inventory](../../reviews/graduate-lithium-opm-inventory-20261130/README.md) acquires 5 eV–100 keV data. The [native reproduction](../../reviews/graduate-lithium-elsepa-20261130/README.md) checks fourteen cases and distinguishes absorption choices. | Same-method reproduction does not qualify the cross sections. Independent physical comparison, the candidate total-definition conflict, low-energy coverage, and resolved inelastic channels remain open. |
| LXCat | Official [data categories](https://us.lxcat.net/instructions/categories.php) and download entry pages. | A wider lithium-specific complete set was not verified. General availability of complete sets does not establish lithium coverage. |
| NIFS AMDIS excitation | [Ground-state acquisition and all-state extension](../../reviews/graduate-lithium-nifs-20261130/README.md): 95 records and 7377 numerical points acquired. Eight ground-state Schweinzer excitation records reach 10000 eV. | The strict inventory rejects record 232053 for two negative cross sections; 94 records pass numerical format checks only. Check conventions, threshold gaps, sampling, uncertainty, and terms. Two ground-state records have unordered energies. No elastic momentum-transfer or complete collision-set admission. |

The 1993 calculation and the CCC response cite different papers and methods.
Do not merge their values without comparing overlap, state definitions, angular conventions, and normalization.
Do not use positron–lithium data for electron collisions.
Do not use solid lithium data for isolated neutral lithium atoms.
No author contact or purchase was made.

## Independent ionization overlap

The [exact-node comparison](../../reviews/graduate-ionization-overlap-20261130/README.md) now checks the existing Younger 2s fit against all 13 retained CCC continuum values from 6 to 15 eV.
The fit is higher at every retained energy; seven points lie below the paper's 10 eV experimental-agreement caveat.
This is a comparison of theories, not experimental validation or a source-selection decision.
Source-dependent numerical results remain beside the restricted data.
The comparison does not extend the elastic window or close the complete collision-set requirement.

## Required energy range

For an assumed Maxwellian, number and kinetic-energy fractions follow gamma distributions with shapes 3/2 and 5/2.
The constant-cross-section cold-target cooling weight has shape 3.
Use these distributions to plan data acquisition; they do not establish complete physical rates.

Allocate 0.0005 probability to each tail as a planning target.
This is not a replacement for any existing physical acceptance budget.
The resulting energy-to-temperature bounds are:

| Moment | Lower E/T | Upper E/T |
| --- | --- | --- |
| Number | 0.00763948 | 8.86500 |
| Energy | 0.0790688 | 11.0527 |
| Constant-cross-section cooling weight | 0.149704 | 12.0514 |

Across 0.5–20 eV temperatures, a common window must extend below 0.00382 eV and above 241.03 eV for these separate tail targets.
Use 0.001–300 eV as the initial acquisition target with margin.
This window contains at least 99.99% of each listed moment at the six declared temperatures.
The [planning record](../../../output/graduate-electron-data-plan-20261130/planning.json) retains the calculated values.

Reproduce the bounds with `scipy.special.gammaincinv(k, 0.0005)` and `gammaincinv(k, 0.9995)`.
For window endpoints a and b, calculate coverage as `gammainc(k,b/T)-gammainc(k,a/T)`.
A finite window cannot bound missing cooling unless the missing cross sections also have defensible bounds.
Non-Maxwellian tails require a separate energy-domain assessment.
Conductivity has its own collision-frequency weighting and requires a separate completeness assessment.

## Admission procedure for acquired data

1. Verify the target state, projectile, units, energy variable, and scattering-angle convention.
2. Retain the original response or file, retrieval date, citation, terms, and hash.
3. Distinguish measurements, theoretical calculations, assessed fits, and assumed extrapolation.
4. Compare overlapping energies before joining different sources.
5. Integrate differential scattering with its angular Jacobian when deriving momentum transfer.
6. Assess unresolved forward and backward angles separately from numerical quadrature error.
7. Verify rate integrals independently and refine energy resolution near thresholds and resonances.
8. Assess energy-range truncation for each intended distribution and observable.
9. Propagate source disagreement and stated data uncertainty to current, cooling, and ionization observables.
10. Keep the discharge gate open until its complete physical and numerical criteria pass.

A complete kinetic set must address relevant excitation and ionization channels as well as elastic scattering.
Finite gas temperature, electron–electron collisions, and boundary losses remain separate model requirements.
This acquisition review does not resolve those requirements or qualify the app.

## Checks performed

Six inverse-gamma tail checks reproduce the declared tail probabilities within 1e-12 absolute.
All 18 proposed-window moment fractions exceed 0.9999.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
`git diff --check` passes.
The build retains its existing large-chunk warning.
No simulation code, app behavior, or physical acceptance threshold changed.
