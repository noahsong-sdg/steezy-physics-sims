# Plasma and nuclear simulation landscape and fidelity roadmap

Reviewed 26 November 2026. This is a design roadmap, not evidence that Mass Spinner has these capabilities. Tool descriptions come from official project documentation. Company priorities are engineering inferences from public architectures and require validation with the companies.

## What practitioners simulate

| Question | Model | Representative tooling | Decision supported |
|---|---|---|---|
| Do fields and particles interact self-consistently? | Electromagnetic/electrostatic particle-in-cell | [WarpX](https://warpx.readthedocs.io/en/26.10/index.html) | Beam transport, wave coupling, sheaths, instabilities |
| How do distributions, turbulence and collisions evolve? | Continuum kinetic / gyrokinetic | [Gkeyll](https://gkeyll.readthedocs.io/en/latest/) | Transport, edge losses, non-Maxwellian populations |
| Is a confined plasma macroscopically stable? | Nonlinear extended MHD | [JOREK](https://www.jorek.eu/) | Disruptions, ELMs, controls, wall response |
| Where do minority particles and fusion products go? | Full-orbit / guiding-centre Monte Carlo | [ASCOT5](https://ascot4fusion.github.io/ascot5/index.html) | Fast-ion confinement, wall loads, detector signals |
| Where do neutrons and photons deposit energy? | Continuous-energy Monte Carlo | [OpenMC](https://docs.openmc.org/en/stable/usersguide/data.html) | Shielding, heating, dose, breeding |
| How does irradiation change inventory? | Transport-coupled depletion and decay transport | [OpenMC depletion](https://docs.openmc.org/en/stable/methods/depletion.html) and [R2S](https://docs.openmc.org/en/stable/usersguide/decay_sources.html) | Tritium, activation, isotope yield, shutdown dose |
| Is a plant self-consistent and useful? | Constrained systems optimization | [PROCESS](https://www.ukaea.org/service/process/) | Size, recirculating power, heat conversion, cost and margins |

State-of-the-art practice is a **verified chain of purpose-built models**, not one maximum-fidelity solver. Each link should resolve the physics needed for a decision, use traceable geometry/material data, quantify numerical and input uncertainty, and compare against experiments or independent codes.

## Current Mass Spinner boundary

Verified from the current source paths:

- The centrifuge has reduced radial equilibrium, spin-up/transport, current, gas/liner heat and selected spatial refinements. It does not resolve a driven discharge, sheaths, turbulence, extraction hydrodynamics or a calibrated Marathon device.
- The beam target has a one-dimensional slowing/reaction ledger, loading evolution, pulsed heat conduction and neutron production. It does not solve 3D neutron transport, activation, shielding, structural life or coolant CFD.
- The power blanket is a published-geometry/reference display plus analytic inventory examples, not a neutronics or breeding calculation.
- The renderer is explanatory. Quantitative overlays must come from accepted solver state; Blender geometry must not silently become a physics result.

## Highest-value fidelity increments

1. **Shared geometry/data contract.** Version unit-bearing CAD surfaces, compositions, properties, nuclear-data library, waveforms, boundary conditions and uncertainty ranges. Record their identities in every result.
2. **Beam-target transport chain.** Use measured LiT stopping data if available; otherwise preserve the Bragg-additive label. Couple the accepted source to OpenMC fixed-source neutron/photon transport for spatial heating, shielding and leakage, then to depletion/decay for inventory and maintenance dose.
3. **Measured centrifuge observables.** Obtain voltage/current, pressure/feed, field map, rotation/temperature profiles, composition, throughput and wall heat from one apparatus. Implement the smallest discharge/neutral-flow closure identifiable from those measurements. Use PIC/kinetic tools only where data show that sheath, non-Maxwellian or instability physics controls the observable.
4. **System and uncertainty ledgers.** Report mass flow, inventory, electrical input, heat rejection, recovery, enrichment, component limits and sensitivity. Reactor concepts additionally need breeding, shielding, activation, maintenance, availability, recirculating power and net electricity.

## If we were running the companies

These are inferred programs, not claims about proprietary internal tools.

### Marathon Fusion

- **Centrifuge:** voltage/current → rotation, ionization fraction, neutral drag, radial composition, end losses, extraction selectivity, throughput, wall heat, erosion and cascade performance. Accept against measured profiles and product assays over transients—not a plausible vortex.
- **Beam source:** beam optics/interception, LiT stopping/loading, neutron spectrum and angular distribution, hot spots, sputtering, tritium release, substrate fatigue, cooling margin, shielding, activation, uptime and isotope-production economics.
- **Blanket proposal:** 3D neutron multiplication/leakage, TBR margin with tolerances, Hg/Li transmutation and impurities, decay heat, MHD pressure drop, corrosion, extraction residence time, dose, maintenance and full plant balances.

### Commonwealth Fusion Systems / tokamak developers

Equilibrium and scenario control; turbulence/pedestal transport; disruptions, ELMs and runaway electrons; heating and fast-ion loss; divertor exhaust; REBCO magnet electromagnetic/thermal/structural/quench response; shielding, breeding, activation, tritium systems, remote maintenance and plant availability/cost. The outputs should be operating margins and credible off-normal loads, not fusion gain alone.

### Type One Energy / stellarator developers

Coil/magnetic-surface optimization with manufacturing errors; neoclassical and turbulent transport; energetic-particle confinement; impurity accumulation; divertor heat; magnets, structures, blankets, shielding and maintenance. As-built coil metrology and field-error correction belong in the validation loop.

### TAE Technologies / beam-driven FRC systems

Neutral-beam birth, slowing and current drive; kinetic stability and rotation; open-field-line losses; impurity/radiation balance; shine-through and wall loads; pulse/control waveforms; magnets and power electronics; recirculating power. Validate hybrid kinetic-MHD predictions against shot-resolved diagnostics.

### Helion / pulsed FRC systems

Formation, acceleration, merging, compression and burn as one transient; kinetic losses and impurities; pulsed magnet forces/fatigue; switching/capacitor energy; neutron/activation loads; direct recovery; repetition-rate reliability and lifetime. The plant criterion is net recovered electricity at a sustainable repetition rate and maintenance interval.

## Implementation order

1. Shared geometry/material/provenance schema and validation cases.
2. OpenMC fixed-source beam-target benchmark with heating and leakage tallies.
3. Target depletion/activation with an independently checked inventory ledger.
4. One centrifuge dataset and identifiability study before new closures.
5. Calibrated drive/flow model with held-out profile and product predictions.
6. Systems ledger and propagated uncertainty.
7. Expensive 3D kinetic/MHD studies targeted at the dominant residuals.

Every stage needs a frozen question, independent oracle or cross-code check, mesh/time/statistical convergence, a measured or public benchmark, and an explicit promotion gate into the interactive product.
