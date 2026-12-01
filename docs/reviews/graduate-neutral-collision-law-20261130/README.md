# Neutral-lithium collision-law ambiguity

## Problem and cause

The wall-loss study needs a neutral collision model as the gas density changes.
The existing particle collision path treats charged-particle scattering.
A lithium viscosity fit does not supply a complete neutral collision law.
Viscosity constrains one weighted angular moment, not every scattering direction or transport moment.
Thus matching viscosity alone cannot establish the correct momentum transfer.

## Source check

[Bouledroua 2006](https://www.jspf.or.jp/JPFRS/PDF/Vol7/jpfr2006_07-217.pdf) supplies the monatomic viscosity fit and viscosity collision integral.
The stated fit covers 100–3000 K. Its calculation uses singlet and triplet interatomic potentials.
This source is not a direct experimental calibration of our selected isotope and operating geometry.
Its transport integral does not uniquely specify a differential scattering distribution.

[SPARTA documentation](https://sparta.github.io/doc/collide.html) defines separate viscosity and angular parameters for its VSS model.
Alpha = 1 gives the isotropic VHS limit.
The [SPARTA implementation](https://raw.githubusercontent.com/sparta/sparta/master/src/collide_vss.cpp) provides an independent rate-form reference.
These sources support the conditional model family. They do not supply lithium-specific angular parameters.

## Change and result

A small offline Rust reference calibrates three angular laws to the same viscosity.
It retains the existing 7 u mass convention and uses alpha = 1, 1.5, and 2.
Independent SciPy angular and energy quadratures check all 12 temperature/alpha rows.
The [protocol](../../requirements/studies/S-01-NEUTRAL-COLLISION-LAW.md) gives the derivation and predeclared budgets.

All viscosity, angular, and momentum-ratio checks pass within 1e-8 relative error.
The largest observed error is below 7e-16.
All four Rust tests pass. Four malformed persisted-data controls are rejected.
The standalone non-test compile reports one unused angle-sampling function; the angle tests exercise it.

For the same viscosity, the momentum-transfer cross sections have ratios 1, 7/9, and 2/3.
These ratios hold at each of the four sampled temperatures.
This establishes an ambiguity within the selected model family, not experimental bounds on the real gas.
Do not assign these three cases probabilities without supporting evidence.
Thermal conductivity derived from the same monatomic viscosity relation does not provide an independent angular constraint.

## Decision and next work

Keep all three angular cases for a conditional sensitivity campaign.
Before choosing a physical law, obtain applicable diffusion or differential-scattering evidence, or bound the output sensitivity sufficiently for a declared decision.
First verify elastic pair momentum/energy, angular sampling, collision rates, and thermal equilibrium.
Then check the absorbing-cylinder calculation across density, timestep, cells, and particle counts.
The existing collisionless limit remains an independent boundary check.
No new physical result enters the app.

## Reproduction

Compile `scientific/continuous-extraction/neutral_collision_law.rs` with Rust 1.100.1, edition 2024.
Run its declared campaign into `output/graduate-neutral-collision-law-20261130/results.csv`.
Compile the same source with `--test` and run its four tests.
Run `audit_neutral_collision_law.py` with the local MOOSE environment Python.
The output directory retains results, test logs, hashes, independent comparisons, and final repository check logs.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains the existing large-chunk warning. Retained logs have trailing whitespace removed.
