# Conditional lithium populations with photon escape

Date: 30 November 2026. Status: numerical checks pass; physical admission remains open.

## Problem and implementation

The earlier population model contains only paired electron collisions.
Those collisions enforce Boltzmann equilibrium in a maintained Maxwellian bath.
Spontaneous photon emission creates an additional downward transition that breaks that closed equilibrium.
In simple terms, an excited atom can emit light before another electron changes its state.

The Rust model now accepts electron-density records and spontaneous-decay records.
It converts collision coefficients to frequencies before adding spontaneous decay.
It then normalizes the combined generator and solves for stationary populations.
This extends the existing solver without adding a second population implementation.
The collision-only input and output formats remain unchanged.
The radiation output identifies its absolute frequency scale in inverse seconds.

The [ADF04 manual](https://open.adas.ac.uk/man/appxa-04.pdf), page 8, defines the first transition value as the Einstein decay coefficient.
The loader first checks the retained source hash and all original state and transition invariants.
The study uses five native temperatures and five prescribed electron densities.
No source interpolation occurs.
These density controls do not represent measured company conditions.
Raw values and populated outputs remain private.

## Derivation and energy balance

For level `i`, population inflow equals outflow at stationarity:

`0 = Σ[j≠i] (n_e C[j→i] + A[j→i]) p_j - p_i Σ[j≠i] (n_e C[i→j] + A[i→j])`.

Only downward spontaneous coefficients are present.
The populations sum to one because the model retains a fixed neutral inventory.
Multiply each state equation by its excitation energy and sum over states.
Each internal transition then contributes its energy difference times its directed population flux.
At stationarity, net electron collision energy input equals escaped photon power.

The maintained electron bath supplies this energy.
The model does not solve the power source that maintains that bath.
The energy residual uses the sum of absolute opposing collision energy fluxes and escaped power as its denominator.
It therefore measures a conservative ledger residual, not relative accuracy in a small net radiative power.

## Results

All 25 cases pass the unchanged [prospective criteria](RADIATION-PROTOCOL.md).
An independent SciPy implementation assembles directed transition edges and solves its own normalized linear system.
All native populations are positive.

| Error measure | Maximum |
| --- | --- |
| population_error | 3.3307e-16 |
| normalization_error | 2.2204e-16 |
| energy_error | 5.0079e-16 |
| column_error | 2.7762e-16 |
| stationary_error | 2.7756e-17 |
| scale_error | 4.4215e-16 |

The [aggregate record](radiation-summary.json) contains code and private-result identities.
The [compatibility record](radiation-compatibility.json) records the current Rust source identity.
All five collision-only output files remain byte-identical to the retained earlier outputs.
The [repeated absolute-scale campaign](radiation-absolute-repeat.json) passes all six synthetic cases.
Historical evidence and its earlier code identities remain unchanged.

## Analytic control and prediction exercise

For two states, write `k_up` and `k_down` for collision coefficients and `A` for spontaneous decay.
The stationary upper-state fraction is:

`p_u = n_e k_up / (n_e(k_up + k_down) + A)`.

When spontaneous decay dominates, `p_u ≈ n_e k_up/A`.
When collisions dominate, `p_u ≈ k_up/(k_up + k_down)`.
The latter ratio agrees with the two-state Boltzmann distribution.
The native tests check the full expression and both limits.
They also check zero radiation against the earlier collision-only command.

Before calculating, predict how doubling density changes the upper-state population in each limit.
Then derive the density where collision and spontaneous terms in the denominator are equal.
Explain why this density alone does not prove that emitted photons escape.
A complete answer must distinguish a transition-frequency comparison from an optical-depth calculation.
No learner assessment has yet been recorded for this exercise.

## Domain controls and verification

The native command rejects invalid or repeated density and radiation records.
It rejects radiation without an electron-density record.
It rejects reversed transitions, invalid state indices, negative rates, and nonfinite rates.
It also rejects an electron density whose collision frequency cannot be represented.

Three Rust tests and eleven Python tests pass.
The new Python tests execute the actual compiled native command.
They include twelve invalid-record controls and the analytic density limits.
The five-node collision study and six-case absolute-scale study pass after the extension.

## Physical limits

This study assumes a fixed neutral inventory and a prescribed Maxwellian bath.
It assumes that all photons escape and omits absorption and stimulated emission.
It omits ionization, recombination, transport, electron-energy feedback, and higher-level completion.
The numerical agreement does not establish those assumptions or the accuracy of the source rates.
Real radiation losses require opacity, boundary, inventory, and applicable atomic-data evidence.
Discharge closure and app admission remain open.

## Repository checks

`npm run typecheck` and `npm run typecheck:infrastructure` pass.
`npm run build` and `npm run check:site` pass.
The build retains its existing large-chunk warning.
`git diff --check` and the staged whitespace check pass.
These checks do not replace the physical admission requirements.
