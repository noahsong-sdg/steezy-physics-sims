# Tutorial 3 · Heating and cooling

[02: rotation and separation](UNDERSTANDING-MASS-SPINNER-02.md) connected rotation with separation.
First, compare separation with and without thermal evolution for the same drive.
This tutorial asks whether the drive can maintain separation when temperature no longer stays fixed.
Then it examines where temperature varies and how a stronger field could reduce one source of heating.

## Why add a temperature model?

At the same rotation speed, hotter gas has more random thermal motion and less separation.
More current can increase speed and temperature. Before changing current, test the effect of thermal evolution with the same drive.
To calculate Ω²/T, we must calculate speed and temperature. Cooling must remove net heat input to keep temperature constant.

The drive can produce two different kinds of motion. Rotation is organized motion around the axis. Thermal motion is random motion around that mean.
Separation depends on their relative strengths, not on the total energy alone.
We therefore need an energy account before we can decide whether more drive helps.

First calculate the energy supplied each second. Mechanical power turns ions. Electrical resistance produces heat:

<!-- equation:power -->

```math
P_{\mathrm{mechanical}}=\tau\Omega_i,\qquad P_{\mathrm{Ohmic}}=I^2R_e.
```

Power is the energy rate, in watts. Torque τ and ion angular speed Ωᵢ give mechanical power.
Current I and electrical resistance Rₑ give resistive heat.
One watt supplies one joule each second.

Mechanical power is torque times angular speed because the torque does work as the gas turns.
A nonzero torque at the instant of rest gives zero instantaneous mechanical power, but it starts acceleration.

At constant field, geometry and conductivity, two times the current gives two times the torque but four times the resistive heat.
Resistance does not include motion-induced voltage. The source also supplies mechanical work.
Collisions change relative rotational energy into heat.
The angular speeds Ωᵢ and Ωₙ describe ions and neutral gas. The coefficient Γ sets the collision torque for their angular-speed difference:

<!-- equation:slip -->

```math
P_{\mathrm{slip}}=\Gamma(\Omega_i-\Omega_n)^2.
```

Slip heating cannot be negative. Collisions decrease the speed difference between populations and convert some organized rotation into random motion.
When both populations have the same angular speed, this slip-heating term is zero.
Wall drag also changes rotational energy into heat.

Angular momentum L and moment of inertia ℐ set rotational energy K = L²/(2ℐ). Mass movement changes ℐ. In the thermal model, this energy difference increases or decreases gas thermal energy.
At constant L, outward movement releases energy. Inward movement can remove heat.
This does not calculate full fluid momentum and energy transport.

For the closed vessel, the continuous energy balance is

<!-- equation:energy -->

```math
\frac{d}{dt}(K_{\mathrm{rotation}}+U_{\mathrm{gas}}+U_{\mathrm{wall}})
=P_{\mathrm{mechanical}}+P_{\mathrm{Ohmic}}-P_{\mathrm{cooling}}.
```

U is thermal energy. Slip and wall friction move energy inside the system. Specified heat fractions set its destination.
Time stepping also removes numerical energy. The energy account records numerical loss and physical heat as separate terms.
Smaller timesteps give a convergence check for this numerical loss.

The balance of energy input and removal sets the gas and liner thermal energy and temperatures.
Thermal energy is stored energy, while heat flow is energy transfer caused by a temperature difference.
The same heat input gives a larger temperature change in a body with less heat capacity.
Heat capacity is the energy needed for a one-kelvin temperature increase.

In the diagram, trace energy from the supply to rotation, then from rotation to heat.
The collision and drag paths transfer energy within the system. Cooling transfers energy out of it.
A constant speed does not imply zero energy use. At constant speed, the drive can replace energy that friction removes.

<!-- diagram:energy -->

[Open the heat experiment](/?level=2&try=heatExperiment).

1. Select Centrifuge → Coupled separation, Isotope separation and an atomic lithium feed.
   Set thermal evolution to off. Set Run duration to 1 s.
2. Select Rewind. Set current to 0.03 A. Select New run to remove earlier power switches.
   Wait until the calculation finishes.
