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
