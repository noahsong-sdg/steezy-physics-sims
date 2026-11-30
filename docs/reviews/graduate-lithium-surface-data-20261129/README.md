# Lithium surface evidence and model admission

## Decision

Keep the existing surface frequencies as conditional sensitivity inputs.
No reviewed source supplies a complete coefficient set for the declared separator wall state.
Public component experiments can constrain model structure and future comparisons.
They do not establish company-device behavior.

The [source record](sources.json) separates observed quantities, access limits, admitted uses, and excluded transfers.
No null parameter means zero. It means no coefficient is admitted.
This review adds evidence to S-01.02/S-01.05 and G-03/G-06/G-08; those requirements remain open.

## Verified source evidence

### Coverage changes the release mechanism

[Skinner et al. (2016)](https://koelgroup.princeton.edu/sites/g/files/toruqf1516/files/283.pdf) studied lithium films on prepared 316 stainless steel.
Section 2 and Figure 1 report a 10 K/s heating ramp.
A sub-monolayer release peak occurs at 942 K, with reported desorption energy 2.52 eV.
The multilayer region gives 1.54 eV.
Surface cleaning and residual contamination are specified; intermediate peaks have a proposed chemical explanation.
These are reported experimental interpretations, not independently measured separator rate constants.

### A pressure trace need not measure lithium

[Barker et al. (2018)](https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=925993) released lithium from illuminated fused silica in a stainless-steel chamber.
Their ion-gauge pressure changes came from non-lithium gas.
The fitted 3.2 s and 30 s pressure times therefore cannot calibrate our lithium surface rates.
They cite near-unity lithium sticking in their room-temperature wall-pumping argument.
They also decline a lithium-density inference without the desorbed atoms' energy distribution.
This paper supplies measurement limits, not a hot-wall sticking curve.

### A sticking measurement must retain its substrate

[Farmer et al. (2009)](https://journals.aps.org/prb/abstract/10.1103/PhysRevB.80.035418) report an initial sticking probability near 0.97 at 300 K.
The surface is an approximately 4 nm MgO(100) film on Mo(100).
Sticking reaches unity by about 0.5 monolayer.
The publisher abstract was inspected; the full article requires authorization.
These values cannot become a stainless-steel coefficient.

### A candidate bulk-evaporation comparison exists

[Kanemura et al. (2017)](https://www.sciencedirect.com/science/article/abs/pii/S0920379617307950) compare calculated and measured deposition from a liquid lithium jet.
The abstract specifies 250 °C, approximately 0.001 Pa, and 7–15 m/s jet speed.
It identifies quartz-crystal and chemical measurements and the contribution of volatile impurities.
Only the abstract was available for this review.
The numerical data, geometry, and uncertainty needed for a quantitative reproduction are not admitted yet.

## Inference for the next implementation

The linear reservoir remains useful for conservative numerical tests.
It cannot represent all coverage regimes with one material rate.
A first-order law makes release proportional to stored inventory.
A continuous condensed film can instead support an area-dependent evaporation flux while film remains present.
The thin-film evidence motivates separate substrate-bound and condensed inventories.
This is a model-design inference, not proof that two uniform pools describe the separator.

Use the following reviewable split:

1. Add finite substrate-site capacity and explicit surface coverage to a separate reference.
2. Add a distinct condensed inventory, with evaporation limited by available condensed material.
3. Derive gas/surface atom, angular-momentum, and energy accounts before thermal coupling.
4. Test empty-film, full-site, reversible, and depletion transitions without negative inventory or post-step clipping.
5. Select a public component comparison only after its detector response and input uncertainties are available.

Do not equate a desorption barrier with a constant release rate.
A rate also needs a prefactor, temperature dependence, coverage law, and an applicable mechanism.
Do not infer a prefactor from a reported peak and barrier, then call the same peak an independent validation.
Do not use bulk equilibrium vapor pressure as the desorption law of an isolated substrate-bound atom.
Do not equate an evaporation-model correction factor with a probability bounded by one.

## Measurements and identifiability

A gas-density transient alone can mix wall uptake, pumping, feed, and transport effects.
Use an independently known feed and outlet response when estimating wall exchange.
A local lithium-sensitive optical signal must include its line integration and velocity/distribution assumptions.
Use surface mass or calibrated released lithium to constrain storage independently.
Repeat release ramps at different heating rates and initial coverages to test rate/energy ambiguity.
Record wall preparation, oxide state, temperature, substrate, and lithium coverage for each comparison.
These are proposed evidence requirements. No new experiment or outreach occurred.

## Access and checks

Relevant sections of both PDFs were inspected as text through the web tool.
Local downloads returned HTTP 403; no local PDF hashes or figure digitization are claimed.
The QST record for the jet paper returned HTTP 429.
The review does not treat inaccessible content as inspected data.
Access observations remain in `output/graduate-lithium-surface-data-20261129/source-documents.json`.

The source record is valid JSON, with four unique DOI/source IDs and all four material parameters explicitly unadmitted.
No numerical coefficient, solver output, or app default changes in this review.

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` passed.
The existing build chunk-size warning remains. No browser path changed.
