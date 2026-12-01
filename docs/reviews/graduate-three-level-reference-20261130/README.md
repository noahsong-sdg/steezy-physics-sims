# Coupled three-level radiation reference

Date: 30 November 2026. Status: fixed continuation complete, 16/16 requested cases pass; no spatial or physical admission.

## Gap and implementation

The prescribed-field population model can respond to light, but does not determine that light from the populations.
Independent two-level lines also cannot represent changes in their common atomic inventory.
In simple terms, emission through one transition can change how another transition absorbs and emits.

Add a separate synthetic three-level reference with the [declared equations and sixteen cases](PROTOCOL.md).
It solves all cell populations against their three line radiation fields together.
Each field uses analytic cell-integral kernels, Gaussian frequency quadrature, and population-dependent opacity.
All lines share the same physical grid and normalized atomic populations.
The line depths are tied to Einstein rates, statistical weights, frequencies, and a common fractional width.
This supplies a reference target before changing or claiming agreement with a native multilevel implementation.
It uses no restricted lithium data or app integration.

## Initial failure and solver change

The initial unrestricted root solver passes ten cases and fails six; see [retained initial results](initial-summary.json).
Five failures terminate on invalid trial populations or opacity. One returns a large population residual and fails energy balance.
The source and all raw initial outputs remain in the local initial-reference directory.
Their source identity is retained separately from the revised script.

The [prospective follow-up](SOLVER-FOLLOWUP.md) replaces unrestricted roots with bounded least squares.
The population parameterization preserves positive populations and decreasing population per statistical weight.
The numerical box prevents nonrepresentable trial excursions.
It also introduces an explicit qualification boundary: a bound-active solution remains failed.
This is a solver change, not a change to physical rates, equations, or acceptance thresholds.
The library's `rootSuccess` field reports its termination flag only; `passed` additionally requires residual, energy, normalization, and bound-distance criteria.
A successful termination can therefore remain a failed scientific case.

The population residual divides each level's net inflow by its summed positive inflow and outflow.
This protects low-population balances rather than scaling every level by a large common transition rate.
Two independent energy checks compare escaped boundary power with collision transfer and net radiative exchange.
Their boundary calculation uses exponential-integral kernels; it does not recover escaped power from the population equations.

## Checks

`python -m unittest discover -s scientific/electron-applicability -p 'test_three_level_reference.py'` passes six tests in the scientific environment.
They check uniform grey and Gaussian boundary normalization, line-depth factors, collision and Planck detailed balance, the numerical population box, and a previously failed low-collision case.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` pass.
The build retains its existing large-chunk warning.

The changed path is a separate Python reference with no app calculation, public input schema, saved-run migration, network request, or external-data permission change.
Its intended role is an independent reference; native numerical work remains in Rust.
The active fine-slab native source remains unchanged.

## Reproduction and limits

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/check_three_level_reference.py docs/reviews/graduate-three-level-reference-20261130/summary.json /Users/noahs/Developer/plasma-private-data/three-level-reference-bounded-20261130
```

Use a new raw directory for a new run; retain the existing failures.
A missing final summary or unresolved case prevents reference acceptance.
Even a fully passing eight-cell reference would establish neither spatial resolution nor methodologically independent native agreement.
Real rate accuracy, inversion regimes, overlapping lines, continua, cylindrical geometry, charge balance, electron-energy feedback, and app admission remain open.

## Bounded campaign result

The [bounded summary](summary.json) records fourteen passing cases and two failures.
All sixteen raw-output hashes and the source hash were verified.
The failures are theta=1, q=0.001, tau=1 (bound-active, residual 0.943),
and theta=5, q=0.001, tau=100000 (residual 1.87e-5).
Both fail collision-energy balance despite optimizer termination.
The exact bounded source is retained as `bounded-reference.py` in the private raw directory.
The [fixed continuation protocol](CONTINUATION.md) defines the next solver test.

## Fixed continuation implementation

The separate `check_three_level_continuation.py` runner implements the declared
path. Its initial state solves the normalized three-state collision plus
spontaneous-decay generator with no incident radiation. Each accepted parameter
vector initializes the next depth. A failed step stops that theta/q path.
Every attempted step is written before the final summary; requested cases and
bridge cases remain distinct. No equations or acceptance limits change.
The default LTE-started reference call remains available for reproduction.

Nine tests pass with:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scientific/electron-applicability -p 'test_three_level*.py'
```

The added tests check all-level thin balance, the fixed path, accepted-state
handoff, failure stopping, and the formerly failed unit-depth case.
Both typechecks, build, and site checks pass; the existing chunk warning remains.
The full continuation campaign completed in a fresh private directory:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/check_three_level_continuation.py docs/reviews/graduate-three-level-reference-20261130/continuation-summary.json /Users/noahs/Developer/plasma-private-data/three-level-reference-continuation-20261130
```

The completed result is recorded below. This reference does not change app behavior,
saved data, external data access, or physical admission.

## Completed continuation result

All sixteen requested cases and all 108 attempted bridge solves pass the unchanged
criteria. See the [continuation summary](continuation-summary.json).
Every bridge raw-output hash, the manifest, and all three recorded source hashes
were verified after completion. Exact source copies remain in the private raw
directory. The earlier unrestricted and bounded failure campaigns remain intact.

Across all 108 solves, maximum absolute population residual is 1.88048e-12,
maximum relative energy discrepancy is 3.10026e-9, and minimum distance from
a numerical parameter bound is 2.27513. The respective limits are 1e-10,
1e-7, and greater than 1e-4. Normalization and positive-opacity checks pass.
The two previously failed bounded cases now satisfy the original equations
without changes to rates, bounds, quadrature, or acceptance limits.
This supports starting-state sensitivity as the cause of those solve failures.
It does not establish solution uniqueness or physical time stability.

The reference is now available for an independent native comparison on the same
eight-cell grid. Spatial convergence, real atomic rates, charge and electron-energy
feedback, cylindrical geometry, physical validation, and app admission remain open.
