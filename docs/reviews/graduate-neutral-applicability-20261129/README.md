# Open neutral phase and transport applicability

## Decision and scope

Keep the open thermal calculation as numerical evidence only.
Its admitted equations conserve the declared species, momentum, and energy quantities.
Those checks do not determine whether lithium remains an atomic gas or whether one temperature describes a real flowing vessel.
The six finest endpoints need phase-transfer and spatial-transport evidence before physical admission.

This review applies the [declared applicability screen](../../requirements/studies/S-01-NEUTRAL-APPLICABILITY.md).
It does not change app defaults, reject all lithium plasmas, or predict a condensation rate.
The app already has a separate lithium saturation reference with its selected liner temperature.
That reference must not be replaced by the 500 K wall used in these offline cases.

## Traced model gap

The open thermal reference evolves normalized neutral inventories and a uniform temperature.
It has reflecting radial transport boundaries plus distributed feed and two volume-removal regions.
Its wall conductance transfers energy without transferring lithium atoms.
There is no surface inventory, sticking coefficient, evaporation source, latent heat, or isotope-dependent surface model.
Thus numerical conservation describes the specified closed-to-wall particle model, not a qualified physical wall.
A calculated temperature also cannot establish the assumed mixing law or transport coefficients.

The screen is a separate Rust diagnostic of those assumptions.
It reuses the published vapor-pressure relation already present in TypeScript.
A diagnostic is appropriate here because an unmeasured sticking coefficient would not become valid through a new loss equation.
The next physical extension must expose and test that surface uncertainty rather than assign an invented default.

## Conditional physical mapping

The calculation originally uses one reference inventory, not an apparatus particle count.
Map it to the earlier synthetic 10 Pa, 500 K inventory in a cylinder of radius 0.12 m and length 0.8 m.
With fixed total reference inventory, mean pressure becomes `p = 10 T/500 Pa`.
This is an explicit scenario mapping, not a measured device state.
Use `(0.0759×6 + 0.9241×7) u` as the bulk mean mass.
Isotope-specific transport and surface properties are not supplied by that mean.

The wall temperature is 500 K in every retained thermal case.
The endpoint gas temperatures range from 501.103 to 602.903 K.
Mapped mean pressures range from 10.0221 to 12.0581 Pa.
No local density or temperature boundary layer is reconstructed from a bulk mean.

## Primary sources and definitions

The [NIST WebBook lithium fit](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7439932&Mask=4) attributes its coefficients to Hicks (1963).
Use `log10(p/bar) = 4.98831 - 7918.984/(T-9.52)` over 298.14–1599.99 K.
Convert bar to Pa explicitly.
The fitted equilibrium pressure at 500 K is 6.96521e-7 Pa.
This pure-lithium equilibrium reference is not a sticking or nucleation measurement.

