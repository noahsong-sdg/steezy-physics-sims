# Physics coverage audit

Reviewed 27 November 2026. Scope: the beam-target reactor, its live and Blender render paths, the blanket reference, and the associated centrifuge.
The Advanced particle models are checked for their modelling boundary. Antares and Laurelin are separate studies and are outside this reactor audit.

This is a source and retained-evidence audit, with one new numerical reproduction. It is not a new experimental validation or transport campaign.
No solver equations or qualification gates were changed.

## Finding

The project contains useful reduced physics calculations and limited native transport results. It does not calculate a complete reactor or nuclear power plant.
Its strongest reactor path is a conditional one-dimensional target calculation. A qualified prompt nuclear-heating profile can supplement one frozen source case.
The images show more hardware than the calculations resolve. A realistic image does not establish realistic beam delivery, cooling, confinement, or component life.

“Qualified” in this report means the existing numerical gate passed within its declared scope. It does not mean the model matches a measured device.
“Missing” means the relevant execution path has no equation or qualified input for that effect.
“Partial” means some physics exists, with restricted assumptions or incomplete coupling.

## Execution paths checked

| Path | Current calculation | Boundary |
|---|---|---|
| `src/main.ts` → `marathon-ui.ts` → `fusion-reactor.ts` | D–T reaction probability, mean product energies, beam and nuclear power | Monoenergetic D+, cold tritium, one-dimensional stopping |
| `coupled-target-ui.ts` → worker → `coupled-target.ts` | Pulses, composition-dependent stopping, isotope loading/loss, film/backing heat conduction | Conditional material coefficients and one-dimensional geometry |
| `target-radiation.ts` → recorded SALAMANDER asset | Conservative transfer of resolved prompt power to thermal depth cells | One cold, frozen source; copper or steel; no temperature feedback |
| `neutron-transport-ui.ts` → `neutron-transport.ts` | Finite-cylinder first-collision attenuation and absorption | Scattered histories remain unresolved |
| `neutron-response.ts` | Recorded multiple-collision response interpolation with holdout checks | Fixed H-1 material, 14.1 MeV source, geometry and thickness range |
| `scripts/salamander/beam_target.py` | Native continuous-energy neutron/photon transport | Film/backing disk, cold materials, vacuum outer boundaries |
| Activation scripts → retained v6 closeout | Inventories, depletion, decay, selected isomers, charged-emission bounds | Remaining branch, energy, refinement and delayed-coupling gates |
| `reactor-motion.ts` → `reactor-motion-layer.ts` | Bounded source markers and heat inset from selected state | Illustrative flight and source directions |
| `rendered-run.ts` → `blender/render_run.py` | Snapshot playback, source markers, maximum-temperature readout and colour | No new particle, thermal or mechanical solve |
| `blanket-reference.ts` → `blanket-ui.ts` | Published constants, assumed optical depth, normalized decay batches | No live blanket transport, breeding or plant calculation |
| `fuel-centrifuge.ts` → operating and spatial modules | Reduced rotation, species transport, gas/liner energy and selected electrical coupling | No qualified complete discharge or open extraction flow |
| `physics.ts`, equilibrium and transport modules | Prescribed-field orbits and reduced equilibrium/transport closures | No general self-consistent kinetic plasma solve |

The SI geometry and surface contracts are useful infrastructure. Their presence does not make all rendered hardware part of the physical domain.

## Confirmed correctness defect: thermal mesh in the motion adapter

**Priority: fix before using quantitative heat-flow animation.**

The target solver uses quadratic backing edges:

`filmThickness + backingThickness × (i / backingCells)²`.

`reactor-motion.ts:34` instead reconstructs equal-width backing cells. Its exported depth coordinates use those equal widths too.
Fourier heat flux depends on the cell-centre distance. Correct temperatures combined with the wrong distances give incorrect heat flux.
In simple terms, the animation puts the calculated temperatures at the wrong depths.
The surface-state path already uses `backingCellEdge`; the motion adapter does not.

A new calculation used the retained `film-thermal-source.json`, 64 backing cells, and 160 output samples.
At physical time 1 s:

| Quantity | Solver geometry | Motion/export geometry |
|---|---:|---:|
| Film/backing conductive face flux | 10,201.57 W/m² | 1,544.53 W/m² |
| First internal backing face flux | 99,983.64 W/m² | 3,124.49 W/m² |
| First backing edge, measured from film front | 1.244140625 µm | 16.625 µm |

