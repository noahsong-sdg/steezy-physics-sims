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

## Does constant electron energy mean constant temperature?

The live thermal controls evolve gas and liner temperatures under specified inputs.
The separate offline reference also evolves charge fractions and electron energy.
These are different models. The offline reference has not passed physical discharge acceptance.

Electron temperature Te describes the assumed electron distribution and uses eV here.
It is different from gas temperature in kelvin.
Let m be the mean number of free electrons per lithium nucleus under quasineutrality.
Quasineutrality means the electron charge balances the total ion charge in this uniform reference.
Let P be ground-state ionization energy stored per nucleus.
Electron-plus-potential energy Ue and heavy-particle thermal energy Uh are:

```math-static
\begin{aligned}
U_e&=\frac32mT_e+P,\\
U_h&=\frac32T_h.
\end{aligned}
```

Both energies use eV per nucleus. Th uses eV and is common to all heavy charge states by assumption.
Ionization changes electron number and potential storage. It does not change the number of lithium nuclei.
The reference therefore changes electron heat capacity while keeping heavy-particle heat capacity fixed.
It does not calculate the relaxation needed to establish a common heavy temperature.

Predict before reading the electron-energy answer:
Suppose two hypothetical states contain only neutral and singly ionized lithium.
Keep Ue fixed while m increases from 0.01 to 0.02.
The initial Te is 10 eV. Must the final Te be 10 eV, 5 eV, or lower than 5 eV?

