# Activation data repair and rare reaction paths

Date: 2026-11-27

Later continuation: [Charged decay emission and thermal comparison](CHARGED-BOUND.md).
Version-5 histories and conditional emission bounds supersede the coverage checks described below.
The version-3 photon campaign remains retained historical evidence.

The earlier failure counts described missing local evaluations, not unavailable public data.
The relevant TENDL-2025 product evaluations are available and are being processed through NJOY2016.
The initial transport evaluations remain unchanged. New data apply to the separate activation calculation.

## Execution path and cause

`activation_coverage.frontier` follows every positive reaction path.
Its reachability result has no exposure time or production probability.
It correctly detects absent data, but cannot distinguish significant production from an extremely rare sequence.

`activation_priority.py` first ranked absent evaluations by first entry into unsupported states.
The copper calculation identified five dominant missing states: Co60_m1, Ni65, Co62, Co61 and Co63.
The first repair batch processed 78 selected evaluations across both backing cases.
The second batch processed 107 further evaluations from the conservative upper calculation.
The download priority uses a 1e-12-atom threshold. This does not remove paths from the bound.
Only the complete assembly probability bound controls acceptance.

The downloader verifies each evaluation's ground or metastable identity before processing.
TENDL target suffixes `m` and `n` represent the first and second metastable targets.
Separate target files prevent collisions between these states. Failed downloads and processing attempts remain recorded.
The downloader also rejects an existing HDF5 file whose internal nuclide differs from its requested name.
This checks the physical state before NJOY processing. A successful download alone cannot establish the correct isomer identity.

## Conditional omitted-event bound

An unsupported state becomes an absorbing counter. Its outgoing reactions and decay stop in this diagnostic.
The counter measures first entry; it does not model the unknown state's actual stability or radiation.
If any omitted state occurs, at least one atom enters the counters.
For total first-arrival count \(N\), Markov's inequality gives:

\[
\Pr(N\geq1)\leq\mathbb{E}[N].
\]

This bounds occurrence probability. It does not assign missing cross sections, estimate missing decay heat, or establish a deterministic temperature error.
It is conditional on the supplied neutron-rate envelope and evaluated chain.
Reaction branches omitted from that chain require a separate check.

The upper calculation uses each reaction rate plus five times its conservatively summed tally standard error.
This envelope is not a simultaneous statistical confidence interval.
Increasing all rates in an ordinary depletion calculation would not guarantee an upper bound.
Competing reactions could divert nuclei away from an unsupported state.
The upper calculation therefore retains neutron production while removing neutron parent losses.

Each decay path receives the full 15-second horizon and retains its parent.
For parent decay constant \(\lambda_i\), its transition weight uses \(1-e^{-15\lambda_i}\) and the evaluated daughter yield.
These weights form a nonnegative, acyclic decay graph.
Its closure \(C\) counts the parent and all possible descendants conservatively.

Let \(P\) contain neutron production gains without losses.
With a 10-second irradiation, the upper production series is:

\[
u=\sum_{k=0}^{\infty}\frac{10^k(CP)^k}{k!}\,C n_0.
\]

All calculations use additions and multiplications of nonnegative values.
No stiff matrix-exponential subtraction is needed for this bound.
For \(q=10\lVert C\rVert_1\lVert P\rVert_1\), the uncomputed tail after term \(k\) is bounded by:

\[
R_k\leq\lVert Cn_0\rVert_1 e^q\frac{q^{k+1}}{(k+1)!}.
\]

The implementation stops below 1e-12 atoms per region and records the actual remainder.
It also records a floating-point allowance for the nonnegative operations.
Component series values need these reported allowances; the final probability field includes them.
The trial acceptance limit is 1e-9 for the complete assembly over irradiation and cooldown.
Both retained spectrum resolutions must pass that limit before the rare-path gate can pass.

## Numerical correction

The first upper calculation used CRAM48 on the full stiff chain.
It produced negative values in extremely small counter populations. The nonnegative-count guard rejected those results.
The positive decay-closure series replaces that upper calculation.
The existing strict inventory solver remains unchanged.
Analytical tests cover rare two-reaction paths, competing channels, sequential decays, cooldown and the series remainder.

`activation_history.py` reuses the strict inventory solver on a reduced chain with explicit absorbing counter nodes.
It refuses a conditional omitted-event bound above 1e-9.
It removes the counter nodes from the physical atom dictionary and reports them separately.
Those counters cannot become invented radioactive sources with zero decay energy.
Every history remains `qualified: false` until the branch, emission, thermal and coupling checks pass.

## Verified inventory results

Library version 3 passed the conditional rare-path gate at both retained resolutions.
The resolutions use 8 or 16 regions per material and different neutron energy grids.

| Backing | Regions per material | Conditional omitted-event probability bound |
| --- | ---: | ---: |
| Copper | 8 | 1.2872e-13 |
| Copper | 16 | 1.3198e-13 |
| Steel | 8 | 1.4412e-10 |
| Steel | 16 | 1.4514e-10 |

All four known-state inventory histories completed through 15 seconds.
These include parent losses, generated-product reactions, decay, D-T tritium consumption and helium production.
Total recoverable emitted power at beam shutoff is approximately 17.0001 µW for copper and 16.4333 µW for steel.
Emission is not deposited heat. Initial tritium accounts for approximately 16.2530 µW in both cases.

## Spatial photon source corrections

`spatial_decay.py` uses each inventory region's depth interval and time-dependent photon lines.
It preserves charged emission as a separate field. It does not assume charged-particle deposition.

