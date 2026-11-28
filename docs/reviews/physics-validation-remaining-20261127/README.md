# Remaining physics gates: targeted checks

Date: 2026-11-27. All new results remain offline and unqualified.
Machine evidence: `output/physics-validation-remaining/`.
The previous [follow-up](../physics-validation-followup-20261127/README.md) remains the baseline.

## Benchmark discrepancies

The corrected spectrum alignment remains necessary. No source normalization was fitted.
`check_experimental_intervals.py` checks each converted measurement against the original IAEA energy interval, value and reported error.
There are no unexplained changes in the copper or chromium tables.
Five copper neutron entries change from 1e-38 to zero.
Three copper photon fields have explicit decimal rounding changes.
Both representations remain in `original-interval-check.json`.
These changes do not explain the remaining copper spectrum excess.
Confidence and covariance are not inferred from the error column.

The local ENDF/B-VII.1 calculation and archived ENDF/B-VIII.0 calculation still use different libraries.
A shared residual does not establish a shared cause.
The next useful comparison needs matched transport data and a documented detector response.
Do not fit a scale factor or alter measured values to obtain agreement.
Primary records: [IAEA OKTAVIAN](https://www-nds.iaea.org/conderc/oktavian).

## Deep steel sampling

**Problem.** The supplied weight windows do not give useful precision at the deepest threshold detectors.
A weight window splits or removes tracks while preserving their expected weighted contribution.
In simple terms, it spends more calculation effort on selected transport paths.
It changes sampling efficiency, not the physical source or cross sections.

**Trials.** `steel_sampling.py` multiplies the supplied windows by an explicit depth profile.
The first 250,000-history trial uses a 12 cm depth scale.
It improves some capture scores but leaves unstable fast-reaction tails.
The 6 cm trial applies stronger depth weighting.
It was terminated after 19 minutes 18 seconds, with batch 33 of 40 started.
Its inputs, partial log and explicit termination record are retained. No completed-run estimate is used.
Its large secondary banks demonstrate that depth-only weighting also spends effort far from the detector corridor.
The source model, material data and reaction definitions remain unchanged.

`steel_sampling_bounded.py` limits the focus downstream and releases it away from the source axis.
Its exact multiplier is `exp(-clip(y - 20 - hypot(x,z), 0, 70) / 6)`, with coordinates in cm.
Tests check spatial and energy-bin ordering, the downstream limit and the off-axis limit.
This targets a demonstrated sampling cost rather than increasing histories without checking their value.
It remains an exploratory importance function, not a computed adjoint solution.

The seed-1401 bounded trial completes 250,000 histories in 102.93 seconds.
Its deep gold capture scores have approximately 11–19% relative Monte Carlo errors.
Some deep threshold scores are nonzero but remain far below both experiment and the supplied high-history calculation.
Finite-sample error estimates do not establish rare-tail convergence.
An independent seed-1501 bounded trial completes in 96.69 seconds.
At aluminum cell 308, C/E changes from about 0.004 to 2.317 between the two seeds.
The latter relative error is approximately 99.5%.
All deep five-SE seed diagnostics pass because the estimated errors are large.
They do not establish useful precision or stable means.
Independent history refinement remains required.
See `steel-sampling-summary.json` for per-detector costs, scores and seed checks.
No detector is accepted merely because its tally became nonzero.

**Native control.** `window_control.py` checks transmission through a simple Fe56 slab.
The analog current is 0.51537 ± 0.00138 per source neutron.
Two independent weight-window currents are 0.51639 ± 0.00124 and 0.51842 ± 0.00126.
Both pass the declared five-combined-standard-error consistency diagnostic.
This checks the native weight-window execution path; it does not validate streaming tails.
A regression test also checks JSON serialization of the numerical comparison flags.

Primary records: [IAEA FNG streaming benchmark](https://www-nds.iaea.org/conderc/fng_str).
This remains a different experiment from the older homogeneous steel block.

## Stiff support convergence

**Problem.** Radial compliance alone leaves a rigid axial restraint at the back face.
Releasing that restraint with an axial spring still leaves an abrupt support edge.
In simple terms, the ideal support ends suddenly and concentrates force near its edge.
Peak strain therefore remains sensitive to the mesh.

**Fix.** `PlasticStructure` now has an explicit `back-spring` option with finite radial and axial stiffness.
A positive axial stiffness prevents free rigid translation.
Existing rigid-clamp and radial-spring modes retain their previous boundary conditions.
An optional cubic edge transition reduces stiffness smoothly to zero over a stated physical width.
Quadrature splits at the transition boundary and integrates the resulting polynomial exactly.
Tests check boundary work, free thermal expansion and invalid support parameters.

This represents a support length scale explicitly.
It avoids smoothing calculated stress or hiding a divergent peak with a cap.
It is appropriate only when the assumed support shape represents the intended mount.
No measured mount geometry or stiffness was supplied.

The coupon uses synthetic homogeneous properties, a 4 mm edge transition, and 1e13 Pa/m stiffness in both directions.
The temperature rises uniformly from 300 K to 350 K in 16 increments.
At 64 depth cells, radial refinement from 96 to 128 cells changes:

- Peak plastic strain: 0.001077480 → 0.001077033, approximately 0.041%.
- Integrated plastic work: 0.01622412 → 0.01622463 J, approximately 0.0031%.

Depth refinement at 128 radial cells changes peak plastic strain:
32 → 64 depth cells gives 0.001063433 → 0.001077033, approximately 1.28%.
At the smaller 32×32 mesh, 16 → 32 load increments change peak plastic strain by approximately 0.19%.
That load check does not establish time convergence at the finest mesh.
Radial stability does not close the independent depth and load-increment gates.
These results do not validate copper, steel, LiT, fracture or device lifetime.

Records: `clamp*.json` and native Python logs.
The untapered full-spring run predates the edge-transition extension; its exact execution-code hash was not recorded.
Later tapered runs record their model hash.

## Activation completeness

**Problem.** The inventory chain uses fixed tungsten branch fractions.
The original evaluations provide energy-dependent ground-state and metastable production for several channels.
In simple terms, different neutron spectra can produce different fractions of the long-lived states.
A fixed fraction can misstate their later radiation.

`state_production_audit.py` ranks explicit MF9/MF10 production from all initial material evaluations.
MF9 supplies product yields; MF10 supplies product cross sections.
The steel audit finds 87 explicit metastable entries, of which 22 have nonzero folded production.
The copper initial evaluations contain no such explicit entries.
That absence does not establish complete copper activation data.
Secondary parents and unreported branches remain outside this audit.

**Fix and diagnostic.** `branch_sensitivity.py` checks five tungsten channels against reviewed product identities.
It preserves total reaction rates and parent loss while changing residual branch fractions.
Neutron level identifiers are checked against explicit decay-state energy, state and half-life signatures.
They are not assumed to equal metastable name ordinals.
Tests check energy-dependent yields, production conservation and changed persisted inputs.

Three channels pass the 0.1% absolute-production consistency diagnostic.
The two other channels have maximum inconsistencies of about 0.26% and 0.19%.
Direct checks show the inconsistency already exists between MF10 product sums and MF3 total cross sections in the original evaluation.
The processed total cross sections match MF3 at checked energies.
This is not fixed by changing integration tolerance or relabeling a daughter.
The production-closure gate stays false.

A separate `--conditional-ratios` sensitivity normalizes each supplied ground/isomer pair to its own sum.
It then uses those fractions with the independently calculated total reaction rate.
This preserves reaction count and parent loss without treating inconsistent absolute production tables as exact.
It is an explicit reconciliation assumption, not an automatic fallback or a qualification result.
The earlier strict variant remains historical, with its source saved under `source-snapshots/`.
Current conditional-ratio records are `tungsten-branches-v3-ratios-n{8,16}.json`.

At shutdown, the conditional-ratio case changes total backing decay emission by about -0.126% at both source resolutions.
At 15 seconds, the change is about -0.0777%.
This is emitted recoverable power, not deposited thermal power.
The other explicit initial-parent state channels contribute about 12 births/s and 0.94 pW of excitation-production power.
Excitation-production power is stored nuclear energy; it does not bound their total decay heat.

`branch_bound.py` recomputes the missing-chain arrival bound for any fractions among the reviewed tungsten targets.
Each allowed residual receives the full channel rate in an upper-production model.
A regression test verifies domination over physical branch fractions.
The summed conditional omitted-arrival bounds are approximately 1.445e-10 and 1.455e-10 for the two source meshes.
This does not bound omitted target identities or missing physical channels.

Four new native photon runs use the conditional inventories at 10 and 15 seconds.
Both source meshes pass their energy-balance checks.
Deposited photon means are about 3.98–4.00 nW at shutdown and 3.74–3.76 nW at 15 seconds.
The runs use a new seed; their difference from older deposition means is not assigned entirely to the branch change.
No new transient thermal or app result is inferred from these four snapshots.

Records: `state-production-*.json`, `activation-ratios-n*.json` and `ratio-photons-*/`.
The derived histories retain open production, branch-completeness, transport-resolution and thermal gates.

## Decision

Keep every new result outside the app.
Do not promote a converged coupon, a nonzero detector score, or a conditional arrival bound into device validation.
Prioritize response-specific deep-detector importance functions, matched-library benchmark comparisons, support depth/load refinement, and state-production reconciliation.


## Checks

- Native engineering tests: 45 passed.
- Native SALAMANDER helper tests: 71 passed.
- `npm run typecheck`: passed.
- `npm run build`: passed, with the bundle-size advisory.
- `git diff --check`: passed.

Exact test commands use `/Users/noahs/Developer/salamander-env/envs/moose/bin/python`:

```sh
python -m unittest discover -s scientific/reactor-engineering -p 'test_*.py'
python -m unittest discover -s scripts/salamander -p 'test_*.py'
```

All new native runs use one thread and require no Docker.
`validation-summary.json` keeps app integration disabled and records the remaining gates.
