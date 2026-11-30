# Prescribed radiation in multilevel populations

Date: 30 November 2026. Declared before implementation and acceptance calculations.

## Gap and bounded change

The nine-state population generator adds spontaneous downward transitions only.
Its optically thin model corresponds to zero incident occupation; it does not contain absorption or stimulated emission.
Before coupling populations to transport, add externally prescribed, profile-averaged occupation for each radiative transition.
This verifies a missing rate term. It does not solve the radiation field or predict escaping power.

Keep the population solver, existing records, and zero-occupation behavior unchanged.
Add an optional `J upper lower occupation` record, where occupation is dimensionless.
It is the line-profile mean intensity divided by 2*h*nu^3/c^2 in the narrow-line approximation.
Require a matching Einstein A record and a density record; reject duplicate, negative, nonfinite, reversed, or unknown-transition occupation records.
No J record means zero prescribed occupation, retaining the previous model.
Do not infer an occupation from an optical-depth multiplier.

## Equations and primary basis

For statistical weight ratio r=g_upper/g_lower and mean occupation j:

```text
radiative upward frequency   = r*A*j
radiative downward frequency = A*(1+j)
```

Add both directed rates to the collision generator and its diagonal outflows.
Preserve exact old operation order when j=0.
The Einstein relations and multilevel statistical equilibrium are given in [Avrett's notes](https://lweb.cfa.harvard.edu/~avrett/nonltenotes.pdf), PDF pages 4–6 and 15–16.
The [ADF04 manual](https://open.adas.ac.uk/man/appxa-04.pdf) defines the source format used by the existing private study; do not redistribute its retained inputs or populations.
This new acceptance study uses public synthetic levels and rates.

For two states, with total collision frequencies C_up and C_down:

```text
p_upper = (C_up+r*A*j)/(C_up+C_down+A*(1+(1+r)*j))
```

For Planck occupation at the electron temperature, each directed pair obeys Boltzmann balance.
Thus the multilevel equilibrium must equal the normalized Boltzmann populations, independently of positive rate magnitudes.
With different bath temperatures, the prescribed radiation can heat or cool the maintained electron bath through the atoms.
Net radiative energy exchange is not spontaneous luminosity and is not escaped boundary flux.

## Synthetic cases and criteria

Use two states with weights 2,6 and energies 0,10000 inverse centimetres, collision strength 1, A=1e8/s, and electron temperature 10000 K.
Compare all occupations 0,0.01,1,100 and electron densities 1e14,1e18,1e22 per cubic metre against the analytic expression: 12 cases.
Require absolute population error <=1e-10.

Use three states with weights 2,6,10 and energies 0,10000,30000 inverse centimetres.
Collision strengths for pairs (1,0),(2,0),(2,1) are 1,2,0.5.
Einstein A values for those pairs are 1e7,2e6,8e6 per second.
Use electron temperatures 3000,10000,30000 K, densities 1e14,1e18,1e22 per cubic metre, and radiation temperatures 0.5,1,2 times electron temperature: 27 cases.
Set each line's prescribed occupation from its own gap and radiation temperature.
Compare native populations with independent directed-edge Python assembly: absolute error <=1e-10.
For the nine equal-temperature cases, additionally require Boltzmann agreement <=1e-10.
Require unit population within 1e-12, no population below -1e-12, normalized column and stationary residuals <=1e-12, and frequency-scale agreement <=1e-12 relative.
Require collision-plus-net-radiation energy residual <=1e-10, normalized by the sum of absolute directed energy fluxes.
This conservative residual does not establish relative accuracy in small net exchange.

## Compatibility and limits

Replay the 25 retained private zero-occupation radiation inputs and five earlier collision-only inputs with byte-identical outputs.
Test explicit zero J against the same old radiation command.
Test malformed records through the native executable and retain source/executable/input/output identities.
Use the narrow existing checks, then required repository typechecks, build, and site checks.
Do not change the active slab solver or its provenance during this separate population extension.
Keep self-consistent radiation transport, missing charge channels, electron-energy feedback, real rate accuracy, and app admission open.