The maximum face-flux difference is 96,859.15 W/m². See `flux-reproduction.json` and `reproduce-flux.ts`.
This finding concerns the heat inset and exported heat fields. It does not alter the solver's temperature history.
The Blender maximum-temperature readout does not use the reconstructed flux.

**Recommended fix:** use the solver's graded cell edges when creating motion cells and depth coordinates.
Add a nonuniform-mesh regression that compares all face fluxes and boundaries against the conduction kernel.
Check stale exported animation data: old heat fields require regeneration or an explicit older schema label.
Use the existing mesh definition rather than a separate correction factor. The error is geometric, not a material-property error.

## Beam-target physics

| Physics | State | What remains | Decision currently unsupported |
|---|---|---|---|
| Ion production and species | Missing delivery model | Source plasma, extraction, D+/D2+/D3+ fractions, charge-state and energy distributions | Whether the source supplies the requested current and energy |
| Beam optics | Missing | Electric/magnetic field maps, emittance, space charge, focusing, steering and aperture interception | Delivered footprint, transmission, electrode loads and tolerances |
| Beamline vacuum | Missing | Pressure distribution, gas load, charge exchange, residual-gas scattering and pumping | Beam loss, neutralization, gas heating and vacuum requirements |
| Beam footprint | Imposed area | Spatial current-density profile, hot spots, rastering and misalignment | Peak target temperature or local damage |
| Charged-particle stopping | Partial | Measured compound data, charge exchange, energy/angle straggling and a resolved low-energy tail | Reliable range and heat-depth distribution |
| Nuclear production | Partial D–T model | Energy-angle correlated products, evaluated angular dependence, precise masses and broader reaction coverage | Directional spectra, detector response and total yield in D-rich cases |
| D–D reactions | Explicitly omitted | Both D(d,n)3He and D(d,p)T branches and their products | Total neutron output when deuterium accumulates |
| Implantation and retention | Conditional replacement model | Collision cascades, reflection, range distributions, trap populations and measured retention | Loading depth and useful target inventory |
| Target chemistry | Missing | Bonding, compound phase, hydride stability, oxidation and chemical changes | Whether the assumed LiT layer exists and remains stable |
| Film evolution | Missing geometry/damage response | Sputtering, erosion, swelling, helium bubbles, cracking, delamination and redeposition | Target service life and replacement interval |
| Tritium loss | Partial scenario laws | Measured diffusion/trapping, recombination, surface desorption and backing permeation | Release rate, retention and contamination |
| Alpha and recoil transport | Partial imposed deposition | Resolved product ranges, escape and deposition in adjacent materials | Correct film/backing heat partition |
| Backing beam absorption | Zero-range approximation | Finite ion range and depth-dependent heat in the backing | Near-interface hot spots and pulse stress |
| Material properties | Constant scenario coefficients | Composition-, temperature- and damage-dependent density, conductivity and heat capacity | Copper-versus-steel thermal performance and limits |
| Thermal geometry | One-dimensional | Radial spreading, edges, mounting, joints, nonuniform beams and side losses | Peak temperature in a real target assembly |
| Thermal boundaries | Fixed coolant temperature and coefficient | Coolant state, channel geometry and flow-dependent heat transfer | Cooling capability, boiling margin and pump requirements |
| Radiation and phase change | Missing target feedback | Surface thermal radiation, melting, latent heat, evaporation and evolving boundaries | Operation near phase or temperature limits |

There is no need to add tokamak turbulence to answer a solid beam-target question.
The relevant first step is beam delivery and target response, with a valid stopping and material description.
A rejected low-energy trajectory is an admitted model limit. It is not evidence that the ion physically passes through the target.

## Neutronics, activation and radiation protection

Neutron transport is **partial**, not absent. The browser has first-flight attenuation, and the native model includes later collisions and photon transport.
The first-flight model correctly retains scattered particles as unresolved. It must not be used as total shielding performance.
The H-1 response family is a restricted recorded calculation, not arbitrary reactor transport.

