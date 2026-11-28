# Charged decay emission and thermal comparison

Date: 2026-11-27

This continuation establishes a conditional bound on unknown charged-particle deposition in the cell-averaged thermal model.
It does not establish particle ranges or microscopic surface temperatures.
The delayed extension remains unqualified for app publication.

## Problem and execution path

The inventory histories report recoverable decay emission.
The photon calculation transports photons, but it does not transport beta particles, alpha particles or decay recoils.
Local deposition is not established in the dilute 1 µm film.
In simple terms, emitted energy does not say where the material gets hot.

`charged_bound.py` uses the evaluated chain, depth-dependent rates and explicit MT5 products.
`decay_envelope.py` bounds emission throughout irradiation and cooldown, including times between stored samples.
`charged_thermal.py` checks a conservative comparison source in native MOOSE.
`verify_charged_conduction.ts` checks the same principle in the actual live conduction solver.
None of these checks publishes a delayed profile to the app.

## Time-uniform emission bound

Let P contain neutron production gains without parent losses.
Let C contain each parent and all its decay descendants, with evaluated daughter multiplicities.
The decay graph is acyclic. Its closure uses positive additions in decay order.
Every decay may finish immediately in this upper calculation.
Every neutron reaction retains its parent.

For irradiation duration T and initial inventory n0, the population envelope is:

\[
u=\sum_{k=0}^{\infty}\frac{T^k(CP)^k}{k!}C n_0.
\]

This overcounts production and bounds the known-state inventories through irradiation and later cooldown.
The calculation retains all possible primary fusion alpha particles from the start.
It also removes tritium consumption. Both changes increase the envelope.
Each neutron rate uses its mean plus five conservatively summed standard errors.
This is a conditional rate envelope, not a simultaneous confidence interval.

The positive series records a one-norm remainder below 1e-12 atoms per region.
It also includes an arithmetic allowance for the positive operations.
The calculation stops at unsupported states. The separate omitted-event gate still applies.
Reaction branches absent from the supplied chain remain outside this bound.

Multiplying a population envelope by a very large decay constant can give an unnecessarily loose power bound.
Instead, use the scalar decay equation:

\[
n_i'=f_i-\lambda_i n_i,
\qquad
\lambda_i n_i(t)\leq\lambda_i n_i(0)+\sup_s f_i(s).
\]

Apply this inequality in decay order, with neutron feed bounded by P u.
The resulting activity envelope is C(Λ n0 + P u), restricted to radioactive states.
This bounds a very short-lived product by its feed rate, without an invented power spike.
Evaluated mean recoverable energies and photon spectra convert activity to power.
The non-photon remainder bounds charged emission. It can also overcount other recoverable non-photon energy.

This method preserves the existing strict inventory solver.
It avoids replacing unverified escape fractions with assumed local deposition.
Analytical tests cover initial activity, fast products, secondary reactions, decay multiplicity and the irradiation/cooldown boundary.

## Deposition-location comparison

A fixed source at the front does not by itself establish a bound for an arbitrary moving deposition field.
The implemented comparison instead gives **every thermal cell the entire emission upper bound**, continuously.
Any nonnegative cell-averaged source with total power below that emission bound is smaller in every cell.
Positivity of linear conduction then bounds its response by the constant comparison source.
From zero temperature rise, the comparison's steady solution bounds its transient response.

For each cell center zi, the front-temperature resistance is:

\[
R_i=\frac{1}{A}\left(\frac1h+\int_{z_i}^{L}\frac{dz}{k(z)}
+R_{\mathrm{contact}}\,\mathbf1_{z_i< L_{\mathrm{film}}}\right).
\]

The comparison rise is Pmax Σ Ri.
This deliberately supplies more total energy than the physical source.
It bounds the app's finite-volume cell temperatures, including a deposition pattern that changes with time.
The bound grows with cell count. It does not establish a continuum hotspot limit.
The native checks therefore verify each comparison mesh separately; they do not claim convergence of the comparison power.

## Corrected decay-coverage bug

OpenMC's decay matrix includes emitted alpha particles and protons.
The previous reachability checks followed only the residual daughter nucleus.
A light product made only by decay could therefore evade the check for its own neutron reactions.

`activation_coverage.decay_products` now follows the residual and the native light products.
The strict inventory solver uses the same rule.
An unresolved residual still fails coverage; it is not converted to a stable state.
This is the smallest shared fix for the two checks that trace the same matrix.
Regression tests cover alpha production, proton production and an unresolved residual.