[Bouledroua (2006)](https://www.jspf.or.jp/JPFRS/PDF/Vol7/jpfr2006_07-217.pdf) gives dilute monatomic lithium transport fits over 100–3000 K.
Use viscosity `3.14e-8 T^0.863 Pa s` and conductivity `1.398e-4 T^0.863 W/(m K)`.
The isotope composition is unstated; these are bulk screening proxies, not validated isotope coefficients.
The thermal conductivity must not replace the prescribed isotope mass diffusivity.

[Sharipov and Seleznev (1998), Eq. 2.3](https://srd.nist.gov/jpcrdreprint/1.556019.pdf) defines a viscosity-based mean free path.
Use `lambda_mu = (mu/p) sqrt(pi k T/(2m))` and report `lambda_mu/R`.
This convention is a transport length, not an independently measured collision distance.
A small bulk value alone does not resolve local gradient or surface-boundary Knudsen numbers.

The conduction proxies use `t_r,Cv = (3nk/2)R²/k_g`, `t_r,Cp = (5nk/2)R²/k_g`, and `t_z,Cp = (5nk/2)L²/k_g`.
They are characteristic estimates, not solved spatial heat-transfer modes.
Rigid rotation does not by itself mix radial or axial temperature differences.

## Phase and transport results

| Quantity across six endpoints | Minimum | Maximum |
| --- | ---: | ---: |
| Mean pressure / saturation pressure at gas temperature | 2.74442e4 | 1.32369e7 |
| Uniform-box arrival / equilibrium-return wall flux | 1.43729e7 | 1.57654e7 |
| Bulk viscosity-based Knudsen number | 0.005427 | 0.005804 |
| Radial Cp conduction time / residence time | 0.004107 | 0.481746 |
| Axial Cp conduction time / residence time | 0.182524 | 21.4109 |

The gas-temperature saturation ratio and the wall flux comparison answer different questions.
A hotter gas does not change the saturation pressure of a wall that remains at 500 K.
The half-range Maxwellian normal arrival speed is `sqrt(kT_g/(2 pi m))`.
With an equilibrium wall reference, return/arrival flux ratio is `r = [p_sat(T_w)/p] sqrt(T_g/T_w)`.
These formulas assume a uniform gas at the surface; the actual rotating-wall density is not used.
They therefore do not supply the vessel's surface flux or an actual loss rate.

The bulk Knudsen values provide some continuum context but cannot establish uniform temperature.
For the shortest residence cases, the axial conduction proxy exceeds residence time by approximately 21 times.
Uniform-volume injection is a strong imposed mixing assumption; it cannot certify a localized physical inlet.
The radial ratio also approaches 0.48 for those cases.
No universal validity boundary follows from these timescale ratios alone.

## Conditional wall-loss sensitivity

Consider a separate closed, uniform, fixed-temperature box with the same volume and total side/end area.
Let a common unknown multiplier alpha scale the reference sticking and return fluxes.
Then its normalized inventory obeys `dn/dt = -alpha (n-r)/t_hit`, with `t_hit = V/[A sqrt(kT_g/(2 pi m))]`.
Its initial fractional loss after one residence time is `(1-r)[1-exp(-alpha tau/t_hit)]`.
This auxiliary box has no feed, rotation, density boundary layer, or evolving surface composition.
It must not be interpreted as a solved wall boundary for the thermal reference.

The alpha values that produce 1% loss range from 3.09e-7 to 3.39e-5 in that box.
They are sensitivity thresholds, not measured probabilities or uncertainty bounds.
No evidence here establishes that the actual coefficient is below those values.
A unit coefficient is not an admitted real-surface default either.
The useful conclusion is that surface data or a bounded surface study is necessary before neglecting wall transfer.

## Verification and reproduction

Three Rust tests pass for the fit domain, inverse isobars, pressure scaling, and the conditional loss threshold.
An independent Python calculation checks every diagnostic quantity for all six endpoints.
It integrates the half-range Maxwellian flux and directly integrates the auxiliary box equation.
The largest relative formula difference is 1.78e-15, below the declared 1e-10 criterion.
The existing TypeScript vapor-pressure function agrees at endpoints and fit boundaries and returns unavailable outside its range.
The audit also rejects an older isothermal CSV schema and a duplicate finest endpoint.
These checks establish arithmetic and input identity, not experimental validity.

Run from the repository root:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/applicability.rs -o /tmp/neutral-applicability-tests
/tmp/neutral-applicability-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/applicability.rs -o /tmp/neutral-applicability
/tmp/neutral-applicability output/graduate-open-thermal-20261129/results.csv > output/graduate-neutral-applicability-20261129/results.csv
npx tsx scientific/continuous-extraction/export_applicability.ts > output/graduate-neutral-applicability-20261129/typescript-vapor.json
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_applicability.py
```

The retained directory includes the TypeScript comparison export and the independent `audit_applicability.py` results.
The commands above reproduce the export before running the independent audit.
Source documents, URLs, document hashes, source/input hashes, test output, and environment identities remain in `output/graduate-neutral-applicability-20261129`.

## Requirements that remain open

S-01.03, S-01.05, S-01.06, and G-03 remain open for physical admission.
Measure or bound surface sticking, desorption/evaporation, isotope fractionation, and phase-transfer energy under applicable wall conditions.
Check local density/temperature gradients and source geometry before selecting a continuum or kinetic transport extension.
Obtain or bound neutral transport and wall accommodation independently of a desired product result.
Keep those requirements separate from electron kinetics, discharge closure, product-assay validation, and human review.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
`git diff --check` passed. The existing build chunk-size warning remains.
This diagnostic changes no browser execution path; no browser test was needed.