Use P = m I for these two charge states.
The [NIST lithium ionization energy](https://physics.nist.gov/cgi-bin/ASD/ie.pl?format=0&spectra=Li&units=1) gives I = 5.391714996 eV.
This is an energy-accounting comparison, not a predicted time history.

<details><summary>Check the electron-energy answer</summary>

The final temperature is lower than 5 eV.
There are more free electrons, and ionization stores more of the fixed Ue as potential energy.
Calculate the two states with Te = (Ue − P)/(1.5 m):

| Quantity | Value |
| --- | ---: |
| Fixed Ue per nucleus | 0.203917 eV |
| Final P per nucleus | 0.107834 eV |
| Final electron thermal energy per nucleus | 0.096083 eV |
| Final Te | 3.203 eV |

The 5 eV answer doubles the electron count but ignores the change in potential storage.
The 10 eV answer ignores both changes.
Neither answer follows from fixed stored energy.

</details>

<h3 id="electron-power-balance">What power keeps electron temperature constant?</h3>

Let H be supplied electron power, R radiation loss, and Q elastic transfer from electrons to heavy particles.
All three use eV per nucleus per second in this reference.
Q is signed; heavy particles can return energy when they are hotter.
A dot means a derivative with respect to physical time.
The two energy balances are:

```math-static
\begin{aligned}
\dot U_e&=H-R-Q,\\
\dot U_h&=Q.
\end{aligned}
```

Add them. Internal elastic transfer cancels; only supplied power and radiation change the combined energy.
Do not add ionization potential energy again as heavy-particle heat.
Differentiate the definition of Ue with the product rule:

```math-static
\begin{aligned}
\dot U_e&=\frac32m\dot T_e\\
&\quad+\frac32T_e\dot m+\dot P.
\end{aligned}
```

Predict before reading the power-balance answer:
If H = R + Q, is Te constant while ionization increases m and P?
Which extra terms must the supply replace to keep Te constant?

<details><summary>Check the power-balance answer</summary>

H = R + Q holds Ue constant at that instant.
It does not hold Te constant when electron number or potential storage changes.
For constant Te, the required power is:

```math-static
H_T=R+Q+\dot P+\frac32T_e\dot m.
```

The potential term supplies changing ionization storage.
The last term supplies electron thermal energy associated with changing electron number.
Both terms are signed; retain their signs during recombination.
Neither condition makes the whole reacting state stationary.

</details>

The [coupled charge and thermal study](reviews/graduate-reaction-thermal-20261130/README.md) tests this energy account against independent time integration.
Its numerical checks pass. Missing collision channels, wall exchange, and physical distribution assumptions remain unresolved.

<h3 id="electrical-response-regime">Can an accurate heating calculation use an invalid approximation?</h3>

The conditional conductivity calculation assumes a small angular disturbance about an isotropic Maxwellian electron distribution.
Write its first-order angular distribution as f = f0(1 + A cos θ).
Here f0 is positive, θ measures direction from the disturbance axis, and A is its dimensionless amplitude at one energy.
The first-order term is an approximation, not a complete distribution solution.

Predict before reading the electrical-response answer:
At A = 1.2, what is the smallest value of f/f0?
Would agreement between two numerical implementations make this distribution physical?
Would A = 0.02 alone establish device accuracy?

<details><summary>Check the electrical-response answer</summary>

The minimum is 1 − A = −0.2, at cos θ = −1.
A probability distribution cannot be negative.
Numerical agreement can verify the calculation while leaving its physical approximation inconsistent.
An amplitude of 0.02 avoids this particular positivity failure.
It does not establish all approximation errors, complete collision data, or agreement with device measurements.

The [electrical power regime study](reviews/graduate-electrical-power-regime-20261130/README.md) finds this positivity failure in all 36 declared conditional combinations.
The failure occurs somewhere within the supplied 0.05–15 eV window at the calculated power-balancing field.
Those fields use a partial conductivity contribution, not a complete physical conductivity model.
The maximum does not bound error in integrated current or heating, and it does not measure a real electron distribution.

</details>

For an unseen case, derive the temperature-rate equation when recombination decreases m and P.
State which rates you need before deciding whether Te rises or falls.
Then identify a distribution measurement or kinetic calculation that could test the electrical approximation.
Reading these worked answers does not establish independent learner mastery.
[Tutorial 6](UNDERSTANDING-MASS-SPINNER-06.md) explains why equal mean electron energy need not give equal reaction rates.

## Does emitted light equal cooling?

An excited atom can emit a photon. The photon can leave the vessel, or another atom can absorb it.
Absorption can excite that atom again. A later collision can return excitation energy to the electrons.
Thus, total spontaneous emission inside the gas is not generally the power that leaves the gas.

Optical depth along a path is the integral of absorption coefficient over distance.
For a uniform path, τ = κL. The coefficient κ has units of inverse metres; L is path length in metres.
The probability of no absorption on that specified path is exp(−τ).
This probability describes one flight. It does not include later emission, other directions, or other frequencies.

The [rotor column assessment](reviews/graduate-lithium-column-20261130/README.md) tests conditional lithium columns.
Many fail its optically thin screen. These are reference columns, not measured device profiles.
The [two-level radiation assessment](reviews/graduate-two-level-radiation-20261130/README.md) couples absorption, emission, collisions, and populations in a separate slab model.
It does not supply a qualified lithium cooling term to the live thermal controls.

### Can prescribed light change the populations?

Yes. Absorption moves atoms upward in energy. Stimulated emission adds a downward process.
Let A be the spontaneous decay rate, r the upper-to-lower statistical weight ratio, and j the dimensionless profile-averaged photon occupation.
For a narrow line, j is the profile mean intensity divided by 2hν³/c².
The [Einstein-rate derivation](https://lweb.cfa.harvard.edu/~avrett/nonltenotes.pdf), PDF pages 4–6, gives upward radiative rate rAj and downward rate A(1+j).
All these transition rates have units of inverse seconds; j and r have no units.

Let C_up and C_down be collision rates per atom, including electron density.
For upper-state fraction p, stationary population balance gives:

```text
(1-p)*(C_up+r*A*j) = p*(C_down+A*(1+j))
p = (C_up+r*A*j)/(C_up+C_down+A*(1+(1+r)*j))
```

The first equation equates total upward and downward transitions per atom.
Expand its left side and collect every term proportional to p to obtain the second equation.
At j=0, it reduces to the earlier collision-plus-spontaneous-emission result.
When Aj dominates both collision rates and A, p tends to r/(1+r).
A stronger radiation field increases both absorption and stimulated emission; it does not put every atom in the upper state.

For Planck radiation at the electron temperature and Maxwellian collisions, each pair has the Boltzmann population ratio.
This supplies an equilibrium control for a multilevel solver as well as a two-state solver.
A vacuum-bounded slab need not have that radiation field, even when the electron temperature is uniform.

The [prescribed-radiation study](reviews/graduate-prescribed-radiation-20261130/README.md) passes 39 synthetic cases, including nine equal-temperature three-state controls.
Its radiation field is supplied as an input. It does not solve transport or calculate escaping power.
The live thermal controls do not use this study as a cooling term.

Predict before reading the occupation answers:

1. With negligible collisions, r=3, and j=1, what is p?
2. If j becomes very large under the same assumptions, does p tend to 1?
3. If every Planck-equilibrium control passes, has the solver established the radiation field inside a real rotor?

<details><summary>Check the occupation answers</summary>

1. The upper fraction is 3/(1+4) = 0.6.
2. No. It tends to 3/4 = 0.75. Stimulated downward transitions also increase with j.
3. No. The controls test specified rate terms and equilibrium. The real radiation field still needs transport, applicable populations and line profiles, boundary conditions, and independent evidence.

</details>

For an unseen case, set j=0.1 and r=2 while collisions remain negligible.
Derive the upper fraction and the upward and downward radiative transition counts per atom.
Check their equality. Then state which additional equation would be needed if j were an unknown.

### Can energy balance close on an inaccurate grid?

Integrate the steady energy equation over the slab.
<h3 id="solver-termination-balance">Does solver success prove population balance?</h3>

A nonlinear optimizer can stop because its next step is small.
It can also stop because its objective changes very little.
Neither condition alone proves that the rate equations balance.
For level i, let I_i be total incoming population per unit time and O_i be total outgoing population per unit time.
Check the dimensionless residual:

```text
R_i = (I_i - O_i)/(I_i + O_i)
```

The denominator is positive for the populated, connected levels in this study.
Check every independent level balance. Do not replace this test with the optimizer termination flag.
Also check population normalization, the allowed parameter range, and independent energy balance.

The [bounded three-level reference](reviews/graduate-three-level-reference-20261130/README.md) supplies a failed example.
At reference depth 1, theta 1, and collision rate q=0.001, the optimizer reports successful termination.
Its maximum absolute population residual is about 0.943, against a limit of 1e-10.
Its parameter vector also reaches the declared numerical bound.
These are synthetic slab inputs, not measured rotor conditions.

Predict before reading the solver answers:

1. Does the termination flag permit us to accept this case?
2. If one level has R_i=0.943, what is its incoming-to-outgoing rate ratio?
3. If a gradual optical-depth continuation finds a balanced state, does that prove the state is unique or stable in time?

<details><summary>Check the solver answers</summary>

1. No. The residual fails the declared limit. The parameter-bound and energy checks also fail for this retained case.
2. Rearrange R=(I-O)/(I+O): I/O=(1+R)/(1-R). At R=0.943, I/O is about 34.1. The incoming and outgoing rates are far from balance.
3. No. Continuation changes the starting state of successive numerical solves. It is not physical time evolution. Uniqueness and stability need separate evidence.

</details>

Unseen case: a calculation has R=0.2 and normalized populations. Calculate I/O and explain whether normalization proves rate balance.
Before using its output, state which numerical and physical checks are still required.

With no incoming light or other energy source, net collisional energy given to radiation equals outward radiation flux.
Internal photon transfers cancel in the volume sum: energy leaving one cell enters another.
This cancellation can hold on a coarse grid as well as a fine grid.
It tests accounting; it does not establish the spatial accuracy of the populations or escaped flux.

The [surface-grid assessment](reviews/graduate-two-level-mesh-20261130/README.md) provides a concrete example.
At reference optical depth 100000, θ = 1, and destruction parameter 0.001, escaped flux falls from 0.42280448 at 128 cells to 0.41497035 at 256 cells.
Here θ is photon energy divided by electron thermal energy.
The fluxes use the study's dimensionless normalization; they are not watts from the rotor.
Their relative change, using the 128-cell value as denominator, is 1.853%.
Both energy accounts pass, but the spatial change exceeds the declared 0.1% flux limit.

For unequal cell widths, a volume-mean population is Σ(wᵢpᵢ), where wᵢ is cell volume divided by total volume and Σwᵢ = 1.
The slab has constant cross-sectional area, so its volume fractions equal its width fractions.
An unweighted mean would give a thin surface cell the same influence as a thick interior cell.
Use the same physical-volume weights in the collision-energy integral.

Predict before reading the radiation answers:

1. Does optical depth 10 and a small first-flight escape probability establish small eventual escape?
2. Does an energy error below 1e−7 permit acceptance of the flux example above?
3. Two cells have volume fractions 0.1 and 0.9, with upper-state fractions 0.2 and 0.6. What is the volume mean?

<details><summary>Check the radiation answers</summary>

1. No. Later emission and collisional destruction compete. Solve their coupled balance before calculating eventual energy escape.
2. No. Energy accounting and spatial convergence answer different questions. The 1.853% change fails the 0.1% limit.
3. The volume mean is 0.1 × 0.2 + 0.9 × 0.6 = 0.56. The unweighted value 0.4 is not the volume mean.

</details>

For an unseen case, specify a sightline and derive its optical depth from a nonuniform neutral population.
State which atomic populations, line profiles, and boundary measurements are needed.
Then explain why slab convergence alone would not establish cylindrical device accuracy.

<h3 id="agreement-versus-resolution">Can two agreeing solvers share a mesh error?</h3>

Yes. Independent methods can solve the same coarse equations accurately.
Their agreement tests those discrete equations. It does not prove that the grid resolves the continuous model.

For an output Q, separate three differences:

Q_code − Q_real = (Q_code − Q_discrete) + (Q_discrete − Q_model) + (Q_model − Q_real).

The terms describe implementation/solve error, discretization error, and physical model discrepancy.
Here Q_model is the exact output of the stated continuous model, with the same inputs.
Q_real is the corresponding physical observable. Neither is known from solver agreement alone.
This identity does not give numerical error bounds. The terms can have opposite signs.
Input and measurement uncertainty also need separate treatment.

The [coupled multilevel mesh study](reviews/graduate-three-level-native-20261130/README.md) gives a concrete warning.
Its original eight-cell native/reference population comparison passes an absolute limit of 1e−6.
But at reference optical depth 100000, θ=1, and q=0.001, escaped power changes by 8.83% between 16 and 32 cells.
Both solves pass energy balance. Angular and frequency refinement also pass.
The spatial power limit is 0.1%, so this case remains unresolved.
The parameter q is the synthetic downward collision rate divided by the reference spontaneous rate; it is not a measured device input.

The [64/128-cell follow-up](reviews/graduate-three-level-native-20261130/FINE-RESULT.md) retains all nine unresolved cases.
All balance and final-grid quadrature checks pass, but no case passes every spatial limit.
For τ=1, θ=1, and q=0.1, the maximum mean change is 3.74e−7 and the relative power change is 6.72e−7.
The maximum volume-weighted local population change is 1.40e−4.
The mean and local population limits are each 1e−4; the relative power limit is 1e−3.

Predict before reading the agreement answers:

1. Does agreement between independent eight-cell solvers bound the continuous-model error?
2. Can passing quadrature and energy checks replace the failed spatial check?
3. Two equal-volume regions have population changes +0.002 and −0.002. What are the signed volume mean and volume-weighted absolute change?
4. Does the stated τ=1 follow-up case pass spatial qualification? Identify the limiting metric.

<details><summary>Check the agreement answers</summary>

1. No. The solvers can share the same discretization error. Their comparison must be combined with resolution evidence.
2. No. Each check addresses a different source of error. The 8.83% spatial change still fails the 0.1% limit.
3. The signed mean is zero. The volume-weighted absolute change is 0.002. Cancellation can hide a local profile error in a mean.
4. No. The local population change is 1.40e−4, above its 1e−4 limit. The passing mean and power checks cannot replace it.

</details>

For an unseen case, two solvers agree to 1e−8, a grid refinement changes power by 0.4%, and a matched measurement has 2% uncertainty.
Explain what each number tests. Decide whether a declared 0.1% spatial criterion passes.
Do not treat the 0.4% change as a proven bound on the remaining grid error.
State what further refinement and physical evidence you need before a device claim.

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
The live coupled-separation model does not calculate the electrical discharge or radial fluid momentum.
Its thermal controls do not calculate ionization or separate electron and ion temperatures.

[Implementation and assumptions](../src/fuel-operation.ts) · [Next: 04 · a useful process](UNDERSTANDING-MASS-SPINNER-04.md)