CRAM48 produced small negative atom counts from numerical cancellation.
The largest observed copper count magnitude was approximately 8e-22 atoms.
The source exporter measures the correction before it projects negative values to zero.
It rejects corrections above 1e-12 atoms or 1e-15 W per region.
For copper at shutoff, the summed emission correction was approximately 6.46e-22 W.
This limited correction keeps the existing inventory solver and makes its source error visible.
Replacing the stiff solver would require a separate numerical verification effort.

Sc50_m1 photon energy exceeded its evaluated mean recoverable energy by approximately 0.13 parts per million.
The source exporter accepts a relative energy difference of at most 1e-6 and records the correction.
It preserves the photon lines and assigns no negative charged energy.
Larger differences still fail. The original diagnostic retains its strict default.
This uses the evaluated mean energy and photon lines together, without inventing a negative charged source.

The first spatial photon run failed the independent energy balance by approximately 29%.
The native XML reader uses a C++ stream to read numeric arrays.
Subnormal probability tokens stopped that stream before the complete spectrum was read.
The exporter now normalizes photon probabilities and removes only values below the normal floating-point range.
It records an upper bound on the removed probability in each region.
This fixes the serialization boundary without changing reaction paths or significant photon lines.
Changing the native solver or weakening its energy-balance check would leave the source corruption unresolved.
The corrected copper shutoff run passed the independent energy-balance check.
The failed run remains separate and is not accepted evidence.

Steel evaluations also contain continuous photon spectra.
The exporter preserves continuous spectra, discrete lines and their relative emission weights.
It applies the numeric-range correction to each component, without replacing a continuum with a mean-energy line.
The corrected steel shutoff run also passed the photon energy balance.

The exporter checks nested inventory dependencies, including relative paths in native manifests.
It also binds the inventory to the supplied native parent's source file.
Regression tests cover stale nested rate data, subnormal probabilities, continuous spectra and projection limits.

The inventory interval-splitting check compares direct 10-second irradiation plus 5-second cooldown with the retained 19-sample history.
Across both resolutions and both backings, terminal emitted-power differences remain below 8.1e-20 W.
The largest atom difference, scaled by at least one atom, remains below 2e-14.
This checks time integration. It does not establish nuclear-data accuracy.

Metastable branch verification, a complete excitation-energy ledger, charged-particle deposition bounds and thermal coupling remain open.

## Completed cooldown campaign

All 40 repeated native photon cases passed their independent energy-balance checks.
The campaign used 12 million photon histories across both backing cases and both activation source resolutions.
Each resolution sampled 10 cooldown times from 10 to 15 seconds, including points immediately after beam shutoff.
The summary also rechecked the retained input dependencies.

At shutoff, copper deposited approximately 16.4 nW of delayed-photon power.
Steel deposited approximately 4.0 nW.
Charged emission was approximately 16.67 µW for copper and 16.34 µW for steel.
These charged values describe emission, not deposition.

The spatial comparison changes the activation source regions and neutron energy grid.
The inherited photon heat-scoring mesh remains fixed. This is not a thermal mesh-convergence check.
The reported spatial differences are diagnostics, not complete statistical or nuclear-data error bounds.
All summary outputs therefore retain `qualified: false`.

Final checks passed:

- 42 Python regression tests: `python -m unittest discover -s scripts/salamander -v`.
- `npm run typecheck`.
- `npm run build`; the existing large-chunk warning remains.
- `git diff --check`.
- Direct native sampling: one million source photons per backing case reproduced the intended mean energy within five sample standard errors.

No new application behavior entered this continuation. No new browser acceptance result is claimed.

## Evidence and reproduction

Evidence root: `/Users/noahs/Developer/fusion-framework-benchmark`.

- `activation-priority-{copper,steel}-n8.json`: initial first-entry diagnostics.
- `activation-priority-{copper,steel}-v2-positive-r2.json`: upper calculations after the first repair batch.
- `activation-data/priority-products-provenance.json`: first batch, including retained failed attempts.
- `activation-data/priority-retry-provenance.json`: corrected metastable downloads.
- `activation-data/priority-stage2-provenance.json`: second repair batch.
- `activation-refinement-runner.py` and `.log`: commands and status for subsequent data and spectrum refinements.
- `activation-tail-gate-v*.json`: separate conditional rare-path gates. These do not qualify app publication.
- `activation-history-{copper,steel}-v3-n{8,16}.json`: known-state inventory histories.
- `activation-time-refinement.json`: inventory interval-splitting checks.
- `spatial-decay-runner-r3.py`: retained commands for the repeated spatial photon campaign.
- `spatial-decay-native-source-check.json`: direct native source-energy sampling checks.
- `spatial-decay-summary-r3.json`: completed 40-case cooldown comparison and input-hash checks.
- `activation-continuation-tests-final-r4.log`: final 42-test result.
- `activation-continuation-typecheck.log` and `activation-continuation-build.log`: application checks.

Use `/Users/noahs/Developer/salamander-env/envs/moose/bin/python`.
Run the CLI scripts from the app root, with fresh output paths.

```sh
python scripts/salamander/fetch_activation_data.py DATA_ROOT REQUEST_JSON PROVENANCE_JSON
python scripts/salamander/activation_priority.py PARENT CHAIN LIBRARY SPECTRUM RATES OUTPUT
python scripts/salamander/activation_history.py PARENT CHAIN LIBRARY SPECTRUM RATES PRIORITY OUTPUT
python -m unittest discover -s scripts/salamander -v
```

No delayed-heating profile from this extension has entered the app.