| Gap | Current boundary | Required extension |
|---|---|---|
| Full assembly | Native model contains film and backing only | Include holder, electrodes, vessel, cooling channels, shielding, penetrations and nearby equipment |
| Source spectrum and direction | Isotropic emission with discrete mean-energy source bins | Correlate source position, neutron energy and direction with beam reactions |
| Evolving radiation response | Frozen cold profile with a source-drift gate | Recalculate transport when geometry, composition or temperature changes materially |
| Thin-film secondary heating | Sensitivity-bounded rather than fully resolved | Resolve deposition, or retain a defensible output-specific error bound |
| Charged secondary escape | Local electron treatment and conditional bounds | Check electron, recoil and alpha escape where their ranges affect thin layers |
| Global energy closure | Primary and thermal ledgers exist; complete radiation ledger remains open | Separate deposited, escaping, reaction-Q and stored-excitation terms without double counting |
| Activation | Substantial offline implementation; not qualified | Close remaining metastable branches, stored excitation/cutoff accounting, independent refinements and final delayed coupling |
| Shutdown radiation | Diagnostic inventories and photon calculations | Qualified space/time-dependent shutdown dose and residual heat |
| Material irradiation | No qualified damage/life prediction | Displacements per atom, helium/hydrogen production, damage-dependent properties and experimental damage response |
| Protection and diagnostics | First-absorption response assumptions | Spectrum-dependent detector response, dose conversion, occupancy, streaming and detector dead time |
| Nuclear-data uncertainty | Selected statistics and provenance | Cross-section/branch uncertainty, material impurities, source uncertainty and propagated output sensitivity |

The latest machine-readable record is `isomer-verification-v6-r2.json`, checked directly for this audit.
It states `qualified: false`. All four conditional omitted-event bounds passed within the supplied reaction model.
The remaining list contains other metastable branches, excitation/cutoff energy, independent refinements, and final delayed-profile thermal coupling.
An older status paragraph still describes the earlier failed backing-coverage gate. That paragraph must not replace the newer result.
Passing a conditional rare-path bound does not cover a primary production branch absent from the supplied model.

The prompt asset states `qualified: true` for `recorded-frozen-beam-target` only.
Its 100 keV, 10 mA source supplies approximately 1 kW of incident beam power.
Recorded returning nuclear heat is approximately 183.46 µW for copper and 211.40 µW for steel.
These values explain why better primary deposition, beam shape and cooling data have higher thermal priority for this particular case.
They do not imply that neutron shielding, activation or dose are negligible. Those answer different questions.
Both backing cases use the same scenario thermal coefficients. Different nuclear compositions alone do not establish different thermal material performance.

## Coolant and structural response

The present cooling law is a Robin boundary: `q = h × (Tsurface − Tcoolant)`, with the cell resistance included.
It removes energy consistently under an imposed coolant condition. It does not predict that condition.

Missing coolant physics includes mass flow, axial warming, pressure drop, turbulence, conjugate wall conduction, boiling, dryout and flow instability.
Missing transients include pump trip, blocked channels, changing inlet conditions, leaks and loss of coolant.
For the target, start with a one-dimensional coolant energy/momentum model and actual channel dimensions.
Use computational fluid dynamics only when channel geometry, mixing or boiling controls the required result.

No target thermomechanical solve calculates deformation, stress or failure.
The model needs constraints, contact and temperature-dependent elastic/plastic properties to calculate stress.
Fatigue, creep, irradiation embrittlement, fracture, film adhesion and thermal cycling require additional material models and data.
The centrifuge failure view compares pressure and temperature with user limits. It is not a stress or burst calculation.

SALAMANDER and MOOSE can supply these engineering equations. Installing the framework does not define our materials, loads or boundary conditions.

## Plasma and centrifuge physics

The centrifuge contains more than static radial equilibrium. It has rotation transients, conservative species transport, gas/liner energy and optional spatial current coupling.
However, the main reduced model prescribes ion fraction, collision coupling, conductivity and parts of its heat-transfer closure.
The optional spatial argon experiment also has explicit limitations. Its equal-mass labels are passive tracers, not isotope separation predictions.

