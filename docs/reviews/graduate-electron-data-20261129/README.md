# Electron-data admission and lithium ionization reference

Date: 29 November 2026, Pacific time.

## Decision

A published lithium ionization fit is now available as an offline Rust reference.
It does not determine electron energy, conductivity, ion fraction, or discharge sustainment.
Keep the live app unchanged and S-01.03 open.

## Evidence checked

[NIST's lithium holdings](https://physics.nist.gov/cgi-bin/Ionization/atom.php?element=Li) list excitation transitions and a 5.3917 eV ionization energy.
That page does not provide a linked lithium ionization table.
The general BEB database description does not establish that every element has an available BEB ionization dataset.

[Younger (1982)](https://doi.org/10.6028/jres.087.006) supplies separate theoretical 2s and 1s ionization fits and exchange-calculation table values.
The fits use thresholds of 5.393 and 64.9 eV.
Their cross-section unit is 10⁻¹⁶ cm², equal to 10⁻²⁰ m².
The author reports disagreement with experiments below about 10 eV.
Therefore, successful formula reproduction does not establish accurate near-threshold rates.
The [retained paper](../../../output/graduate-lithium-ionization-20261129/younger-1982.pdf) preserves the source.

## Implementation and checks

The [Rust reference](../../../scientific/electron-applicability/lithium_ionization.rs) reproduces equations 1 and 2.
It returns separate subshell cross sections in square metres.
It returns zero below each threshold and rejects negative or nonfinite incident energies.
The command validates all requested energies before printing CSV rows.
No external crate or Python numerical loop is required.

Three Rust tests pass:

- Twelve published exchange-table comparisons agree within the declared 3% fit-reproduction tolerance.
- Threshold and invalid-input controls pass.
- A 0–2,000 eV grid gives finite, nonnegative cross sections.

The 3% tolerance tests approximation to the paper's scattering calculations. It is not an experimental uncertainty estimate.
The [CSV](../../../output/graduate-lithium-ionization-20261129/cross-sections.csv) includes theoretical values below 10 eV for inspection.
Those values are not admitted as validated discharge coefficients.
The evaluator does not provide a validated extrapolation beyond the checked range.
Inner-shell vacancy production also needs an explicit charge-state branching assessment before use in a species balance.

The first build attempt could not find `rustc` on PATH.
The rerun used `/Users/noahs/.cargo/bin/rustc`, version 1.100.1.
This was an environment-path error, not a failed cross-section comparison.
The local stable toolchain lacks `rustfmt`; no formatter check is claimed.

## Existing solver boundary

The [existing electron-energy adapter](../../../scientific/electron-applicability/README.md) binds retained argon LoKI-B++ runs to exact unmagnetized conditions.
It separates electron power channels and preserves their numerical screens.
It does not admit magnetic corrections or lithium data.

The [LoKI documentation](https://nprime.tecnico.ulisboa.pt/loki/tools.html) distinguishes electron kinetics from the global chemistry calculation.
[LoKI-MC](https://github.com/LoKI-Suite/LoKI-MC) supports DC magnetic fields, subject to its required scattering and operating inputs.
Tool support alone does not supply an applicable lithium collision set or validation.
No new solver installation or native chemistry campaign occurred in this step.

## Equations and data still required

The following rows define the minimum model chain. They are implementation requirements, not claims from the ionization paper.

| Balance or observable | Required inputs and checks | Current admission |
| --- | --- | --- |
| Electron energy distribution | Neutral-frame electric field, magnetic field, elastic/angular scattering, excitation, ionization, electron collisions, and boundary losses | Existing argon B=0 reference only; magnetic lithium admission open |
| Ion/electron number | Forward rates, recombination, excited-state populations, transport, wall losses, and charge-state branching | Two ground-state ionization fits reproduced; complete reaction set open |
| Electron energy | Field work, inelastic thresholds, elastic transfer, electron transport, and sheath losses | No lithium energy closure |
| Neutral and ion momentum | Species-specific momentum transfer and charge exchange over the relevant relative-energy range | Synthetic model coefficients remain prescribed |
| Conductivity tensor | Electron distribution and collision physics with the same neutral-frame fields | Scalar input and prescribed anisotropy remain assumptions |
| Optical rotation comparison | Populations, line emissivity, line of sight, and spectral estimator | Existing restricted observation operators; applicability remains open |

A Maxwellian rate integral can test quadrature and source sensitivity under an assumed electron distribution.
It cannot replace the electron kinetic calculation or select the actual electron temperature.
Before using such rates, measure how much comes from the paper's problematic near-threshold interval.
Keep ionization energy losses separate from immediate neutral-gas heat.
Include reverse reactions and transport before predicting a steady ion fraction.

The next useful result is a source-bound rate-integration study with analytic quadrature controls and a near-threshold contribution analysis.
Complete the collision-set and magnetic applicability review before connecting a discharge closure to the app.

## Reproduction and final checks

Use Rust 1.100.1 with edition 2024. The [evidence record](../../../output/graduate-lithium-ionization-20261129/evidence.json) records commands, artifact hashes, and test results.
The [independent CSV audit](../../../output/graduate-lithium-ionization-20261129/audit-csv.py) passes all fifteen rows.
Both project typechecks, the build, and the site asset check passed.
The build retains its bundle-size warning. `git diff --check` passed.
No browser behavior changed in this offline reference step.
