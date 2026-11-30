# Tutorial 6 · Model accuracy

A curve alone does not show that a model is accurate. Different checks are necessary for the equations, their numerical solution and their agreement with measurements.
This tutorial explains which conclusions you can support with the simulator and which conclusions need more evidence.

## What does a test show?

A plot can look correct when its model or numerical solution is wrong. We need separate checks before we use a prediction.

Atom conservation does not show that the calculated rotation agrees with measurements. Three questions have different evidence.
A calculation can conserve every atom while moving them at the wrong rate.
It can also solve the wrong physical model with very small numerical error.
Thus, one successful test cannot answer all three questions:

| Question | Evidence | What it cannot show |
|---|---|---|
| Does the code solve the specified equations? | Known limits and conservation checks: verification | Correct equations for the apparatus |
| Does a smaller cell or timestep change the answer? | Refinement and error estimates: convergence | That the model assumptions are physically correct |
| Do calculated quantities agree with measurements? | The same apparatus, conditions and measurement method: validation | Accuracy outside the comparison conditions |

For verification, remove the drive from a gas initially at rest. The model should not start rotation without another torque.
For convergence, repeat the same physical problem with smaller timesteps and cells. The answer should approach a stable result.
For validation, compare a predicted quantity with an independent measurement under the same operating conditions.
A failure in any one check limits a different part of the prediction.

[Open Model info](/?level=2&try=modelInfo). Read the qualification status beside the run assumptions. Agreement with inputs in a numerical study does not show agreement with Marathon measurements. Read the mesh and wall-layer warnings.

## Which input can change the result?

Some transport coefficients are specified, not measured for this device. If their uncertainty changes the conclusion, one run is insufficient.

The model uses diffusivity, collision rate and conductivity as inputs. Changes to these selected coefficients show which assumptions have a large effect on the result.
For example, two plausible diffusivities can give different recovery after a short run.
If that difference changes which design you would choose, diffusivity needs stronger evidence.
This is why we compare inputs rather than trust one visually smooth curve.

Diffusivity changes how fast atoms move across the radius. This changes the mass distribution and gas inertia.
The changed inertia can also change rotation. Compare these effects with the live plots below.

[Open the diffusivity experiment](/?level=2&try=diffusionExperiment).

Use Coupled separation with the two atomic isotopes and thermal evolution off.

1. Select Rewind.
2. Set a nonzero current.
3. Select New run to remove previous power switches.
4. After the result is available, select a time between the run's start and end.
5. [Pin run A](/?level=2&try=pin).
6. [Change only radial diffusivity](/?level=2&try=diffusion).
7. Select New run.
8. Select the same physical time as run A.
9. Read the accepted-input comparison for unintended changes.
10. [Open separation over time](/?level=2&try=separationPlot).
11. Compare the speed history also.

Read Separation over time at the same physical time for both runs.
A larger diffusivity generally lets the distribution change faster toward the instantaneous equilibrium.
The coupled model also changes inertia as mass moves, so its speed can change too.
Do not explain the result as a transport-rate effect alone without checking the speed history.

This gives sensitivity to a selected input, not a measured uncertainty interval.
Sensitivity asks how much the answer changes when you change an input.
An uncertainty interval also needs evidence for which input values are plausible and how model errors affect the answer.

Model info → Sensitivity & tested inputs calculates results for selected coefficient values between the Lower and Upper bounds. Each case uses the same drive history. The shading shows calculated cases, not a statistical confidence interval or all intermediate values.

Spatial argon reference shows saved mesh refinements, not experimental accuracy or a live lithium mesh control. The live thermal Refined option gives a timestep-error estimate, not spatial convergence.

## Does mean electron energy determine the reaction rate?

An electron energy distribution gives the fraction of electrons in each energy range.
A Maxwellian is one distribution shape. A mean energy does not uniquely specify that shape.
Electron temperature in this example is an energy parameter in eV, not the neutral-gas temperature in kelvin.

Predict first: Two electron populations have the same mean energy and density.
One population is Maxwellian. The other contains a cold majority and a hot minority.
Must their lithium ionization rates be equal? Must the hot minority always increase the rate?

Let p(E) be the normalized probability density of electron energy.
The integral of p(E) over all energies is one. The mean energy is the integral of E p(E).
A rate coefficient uses a different weight:

<math display="block" aria-label="Rate coefficient is the integral of cross section times speed times energy probability density">
<mrow><mi>k</mi><mo>=</mo><msubsup><mo>∫</mo><mn>0</mn><mi>∞</mi></msubsup><mi>σ</mi><mo>(</mo><mi>E</mi><mo>)</mo><mi>v</mi><mo>(</mo><mi>E</mi><mo>)</mo><mi>p</mi><mo>(</mo><mi>E</mi><mo>)</mo><mspace width="0.2em"/><mi>d</mi><mi>E</mi></mrow>
</math>

Electron speed is v(E) = √(2eE/mₑ), where mₑ is electron mass.

Here E uses eV, e converts eV to joules, and the cross section σ uses m².
The rate coefficient k uses m³/s. Multiplication by electron density gives a reaction frequency per target atom.
Equality of one weighted integral does not require equality of another.

For a Maxwellian with parameter T, the mean energy is 3T/2.
Compare it with this assumed mixture:

<math display="block" aria-label="Energy distribution of the mixture">
<mrow><msub><mi>p</mi><mtext>mix</mtext></msub><mo>(</mo><mi>E</mi><mo>)</mo><mo>=</mo><mfrac><mn>8</mn><mn>9</mn></mfrac><msub><mi>p</mi><mi>M</mi></msub><mo>(</mo><mi>E</mi><mo>;</mo><mi>T</mi><mo>/</mo><mn>2</mn><mo>)</mo><mo>+</mo><mfrac><mn>1</mn><mn>9</mn></mfrac><msub><mi>p</mi><mi>M</mi></msub><mo>(</mo><mi>E</mi><mo>;</mo><mn>5</mn><mi>T</mi><mo>)</mo></mrow>
</math>

Its weights add to one. Its mean energy is also 3T/2, because (8/9)(T/2) + (1/9)(5T) = T.
The reaction integral is linear in p, so:

<math display="block" aria-label="Rate coefficient of the mixture">
<mrow><msub><mi>k</mi><mtext>mix</mtext></msub><mo>=</mo><mfrac><mn>8</mn><mn>9</mn></mfrac><msub><mi>k</mi><mi>M</mi></msub><mo>(</mo><mi>T</mi><mo>/</mo><mn>2</mn><mo>)</mo><mo>+</mo><mfrac><mn>1</mn><mn>9</mn></mfrac><msub><mi>k</mi><mi>M</mi></msub><mo>(</mo><mn>5</mn><mi>T</mi><mo>)</mo></mrow>
</math>

This identity does not assume that the mixture is a stationary plasma distribution.

<details><summary>Check the electron-distribution prediction</summary>

The rates need not be equal. Ionization selects electrons above a threshold and weights their energy-dependent cross section and speed.
Near threshold, a hot minority can strongly increase the rate.
At a higher mean energy, the cold majority can reduce the rate despite the hot minority.
The sign depends on the cross section and the full distribution.

For the retained theoretical lithium 2s fit, the following ratios pass the declared integration checks:

| Mean-energy parameter T | Mixture rate divided by Maxwellian rate |
| --- | ---: |
| 1 eV | 10.49 |
| 2 eV | 1.104 |
| 5 eV | 0.5272 |

These are assumed distribution examples, not measured lithium plasma rates or bounds on possible rates.
The underlying fit has physical limitations, especially below approximately 10 eV incident energy.
Accurate integration does not remove those limitations.

</details>

Graduate exercise: Construct two normalized energy distributions with the same mean and different rates for a threshold cross section.
Derive the reaction rate for each distribution. State which extra observations or kinetic equations would select a physical distribution.
A complete answer must distinguish a mathematical counterexample from a predicted electron population.

Read the [distribution-shape study](reviews/graduate-lithium-shape-20261129/README.md) for resolution checks and source definitions.
Read the [electron-timescale screen](reviews/graduate-electron-regime-20261129/README.md) before treating Maxwellian rates as device evidence.
Neither calculation establishes an electron distribution for Marathon equipment.