| Missing or restricted physics | Why it matters |
|---|---|
| Electron energy distribution and balance | Determines conductivity, ionization, excitation and heat partition |
| Ionization/recombination and charge-state chemistry | Determines charge density, drag, radiation and discharge sustainment |
| Sheaths, electrode emission and contact losses | Determines delivered voltage, current, heating and erosion |
| Self-consistent field response and full conductivity tensor | Prescribed fields and diagonal conductivity do not establish the actual discharge response |
| Distinct electron, ion and neutral temperatures/velocities | A common temperature or two-rotor closure can miss differential transport and heating |
| Axial momentum and open feed/exhaust flow | Closed inventory cuts do not predict product flow, recovery or throughput |
| Multicomponent diffusion and thermal diffusion | Independent diffusion closures do not establish mixture separation in nonuniform temperature |
| Turbulence and discharge instabilities | Can alter momentum transfer, radial mixing, confinement and losses |
| Rarefied gas and wall accommodation | Continuum viscosity, Fourier conduction and fixed wall coefficients can fail at low density |
| Plasma radiation and measured observation model | A rendered glow is not calculated line emission or a detector signal |
| Plasma–wall interaction and material evolution | Electrode/liner erosion and impurities can control operating life |
| Measured apparatus constraints | Several different closures can fit one scalar output without predicting a device |

The qualification document records a rigid-profile incompatibility with the historical argon comparison under its declared diagnostic model.
It reports a nominal minimum worst-point discrepancy of 56.37%, against a fixed 20% allowance.
That is retained evidence, not a new comparison performed in this audit. It does not identify one unique missing mechanism.
The discharge data and measured held-out profiles remain essential before claiming Marathon-device prediction.

The Advanced orbit models solve particles in prescribed fields, with selected collision closures.
They do not solve a general electron–ion kinetic distribution with self-consistent fields, chemistry, turbulence and boundaries.
A more detailed particle animation would not supply those equations.

## Blanket and power-plant physics

The blanket explorer contains published reference values and small analytic examples.
Its TBR of 1.19 and gold-production values are retained paper inputs. They are not recalculated from our displayed geometry.
The added coils, cryostat, supports and pipes are concept geometry.

A predictive blanket requires three-dimensional neutron transport, multiplication, breeding, leakage, parasitic absorption, penetrations and structural material fractions.
It also requires depletion, extraction, replacement flows, impurity production and product assay.
The normalized mercury decay calculation does not establish irradiation production or processing yield.
Liquid-metal or salt flow needs heat transfer, chemistry, corrosion and material compatibility.
Conducting fluids in strong magnetic fields may require magnetohydrodynamic pressure-drop and flow models.

A predictive tokamak plant additionally needs:

- Plasma equilibrium, heating/current drive, particle/energy confinement and burn control.
- Turbulent and neoclassical transport, impurities, fusion-product losses and radiation.
- Edge/divertor exhaust, plasma-facing heat flux and erosion.
- Disruptions, runaway electrons and off-normal electromagnetic loads.
- Magnet field/force, conductor limits, quench, cryogenic loads and insulation response.
- Blanket, shield, vessel and support structural response.
- Tritium breeding, extraction, processing, permeation, decay, holdup and startup inventory.
- Heat transport, power conversion and electrical auxiliaries.
- Pulse storage, recirculating power, component life, maintenance and availability.

These plant requirements do not all belong in the compact beam-target model.
Keep the two architectures separate while sharing materials, radiation transport and engineering tools where appropriate.

## Rendering and model correspondence

The renderer displays solver temperatures, source rates and physical time where available.
Particle counts are bounded weighted glyphs. Particle paths, sparkle, colour and light are display choices.
The toroidal reference animation has no plasma or neutron transport solution behind its motion.
The Blender target animation uses an illustrative apparatus coordinate system and exaggerated film thickness.
It colours the visible film with the maximum cell temperature, rather than a resolved three-dimensional temperature field.
Its particle-flight clock is separate from physical run time. It does not show self-consistent beam slowing or neutron time of flight.

The coupled snapshot currently has no reaction-depth CDF. Fusion markers therefore do not show the evolving calculated depth distribution.
A source-only snapshot can supply a CDF. That capability does not establish the same distribution for a later depleted target.
Neither path calculates optical emission, blackbody glow, recoil cascades, sputtered atoms, coolant eddies, mechanical deformation or damage.
At the example's approximately 314 K maximum temperature, the colour is explicitly a temperature map, not visible thermal emission.

The most useful visual improvement is a correctly registered solved field with units and provenance.
More particle markers cannot repair a missing physical closure.

## Validation and uncertainty gaps

The project already has conservation checks, selected mesh/time studies, independent native comparisons, holdouts and explicit refusal outside some model domains.
These are strengths to preserve. They do not provide measured validation for the full operating range.