All four version-5 histories completed after this correction.
Their sampled total recoverable emissions match version 3 exactly at the retained times.
This does not prove that missing physical reaction branches are negligible.

## Native time-scheme correction

The first BDF2 comparison overshot its analytical steady limit by approximately 3.85 nK.
It failed the comparison check. The failed directory remains retained.
BDF2 does not guarantee a monotone response at finite time steps.

The new comparison runs use implicit Euler and independent time refinement.
This corrects the comparison's numerical behavior without loosening its bound check.
The existing prompt thermal study retains its original scheme.
Both native and live solver comparisons passed their steady-limit checks.

## Results

The table uses the larger bound from the two activation spectrum resolutions.
The thermal geometry, conductivities and coolant coefficient are the app scenario inputs.
They are not measured alloy properties.

| Conditional bound | Copper | Steel |
| --- | ---: | ---: |
| Charged/non-photon emission | 61.385 µW | 24.951 µW |
| Photon emission | 44.245 µW | 22.629 µW |
| Charged deposition, app 8-film/64-backing cells | 0.09151 mK | 0.03720 mK |
| All decay energy, same cellwise comparison | 0.15747 mK | 0.07093 mK |
| Retained prompt temperature budget | 0.44653 mK | 0.44658 mK |
| Conditional sum of prompt budget and all-decay comparison | 0.60400 mK | 0.51751 mK |

These conditional sums lie below the retained 1 mK target.
They do not close the missing-branch or excitation-energy gates.
The thermal bound also does not establish radiation dose, material activation accuracy or charged-particle ranges.

Completed checks:

- 32 native MOOSE cases: 8, 16, 32 and 64 cells per layer; steady and 32/64/128-step transient comparisons.
- 32 input-syntax checks with `hit validate`.
  The installed HIT utility has no `check` subcommand; its source confirms `validate` as the equivalent command.
- Native time-refinement differences decreased at every mesh.
- Live conduction checks used the app's 8/64-cell geometry and 64/128/256 time steps per interval.
  A moving source stayed below the componentwise comparison.
- Live refinement differences decreased from 0.680 to 0.349 µK for copper, and from 0.276 to 0.142 µK for steel.
- 51 Python regression tests passed.
- `npm run typecheck`, `npm run build`, and the separate verification-script typecheck passed.
  The build retains the existing large-chunk warning.

## Remaining gates

The bound is conditional on the current chain and rate envelope.
The same-isotope inelastic channel is absent from OpenMC's depletion reaction list.
The local decay data contain Nb93_m1 and W183_m1, and the original transport evaluations contain nearby discrete inelastic levels.
Their production and higher-level cascade feeding need an explicit audit.
The existing rare-path gate does not cover a primary reaction branch absent from its chain.

The original ground-state reaction-Q ledger also needs excitation and cutoff accounting.
Time-dependent deposited profiles must then pass the final thermal and coupling checks before app publication.

## Evidence and reproduction

Evidence root: `/Users/noahs/Developer/fusion-framework-benchmark`.

- `activation-priority-{copper,steel}-v5-n{8,16}.json`: refreshed conditional omitted-event gates.
- `activation-history-{copper,steel}-v5-n{8,16}.json`: refreshed inventory histories.
- `charged-bound-{copper,steel}-v5-n{8,16}.json`: time-uniform emission and cellwise comparisons.
- `charged-thermal-campaign-v5.json`: all native comparison directories.
- `charged-live-conduction-v5-r2.json`: actual live solver checks and source hashes.
- `charged-verification-v5.json`: native, syntax, time, history and conditional budget summary.
- `charged-bound-tests-v5.log`, `charged-bound-typecheck-v5.log`, `charged-bound-build-v5.log` and `charged-live-typecheck-v5-r2.log`.

Use the isolated Python executable `/Users/noahs/Developer/salamander-env/envs/moose/bin/python`.
Run from the app root and use fresh output paths.

```sh
python scripts/salamander/charged_bound.py PARENT CHAIN LIBRARY SPECTRUM RATES PRIORITY OUTPUT
python scripts/salamander/charged_thermal.py BOUND SOURCE OUTPUT --cells 32 --steps 128
node --import tsx scripts/salamander/verify_charged_conduction.ts EVIDENCE_ROOT OUTPUT_JSON
python -m unittest discover -s scripts/salamander -v
```
