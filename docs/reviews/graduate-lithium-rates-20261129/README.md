# Assumed-Maxwellian lithium ionization rates

Date: 29 November 2026, Pacific time.

## Decision

Valence-channel rates pass the declared numerical screens at all seven assumed electron temperatures.
Inner-shell rates fail at 0.5, 1, 2, and 5 eV.
Keep the failed results. The complete rate packet is not numerically admitted.
No result establishes physical ion fraction, conductivity, or discharge sustainment.

The [protocol](../../requirements/studies/S-01-SEPARATION.md) declares temperatures, quadrature levels, and criteria before execution.
The [cross-section review](../graduate-electron-data-20261129/README.md) gives the theoretical source and its physical limits.

## Equations and implementation

The [Rust reference](../../../scientific/electron-applicability/lithium_rates.rs) integrates each subshell independently.
For Maxwellian electrons, the energy probability density is

`f(E) = 2 sqrt(E) exp(-E/Te) / (sqrt(pi) Te^(3/2))`.

With E and Te in eV and electron mass me in kilograms, the rate is

`k = sqrt(8 e / (pi me)) Te^(-3/2) integral[sigma(E) E exp(-E/Te) dE]`.

Here e converts eV to joules. Cross sections use square metres; k uses cubic metres per second.
The distribution assumes isotropic thermal electrons and stationary neutral targets.
It does not calculate the actual electron distribution in crossed fields.

Composite Simpson quadrature splits at 5.393, 10, and 64.9 eV.
It uses 256, 512, and 1,024 intervals per segment, with upper energies of 1,000 and 2,000 eV.
Six Rust tests pass, including published-fit controls, cubic exactness, and a finite-interval constant-cross-section Maxwellian integral.

## Threshold sensitivity

The table gives the fraction of the calculated 2s rate contributed below 10 eV.
These are model contributions, not bounds on physical error.

| Assumed Te (eV) | 2s rate (m³/s) | Below-10-eV contribution |
| --- | --- | --- |
| 0.5 | 1.56136e-18 | 99.94% |
| 1 | 4.21122e-16 | 96.44% |
| 2 | 7.19747e-15 | 76.44% |
| 5 | 3.97315e-14 | 36.58% |
| 10 | 6.81306e-14 | 16.95% |
| 20 | 8.44362e-14 | 7.29% |
| 50 | 8.52434e-14 | 2.34% |

The source paper identifies disagreement below about 10 eV.
Thus, low-temperature rate predictions depend strongly on its problematic energy interval.
Numerical quadrature agreement cannot remove that physical data limit.

## Retained numerical failure

At low Te, the inner-shell contribution is concentrated just above its 64.9 eV threshold.
The uniform grid over the long final segment does not resolve this narrow contribution.
The finest inner-shell refinement changes are about 90.8%, 48.1%, 9.36%, and 0.303% at the four failed temperatures.
The required maximum is 0.1%.
This diagnoses a quadrature limitation; it does not imply a large physical inner-shell rate.

The independent reference uses adaptive quadrature in `x = (E - threshold) / Te`.
It removes the small constant threshold Boltzmann factor from the integrand and restores it afterward.
Both methods use the same theoretical fits. This is numerical verification, not independent physical validation.

Changing the upper energy also changes uniform-grid spacing at fixed interval count.
Where quadrature fails, the cutoff comparison cannot identify omitted-tail error separately.
Do not treat it as a proven tail bound.

## Evidence and next work

- [All 42 rate rows](../../../output/graduate-lithium-rates-20261129/rates.csv).
- [Per-channel screens and adaptive comparisons](../../../output/graduate-lithium-rates-20261129/evidence.json).
- [Independent quadrature script](../../../output/graduate-lithium-rates-20261129/audit-rates.py).
- [Rust test results](../../../output/graduate-lithium-rates-20261129/tests.log).

Next, declare a threshold-scaled Rust integration study before replacing the failed method.
Keep each subshell separate and retain the uniform-grid failure as evidence.
Before chemistry integration, establish near-threshold data, excitation, reverse reactions, transport losses, and charge-state branching.
Do not infer a steady ion fraction from the forward ionization rate alone.

## Final checks

Rust 1.100.1 runs six tests successfully, including the three inherited cross-section tests.
The separate adaptive calculation records differences for every positive subshell rate.
Both project typechecks, build, site asset check, and `git diff --check` passed.
The build retains its bundle-size warning. No app model or browser behavior changed.

## Subsequent correction

The [threshold-scaled follow-up](../graduate-lithium-rates-scaled-20261129/README.md) passes all fourteen subshell numerical screens.
It retains this failed uniform-grid study and preserves the default command's output.
The correction does not change the physical data or discharge limitations above.