3. Select 0.1 s. [Show composition](/?level=2&try=compositionPlot). Record the speeds, temperature and light percentage.
4. [Select Pin A](/?level=2&try=pin).
5. [Open thermal controls](/?level=2&try=thermal). Set Evolve gas & liner temperature to on.
   Wait until the calculation finishes. Select 0.1 s again.
6. [Show temperature](/?level=2&try=thermalPlot). Compare with A.
   Temperature can increase or decrease, because heating and cooling change it.
7. [Show drive work](/?level=2&try=work). Curve heights are energy in joules. Slopes are power in watts.
   Read the separate Ohmic power value. This plot accounts for mechanical energy, not all heating and cooling.
8. [Show temperature](/?level=2&try=thermalPlot). Read Cooling energy below the plot. Ohmic power and cooling energy are separate from the work curves.
9. [Show the speed history](/?level=2&try=spinPlot). Compare both runs at 0.1 s.
10. [Show composition](/?level=2&try=compositionPlot). Compare both runs at the same radius and 0.1 s.

This comparison shows the combined effect of thermal evolution. Temperature and speed can both change.
With default inputs, the liner starts at 1,000 K and the gas at 500 K.
Heat can initially flow from the liner into the gas, even if electrical heating is small.
Thus, this comparison does not measure only the effect of resistive heating.

Read the temperature curves before the composition curves. A rising temperature curve means energy storage increases temperature.
A flat curve can mean heating and cooling balance. It does not mean heat transfer stops.

At the same speed, a higher gas temperature gives weaker equilibrium separation.
If speed also changes, compare Ω²/T before explaining the composition change.
Use Compare 2× temperature in Tutorial 2 to isolate temperature at fixed speed.

## Where does the heat go?

Two gas states can have the same mean temperature but different temperatures next to the wall.
Their heat-loss rates can therefore differ. A single mean temperature cannot describe both states.
A boundary layer is a narrow region where temperature changes rapidly near a surface.
A mean temperature does not show hot boundary layers, which can control heat loss.

The spatial model divides the gas and liner into cells. It calculates heat flow between cells and a temperature for each cell:

<!-- equation:conduction -->

```math
q_r=-k\frac{\partial T}{\partial r}.
```

Heat flux qᵣ is heat flow divided by area, in W/m². Thermal conductivity k measures heat conduction, in W/(m·K).
The minus sign gives heat flow from hot regions to cold regions.

If temperature decreases toward the wall, the gradient is negative and heat flows outward.
If the wall is hotter, the gradient reverses and heat flows inward.
At the same conductivity, a steeper temperature gradient gives a larger heat flux.
The conductivity sets how easily heat passes through the material.

Select Gas hotter and Wall hotter in the diagram. Follow the heat-flow arrows from higher to lower temperature.
Then select Same temperature. Heat conduction stops because there is no temperature difference.
The temperature plot shows where energy can flow, not how many atoms occupy each cell.

<!-- diagram:heat-flow -->

1. [Open the spatial heat experiment](/?level=2&try=spatialHeatExperiment).
2. Set Evolve gas & liner temperature to on.
3. In Liner model, select Radial tungsten liner.
4. In Gas model, select Spatial mixture · experimental.
5. Wait until the calculation finishes.
6. [Show temperature profile](/?level=2&try=thermalProfile).
7. Select one physical time.
8. Compare gas and liner temperatures to identify the heat-flow direction.

The two species have the same local temperature in this model.
A cell with more atoms can contain more thermal energy without a higher temperature.
Compare Temperature profile with Species energy profile to see this difference.
The first gives temperature at a radius. The second gives thermal energy stored by a species in a cell.
Neither curve represents the path of one atom.

<h3 id="wall-crossing-energy">Which atoms reach the wall?</h3>

A wall does not sample all gas atoms at the same rate.
Atoms with larger normal speeds reach it more often.
This changes the energy carried by each crossing atom.

Assume an atomic Maxwellian next to a locally flat wall, with no mean normal velocity.
A Maxwellian is a thermal velocity distribution.
Let n be local number density, m atom mass, T gas temperature, and kB Boltzmann's constant.
The incident particle flux J is the number of atoms reaching unit wall area each second:

<math display="block" aria-label="Incident particle flux from a local Maxwellian">
<mrow><mi>J</mi><mo>=</mo><mi>n</mi><msqrt><mfrac><mrow><msub><mi>k</mi><mi>B</mi></msub><mi>T</mi></mrow><mrow><mn>2</mn><mi>π</mi><mi>m</mi></mrow></mfrac></msqrt></mrow>
</math>

J has units m⁻² s⁻¹. Use density next to the wall, not whole-vessel mean density.
For normal velocity v, the crossing probability includes an extra factor v.
The normal kinetic-energy moment therefore uses the ratio of the third and first Gaussian velocity moments.
It gives kB T per crossing atom.
The two tangential thermal directions contribute another kB T.
Thus, incident thermal energy is 2kB T, rather than the bulk average 3kB T/2.
Tangential mean speed u adds organized energy m u²/2.

This result needs the assumed local distribution.
It does not establish that the separator has a Maxwellian at its wall.
A resolved local temperature alone cannot establish that distribution.

<h3 id="wall-work-and-heat">Does energy transfer always become wall heat?</h3>

Predict first: gas and wall have equal temperatures, but the gas moves faster along the wall.
Suppose each incident atom returns through fully diffuse emission.
Fully diffuse emission uses the wall temperature and wall mean velocity.
Do equal particle counts imply zero torque or zero wall heat?

Let uw be wall tangential speed. Let r be the boundary radius.
For equal incident and return particle flux J, the net angular-momentum flux is r m J (u − uw).
The laboratory energy flux and wall mechanical power are different:

<math display="block" aria-label="Laboratory energy flux and wall mechanical power per area"><mtable columnalign="left"><mtr><mtd><msub><mi>q</mi><mtext>lab</mtext></msub><mo>=</mo><mi>J</mi><mo>[</mo><mn>2</mn><msub><mi>k</mi><mi>B</mi></msub><mo>(</mo><mi>T</mi><mo>−</mo><msub><mi>T</mi><mi>w</mi></msub><mo>)</mo><mo>+</mo><mfrac><mi>m</mi><mn>2</mn></mfrac><mo>(</mo><msup><mi>u</mi><mn>2</mn></msup><mo>−</mo><msubsup><mi>u</mi><mi>w</mi><mn>2</mn></msubsup><mo>)</mo><mo>]</mo></mtd></mtr><mtr><mtd><msub><mi>p</mi><mtext>work</mtext></msub><mo>=</mo><msub><mi>u</mi><mi>w</mi></msub><mi>m</mi><mi>J</mi><mo>(</mo><mi>u</mi><mo>−</mo><msub><mi>u</mi><mi>w</mi></msub><mo>)</mo></mtd></mtr></mtable>
</math>

Both quantities have units W/m². Subtract mechanical power from laboratory energy transfer to obtain wall-frame heat:

<math display="block" aria-label="Wall heat is thermal exchange plus tangential slip dissipation">
<mrow><msub><mi>q</mi><mtext>heat</mtext></msub><mo>=</mo><mi>J</mi><mo>[</mo><mn>2</mn><msub><mi>k</mi><mi>B</mi></msub><mo>(</mo><mi>T</mi><mo>−</mo><msub><mi>T</mi><mi>w</mi></msub><mo>)</mo><mo>+</mo><mfrac><mi>m</mi><mn>2</mn></mfrac><msup><mrow><mo>(</mo><mi>u</mi><mo>−</mo><msub><mi>u</mi><mi>w</mi></msub><mo>)</mo></mrow><mn>2</mn></msup><mo>]</mo></mrow>
</math>

At equal temperature, tangential slip still produces positive heat.
This is gas–wall slip, separate from the earlier ion–neutral slip example.
Do not add this boundary heat to an existing drag loss without reconciling both models.

<details><summary>Check the wall-energy prediction</summary>

Equal particle counts do not require equal momentum or energy transfer.
Take equal temperatures, J = 10²⁰ m⁻² s⁻¹, u = 1000 m/s, and uw = 500 m/s.
Set the atom mass to seven atomic mass units.