Remaining gates include:

1. Material and apparatus inputs with measured uncertainty, including thermal properties and beam profile.
2. Output-specific mesh/time/statistical convergence over the supported operating envelope.
3. Separate refinements, rather than changing depth, energy grouping and random seed together.
4. Input sensitivity and uncertainty propagation, including covariance where available.
5. Measured validation with the correct diagnostic operator and genuinely withheld conditions.
6. Defined margins for temperature, stress, dose, inventory, output and electrical power.
7. Off-normal cases with justified failure criteria.
8. Source, geometry, data-library and code identity that remains attached to every result and render.

Energy conservation verifies bookkeeping. It cannot establish an omitted heat-transfer mechanism or correct material coefficients.
Agreement between two solvers with the same assumptions verifies part of the numerical implementation, not those assumptions.

## Recommended sequence

| Order | Deliverable | Reason | Acceptance gate |
|---|---|---|---|
| 0 | Repair motion-adapter backing geometry | Confirmed error in an existing quantitative output | All faces/depths agree on a graded mesh; regenerate old exports |
| 1 | Define one physical target and beam case | Every higher-fidelity model needs real geometry and properties | Consistent units, composition, density, tolerances, beam profile and material sources |
| 2 | Resolve primary deposition and two-dimensional target cooling | Primary beam heat dominates this retained thermal case | Range/heat-profile benchmark, radial/axial refinement and thermal measurements |
| 3 | Couple channel energy/pressure drop and target stress | Converts temperature into cooling and life margins | Flow/temperature/pressure checks, stress benchmark and pulse-cycle assessment |
| 4 | Extend OpenMC/SALAMANDER to the surrounding assembly | Enables shielding, component loads and spatial radiation outputs | Source/geometry checks, independent tally convergence and dose/heat benchmarks |
| 5 | Complete the existing activation extension | Substantial work exists; preserve its coverage gates | Branch and energy closure, separate refinements, delayed transport/thermal convergence |
| 6 | Close tritium and plant mass/energy balances | Connects component calculations to sustained operation | Inventory, release, processing, electrical input and heat rejection balance |
| 7 | Qualify the centrifuge discharge and extraction model | Necessary for separation claims; needs its own measured case | Current/voltage, rotation/temperature profiles and product-flow holdouts |
| 8 | Build a separate predictive blanket/plant chain | The present blanket is a reference display | Transport/depletion, TBR margin, flow/material response and net-power feasibility |

This order prioritizes useful decisions and the largest relevant uncertainty. It is an engineering recommendation, not a measured sensitivity ranking.
For a shielding-first use case, move assembly neutronics ahead of detailed target life.
For a separation-first use case, prioritize the discharge/extraction dataset independently.
Start from purpose-built solvers. Keep expensive runs offline and serial; display accepted results in the app.
Do not introduce full three-dimensional kinetic plasma calculations unless the target question requires them.

## External technical sources checked

- [OpenMC tally definitions](https://docs.openmc.org/en/stable/usersguide/tallies.html): distinct heating, local-heating and damage scores.
- [OpenMC decay-source methods](https://docs.openmc.org/en/stable/usersguide/decay_sources.html): transport → activation → delayed photon response.
- [SALAMANDER](https://salamander.inl.gov/): coupling framework for engineering-scale and smaller fusion models, with Cardinal and TMAP8 interfaces.
- [TMAP8](https://tmap8.inl.gov/): tritium mass and thermal transport.
- [MOOSE Solid Mechanics](https://mooseframework.inl.gov/modules/solid_mechanics/index.html): continuum mechanics and thermal coupling.
- [UKAEA PROCESS](https://ukaea.github.io/PROCESS/): integrated plant physics, engineering and power-balance models.
- [ITER open-source modelling announcement](https://www.iter.org/node/20687/release-imas-infrastructure-and-physics-models-open-source): scenario, edge and heating/current-drive model families.

These sources describe available methods. They do not establish that this project has implemented or validated those methods.

## Verification performed for this audit

Source tracing covered the paths listed above and their adjacent geometry, conduction, isotope, field, current and failure definitions.
The published SALAMANDER JSON and latest v6 activation closeout were opened directly.
The mesh/flux discrepancy was reproduced with the actual retained input and current calculation code.
No native transport campaign, experimental comparison, full test suite or build was repeated for this documentation-only audit.
