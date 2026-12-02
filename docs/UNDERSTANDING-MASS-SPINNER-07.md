# Tutorial 7 · Beam-driven neutron source

## Why does the source use a beam?

The centrifuge changes the lithium isotope mixture. A neutron source does a different job: it uses fusion reactions to produce neutrons.

In this source, an electric field accelerates deuterium ions toward a target that contains tritium.
An ion can fuse with a tritium nucleus. The reaction produces a neutron and a helium nucleus, also called an alpha particle.
The source needs both the beam and tritium in the target. Lithium enrichment alone does not start this reaction.

Beam energy is the kinetic energy of one incident ion. Beam current sets how many singly charged deuterium ions arrive each second.
These inputs answer different questions: how much energy does each ion carry, and how many ions arrive?

[Open the source example](/?level=2&try=beamSource). Find beam energy, beam current and the source energy account.

## Why do most ions heat the target?

A useful source must produce neutrons without too much target heating. Thus, we must calculate energy loss and neutron output.

An ion transfers energy to the target as it moves through it. This energy loss is called stopping.
The ion can leave a thin target with energy remaining. A sufficiently thick target can stop it.
Fusion is a separate possibility along that path; energy loss does not mean that fusion occurred.

The fusion cross section describes the reaction probability for an ion passing target nuclei.
It changes with collision energy. The model thus calculates energy loss and reaction probability along the path through the target.
For the example inputs, only a small fraction of incident ions fuse.

<figure>
<svg viewBox="0 0 820 300" role="img" aria-labelledby="beam-path-title beam-path-desc">
<title id="beam-path-title">Energy and reaction paths through a target</title>
<desc id="beam-path-desc">A deuterium beam enters a tritium target. Energy loss heats the target. Fusion produces neutrons and helium. Unreacted ions can leave with energy remaining.</desc>
<defs><marker id="beam-path-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z" fill="currentColor"/></marker></defs>
<g fill="none" stroke="currentColor" stroke-width="2"><rect x="20" y="112" width="150" height="66" rx="8"/><rect x="250" y="85" width="180" height="120" rx="8"/><rect x="540" y="20" width="250" height="58" rx="8"/><rect x="540" y="120" width="250" height="58" rx="8"/><rect x="540" y="220" width="250" height="58" rx="8"/><path d="M170 145H245M430 115L532 49M430 145H532M430 175L532 249" marker-end="url(#beam-path-arrow)"/></g>
<g fill="currentColor" text-anchor="middle" font-size="20"><text x="95" y="152">Deuterium beam</text><text x="340" y="137">Tritium target</text><text x="340" y="166">Energy loss</text><text x="665" y="55">Target heat</text><text x="665" y="155">Fusion: neutron + helium</text><text x="665" y="255">Unreacted beam</text></g>
</svg>
<figcaption>Paths, not relative amounts. Some unreacted beam energy can reach the backing or a downstream surface.</figcaption>
</figure>

Target heat includes deposited beam energy and deposited reaction-product energy.
Neutrons carry energy out of the target. Their later energy transfer needs a separate transport calculation.

More beam energy does not always give more reactions per unit of electrical energy.
The cross section, energy loss, target thickness and accelerator efficiency all affect this comparison.

## What changes when beam current increases?

Higher neutron output can come from more incident ions, even when each ion has the same reaction probability.
More neutrons do not always mean a higher source efficiency.

[Open the source example](/?level=2&try=beamSource). Keep beam energy and the initial target state constant. Increase beam current.

Compare Initial source results. In this fixed-target calculation, reaction probability per ion stays constant.
Neutron rate, incident beam power and deposited beam power increase in proportion to current.
Twice the current gives twice these rates at the same energy and target state.

This comparison does not mean that a real target can accept unlimited current.
The evolving target can heat and change its tritium content. Its later reaction probability can then change.

## Why does output change during a pulse?

A fixed-target result describes one target state. It cannot show whether the source keeps that output during operation.

Incident deuterium, fusion and the selected transport processes can change the target's local isotope content.
Temperature also changes as deposited energy moves through the target and backing toward the coolant.
The coupled target model calculates these changes together.

[Open the target example](/?level=2&try=beamTarget). Compare Dynamics at the same physical time after each change.

Beam duty is the fraction of each pulse period with the beam on. Current is the current during that on-time.
At a lower duty, the beam supplies energy for less time. The off-time permits heat flow without more beam heating.
The temperature response also depends on the target, backing, contact and cooling inputs.

Replacement, release, diffusion and renewal affect loading only when their selected coefficients are nonzero.
These are assumed material inputs. The model does not show measured accuracy for lithium-tritide loading or target lifetime.

## How does heat reach the coolant?

A target can conserve energy and still predict an incorrect peak temperature.
We must test the source distribution, solid heat flow, and coolant transport separately.
The following equations describe the offline engineering scenarios, not a new live cooling model.

For solid cell i, heat capacity Cᵢ is density times specific heat times cell volume.
Deposited power Pᵢ heats that cell. Thermal conductance Gᵢⱼ moves heat between cells:

<!-- equation:solid-cell -->

```math
C_i\frac{dT_i}{dt}=P_i+\sum_jG_{ij}(T_j-T_i).
```

Each internal heat transfer enters one cell and leaves another.
Those terms cancel when we sum the solid and coolant balances.
With constant coolant specific heat cₚ, mass flow ṁ, and no other external heat loss:

<!-- equation:coolant-balance -->

```math
\begin{aligned}
\frac{dU}{dt}&=P_{\mathrm{dep}}-P_{\mathrm{out}},\\
P_{\mathrm{out}}&=\dot m c_p(T_{\mathrm{out}}-T_{\mathrm{in}}).
\end{aligned}
```

U is combined stored thermal energy; Pdep is deposited power and Pout is outlet heat rate.
Outlet heat need not equal deposited power during a transient.
At steady state, the storage rate vanishes.
The coolant rise is then deposited power divided by ṁcₚ.
This result does not determine the film temperature.
Film temperature also depends on conduction, contact resistance, convection, and the beam footprint.