| Energy rate per area | Calculated value |
| --- | ---: |
| Laboratory energy transfer | 0.43589 W/m² |
| Wall mechanical power | 0.29059 W/m² |
| Wall-frame heat | 0.14530 W/m² |

The first row equals the sum of the other two.
Calling all laboratory energy transfer heat would overestimate this example's wall heating by a factor of three.
These are conditional calculations, not measured lithium wall properties.

</details>

Now predict what changes when the wall retains some atoms.
The equal-flux heat formula no longer applies directly.
The wall inventory changes, so stored mass energy and binding energy must enter its balance.
A desorption barrier alone does not supply a complete release law.

Read the [local wall moment reference](reviews/graduate-wall-moments-20261130/README.md) for independent quadrature and moving-frame checks.
The [surface thermal reference](reviews/graduate-surface-thermal-20261130/README.md) tests a separate uniform inventory model with synthetic rates.
The local wall law is not yet coupled to that model or the live thermal controls.
The [surface-data review](reviews/graduate-lithium-surface-data-20261129/README.md) records which material inputs remain unsupported.

<h3 id="rarefied-wall-loss">When does the wall-flux model stop applying?</h3>

The earlier crossing-flux equation assumes a local Maxwellian velocity distribution.
An energy balance can close even when this distribution is no longer a good approximation.
Check the physical regime as well as the energy balance.

The Knudsen number, Kn, compares a mean-free-path estimate with a stated geometric length.
The mean free path is a characteristic distance between gas collisions.
For the same gas at fixed temperature, the viscosity-based estimate varies inversely with pressure.
At fixed volume and temperature, gas pressure varies with gas atom count.

Predict first: the gas loses 99% of its atoms at fixed volume and temperature.
Does bulk Kn decrease, stay fixed, or increase?

<details><summary>Check the rarefaction prediction</summary>

The remaining gas pressure is one hundredth of its initial value.
Bulk Kn increases by a factor of 100 under this screening convention.
A calculation that starts with small bulk Kn can therefore leave that regime as gas enters the film.
Small bulk Kn alone does not establish a Maxwellian distribution next to an absorbing wall.

</details>

The [conditional operating-inventory screen](reviews/graduate-wall-operating-20261130/README.md) starts from 10 Pa at 500 K.
One 500 K case reaches bulk Kn near 116 after gas loss, despite small initial Kn near 0.0054.
This is a conditional offline calculation, not a measured separator state.
It gives a reason to examine kinetic transport before adding more wall-temperature detail.

<h3 id="ballistic-wall-prediction">What happens without gas collisions?</h3>

Consider a separate limiting case with no collisions or forces.
Atoms start uniformly inside a cylinder, with Maxwellian initial velocities.
Each atom sticks when it first reaches a wall.
There is no gas bath, reflected flux, or emitted flux.
This collisionless case does not describe the full history of the initially collisional 10 Pa case.

Let sigma² = kB T/m use the initial temperature, R be cylinder radius, and ell = L/R be its aspect ratio.
Define the dimensionless time q and the fixed-Maxwellian comparison:

<math display="block" aria-label="Collisionless time and fixed Maxwellian comparison">
<mtable>
<mtr><mtd><mi>q</mi><mo>=</mo><mfrac><mrow><mi>σ</mi><mi>t</mi></mrow><mi>R</mi></mfrac></mtd></mtr>
<mtr><mtd><msub><mi>S</mi><mi>box</mi></msub><mo>=</mo><mi>exp</mi><mo>(</mo><mo>−</mo><mi>c</mi><mi>q</mi><mo>)</mo></mtd></mtr>
<mtr><mtd><mi>c</mi><mo>=</mo><mfrac><mrow><mn>2</mn><mo>+</mo><mn>2</mn><mo>/</mo><mi>ell</mi></mrow><msqrt><mrow><mn>2</mn><mi>π</mi></mrow></msqrt></mfrac></mtd></mtr>
</mtable>
</math>

