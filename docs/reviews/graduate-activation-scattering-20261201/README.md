# Product data and electron scattering

Date: 1 December 2026.
This work closes specific data and transport gaps in the retained target study.
It does not establish device validation. Physical qualification and app admission remain false.

## Missing product evaluations

The earlier steel sensitivity lacked neutron evaluations for Hf182_m1, Ta182_m2, and Tc100.
These states dominated its missing-interaction coefficient.
In simple terms, the model could populate these states but could not calculate their next neutron interaction.

The new library adds three [TENDL-2025 evaluations](https://tendl.imperial.ac.uk/tendl_2025/tendl2025.html).
NJOY reconstructs their cross sections at 293.6 K.
The check matches atomic number, mass number, nuclear-level number, and excitation energy against retained ENDF/B-VIII.0 decay data.
It permits a declared 100 eV allowance for published energy rounding.
TENDL's Ta182m label describes level 29 at 519577 eV.
The decay chain calls this physical state Ta182_m2, at 519587 eV.
The first tantalum isomer has a different level and cannot replace it.
The [ENSDF decay dataset](https://www.nndc.bnl.gov/nudat3/getdecaydataset.jsp?dsid=182ta+it+decay+%2815.84+m%29&nucleus=182TA) identifies the 15.84-minute state.
Raw evaluations remain unchanged. The receipt records both names and their physical identifiers.
Neutron stable flags do not replace evaluated decay half-lives.

The upper sensitivity also includes neutron-driven transitions from available metastable parents.
Each alternative receives the full total-inelastic production rate, while its parent remains.
This deliberately excessive production is a sensitivity, not a physical branching model.
It avoids an unverified ground-state substitution or an assumed zero reaction rate.

All eight cases finished: two backings, two neutron seeds, and two energy grids.
The audit checks 64 regions per case, regional sums, event caps, file identities, and all library entries.
Read [activation evidence](evidence/activation.json) and [download outcomes](evidence/downloads.json).

| Worst retained quantity | Copper | Stainless steel |
|---|---:|---:|
| Missing-interaction coefficient, per barn | 3.272e-11 | 3.146e-10 |
| Previous coefficient, per barn | 3.272e-11 | 4.029e-8 |
| Largest assumed cap that permits the 1e-9 criterion | 30.566 barn | 3.148 barn |
| Conditional time-uniform recoverable emission | 117.665 microW | 60.0597 microW |

The steel coefficient decreases by about 128 times. The emission conclusion changes very little.
Scaling the same fixed thermal operator changes its source by less than 5e-11 relative to the prior isomer study.
Its temperature rises remain approximately 1.2382e-5 K for copper and 1.0742e-5 K for steel.
These values retain the whole-emission footprint-film hypothesis. They are not a scattered-electron thermal replay.
A one-barn assumption now passes both event criteria. It remains an assumption.
The 1000-barn and one-million-barn controls fail the completeness criterion.
Leading remaining steel terms include Zr90_m1, Co64, Sc45_m1, He6, and W186_m1.
Copper remains dominated by He6 and Li8.
Flux allowances add five sampled standard errors. They are not simultaneous confidence intervals.
The earlier first-state-entry ceiling of one remains. A populated missing state does not necessarily undergo another neutron interaction.

## Scattering and recipient depth

The old beta model used straight paths and continuous slowing down.
It could not calculate electron backscatter, secondary transport, or recipient depth after scattering.
In simple terms, an electron could lose energy but could not turn back out of the backing.

The native Geant4 driver uses electromagnetic transport in the finite cylindrical target.
It preserves the 70 mm radius, 1 micrometre film, 1 mm backing, retained density, and backing elemental mass fractions.
The film contains equal Li7 and H3 atom counts. The source uses the retained allowed tritium spectrum.
The model uses physical depth slabs: 16 uniform film slabs and 16 logarithmic backing slabs.
It scores secondary energy, escaping energy, backscatter counts, and material totals per event.
The material totals retain covariance with source energy when calculating ratio standard errors.

This reuses an established native transport engine instead of inventing a new scattering law.
The small C++ driver calls the framework's native API. Python prepares inputs and checks receipts.
No Docker runtime is required. The isolated installation contains electromagnetic datasets and excludes the large neutron datasets.
The package selection and dataset identities remain in the external setup and run receipts.

The final matrix contains 32 runs with option4 and Livermore physics lists.
It includes two production cuts, two backing step limits, independent seeds, and 80000-event checks.
Each depth slab enforces its material boundary. Step limits do not assign a whole crossing step to a midpoint bin.
Each log records the effective production cuts after transport.
The two physics lists share some scattering methods. Their agreement is not independent experimental validation.

The retained 80000-event results deposit approximately 31.6–33.1% of tritium beta energy in the target.
The straight-path calculation deposited 51.39%.
For 25.0195 microW emitted, this gives about 7.92–8.28 microW deposited in the target.
This range describes model choices. It is not a confidence interval.
Film deposition is about 3.1–3.3% of emitted energy.
Read [scattering evidence](evidence/scattering.json) for separate backing, escape, uncertainty, and depth scores.

| Backing and physics list | Film fraction | Backing fraction | Escape fraction |
|---|---:|---:|---:|
| Copper, option4 | 0.03092 | 0.29408 | 0.67500 |
| Copper, Livermore | 0.03290 | 0.28355 | 0.68355 |
| Steel, option4 | 0.03140 | 0.29964 | 0.66897 |
| Steel, Livermore | 0.03209 | 0.29171 | 0.67620 |

These rows use 80000 events each. Backing and escape standard errors are about 0.0018 per fraction.
The largest event energy residual is 1.04e-14. Peak native resident memory is below 70 MB.

All 72 numerical comparisons are compatible with their sampling errors and the stated 0.005 fraction allowance.
Only 24 comparisons resolve that half-percentage-point scale under the stricter uncertainty test.
Thus the broad scattering conclusion is supported; the complete half-percent convergence requirement remains open.
Do not connect these results to the app's admitted thermal solver yet.
The old whole-emission budget already includes beta energy. Do not add this deposition to it again.
No new coupled temperature result or operating limit is claimed.

## Source and external evidence

The retained inventory gives a maximum regional source total variation of 1.8465e-8 from a uniform-film source.
For a common spectrum and transport response between zero and one, this bounds each deposition-fraction change by the same amount.
Read [source evidence](evidence/source.json).
This result covers retained region weights, including backing tritium births.
It does not bound unresolved variation within each region or errors in the underlying inventory physics.

The external screen uses Fatemeh Akbari's [published backscatter database](https://doi.org/10.5281/zenodo.7810951), licensed CC BY 4.0.
Its nine copper measurements at 10 keV span 0.290–0.357 backscattered electrons per primary.
The native beam checks fall within this spread.
The audit preserves CSV line numbers and reference identifiers. It does not fit a database average.
Surface conditions, detector thresholds, and reference-specific measurement uncertainties remain unverified.
Therefore this is a screening comparison, not experimental validation.
A backscatter count is not an escaped-energy fraction.

## Retained failures and remaining work

The initial native build exposed a null-string constructor argument. The corrected driver uses the constructor's documented default.
The first cut pilot did not install and report effective cuts explicitly. Its queue was stopped and its completed outputs were preserved.
An expensive single-scattering pilot was terminated after more than nine minutes. It supplies no completed result.
The final study uses option4 and Livermore. It does not claim an independent single-scattering comparison.
The next pilot used midpoint depth scores. Physical slabs replace those scores in the final matrix.
External output folders retain each pilot, source archive, log, and status record.

Remaining physical limits include LiT stopping properties, actual film condition, and non-tritium charged-particle transport.
Missing product neutron data and residual-state branches also remain conditional.
The regional source bound uses retained inventories, not a measured device source.
No shutdown-dose benchmark, failure-life validation, or human learning assessment is established by these runs.
The highest-value next work is reference-specific electron validation and a recipient-depth thermal replay after the required convergence check.
Preserve the distinction between numerical checks, model sensitivity, and physical validation.

Read [verification evidence](evidence/verification.json) for exact commands, results, artifact identities, and restart paths.