The offline model shares each backing-ring area among coolant cells.
This is a specified channel mapping, not a resolved channel route.
It uses single-phase pipe correlations and rejects unsupported flow regimes.
Its zero-flow case is an adiabatic bound; it does not calculate natural convection or boiling.
The [engineering derivation](REACTOR-ENGINEERING.md#study-derive-the-solidcoolant-balance) gives the resistances and an independent steady-state test.

Before reading the checks, answer these questions:

1. At fixed captured power, what happens to steady outlet temperature rise when mass flow doubles?
2. Can a closed energy ledger establish the correct beam footprint or channel geometry?
3. Which refinements must remain separate before interpreting peak temperature or component survival?

<details>
<summary>Check the prediction</summary>

1. The rise halves when specific heat stays constant. Film temperature also depends on the changed heat-transfer coefficient.
2. No. Incorrect spatial inputs can conserve total energy.
3. Separate source sampling, deposition depth, solid space/time resolution, and coolant resolution. Stress and material failure need their own evidence.

</details>

## What does this source tell us about a power plant?

Neutron output is useful for a neutron source. It does not show that the system supplies net electricity.

The source calculation gives beam energy, fusion output and target heat.
A power plant also needs energy conversion, cooling, fuel recovery and all electrical loads.
Positive fusion power alone does not show a positive electrical balance.

The stopping estimate uses an approximate material model. It is not a measured lithium-tritide stopping curve.
The source does not calculate neutron shielding, a breeding blanket, a complete fuel cycle or commercial performance.

See [Marathon's source description](https://www.marathonfusion.com/beam-driven-fusion/),
[the beam calculation](../src/fusion-reactor.ts), and [the coupled target calculation](../src/coupled-target.ts).
The [target qualification record](COUPLED-TARGET-V35.md) separates numerical checks from measured accuracy.
[Tutorial 5](UNDERSTANDING-MASS-SPINNER-05.md#jobs) explains the different fuel-cycle jobs.

### Why does a detector score not establish precision?

A deep detector can receive very few neutron histories.
A nonzero estimate can then have a large sampling error.
A zero estimate can mean that the run missed a rare contribution.

For this exercise, let each of B independent, equal-size batches give a detector score X_b.
The mean score and its estimated standard error are:

<!-- equation:batch-precision -->

```math
\bar X=\frac{1}{B}\sum_{b=1}^{B}X_b,
\qquad
\operatorname{SE}(\bar X)=\sqrt{\frac{\sum_{b=1}^{B}(X_b-\bar X)^2}{B(B-1)}}.
```

Suppose one batch scores A and every other batch scores zero.
The sum of squared deviations is A²(B−1)/B.
Thus, the mean and estimated standard error both equal A/B.
The relative standard error is 100%, even when A is large.

If all batches score zero, the formula gives a zero mean and zero estimated standard error.
Their ratio is undefined. This result does not prove that the physical response is zero.
Two seeds can both miss a rare contribution and appear to agree.
Seed agreement and adequate sampling precision are separate requirements.

Splitting creates weighted descendant particles from one history.
Those descendants share part of their path. Do not count them as independent source histories.
The formula also needs care for correlated batches or an evolving source.
Random-ray iteration errors cannot replace independent continuous-energy detector checks.

**Predict before calculating:**

1. Forty batches give scores of zero, except one score of 8. Calculate the mean and estimated standard error.
2. A second seed gives forty zero scores. Does agreement within a wide error range establish precision?
3. More splitting gives more positive detector bins. What must you check before selecting that setting?

<details><summary>Check your reasoning</summary>

1. The mean and estimated standard error both equal 0.2. The relative standard error is 100%.
2. No. The second run has undefined relative standard error. Neither result establishes useful precision.
3. Check per-response errors, independent-seed consistency, runtime, memory, and unchanged physical inputs. Positive-bin counts alone are insufficient.

</details>

The [steel sampling study](reviews/graduate-steel-splits-20261129/README.md) gives an actual example.
The [full-energy follow-up](reviews/graduate-steel-energy-20261129/README.md) retains another failed precision test.
These failures identify an evidence limit. They do not establish a zero detector response or a physical shielding failure.

### Is an integration ray a physical neutron?

A continuous-energy Monte Carlo calculation follows sampled neutron histories through collisions and boundaries.
A random-ray calculation instead uses tracks to integrate an angular-flux equation over space and direction.
An integration ray can carry flux estimates for many energy groups together.
Its starting box covers the calculation domain, including regions without a physical neutron source.
Changing the number of integration rays does not change the specified physical neutron production rate.

The physical source and the integration source have different roles.
The physical source specifies where neutrons enter the transport problem, with their energy, direction, and rate.
The integration source specifies where numerical tracks start and how their directions are sampled.
For this solver, that integration source must cover the domain uniformly in space and isotropically in direction.
An isotropic distribution gives no preferred direction.
A narrow physical beam does not justify starting every integration ray inside that beam.

Randomized Halton sampling distributes integration points more uniformly than ordinary pseudorandom sampling can do at a finite budget.
It changes the numerical integration rule, not the neutron interaction data or the physical source.
It can reduce sampling variation, but it cannot correct an omitted reaction or an incorrect boundary condition.
Check its effect on the required observables, runtime, and memory rather than assuming improvement.

A numerical ray can also remain alive after reaching a physical vacuum boundary.
The installed solver reflects that integration track and resets its angular flux to zero.
This imposes zero incoming physical angular flux while permitting further numerical integration.
It does not represent a neutron reflected by a vacuum wall.
The [boundary-path assessment](reviews/graduate-steel-ray-start-20261130/README.md) traces that implementation.
The [OpenMC ray-source and sampling guide](https://docs.openmc.org/en/stable/usersguide/random_ray.html#ray-source) explains the two source roles.

**Predict before reading the sampling answers:**

1. You double the integration-ray count. Does the physical neutron production rate double?
2. Your physical source is a narrow beam. Should the integration-ray starting box cover only that beam?
3. A numerical ray reflects at a vacuum boundary. Which quantity must become zero to preserve the physical vacuum condition?

<details><summary>Check the sampling answers</summary>

1. No. The specified physical source rate stays fixed. More integration rays can improve numerical resolution.
2. No. The integration source must cover the full calculation domain, including scattered-neutron paths outside the beam.
3. The incoming angular flux must become zero. The reflected integration track is not a reflected physical neutron history.

</details>

### Why is source iteration not physical time?

A stationary transport calculation can need many source iterations.
Each iteration uses the previous flux estimate to update the scattering source.
A simplified discrete statement is:

```math-static
\mathcal T\psi^{(k+1)}=\mathcal S\psi^{(k)}+q.
```

Here, ψ is the angular neutron flux, q is the fixed external source, and k counts numerical updates.
The operator T represents streaming and removal. The operator S forms the scattering source from the previous flux.
The equation contains no physical time step.
Eighty source iterations do not represent eighty seconds of reactor operation.
A physical transient calculation needs a time-dependent transport equation, initial conditions, and physical time steps.

A changing detector response during source iteration can indicate an unresolved numerical solution.
It does not, by itself, show that a physical reactor heats or changes output with time.
The [forward iteration study](reviews/graduate-steel-iteration-blocks-20261130/README.md) gives an actual example.

### Can a stable cumulative mean hide a changing solution?

Let X_k be the score at active iteration k, and let S_m be the sum through iteration m.
The mean over a later block comes from a difference of sums:

```math-static
\begin{aligned}
S_m&=\sum_{k=1}^{m}X_k,\\
\bar X_{(a,b]}&=\frac{S_b-S_a}{b-a}\\
&=\frac{b\bar X_b-a\bar X_a}{b-a}.
\end{aligned}
```

Subtracting cumulative means does not give the next block's mean.
An old cumulative average can also hide a large change in the latest block.
After 10000 scores with mean 1, another 100 scores with mean 3 give a cumulative mean of about 1.0198.
The cumulative mean changes by about 2%, but the latest block differs from the earlier mean by 200%.

Compare separate iteration blocks before using the flux to normalize an adjoint source.
Then check independent seeds, ray count, groups, and mesh resolution separately.
Agreement between two seeds does not establish an accurate physical model.

A negative intermediate transport difference can be part of a valid flux formula.
A negative final estimate of a physically nonnegative neutron flux needs investigation.
A positive cumulative mean can hide those negative iteration estimates.
Replacing each negative value with zero changes the estimator and can hide its failure.
The [native stage trace](reviews/graduate-steel-negative-stages-20261130/README.md) distinguishes these two types of signed quantity.
The [volume-estimator comparison](reviews/graduate-steel-volume-estimators-20261130/README.md) shows why removing negative samples alone does not establish convergence.

**Predict before reading the answers:**

1. The first 10 active iterations have mean 2. The first 30 have mean 3. What is the mean over iterations 11–30?
2. A cumulative mean changes by 2%. Is that enough to establish source convergence?
3. Two final flux estimates are 0.6 and −0.2. How does setting the negative value to zero change their mean?
4. A stationary solve needs 400 iterations. What physical duration does that represent?

<details><summary>Check the iteration answers</summary>

1. The earlier sum is 20 and the later sum is 90. The next block mean is (90−20)/20 = 3.5.
2. No. Inspect separate blocks and resolution checks. A large earlier sample can conceal current drift.
3. The mean changes from 0.2 to 0.3. Clipping raises this estimate and removes evidence of its negative sample.
4. No physical duration is defined by that count. The stationary iteration has no physical time step.

</details>

### Can one rare path affect several iterations?

A numerical ray can cross a source region and carry a large angular flux into a distant region.
That region's new flux then supplies part of the next iteration's scattering source.
Other rays can carry this source contribution to the detector in a later iteration.
The physical source can stay constant throughout this numerical sequence.
A cluster of large detector scores therefore need not represent a physical pulse.

The [source-connected ray study](reviews/graduate-steel-flux-origin-20261130/README.md) traces an actual example:

1. At iteration 384, one source-connected ray supplies over 99.999% of the transport sum in three selected upstream regions.
2. At iteration 385, same-group scattering transfers their previous flux into the local sources.
3. Other rays carry large incoming flux into the detector at iteration 385.

These observations explain the selected event. They do not establish physical benchmark agreement or general convergence.
The [source equation audit](reviews/graduate-steel-source-feedback-20261130/README.md) verifies the update that connects the two iterations.
Its scattering-to-total coefficient is about 0.5664, so that local update reduces the previous flux.
A correct local equation can still receive a poorly sampled input.

For a block with nonnegative scores and a positive total, define the largest-score share as `C = max(X_k) / sum(X_k)`.
A large C means that one iteration supplies a large part of the block response.
It does not give a confidence interval or the number of independent samples.
Source updates can also correlate neighboring iterations because they reuse the previous flux.

More inactive iterations can remove an initial-source effect.
They do not, by themselves, ensure enough samples of a rare source-to-detector path.
Test ray count, separate blocks, independent seeds, mesh, and physical comparisons for the required detector responses.
Under independent sampling with finite variance, a fourfold sample increase gives the usual factor-of-two standard-error reduction.
That rule alone does not establish the uncertainty of correlated source iterations.

**Predict before reading the rare-path answers:**

1. A block has 99 scores of 1 and one score of 101. What share comes from its largest score?
2. One ray raises an upstream flux estimate. Can the next iteration change even if the physical source stays constant?
3. You discard more inactive iterations. Does that establish adequate sampling of a rare source-to-detector path?

<details><summary>Check the rare-path answers</summary>

1. The total is 200. The largest-score share is 101/200 = 50.5%. This is not a confidence interval.
2. Yes. The next scattering source uses the previous flux estimate. That update is numerical, not a physical transient.
3. No. Check sampling and resolution against the detector responses. More inactive iterations alone do not prove convergence.

</details>

### Does a point input guarantee a point-source calculation?

No. The input can specify one coordinate, while the numerical method spreads emission over a finite region.
In this model, the native solver finds the cell and mesh bin that contain the point.
It applies the external source to that region, then normalizes the total source strength.
Correct total strength does not establish the correct spatial shape.

The [native point-source mapping](reviews/graduate-steel-point-mapping-20261130/README.md) verifies this behavior for the retained steel importance model.
All 36 source components select one void region below the material boundary.
This is a result for that numerical model, not a measurement of the physical neutron source.

The [local source-mesh study](reviews/graduate-steel-source-spatial-20261130/README.md) keeps the input point fixed and changes only the mesh in the emitting void cell.
Its source box has width 2h in x, depth h in y, and width 2h in z.
Thus, its volume is `V = (2h)(h)(2h) = 4h³`.
Its center is at y=-h/2, so the box approaches the point from the void side as h decreases.
The other 505 cell assignments stay fixed.
The parameter h is a numerical resolution setting, not a measured source radius.

Two errors now need separate checks:

- **Source representation:** Does the detector response approach a stable result as the emitting region shrinks?
- **Sampling:** Do enough numerical tracks cross that region and carry its contribution to the detector?

A smaller box can improve spatial representation while receiving fewer tracks at fixed ray count.
A native mapping check can pass even when detector sampling is inadequate.
The [source-coverage protocol](requirements/studies/S-02-SOURCE-COVERAGE.md) separates these questions.
It counts active track segments; those counts are not independent neutron histories.
Keep the detector convergence and physical benchmark checks as separate requirements.

**Predict before reading the source-shape answers:**

1. You halve h in all three dimensions. What happens to source volume and the center's distance below the boundary?
2. You shrink the source box but keep the same number of rays. Must detector sampling improve?
3. Logged and unlogged native runs have identical tallies. Does that prove an accurate point-source approximation?

<details><summary>Check the source-shape answers</summary>

1. Volume falls by a factor of eight because it scales as h³. The center's distance below the boundary halves.
2. No. A smaller emitting region can receive fewer numerical tracks. Check coverage and detector response stability separately.
3. No. Equality checks that logging preserves the tested calculation. Source spatial convergence and physical validation remain separate.

</details>

## Which target uncertainty controls the operating conclusion?

**Advanced checks in this study**

1. [Check activation production data.](#activation-data-closure)
2. [Compare thermal time and resistance scales.](#thermal-scales)
3. [Check film density and heat capacity together.](#film-consistency)
4. [Bound prompt heating on the new meshes.](#prompt-maximum-bound)

Use the [two-backing study](reviews/graduate-process-studies-20261130/README.md#target-transport-heat-and-two-backings) as a complete engineering investigation.
Follow charged-particle delivery, stopping, reactions, deposited heat, solid conduction, contact transfer, and coolant heat removal.
Keep escaped radiation and unresolved neutral products outside target heat until their deposition is known.
[Marathon's public description](https://www.marathonfusion.com/beam-driven-fusion/) supports the beam–lithium-tritide architecture, not our assumed dimensions or coefficients.

The retained copper and stainless-steel peaks are 398.2202 K and 471.6533 K.
Both use a 293.15 K inlet, the same charged source, and the declared backing properties.
Returning nuclear-radiation heat is disabled in these retained thermal cases.
They do not establish combined charged-particle and nuclear heating.
Their final joint temperature-history differences are about 0.026 K.
These numerical checks do not establish material lifetime or absolute temperature accuracy.

With fixed thermal coefficients, source shape, and equal initial/inlet temperature, scale the deposited forcing by s:

<!-- equation:target-forcing-screen -->

```math
T_{\rm peak}(s)=T_{\rm in}+s[T_{\rm peak}(1)-T_{\rm in}],\qquad
I_{\rm screen}=I_0\frac{T_{\rm screen}-T_{\rm in}}{T_{\rm peak}(1)-T_{\rm in}}.
```

Derive this relation by subtracting the uniform inlet temperature from the linear thermal equations.
It fails when source shape, material properties, heat transfer, phase, or target loading changes with the scaled condition.
Use it as a frozen-forcing sensitivity, not a physical current limit.

An assumed ±20% forcing range gives copper peaks of 377.2061–419.2342 K.
It gives steel peaks of 435.9527–507.3540 K.
This range is much larger than the final mesh differences. It is not a measured uncertainty interval.
A column contact estimate, ΔT = (P/A)R_contact, gives 78.67 K at an assumed resistance of 1e-4 m² K/W.
That estimate does not add a verified temperature field or prove a reversal of the backing ranking.

A target must also meet shutdown requirements.
For an activation product with production rate q, decay constant λ, and deposited energy per decay ε_dep:

<!-- equation:activation-operating-study -->

```math
\frac{dN}{dt}=q-\lambda N,\qquad
P_{\rm decay}(t)=\lambda N(t)\epsilon_{\rm dep}.
```

A complete network adds parent production and competing removal paths.
After shutdown, zero beam heating does not imply zero decay heating.
An incomplete network cannot bound omitted heat without further production and decay evidence.
The deep steel transport, activation completeness, support geometry, and applicable failure properties remain open.

Predict before reading the operating answer:

1. Derive the frozen-forcing relation and list its required assumptions.
2. Calculate each backing's temperature at 1.2 times the forcing. Compare with an arbitrary 500 K exercise screen.
3. Calculate each current crossing with delivered current I₀ = 9.9925905 mA. Explain why neither crossing is an operating allowance.
4. Compare the contact estimate with the backing temperature difference. State what this comparison establishes and what it cannot establish.
5. Derive shutdown heat after constant production q for irradiation time t_irr, starting from zero activation inventory.
6. Name one missing measurement for each conclusion: peak temperature, target retention, structural life, and shutdown heat.
7. Specify which unresolved solver result must improve before making a shielding claim.

<details>
<summary>Check the operating answer</summary>

The 1.2× peaks are 419.2342 K for copper and 507.3540 K for steel.
Only steel crosses the selected 500 K exercise screen.
The frozen-forcing current crossings are 19.6723 mA and 11.5794 mA.
The screen is not a validated film, backing, retention, or safety allowable.
The calculation also omits changes to source distribution and material response at the new current.
The 78.67 K contact estimate exceeds the 73.43 K backing difference, but uses a separate one-dimensional approximation.
It identifies a potentially important unknown; it does not establish a new material ranking.

For cooling time t after shutdown, the single-product result is:

```math-static
P_{\rm decay}(t)=q\epsilon_{\rm dep}(1-e^{-\lambda t_{\rm irr}})e^{-\lambda t}.
```

It assumes constant production, no parent feed, no competing removal, and a fixed deposited decay-energy fraction.
It does not bound unmodeled activation products.
Applicable stopping/contact data test peak temperature; transport and release data test retention.
Support, strength, cyclic loading, and irradiation data test structural life.
Production-path and decay-deposition data test shutdown heat.
Shielding needs resolved deep-detector precision and published benchmark agreement, not just a nonzero score.

For full credit, preserve the energy boundary and avoid double counting transported photon energy.
Separate mesh error, assumed-input sensitivity, experimental uncertainty, and incomplete physics.
State which missing evidence can change each decision before requesting a deeper solver.
Completing the written exercise does not establish independent mastery until someone checks the derivations and conclusions.

</details>

<a id="activation-data-closure"></a>

### Check the activation data before shutdown heat

An isomer is a long-lived excited nuclear state.
Its decay can differ from the ground-state decay.
An activation calculation must therefore distinguish these products.
The [ENDF manual, Section 10.3.1](https://www.nndc.bnl.gov/endfdocs/ENDF-102-2023.pdf#page=213) defines final-state production data and the total reaction cross section.

For energy group g, define the group-integrated neutron flux as Phi_g.
Assume constant flux density within each group for this calculation.
The production rate per parent atom is:

```math-static
r_j = \sum_g \Phi_g\,\frac{1}{E_{g+1}-E_g}
\int_{E_g}^{E_{g+1}}\sigma_j(E)\,dE.
```

Use flux in neutrons per square centimetre per second and cross sections in square centimetres.
Convert barns to square centimetres before calculating rates.
For the reviewed (n,2n) residual products, compare the sum of ground-state and isomer production with the total reaction rate.
Define the relative closure difference as abs(sum_j r_j / r_total - 1).

The [source-data audit](reviews/graduate-activation-data-20261130/README.md) checks five tungsten channels in the retained steel spectrum.
Independent integration passes for all five channels.
The original W184 and W186 (n,2n) data retain differences of about 0.261% and 0.193%.
Both exceed the unchanged 0.1% production-closure criterion.
The corresponding processed total cross sections agree with the original totals to below 3e-10 relative in this spectrum.
The two closure failures therefore exist before the HDF file conversion.

Predict before opening the answer:

1. Can division of both partial rates by their sum identify which original data are correct?
2. Does the same steel composition permit reuse of an old activation spectrum after the beam area and assembly geometry change?
3. Does a 0.261% production difference bound shutdown temperature error to 0.261%?

<details>
<summary>Check the activation data answer</summary>

Normalization can enforce an algebraic sum. It cannot establish physical accuracy.
Retain any normalized branch calculation as a conditional sensitivity case.
The old and current steel and film compositions match, but their beam areas and geometries differ.
Recompute or justify the reaction rates for the current source and geometry before transfer.
Product half-lives, daughter production, irradiation history, and decay radiation transport determine the heat response.
A production closure percentage alone does not bound that response.
Unreported branches and missing descendant reaction data remain separate limits.

For full credit, identify a data check, a numerical check, and an applicability check.
State which failure blocks a shutdown-temperature claim.

</details>

### How does prompt nuclear heat change the delivered-target result?

Use the same delivered beam for the charged and nuclear sources.
Do not scale a heating map from a different footprint.
The [combined-heating study](reviews/graduate-study-losses-20261130/README.md) uses fresh neutron/photon transport for copper and stainless steel 316.
The source has 100 keV beam energy, about 9.99259 mA delivered current, and 0.00127019 m² footprint.
Charged-particle heat is about 999.259 W. Unresolved neutral-product energy remains separate.

Neutron heating and photon/electron/positron heating represent separate deposited-energy contributions.
With photon transport enabled, use neutron heating rather than heating-local.
Otherwise, photon energy can enter both the neutron account and the transported photon account.
See the [OpenMC tally definitions](https://docs.openmc.org/en/stable/usersguide/tallies.html).

The existing thermal equations have constant coefficients and prescribed coolant flow.
They therefore permit superposition: add the nuclear temperature response to the charged-source temperature field.
Both responses must use the same geometry, coefficients, boundaries, and time grid.
The nuclear increment starts at zero temperature difference from the inlet.
For a nonnegative added source, the largest added temperature bounds the increase of the combined peak.
The separate peaks can occur at different positions and times. Their sum is an upper bound, not the combined peak itself.

The secondary film bins still contain empty scores.
An empty tally is not proof of zero heat.
The study places the whole target secondary-energy budget into every source bin, then adds five standard errors.
This deliberate energy overcount tests temperature sensitivity under piecewise-uniform deposition.
It is not a physical energy ledger, a certified confidence interval, or a bound on arbitrary sub-bin concentration.

The fine transport estimates 0.233937 mW deposited in the copper target and 0.264770 mW in the steel target.
The overcounted thermal response stays below 0.000762 K for copper and 0.001246 K for steel.
Final full-history refinement changes are about 2.23e-7 K and 2.42e-7 K, respectively.
Under the stated assumptions, prompt nuclear heat does not control the backing-temperature comparison.
This result does not remove the physical contact, coolant, activation, or damage limits.

Predict before reading the combined-heating answer:

1. Explain which source identity must remain common between charged and nuclear calculations.
2. Derive superposition by subtracting the two linear thermal equations.
3. Explain why the sum of separate peaks can overestimate the combined peak.
4. Explain why an empty film score cannot establish zero heating.
5. Separate sampling, mesh, source-direction, and material-property uncertainty.
6. State what evidence would justify a temperature-dependent transport or material model next.

<details>
<summary>Check the combined-heating answer</summary>

Keep the delivered current, energy-depth source, footprint, film column, and exposure history common.
Subtracting the charged-only equation leaves a linear equation driven only by added nuclear heat.
Use the same thermal operator and zero initial increment.
Positivity then gives a conditional peak bracket between the charged-only peak and that peak plus the maximum nuclear increment.
This reasoning requires the stated linear model and a valid deposition field.
Empty scores, unresolved spatial concentration, and source/model errors do not disappear when the thermal mesh converges.

For full credit, trace each deposited-energy term once.
State the assumptions behind the bracket and the measurements needed to test them.
Do not turn this prompt-heating calculation into an activation, damage, boiling, or target-life claim.

</details>

### What if contact and cooling change together?

A one-at-a-time sensitivity can miss joint effects.
The [joint operating study](reviews/graduate-decision-closure-20261130/README.md) changes interface resistance, coolant flow, and backing conductivity together.
Its input ranges are assumptions, not measured uncertainty distributions.
Each admitted case has its own thermal refinement check.
The preceding prompt-nuclear temperature screen used different thermal operators; do not transfer its bound without a new calculation.

Before calculating heat transfer, check the correlation domain.
For a circular channel with mass flow rate mdot:

```math-static
\mathrm{Re}=\frac{4\dot m}{\pi D\mu}.
```

At 0.05 kg/s, the stated channel gives Re about 7153.
The existing coolant model excludes this transition range.
The study records these cases as excluded; it does not force the turbulent correlation to return a temperature.
A separately declared 0.075 kg/s extension gives Re about 10730 and passes that domain check.
Passing this check does not establish measured heat transfer, boiling margin, or correct channel geometry.

The consistent-forcing sweep gives assumed-input peak ranges of 393.282–429.302 K for copper and 462.924–523.411 K for steel.
Their largest final full-history changes are 0.231 K and 0.185 K, below the declared 2 K exploratory criterion.
The ranges remain separate after expansion by those numerical changes.
Copper is cooler within these tested assumptions; this is not a safety or general material-ranking claim.
The contact comparison must also update the interface heat split. Otherwise, the source discretization changes inconsistently.

Predict before reading the joint-operating answer:

1. Explain why a rejected coolant correlation differs from a failed thermal energy balance.
2. Predict how contact resistance and reduced flow can combine to change the film temperature.
3. State when numerical temperature intervals prevent a material-ranking claim.
4. List the additional evidence needed to turn an assumed temperature threshold into an operating allowable.

<details>
<summary>Check the joint-operating answer</summary>

A correlation rejection means the constitutive relation does not admit the inputs.
A failed energy balance means the calculated account does not close within its declared numerical limit.
A successful solve cannot repair an inapplicable constitutive relation.
Contact resistance impedes heat transfer across the interface; reduced flow can reduce heat transfer and increase coolant warming.
Their combined response must use the coupled equations, not the sum of unrelated peak estimates.
Overlapping numerical intervals prevent a resolved ranking at that resolution.
Unknown film properties, coolant conditions, and failure criteria can still prevent an operating claim after numerical convergence.

For full credit, report excluded cases, numerical uncertainty, and physical uncertainty separately.

</details>

### Does the nuclear-heating conclusion survive changed cooling and contact?

The [joint nuclear study](reviews/graduate-joint-nuclear-20261130/README.md) recomputes the added response for each admitted thermal operator.
It uses the same delivered beam, cold nuclear field, and deliberate secondary-energy overcount.
It keeps the eight transitional-flow cases excluded.
This closes a comparison gap between the nuclear study and the joint thermal study.
It does not validate the cold source, unresolved film sampling, or physical operating limits.

At each retained time, add the largest nuclear increment to the primary peak to obtain an upper bracket.
The lower bracket remains the primary peak because the added response is nonnegative.
The two spatial peaks can occur at different positions; the upper bracket is not an actual combined peak prediction.
Compare the full histories and include observed numerical changes from both calculations when comparing the backing envelopes.

All 18 admitted cases pass the added-energy and increment-refinement checks at 36 thermal levels.
The largest added responses are 0.001258 K for copper and 0.001891 K for steel.
After including observed primary and nuclear numerical changes, the conditional ranges are about 393.093–429.534 K and 462.782–523.599 K.
The ranges remain separate within these assumptions. They are not measured uncertainty intervals or operating allowables.

Predict before reading the joint-nuclear answer:

1. Explain why the same heat field can give a different temperature increment after changing contact resistance.
2. Derive the pointwise peak bracket from nonnegative linear superposition.
3. Explain why this result cannot establish a shutdown-temperature or component-life limit.

<details>
<summary>Check the joint-nuclear answer</summary>

The thermal operator contains the conductivities, contact resistance, coolant transfer, and advection.
Changing that operator changes its response to the same deposited power.
At every position, the added field is nonnegative and no larger than its spatial maximum.
Adding these inequalities to the primary field gives the stated lower and upper peak brackets.
Taking separate maxima without preserving the common time can make the upper estimate less informative.
The screen retains cold-source, spatial-bin, and constant-property assumptions.
It has no complete delayed-activation, damage, or failure model.

For full credit, distinguish the old baseline response from the newly calculated joint responses.
State which missing physical evidence can still change the conclusion.

</details>

### Which result changes the next engineering decision?

Predict first: should the next target effort refine a 0.0019 K prompt increment, or constrain the heat-removal and material assumptions?
Use the [current evidence review](requirements/GRADUATE-REVIEW-20261130.md) and compare numerical budgets before answering.
Separate the original 2 K input screen from the later strict 0.05 K follow-up.

<details>
<summary>Check the target evidence-priority answer</summary>

The prompt increment passes its separate numerical check under the frozen source and linear-property assumptions.
It does not dominate the retained temperature sensitivity to thermal inputs.
The fresh audit checks both backings, all 36 thermal levels, and all eight flow exclusions.
The [strict follow-up](reviews/graduate-strict-target-20261130/README.md) now passes 0.05 K across all 18 admitted input cases.
Its worst full-history difference is 0.0298513 K; all 36 levels pass the energy check.
The eight excluded flows remain excluded.
This is new refinement evidence, not promotion of the old 2 K screen.
It does not establish an asymptotic convergence order or a proved continuum-error interval.

Constrain beam delivery, film/backing properties, physical contact, and coolant conditions before interpreting an operating limit.
Test temperature and source feedback where they can change the backing comparison.
A support condition must describe a physical load path before peak stress can support a failure claim.
An ideal clamped corner can produce a mesh-dependent local maximum; more cells alone do not define a real support.
Use applicable contact geometry and a declared stress observable before a failure comparison.
Fatigue, creep, fracture, and irradiation need additional material evidence before a life prediction.

For full credit, give one observation that distinguishes contact resistance from deposited heat.
State which delayed-activation channels must be accounted for before a shutdown-temperature claim.
Explain why a small prompt temperature increment cannot establish a small delayed heat inventory.

</details>


<a id="thermal-scales"></a>

### Compare thermal time and resistance scales

Use constant conductivity k and volumetric heat capacity C_v for this estimate.
Divide the heat equation by C_v. Define thermal diffusivity D_T = k/C_v, in m2/s.
Balance a temperature change over time t against conduction over length L.
This gives a characteristic time L squared divided by D_T.
The Fourier number Fo compares elapsed time with this characteristic time:

```math-static
\mathrm{Fo}=\frac{D_T t}{L^2},\qquad D_T=\frac{k}{C_v}.
```

Use the declared 1 mm backing, 20.1076 mm beam radius, and 10 s exposure.
The following properties are scenario inputs, not measured target properties.

| Quantity | Copper | Steel |
| --- | ---: | ---: |
| k, W/(m K) | 400 | 15 |
| C_v, J/(m3 K) | 3.45e6 | 4.0e6 |
| Through-thickness characteristic time, s | 0.008625 | 0.2667 |
| Across-footprint characteristic time, s | 3.487 | 107.82 |
| Across-footprint Fo at 10 s | 2.868 | 0.09275 |

The estimates support substantial heat spreading across the copper footprint during this pulse.
The steel footprint remains much further from that limit.
A short through-thickness time does not justify a uniform radial temperature or a uniform target-coolant temperature.
The contact resistance also competes with backing resistance per unit area, L/k.
Their ratio is k R_contact/L.
At R_contact = 1e-4 m2 K/W, this ratio is 40 for copper and 1.5 for steel.
A high backing conductivity can therefore make the contact resistance especially important.

Predict first: if the beam radius doubles at fixed material and exposure, what happens to the radial Fourier number?
Then explain why a large through-thickness Fourier number does not establish a small contact-temperature drop.

<details>
<summary>Check the thermal-scale answer</summary>

The radial Fourier number decreases by a factor of four.
The characteristic radial time increases by a factor of four.
The ratio of contact to backing resistance does not depend on that radius in this local column estimate.
Fast internal conduction does not remove a temperature drop across a resistive interface.
These scales guide a model and its checks. They do not predict the full peak field, boiling, or survival.

</details>

<a id="film-consistency"></a>

### Check film density and heat capacity together

The source exporter calculates LiT formula-unit density from material column divided by film thickness.
For the retained inputs, 1e21 formula units/m2 divided by 1 micrometre gives 1e27 formula units/m3.
For a uniform pure Li7-T film, this implies about 16.66 kg/m3.
Use the [NIST lithium isotope mass](https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=Li), [tritium isotope mass](https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=H), and [atomic mass constant](https://www.physics.nist.gov/cuu/pdf/wall_2022.pdf) to check this conversion.
The declared volumetric heat capacity is 2e6 J/(m3 K).
Dividing by this implied density gives about 120,058 J/(kg K).
These values are separate scenario inputs; their joint material applicability has not been established.

A classical harmonic comparison gives six k_B of heat capacity per two-atom formula unit.
Thus C_v,classical = 6 n_formula k_B, about 82,839 J/(m3 K) here.
The declared value is about 24.14 times this reference.
The [NIST thermometry text](https://nvlpubs.nist.gov/nistpubs/Legacy/IR/nbsir85-3133.pdf#page=76) describes the Dulong-Petit value of 3R per mole of atoms.
This is a harmonic comparison, not a measured LiT law or a universal heat-capacity bound.

Predict first: can a thermal mesh pass establish that these independently specified material inputs describe one physical film?

<details>
<summary>Check the film consistency answer</summary>

No. Numerical refinement checks the stated equations and inputs.
If a host material or porous structure supplies additional thermal capacity, represent it consistently in the material, stopping, and transport accounts.
Establish composition, density, heat capacity, conductivity, and contact together before a physical target claim.
Do not replace the declared capacity with a harmonic estimate and call the result validated.
The current maximum-principle bound also depends on the declared heat capacity.
A changed capacity requires a new bound and an applicable primary calculation.

</details>

<a id="prompt-maximum-bound"></a>

### Bound prompt heating without reusing a coarse response

A finer primary thermal calculation needs an applicable nuclear increment.
A small increment from a different mesh is not automatically that increment.
Use a separate comparison bound when its assumptions hold.

Let q_i be added power and C_i be heat capacity in cell i.
Set alpha = max_i(q_i/C_i), in K/s.
Let s(t) be the nonnegative source scale relative to the frozen transport source.
A uniform increment B(t) can bound every local increment:

```math-static
B(t)=\alpha\int_0^t s(u)\,du.
```

At a spatial maximum, passive conduction cannot add heat from a colder neighbor.
The zero-increment coolant inlet cannot raise that maximum.
Thus dB/dt = alpha s supplies at least each cell's direct heating rate.
Positive heat capacities and nonnegative thermal conductances are necessary.
The same comparison applies to the declared implicit time step and conservative volume remapping within each material.
It does not require the old coarse-grid temperature response to match the new grid.

The [declared comparison protocol](requirements/studies/S-02-PROMPT-MAXIMUM-BOUND.md) uses the retained prompt power field.
It includes the earlier secondary-power overcount and five-standard-error additions.
It gives maximum increment bounds of 13.91 K for copper and 14.44 K for steel.
These are much looser than the earlier calculated increments below 0.002 K.
The bound applies to the declared field and linear model; it is not a proved physical confidence bound.
It excludes delayed activation, temperature-dependent properties, and source feedback.

Predict before opening the answer:

1. Does the bound establish that the target will heat by 14 K?
2. Can a loose upper bound still settle a material comparison?
3. Can the constant bound after beam shutdown establish the cooling rate?

<details>
<summary>Check the prompt maximum-bound answer</summary>

The bound limits a response; it does not predict a 14 K rise.
A loose bound can settle a comparison if the full conditional ranges remain separate after its addition.
The strict primary results give a copper upper value of 443.28 K and a steel lower value of 462.87 K after this bound and the retained numerical comparison margins.
Their 19.59 K separation applies to the declared inputs and model.
Numerical refinement differences are resolution indicators, not proved continuum-error bars.
During beam-off time the bound remains constant. It does not calculate cooling or delayed heating.
A valid bound can answer a decision question without a more detailed response solver.
It cannot supply missing physical inputs or establish survival.

</details>

<a id="film-capacity-investigation"></a>
## Test the film capacity before selecting a backing

The declared film column and thickness imply about 16.66 kg/m³ for pure uniform Li7T.
They do not establish the heat capacity of a deposited film or its host material.
The retained capacity of 2000000 J/(m³ K) therefore needs an independent physical definition.

The [NIST-JANAF crystalline LiH table](https://janaf.nist.gov/tables/H-014.html) gives molar heat capacity 28.083 J/(mol K) at 300 K.
At 500 K, it gives 40.735 J/(mol K).
At the retained formula density, these values imply approximately 46600 and 67600 J/(m³ K).
LiH is a comparison material. These values are not measured LiT film properties.
Isotope effects, porosity, host material, and the deposited film structure still require evidence.
Do not replace the stopping or nuclear composition with LiH.

The new study tests film capacities of 50000 and 100000 J/(m³ K).
It keeps source histories, film column, thickness, conductivity, and contact fixed.
The approximate primary peaks remain 398.2 K for copper and 471.7 K for steel at the declared baseline inputs.
The [retained refinement record](reviews/graduate-study-completion-20261130/README.md) separates peak values from full-history resolution checks.
These two sensitivity values are not a measured uncertainty interval.

Predict first: if the primary peaks barely change, can we reuse the old prompt-nuclear bound?
The answer depends on the bound's derivation, not only on the observed primary peaks.

```math-static
\alpha=\max_i\frac{q_i}{C_i},\qquad
\Delta T_i(t)\leq\alpha\int_0^t s(\tau)\,d\tau.
```

Ci is cell heat capacity; qi is the added source power at unit scale.
Reducing film capacity by a factor F can increase alpha by as much as F.
A safe comparison scales the old bound by max(1,F) while other capacities remain fixed.
The old copper increment bound was 13.91 K.
The 50000 and 100000 capacity hypotheses permit conservative bounds of about 556.4 and 278.2 K.
The steel bounds similarly become about 577.7 and 288.9 K.
These expanded comparisons no longer establish separate backing ranges.

<details>
<summary>Check the film-capacity investigation</summary>

A larger upper bound does not prove greater actual heating.
The primary response is weakly sensitive to film storage in these scenarios.
The added nuclear bound instead depends on the maximum local source divided by local heat capacity.
Its conservative allocation can be much less informative when the film capacity decreases.
Resolve the nuclear source location and film properties before claiming a robust combined-heating material ranking.
Delayed activation, coolant boiling, structural failure, and tritium retention remain separate requirements.

</details>

<a id="matched-nuclear-response"></a>
## Use the same thermal model for added nuclear heat

The previous bound removes heat transport from the comparison.
A tighter calculation keeps conduction, contact resistance, coolant transport, and the changed film capacity.
Let Tp be the primary temperature and u be the added nuclear temperature response.
The fixed-coefficient thermal equations give:

```math-static
C\dot{u}+Ku=q_n(t),\qquad u(0)=0,\qquad T=T_p+u.
```

C contains cell heat capacities. K contains conduction, contact, and coolant transport.
Both calculations must use the same C, K, time steps, and source times.
The response starts at zero relative to the coolant inlet temperature.
For a nonnegative source and this passive operator, u is nonnegative.
Thus:

```math-static
\max_x T_p(x,t)\leq\max_x T(x,t)
\leq\max_x T_p(x,t)+\max_x u(x,t).
```

The upper bound remains valid when the two maxima occur at different locations.
It is not the exact combined peak temperature.
A changed film capacity requires a new response calculation.
Do not reuse an increment from the old capacity, even when primary peaks look unchanged.

The [matched-response study](reviews/graduate-capacity-nuclear-response-20261130/README.md) runs both capacities for both backings at two matching levels.
All four comparisons pass the unchanged 0.005 K response-history criterion.
The largest history difference is about 0.00000021 K.
The finest added maxima stay below 0.000762 K for copper and 0.001246 K for steel.
The conditional combined brackets are approximately 398.2109–398.2117 K and 471.6441–471.6453 K, respectively.
These brackets remain separate for the tested assumptions, unlike the earlier no-conduction bounds.
The primary resolution changes remain about 0.02715 K and 0.04045 K.
Neither those changes nor the printed temperature digits establish physical accuracy.

Predict first: can a smaller numerical bound establish measured material properties or complete shutdown heating?

<details>
<summary>Check the matched-response answer</summary>

No. The calculation tests the stated source and thermal assumptions.
The source envelope assigns the whole secondary budget to each spatial bin.
It therefore overcounts physical power and tests source localization conservatively.
It is not a physical power account or a proved statistical confidence interval.
A response refinement pass does not validate the film, coolant, source spectrum, or delayed activation model.

</details>

<a id="current-activation-spectra"></a>
## Connect the current neutron spectrum to delayed heat

The old inventory and current assembly use different source and geometry definitions.
Equal alloy composition does not make their local neutron spectra interchangeable.
The [current-source study](reviews/graduate-current-activation-spectra-20261130/README.md) samples both actual target backings.
It separates the beam footprint and outer annulus, with film and backing depth regions.

For source rate S, region volume V, and sampled group track length Lg per source particle:

```math-static
\Phi_g=\frac{S L_g}{V},\qquad
r_j=\sum_g\Phi_g\sum_k n_k\overline{\sigma}_{k,j,g}.
```

Phi is group-integrated neutron flux in n/(cm² s).
The number density nk and microscopic cross section must use consistent units.
The reaction density rj has units reactions/(cm³ s).
A group-averaged cross section assumes a spectrum shape inside each energy group.
Compare its folded rate with a direct continuous-energy reaction tally.
Check local sampling error separately from agreement within that error.
The [OpenMC tally guide](https://docs.openmc.org/en/stable/usersguide/tallies.html) defines the score normalization used here.

The initial eight runs pass whole-target integral checks but fail local precision limits.
Rare nearly parallel tracks can dominate a thin-film estimate.
The follow-up samples twelve angular intervals more often and applies source weights.
For physical source probability pi and sampling probability qi, the weight is pi/qi.
The weighted source keeps the original isotropic distribution in expectation.
The [OpenMC source-sampling rule](https://docs.openmc.org/en/latest/methods/source_sampling.html) defines this correction.
It does not change the physical beam into a grazing beam.

All sixteen current-source runs pass the region-to-target spectrum integral check.
Weighted sampling reduces the worst local total-flux relative error from about 75% to 1.37%.
Rare capture errors still reach 26.7% for copper and 16.3% for steel.
Two coarse weighted-versus-analogue controls fail and remain visible.
A local grouped capture rate also differs from its direct tally by up to 29.8%.
Agreement within large errors does not establish precise activation rates.
The [retained report](reviews/graduate-current-activation-spectra-20261130/README.md) separates these failures from the source-moment checks.

For one radioactive product with constant production R and decay constant lambda:

```math-static
\dot N=R-\lambda N,\qquad
N(t)=N(0)e^{-\lambda t}+\frac{R}{\lambda}(1-e^{-\lambda t}),\qquad
P_{\rm dep}=\lambda N\overline E_{\rm dep}.
```

R is production in atoms/s. N is product inventory in atoms.
After shutdown, set R to zero for this single-path exercise.
A full chain also includes daughter production and neutron removal.
The deposited mean energy is not automatically the emitted decay energy.
Escaping photons and other decay-energy channels require a separate deposition account.

Predict first: if total flux has 2% relative error but capture has 30%, can the spectrum establish precise capture activation?

<details>
<summary>Check the current-spectrum answer</summary>

No. A precise sum over energy does not guarantee a precise reaction-weighted integral.
Rare low-energy tracks can contribute little total flux but much capture response.
Empty sampled groups do not establish zero physical response.
Compare absolute reaction rates, their energy significance, and unresolved source tails before choosing the next calculation.
A compatible fold, complete reaction chain, and deposited-energy account establish different parts of the argument.
None alone establishes shutdown temperature or safe target operation.

</details>

<a id="continuous-activation-response"></a>
## Remove the energy-group approximation from reaction rates

The [response study](reviews/graduate-activation-response-20261130/README.md) tests the current source for both backing materials.
The earlier grouped calculation assumes a flux shape inside each energy group.
Capture cross sections change sharply with neutron energy.
A flat group assumption can therefore bias capture even when total flux is precise.

For reaction j, define the macroscopic response Sigmaj from isotope number densities nk and evaluated cross sections:

```math-static
\Sigma_j(E)=\sum_k n_k\sigma_{k,j}(E),\qquad
r_j=\frac{S}{V}\,\mathbb E_q\left[\sum_{\ell\in V}w_\ell\Sigma_j(E_\ell)\ell\right].
```

The sum follows neutron track segments inside the selected material and region.
Segment length ell uses centimetres. Sigma uses inverse centimetres.
Weight w corrects the sampling distribution q.
The result has units reactions/(cm³ s).
The evaluated linear interpolation knots preserve the energy response without a flat within-group spectrum assumption.
The [OpenMC energy-function filter](https://docs.openmc.org/en/v0.15.1/pythonapi/generated/openmc.EnergyFunctionFilter.html) applies this response to each flux contribution.
A separate direct reaction tally checks the implementation against the same evaluated data.
This is a numerical consistency check. It is not an independent nuclear-data validation.

Weight windows split some slowed-neutron tracks and apply roulette to others.
These rules preserve expected particle weight. They do not create physical neutrons or improve nuclear data.
The first unbounded pilot exceeded the intended memory budget and was stopped.
Birth-weight normalization made its proposed moderated bounds too small.
The corrected bounds use a source-energy midpoint of one and bounded splitting.
A separate MPI finalization error required a tested network provider before clean run admission.
The [retained report](reviews/graduate-activation-response-20261130/README.md) records failures, extensions, exact checks, and remaining limits.

Predict first: a direct tally and response fold agree to 0.12%, but use the same nuclear evaluation. Is capture physically validated?

<details>
<summary>Check the continuous-response answer</summary>

No. Shared data can produce matching answers with a shared physical error.
Check local precision, independent seeds, source controls, and region mapping separately.
A depth-mapping check tests tally bookkeeping in continuous geometry. It does not establish thermal-mesh convergence.
A complete activation calculation also needs product branches, daughter paths, depletion, initial inventory, and deposited decay energy.
Reaction counts alone do not establish delayed heat or target operating limits.
Measured source and material evidence remain necessary for device validation.

</details>

Integrate reaction density over material volume to obtain total event rate R.
For a unit-conversion exercise only, assume two million events/s, one radioactive product per event, and saturated activity.
If each decay deposits 1 MeV, the power is about 0.320 microW.
This hypothetical coefficient is not the target decay power or a physical upper bound.
Initial tritium activity and other product paths can change the account.
The response study retains separate rates and conservative errors for each material and seed.
Use their absolute energy significance to select the next investigation.

<a id="current-target-inventory"></a>
## Follow the current target from irradiation to delayed heat

Read the [current-target report](reviews/graduate-current-inventory-20261130/README.md).
It follows both backing materials through neutron reactions, material inventories, decay emission, photon transport, and conditional temperature response.
The new source and inventory controls pass their declared numerical gates.
This does not establish complete activation coverage or measured device agreement.

Start with the actual material volume. For isotope i in region k, number density ni gives initial atoms Ni,k:

```math-static
V_k=\pi(r_{k,1}^2-r_{k,0}^2)(z_{k,1}-z_{k,0}),\qquad N_{i,k}(0)=n_iV_k.
```

Use centimetres with number densities in atoms/cm³. Multiply atom/(barn cm) by 1e24 before using this equation.
The target contains tritium outside the beam footprint. This material emits decay energy before neutron irradiation begins.
Fusion consumption applies only where the beam reaches the film.
Scaling an old beam-volume inventory cannot recover this spatial distinction.

The full inventory equation couples decay and neutron reactions:

```math-static
\frac{d\mathbf N_k}{dt}=\mathbf A_k\mathbf N_k,\qquad
P_{\rm emitted}(t)=\sum_{k,i}\lambda_iN_{i,k}(t)\overline E_{i,\rm recoverable}.
```

The matrix A contains losses and daughter production. It changes when the neutron source stops.
Recoverable energy excludes neutrino energy. Emitted charged and photon energies require separate deposition accounts.
The initial intrinsic emission is about 25.02 microW for this target.
At 15 seconds, nominal total emission is about 25.84 microW with copper and 25.21 microW with steel.
These figures apply to the retained source, materials, ten-second irradiation, and five-second cooling interval.

For a unit-normalized photon simulation, let Sgamma be the physical photon rate.
If h is target energy deposition per source photon in eV, convert the tally to watts once:

```math-static
P_{\gamma,\rm target}=S_\gamma\langle h\rangle\,(1.602176634\times10^{-19}),\qquad
P_{\gamma,\rm emitted}=P_{\gamma,\rm assembly}+P_{\gamma,\rm escaped}.
```

The energy balance uses whole-assembly deposition. Target deposition alone misses energy absorbed by other components.
At 15 seconds, nominal target photon deposition is about 19.7 nW with copper and 4.55 nW with steel.
Separate charged emission is about 25 microW. It is not automatically deposited target heat.
The temperature study tests local uniform deposition and a concentrated film hypothesis.
Neither hypothesis establishes an arbitrary microscopic hot-spot bound.

Predict first: the copper case emits about 359.6 nW in photons but deposits about 19.7 nW in the target.
Must the rest escape the assembly?

<details>
<summary>Check the current-target photon answer</summary>

No. Other assembly components can absorb the photons.
The nominal fine run deposits about 316.7 nW in the whole assembly and releases about 42.8 nW through its boundary.
The target contribution is part of the assembly total. Do not add it again.
Use the Monte Carlo errors when you check the remaining energy-balance difference.

</details>

Calculate first: an assumed source emits one million photons per second, each with mean energy 1 MeV.
The assembly absorbs one quarter of the photon energy. Calculate deposited power.

<details>
<summary>Check the photon-power calculation</summary>

Multiply 1e6 photons/s by 1e6 eV/photon, the joule conversion, and 0.25.
The result is 4.0054e-8 W, or about 40.05 nW.
This is a unit exercise, not the target source rate or a measured result.

</details>

Investigate the controls before accepting an operating conclusion:

1. Compare the two neutron seeds and angular proposals. Keep source physics separate from sampling rules.
2. Compare the two generated-product energy grids. Explain why agreement does not remove every within-group approximation.
3. Compare nominal and residual-branch emission. Identify which part of the wider steel check needed Fe53_m1 data.
4. Compare all three temperature resolutions for both heat-capacity hypotheses. Use the full time history, not only its final value.
5. State which physical evidence could change the conclusion despite numerical convergence.

<details>
<summary>Check the current-target assessment criteria</summary>

A complete answer distinguishes numerical precision, data selection, product-path support, deposited energy, and physical validation.
It explains why the earlier listed-channel bound of 8.81e-10 does not cover states with empty reaction lists.
It does not treat five-standard-error rate allowances as a simultaneous confidence interval.
It distinguishes the new same-isotope inelastic-isomer production sensitivity from complete neutron data and measured target properties.
It restricts temperature superposition to the same fixed thermal operator.
Support each conclusion with a result, equation, or published source from the report.

</details>

Complete the target task in the [independent study submission](requirements/studies/MARATHON-SUBMISSION.md).
Keep predictions, calculations, revised interpretation, and reviewer feedback as separate records.
No actual learner assessment or independent human review has yet occurred.


<a id="isomer-beta-evidence"></a>
## Test missing states and charged decay heat

Read the [isomer and electron report](reviews/graduate-isomer-electron-20261201/README.md).
The new study corrects the earlier coverage interpretation and follows tritium beta energy across the film boundary.
It includes both target backings, both neutron seeds, and both product-energy grids.
It does not establish complete activation or validate target materials.

A metastable state is an excited nucleus with a finite lifetime before decay.
An empty reaction list does not establish zero neutron reactivity.
Check whether an evaluated neutron file exists, even when the decay chain lists no reactions.
The new test adds full total-inelastic production to every retained same-isotope metastable alternative.
This overcounts competing states. It tests sensitivity without inventing branching fractions.

Predict first: a populated isomer has decay data but no neutron evaluation.
Does a short half-life alone prove that missing neutron reactions have no effect?

<details>
<summary>Check the missing-isomer answer</summary>

No. Compare decay and neutron-interaction rates using the local neutron flux.
Without neutron data, state a cross-section assumption and keep the result conditional.
The expanded first-entry check reaches one for both backings. That is a bound, not a measured probability.
The separate missing-interaction test can be much smaller because the state has little time to react.
A one-barn assumption passes the copper criterion but fails the steel criterion.
Neither result proves that one barn bounds all missing evaluations.

</details>

For an initially empty state, let Fmax bound its feed rate, lambda be its decay constant, and T be irradiation time.
Positive production gives these bounds:

```math-static
N(t)\leq\min\left(\frac{F_{\max}}{\lambda},tF_{\max}\right),\qquad
\int_0^T N(t)\,dt\leq T\min\left(\frac{F_{\max}}{\lambda},TF_{\max}\right).
```

The first term bounds steady-state population. The second bounds finite accumulation.
For a long-lived product, using the steady-state term alone can greatly overestimate its residence during a short irradiation.
Multiply atom-time by neutron flux and an assumed total cross section to bound the first missing interaction.
Keep the separate entry bound for states without usable decay data.
Do not call this calculation a complete activation model.

A beta electron can cross the film before it stops.
Let S(E) be stopping power in energy per path length. Define continuous-slowing-down range R(E):

```math-static
R(E)=\int_0^E\frac{dE'}{S(E')},\qquad
E_{\rm after}=R^{-1}\!\left(\max[0,R(E_{\rm before})-\ell]\right).
```

Use a separate stopping curve after each material boundary.
Energy lost along a path enters its layer's deposition account. Remaining energy leaves the layer.
This straight-path approximation excludes electron scattering and bremsstrahlung relocation.
The published [NIST method](https://pml.nist.gov/PhysRefData/Star/Text/method.html) defines stopping power and range.
The report records the pinned Geant4 ESTAR table source and its material assumptions.

```math-static
P_{\beta,\rm emitted}=P_{\rm film}+P_{\rm backing}+P_{\rm target\ escape}.
```

The nominal case emits 25.0195 microW from tritium.
It deposits 0.6949 microW in the film and 12.1623 microW in the backing.
About 12.1623 microW leaves the target. Both backings stop the transmitted electrons in this model.
These values do not include non-tritium charged transport.
The actual film density is 0.0166586 g/cm³. It is not an established solid LiT density.
The LiH proxy and isotope-mass correction remain physical assumptions.

Calculate first: divide target deposition by emitted power. Then explain why a closed energy account does not validate the stopping model.

<details>
<summary>Check the beta-deposition answer</summary>

Target deposition is about 12.8572 microW, or 51.39% of tritium emission.
The film receives about 2.78% of emission; the backing receives about 48.61%.
Energy conservation checks the calculation. It does not establish the material density, electron scattering, or stopping data.
The largest final quadrature difference is 0.003722 in an energy fraction, below the declared 0.005 criterion.
This does not bound systematic material or transport errors.
The result is a layer-total account, not a resolved recipient-depth heat field.

</details>

Investigate before making an operating claim:

1. Compare the one-barn, 1000-barn, and one-million-barn event bounds for each backing.
2. Identify the missing steel states with the largest atom-time terms. Explain why tungsten alone is not the full problem.
3. Compare both sub-1-keV extrapolations and all three stopping scales. Keep assumed sensitivities separate from confidence intervals.
4. Explain why changing film density requires another deposition calculation.
5. Check the fixed-operator temperature scaling. Explain why adding tritium beta power again would count energy twice.
6. State which original data are needed for a shutdown-dose experiment comparison.

<details>
<summary>Check the isomer and beta assessment criteria</summary>

A complete answer derives the finite-exposure population bound and the range-to-energy conversion with consistent units.
It distinguishes library membership from a listed reaction channel.
It retains Hf182_m1, Ta182_m2, and Tc100 among the important missing steel terms.
It explains why a converged, energy-conserving calculation can still have incorrect material physics.
It restricts temperature scaling to the same fixed linear operator and source shape.
It does not add resolved beta deposition to an envelope that already includes full recoverable emission.
It requires original irradiation history, impurities, geometry, detector response, and measurements before claiming shutdown-dose validation.
It states that physical qualification and app admission remain false.
Support each claim with the report's retained evidence or a published primary source.

</details>

<a id="scattered-beta-evidence"></a>
## Check product data and scattered beta heat

The preceding section records the first isomer and straight-path beta studies.
The [product-data and scattering study](reviews/graduate-activation-scattering-20261201/README.md) extends them.
Its physical qualification and app admission remain false.

The new library adds Hf182_m1, Ta182_m2, and Tc100 neutron evaluations.
It checks physical state identifiers before accepting a different published name.
TENDL calls the 519.6 keV tantalum state Ta182m. The retained decay chain calls it Ta182_m2.
Equal mass numbers do not establish equal nuclear states.
The [ENSDF decay dataset](https://www.nndc.bnl.gov/nudat3/getdecaydataset.jsp?dsid=182ta+it+decay+%2815.84+m%29&nucleus=182TA) identifies this 15.84-minute state.
The new upper sensitivity also permits neutron-driven transitions from metastable parents.

Predict first: if three missing evaluations dominate the old coefficient, must adding them greatly change emitted power?

<details>
<summary>Check the product-data prediction</summary>

No. Missing-interaction coverage and emitted power measure different effects.
The worst steel coefficient falls from 4.029e-8 to 3.146e-10 per barn, about 128 times lower.
The conditional recoverable-emission envelope remains approximately 60.06 microW.
A one-barn cap now passes the event criterion, but no evidence establishes that cap for every remaining state.
The largest permitted steel cap is about 3.148 barns. The 1000-barn control fails.
Remaining important states include Zr90_m1, Co64, Sc45_m1, He6, and W186_m1.

</details>

Electron scattering changes the deposition question.
An electron can enter the backing, change direction, and return through the film.
Secondary electrons and photons can also leave the target.
The native Geant4 study transports these particles through the finite target and scores their recipient depth.
Each scoring slab is a physical geometry region. A long step cannot place all crossing heat at its midpoint.

```math-static
f_j=\frac{\sum_k E_{k,j}}{\sum_k E_{k,\rm source}},\qquad
f_{\rm film}+f_{\rm backing}+f_{\rm escape}=1.
```

Here, k labels source events. The index j labels a recipient material or depth slab.
The calculation includes secondary energy in the same event account.
The backscatter coefficient instead counts returning electrons per source electron.
It does not weight those electrons by energy. Do not substitute that count for an energy fraction.

Predict first: can a correct straight-path energy balance still overestimate target heating?

<details>
<summary>Check the scattering prediction</summary>

Yes. A closed balance can use incorrect paths.
The straight-path model deposits 51.39% of tritium emission in the target.
The retained option4 and Livermore runs deposit about 31.6–33.1%.
For 25.0195 microW emitted, target deposition is about 7.92–8.28 microW.
The difference mainly enters the escape account. It does not create or remove emitted energy.
The model range is not a confidence interval. Both physics lists share some scattering methods.
All 72 numerical comparisons are compatible with sampling error; only 24 resolve the stricter half-percent test.
The complete convergence gate therefore remains open.
Do not add this beta deposition to the earlier envelope, which already includes full recoverable beta emission.

</details>

The source approximation also needs a check.
Let p_i be a region's fraction of retained tritium activity.
Let q_i be its source fraction under a uniform-film hypothesis. Backing regions have q_i=0.
For the same within-region source rule and energy spectrum, a deposition response K_i satisfies 0 <= K_i <= 1.

```math-static
\delta_{\rm TV}=\frac12\sum_i|p_i-q_i|,\qquad
\left|\sum_i(p_i-q_i)K_i\right|\leq\delta_{\rm TV}.
```

This total variation bounds the change in each deposition fraction from different regional source weights.
The retained inventory gives a maximum value of 1.8465e-8, including backing births.
It does not bound unresolved variation within a region or errors in the inventory model.

Investigate before a thermal replay:

1. Derive the total-variation inequality from the positive and negative parts of p_i-q_i.
2. Calculate the one-barn steel event bound. Include the unresolved-decay term of approximately 9.485e-12.
3. Explain why a compatible refinement difference can still have insufficient precision to resolve 0.005.
4. Compare a backscatter electron count of 0.32 with an escaped-energy fraction of about 0.22 for the copper beam screen.
5. Identify which source, material, transport, and temperature limits the new runs leave unresolved.

<details>
<summary>Check the scattering assessment criteria</summary>

The positive and negative probability differences have equal total magnitude, each equal to total variation.
A response between zero and one can select at most the positive part, or its negative counterpart.
The one-barn steel bound is approximately 3.241e-10, below 1e-9 under the assumed cap.
A noisy difference can be compatible with zero while still permitting changes larger than 0.005.
Backscattered electrons can carry less energy than the incident electron; particle counts and energy fractions therefore differ.
The [published backscatter database](https://doi.org/10.5281/zenodo.7810951) gives a useful screen, but its spread is not measurement uncertainty.
Reference-specific surface conditions, thresholds, and errors remain necessary for validation.
LiT material properties, non-tritium charged transport, and a converged recipient-depth thermal replay also remain open.
No new coupled temperature result, operating limit, or physical qualification follows from this screen.

</details>

### Read the later precision check

The [option4 precision extension](reviews/graduate-activation-scattering-20261201/README.md#option4-precision-extension) uses 4.8 million events across both backings.
All 12 cut and step comparisons meet the stated 0.005 criterion, including three combined standard errors.
The largest value is 0.003542. Refined target deposition is 32.587% for copper and 33.058% for stainless steel.
This result closes one numerical check. Livermore convergence, material validation, and recipient-depth thermal replay remain open.

Before you read the answer, explain why this result cannot validate the LiT material model.
Then explain why you must not add this deposition to a budget that already includes all emitted beta energy.

<details>
<summary>Check your answer</summary>

Cut and step checks test numerical sensitivity within the selected transport model.
They do not compare its material properties with measurements.
The deposited beta energy replaces the earlier beta deposition estimate in a consistent thermal budget.
Adding both estimates counts the same source twice.

</details>

<a id="joint-target-uncertainty"></a>
## Test uncertain inputs together

An uncertainty study must test combinations that could change the engineering decision.
Separate film-capacity and coolant studies can miss their combined effect.
Use the same delivered beam, source history, and energy account for both backings.
Keep each assumed range distinct from measured uncertainty.

The [joint target study](reviews/graduate-target-matched-corner-20261201/README.md) combines these earlier sensitivity inputs:

| Input | Declared hypothesis |
| --- | ---: |
| Film heat capacity | 50000 J/(m³ K) |
| Film/backing contact resistance | 0.0001 m² K/W |
| Coolant mass flow | 0.075 kg/s |
| Backing conductivity | 0.8 times the retained value |

These values describe one tested combination. They do not define a probability distribution or physical operating envelope.
The heat-capacity hypothesis uses a LiH comparison, not a measured LiT property.
The [NIST JANAF table](https://janaf.nist.gov/tables/H-014.html) identifies crystalline LiH and gives molar heat capacity.
It does not establish our film density, isotope composition, conductivity, or contact.

The primary charged source and retained prompt envelope enter the same thermal calculation.
The interface source uses the changed contact and half-cell thermal resistances.
This preserves total source power while changing its partition between adjacent cells.
The source envelope overcounts physical secondary power.
Its calculated temperature is a localization sensitivity, not an exact physical prediction or a confidence limit.
The audit checks that deposited energy equals stored-energy change plus coolant outlet heat.
Pump electrical energy stays separate from target deposition.

All six joint levels finish. Both final full-history comparisons pass the unchanged 0.05 K criterion.
The peak temperatures are about 429.35 K for copper and 523.38 K for stainless steel 316.
Their final history changes are 0.02962 K and 0.04728 K, respectively.
The first history changes exceed 0.05 K and remain retained.
This history contains the spatial maximum at every retained source time.
It does not establish convergence of the complete spatial field or unsampled intermediate times.
A peak-value change alone cannot replace this retained peak-history comparison.

The combined assumptions change peaks by tens of kelvin relative to the earlier matched baseline.
The baseline prompt addition remains near 0.001 K.
For this temperature decision, applicable film and boundary inputs have higher priority than another tiny-increment refinement.
This does not settle dose, long exposure, activation completeness, or material life.

Predict first: can a backing pass separate film and coolant tests but fail when both assumptions change together?
Then identify the evidence needed before using the combined temperature to claim a physical operating limit.

<details>
<summary>Check the joint-target investigation</summary>

Yes. Separate sensitivity passes do not test their intersection.
Refine the combined calculation and check its complete temperature history before interpreting it.
Then establish applicable film properties, source deposition, thermal contact, coolant geometry, and support conditions.
Temperature alone does not establish stress, fatigue life, boiling margin, tritium retention, or activation completeness.
A numerical pass cannot replace those physical inputs or an independent experiment.
Keep both backing results and every failed or excluded case visible.

</details>