Here Sbox is the surviving atom fraction if the gas stays uniform and Maxwellian at its initial temperature.
The collisionless model instead follows straight-line motion and the changing survivor distribution.
Fast atoms can leave before slow atoms.

Predict first: at ell = 20/3 and q = 2, must the survivors still have mean kinetic energy 1.5 kB T?
Will matching the initial loss rate make both survival predictions agree later?

<details><summary>Check the collisionless prediction</summary>

Neither conclusion follows from the initial Maxwellian distribution.
The verified collisionless reference gives:

| Quantity at q = 2 | Value |
| --- | ---: |
| Ballistic surviving atom fraction | 8.4339% |
| Fixed-Maxwellian surviving atom fraction | 15.9592% |
| Ballistic mean energy per survivor | 0.45834 kB T |
| Fixed-Maxwellian mean energy per survivor | 1.5 kB T |

Both models have the same initial loss slope and initial mean captured energy of 2 kB T.
Their later predictions differ because surviving atoms no longer sample the initial spatial and velocity distributions.
The survivor mean energy does not specify a complete temperature or Maxwellian distribution.
A constant loss-rate correction cannot reproduce both the atom and energy histories.

</details>

Derive the survival calculation in three steps:

1. Translate an initial position by its velocity times elapsed time. A straight path stays inside a convex cylinder if its endpoint stays inside.
2. Calculate the remaining overlap of the initial and translated cross-section disks. Calculate the axial interval overlap separately.
3. Average these overlap fractions over the independent initial radial and axial velocity distributions. Multiply the two averages to obtain survival.

For the axial part, a given velocity vz contributes max(1 − |vz|t/L, 0).
For the radial part, displacement |vperp|t sets the overlap of two radius-R disks.
Weight the same integrals by speed squared to calculate surviving kinetic energy.
The [collisionless reference](reviews/graduate-ballistic-wall-20261130/README.md) provides the full derivation, independent quadrature, and refinement checks.

The [published transport fit](https://www.jspf.or.jp/JPFRS/PDF/Vol7/jpfr2006_07-217.pdf) and [mean-free-path convention](https://srd.nist.gov/jpcrdreprint/1.556019.pdf) support the regime screen.
They do not measure the lithium capture law for this apparatus.
The offline studies are not yet coupled to the live thermal controls.
A spatial collision model, an applicable wall law, and physical comparisons remain necessary.
Try an unseen case: predict the effect of changing cylinder aspect ratio before running the reference.
Explain which conservation checks could pass even if the assumed wall law were wrong.
Reading the worked answers does not establish independent learner mastery.

## Can a field change decrease resistive heating?

The first experiment changed temperature while the drive inputs stayed fixed.
Now ask whether a different drive could give the same turning effect with less resistive heat.
Higher current can increase resistive heating rapidly. We want the same torque with less heat, if a field change can give it.

The magnetic leverage experiment changes current to keep reference torque constant.
At constant conductivity and geometry, I ∝ 1/B and resistive heating ∝ 1/B².
Two times B gives I/2 and one quarter of the resistive heat.

This follows because torque depends on IB, while resistive heating depends on I² at fixed resistance.
The field replaces some required current without adding mechanical energy itself. The electrical supply still provides that energy.
A stronger field then decreases resistive heating. This result does not show a practical maximum field.
Changing only B at constant current is a different experiment.

In Magnetic leverage, the horizontal axis compares field choices at the same reference torque.
It is not a temperature history or a prediction of an optimum magnet.

<!-- diagram:magnetic -->

[Open the magnetic leverage experiment](/?level=2&try=fieldExperiment).

Lithium must also stay in the gas phase.
The [surface reference](/?level=2&try=surfaceExperiment) compares gas and liner conditions with saturation conditions.
It does not calculate evaporation or condensation over time.

Conductivity, heat exchange and heat deposition are specified.
Use joint spatial and timestep refinement for a wall boundary-layer accuracy test.
The model does not calculate the electrical discharge or radial fluid momentum.
It does not calculate ionization or separate electron and ion temperatures.

[Implementation and assumptions](../src/fuel-operation.ts) · [Next: 04 · a useful process](UNDERSTANDING-MASS-SPINNER-04.md)
