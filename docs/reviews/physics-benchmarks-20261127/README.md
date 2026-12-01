# Published benchmarks and backing sensitivity

Historical spectrum analysis. Photon alignment and energy-band integration are superseded.
See [the corrected follow-up](../physics-validation-followup-20261127/README.md) and `output/benchmark-sensitivity-report-v5/`.

## Result and decision

Use copper as the current thermal baseline. Keep stainless316 as a comparison case.
Copper remains cooler under the matched assumptions tested here. This is a conditional ranking, not an optimized design or material qualification.
Do not promote the transport results to experimental validation. The measured spectra and calculated spectra disagree.
Do not add delayed activation heating to the app yet.

## Published experimental comparisons

The source is [IAEA-NDS open-benchmarks](https://github.com/IAEA-NDS/open-benchmarks/tree/998852ecbe0aa3c9e5c957ffa6d5256d5325ed41).
The downloaded subset includes the CC-BY-4.0 license and attribution. All 13 fetched files match the files used in the runs.

We ran the OKTAVIAN copper and chromium sphere cases with native OpenMC and ENDF/B-VII.1 data.
Each case uses independent seeds at 100,000 and 400,000 histories. Each run uses one transport thread. Geometry-debug runs completed without overlaps.
The post-run audit records the binary, statepoints, model XML and nuclear-data file hashes.

| Case, 400,000 histories | Median neutron C/E | Median photon C/E |
| --- | ---: | ---: |
| Copper | 1.116 | 1.476 |
| Chromium | 1.097 | 1.089 |

C/E means calculated value divided by measured value. These are medians over positive measured bins, not weighted error scores.
The neutron band ratios for copper are approximately 1.07, 1.11, 1.34 and 1.11 in the four selected energy bands.
Exact energy endpoints are in the machine report. Rounded band labels must not replace those endpoints.
Larger populations preserve the broad disagreement. Some energy endpoints have much larger ratios than the median.
This observation does not identify nuclear data as the sole cause. Source modelling, detector response and benchmark interpretation also require checks.

Chromium tests one constituent of stainless steel. It does not validate the stainless316 alloy.
The FNG-SS case remains an unmet validation requirement. Public descriptions identify the experiment, but the complete verified runnable package was not acquired.
The current [NEA SINBAD distribution](https://www.oecd-nea.org/jcms/pl_32139/sinbad-shielding-integral-benchmark-archive-and-database) has access conditions.
We did not invent a substitute 316 benchmark or infer measured results from an abstract.

### Corrections to the benchmark path

The public copper OpenMC materials XML contains placeholder isotopes. It represents copper as Cu63 alone and steel as Cr50 alone.
The accompanying MCNP deck contains full compositions. The runner reads those compositions and retains the published geometry and density.
In simple terms, the geometry was usable, but its material template was incomplete.
This is preferable to guessing an alloy or treating the template as a validated input.
A regression test checks Cu65 and the steel constituents.

The first plot attempt divided by zero for zero measured bins. A ratio does not exist when its denominator is zero.
The plot now excludes those individual ratios. The raw comparisons retain the measurements and predictions.
Energy-band integrals include calculated contributions in zero-measurement bins. Omitting those contributions would bias the comparison.
A synthetic regression case checks both behaviours.

The CSV Error column has unconfirmed absolute/relative semantics in this local reproduction.
The final analysis retains its raw values. It does not plot experimental error bars or assign statistical acceptance.
This avoids an unsupported uncertainty conversion. It does not resolve the underlying uncertainty documentation.
Reports v1 and v2 used an unverified relative-error assumption. Report v3 also omitted zero-measurement contributions from band integrals.
Use report v4. The native transport calculations did not change during these analysis corrections.

## Sensitivity results

We calculated 16 one-at-a-time points per backing, including the baseline. All ranges are declared assumptions.
The deposited-power history stays fixed. These studies test thermal and elastic response, not plasma or target-composition feedback.
The source export has prompt radiation off. These sweeps must not be described as a new combined nuclear-heating qualification.

| Assumption | Copper peak K | Stainless316 peak K |
| --- | ---: | ---: |
| Nominal | 310.60 | 317.07 |
| Beam radius × 0.7 | 326.72 | 340.52 |
| Beam radius × 1.2 | 305.73 | 310.19 |
| Flow 0.075 kg/s | 315.69 | 322.24 |
| Flow 0.2 kg/s | 302.72 | 309.14 |
| Contact resistance 0.0001 m² K/W | 311.63 | 324.34 |
| Cooling stops at 5 s | 440.27 | 440.83 |
| Adiabatic bound from 0 s | 530.31 | 545.25 |

The cooling-loss model removes wall heat transfer. It is an adiabatic bound, not a stagnant-fluid calculation.
Its high solid temperatures need material-phase and damage models. A coolant temperature limit alone does not validate the solid material.

Clamping changes the nominal sampled elastic stress from 14.88 to 45.26 MPa for copper.
For stainless316, it changes from 46.64 to 105.56 MPa. Support assumptions therefore matter independently of temperature.
These are elastic model stresses, not allowable stresses or lifetime estimates.

The ranges also include backing conductivity ×0.5 and ×2, film conductivity 1–10 W/m/K, and film modulus 10–40 GPa.
The chosen ranges are not measured distributions. Do not assign probabilities or confidence intervals to them.

### Combined assumptions

The combined cases vary beam radius, flow, both conductivities and contact resistance together.
They use 32 radial cells, 32 coolant cells and a 0.003125 s maximum time step.
Independent radial, coolant and time refinements each change the retained-time temperature curve by less than 0.05 K.

| Combined case | Copper peak K | Stainless316 peak K |
| --- | ---: | ---: |
| Concentrated heating, lower cooling | 339.64 | 378.89 |
| Broad heating, higher cooling | 299.86 | 302.09 |

Copper stays cooler in both matched cases. Two combined cases do not establish a global performance bound.

## Remaining numerical gaps addressed

Five initial one-at-a-time points failed the 0.05 K temperature screening gate.
We reduced the time step and increased the radial resolution. All five then passed independent finer checks.
The gate did not change. Old failed outputs remain available.

The baseline now also has independent three-level coolant, thermal-depth and radial-mechanics studies.
Depth refinement conserves the existing piecewise deposited source. It does not refine the source physics.

| Check, last pair | Copper temperature difference K | Stainless316 temperature difference K |
| --- | ---: | ---: |
| Coolant 16 → 32 cells | 0.037079 | 0.037069 |
| Thermal depth ×2 → ×4 | 0.000019 | 0.000468 |
| Radial 32 → 64 cells | 0.000800 | <0.000001 |

The last radial pair changes sampled stress by 0.047% for copper and 0.251% for stainless316.
The declared stress screening gate was 5%. These results do not establish a continuous-time stress maximum.
Use at least 32 coolant cells for subsequent resolved scenario campaigns. The old recorded app cases remain unchanged and explicitly conditional.

## Next physics work

1. Resolve benchmark experimental error semantics and detector response. Compare a second evaluated nuclear-data library without fitting the source.
2. Obtain a complete public or properly licensed FNG-SS dataset. Validate alloy transport directly.
3. Use beam footprint, flow, contact and support sensitivity to prioritize measurements or better justified literature ranges.
4. Add constitutive material and interface models before interpreting cooling-loss stress as a failure prediction.
5. Couple beam delivery and target source feedback. Current beam-envelope screens do not set the accepted target source.
6. Finish activation branching, excitation-energy accounting and delayed thermal convergence. The published prompt spectrum comparisons do not qualify decay heat.
7. Keep blanket breeding, full power-cycle and centrifuge qualification as separate unmet requirements.

## Reproduction and checks

Use the native environment at `/Users/noahs/Developer/salamander-env/envs/moose/bin/python`.
No Docker service or new scientific environment is required.

The source directory is `scientific/reactor-engineering`. Each producer requires fresh output paths.
Use `fetch_benchmarks.py`, then `published.py` for each element and seed. Use `compare_campaigns.py` after both populations finish.
Use `sensitivity.py`, then `refine_sensitivity.py` for failed points. Use `discretization.py` and `joint_sensitivity.py` for the additional checks.
Every CLI documents its positional arguments with `--help`.

The final report is `output/benchmark-sensitivity-report-v4/summary.json`.
Plots are in the same directory. Joint cases are in `output/joint-sensitivity-{copper,steel}-v1/summary.json`.
Discretization results are in `output/discretization-{copper,steel}-v1/summary.json`.
The input identity and nuclear-data audit files are in `output/published-benchmarks`.

Checks run:

- Native `python -m unittest discover -s scientific/reactor-engineering -p 'test_*.py'`: 19 passed.
- Four native OpenMC geometry-debug runs: completed; no overlaps reported.
- `npm run typecheck`: passed.
- `npm run build`: passed; existing bundle-size advisory remains.
- `git diff --check`: checked at closeout.

The reusable engineering source was hidden by the repository-wide scientific-directory ignore rule.
A narrow exception now exposes Python source and scenario JSON in this directory. Generated fields and other scientific work remain excluded.
No commit, remote publication, or change to live physics qualification was made.