[Tutorial 3: electron energy and temperature](UNDERSTANDING-MASS-SPINNER-03.md#electron-energy) derives the changing-electron-number energy balance.
Its [electrical-response exercise](UNDERSTANDING-MASS-SPINNER-03.md#electrical-response-regime) tests a physical approximation that accurate numerical integration cannot establish.

## Can a partial rate pass every numerical check?

A data window is the energy interval supplied by a collision table.
An excitation threshold is the minimum incident energy needed for the stated transition.
The first supplied energy can exceed that threshold.

Predict before reading the data-window answer: Two tables give the same excitation rate contribution from 5 to 15 eV.
Both integrations pass refinement checks. Must their complete rates agree?
Does a small electron population outside this window guarantee a small missing reaction rate?

For an assumed Maxwellian, the normalized energy density is
`p(E) = 2 sqrt(E) exp(-E/T) / (sqrt(pi) T^(3/2))`.
Multiply this density by the electron speed derived above and by the cross section.
Restrict the integral to the supplied window [a, b]:

<math display="block" aria-label="Window rate equals Maxwellian prefactor times the finite energy integral">
<mrow><msub><mi>k</mi><mtext>window</mtext></msub><mo>=</mo><msqrt><mfrac><mrow><mn>8</mn><mi>e</mi></mrow><mrow><mi>π</mi><msub><mi>m</mi><mi>e</mi></msub></mrow></mfrac></msqrt><msup><mi>T</mi><mrow><mo>−</mo><mn>3</mn><mo>/</mo><mn>2</mn></mrow></msup><msubsup><mo>∫</mo><mi>a</mi><mi>b</mi></msubsup><mi>σ</mi><mo>(</mo><mi>E</mi><mo>)</mo><mi>E</mi><msup><mi>e</mi><mrow><mo>−</mo><mi>E</mi><mo>/</mo><mi>T</mi></mrow></msup><mi>d</mi><mi>E</mi></mrow>
</math>

Here E and T use eV, e converts eV to joules, and σ uses m².
The resulting coefficient uses m³/s.
The complete rate also includes the contributions below a and above b.
Refining quadrature inside [a, b] cannot calculate either missing contribution.

<details><summary>Check the data-window answer</summary>

The complete rates need not agree.
The sources can differ outside the compared interval, including an unsampled interval above the excitation threshold.
The reaction weight is σ(E) v(E), not electron probability alone.
A small missing electron fraction cannot bound the missing rate without a justified bound on that weight.

The retained five-channel study passes thirty numerical checks for shared-window contributions.
It uses separate source tables and two interpolation choices.
It does not establish complete rates, experimental accuracy, or an electron distribution in Marathon equipment.
A difference between interpolants measures sensitivity to that choice; it is not a measured uncertainty interval.

</details>

Graduate exercise: Assume a constant cross section only inside a finite window.
Integrate E exp(-E/T) exactly and compare the result with numerical quadrature.
Then construct two nonnegative cross sections that agree inside the window and differ outside it.
Explain why their matching partial rates do not determine matching complete rates.
State which physical evidence would bound each missing contribution.
Do not assign a zero value to an unsampled interval without that evidence.

Read the [shared-window rate evidence](reviews/graduate-lithium-nifs-20261130/WINDOW-RATE-RESULTS.md) for methods and claim limits.
Read the [collision-data requirements](requirements/studies/S-01-ELECTRON-DATA-ACQUISITION.md) for unresolved source coverage.
This exercise supports assessment; it does not establish independent learner mastery.

## Which predictions have sufficient evidence?

Suppose the model predicts neutral gas speed at one radius, but the instrument measures a spectrum across the whole vessel.
Those quantities need not match, even if the calculated local speed is correct.
A numerically stable model can calculate a different quantity from the measurement. We must compare what the instrument measures under the same conditions.

The comparison shows how diffusivity changes recovery under specified inputs, assumptions and time. Accuracy for a Marathon device is a different question. It is necessary to use its apparatus, operating conditions and measurement method.

A Doppler instrument uses wavelength changes in emitted light to calculate velocity along a line of sight.
It receives light from different positions along that sightline. Emission strength and the spectral estimator can change the calculated velocity.
The estimator is the method that calculates velocity from the measured spectrum. Thus, calculated velocity can differ from local neutral speed.

A bright region can contribute more to the spectrum than a dim region with more atoms.
Line-of-sight geometry also selects only the component of motion toward or away from the instrument.
The comparison must apply the diagnostic model before comparing its result with the reported measurement.

In the diagram, follow light from several positions to one instrument.
Compare the local velocities with the single inferred velocity. They answer different questions.
Changing transport inputs until one measured velocity matches would not independently test the model.
A stronger test sets inputs from separate evidence, then predicts another measurement without changing them.

<!-- diagram:diagnostic -->

The [public-data assessment](https://fieldwork-plasma-lab.fieldwork-plasma-lab.workers.dev/qualification.html) records disagreement, not experimental accuracy.

Export the accepted run with its physical time, plot and selected coefficients. Operating maps and saved references do not show an experimentally verified operating range.

[Qualification implementation](../src/fuel-qualification-ui.ts) · [Back to the physics guide](UNDERSTANDING-MASS-SPINNER-02.md)
