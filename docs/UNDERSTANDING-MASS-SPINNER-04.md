# Tutorial 4 · Purity and recovery

[Advanced investigation: connect product to discharge power](#product-and-discharge).
[Experimental investigation: test isotope mass scaling](#experimental-mass-scaling).

High purity alone does not give the product quantity. After the [energy cost](UNDERSTANDING-MASS-SPINNER-03.md), this quantity is the next question.
This tutorial separates three decisions: how much gas to keep, whether to repeat separation, and how gas could flow through a process.

## How much light isotope did you keep?

A small central sample can have high light-isotope purity but contain few light atoms. Two quantities show this difference.
Purity asks, “Of all atoms in my sample, what fraction are light?”
Recovery asks, “Of all light atoms that I started with, what fraction did I keep?”
The denominators differ because the questions differ:

<!-- equation:collection -->

```math
x_{\ell,\mathrm{cut}}=\frac{N_{\ell,\mathrm{cut}}}{N_{\ell,\mathrm{cut}}+N_{h,\mathrm{cut}}},
\qquad
\eta_\ell=\frac{N_{\ell,\mathrm{cut}}}{N_{\ell,\mathrm{vessel}}}.
```

N is the number of atoms. The symbols ℓ and h identify the light and heavy isotopes. Purity is the light-isotope number fraction in the sample. Recovery is the fraction of the vessel's light atoms in the sample. A fraction of 0.08 is 8%, not 0.08%.

Suppose the vessel contains 100 light atoms. A sample with 10 light and 90 heavy atoms has 10% purity and 10% recovery.
A smaller sample with 5 light and 20 heavy atoms has 20% purity and 5% recovery.
The second sample is purer but discards more of the desired atoms.

In the diagram, move the collection radius inward. Count both species inside the shaded disk, not only dots near its edge.
The percentages use all gas inside that radius. A local Composition value describes only one location.
Outer rings have more volume, so an average of equally spaced radial percentages does not give the sample purity.

<!-- diagram:inventory-cut -->

[Open the collection experiment](/?level=2&try=collectionExperiment).

1. Select Isotope separation.
2. Select Coupled run with the two isotopes in the feed.
3. Select two radii on the collection curve.
4. Read the purity and recovery in the plot readout.

The summary values describe the configured cut radius. A plot probe reads a different radius without changing that cut.

Each cut includes all gas inside its radius. Smaller cuts usually give higher purity and lower recovery. At the wall, purity is the feed light fraction and recovery is 1 (100%). An empty cut has no defined purity. With no light atoms, light recovery is undefined.

The plot probe does not move the 3D collection marker. Inner collection radius / a changes the selected cut and starts a new run. These actions do not calculate extraction flow.

## What changes during continuous collection?

A batch cut partitions atoms already in the vessel. Continuous collection also needs a feed, a product outlet, and a tails outlet.
Tails are the rejected stream. Each isotope needs its own inventory account.

Predict first: Initially, the vessel contains 100 atoms, including 8 light atoms.
During 10 s, feed adds 1,000 atoms, including 80 light atoms.
Product contains 200 atoms, including 40 light atoms. Tails contain 700 atoms, including 35 light atoms.
How many atoms remain? What are product purity, light recovery, and average product rate?

<!-- equation:open-inventory -->

```math
\frac{dN}{dt}=F-P-W,\qquad N_0+Ft=N(t)+Pt+Wt.
```

F, P, and W are atom flows per second through feed, product, and tails.
These symbols do not represent pressure or power in this account.
Open the plot. Reduce feed while retaining both outlet rates.
The undefined result after depletion means the assumed outflows cannot continue. It does not mean negative physical inventory.
Set feed equal to the sum of both outlet rates. Check that vessel inventory stays constant.

<details><summary>Check the continuous-collection account</summary>

A total of 1,100 atoms is available. After product and tails removal, 200 atoms remain.
There are 88 available light atoms. Product removes 40, tails remove 35, and 13 remain.
Product purity is 40/200 = 20%. Light recovery is 40/88, approximately 45.45%.
Dividing by the initial eight light atoms would give 500%, because that denominator omits the incoming light atoms.
The average product rate over 10 s is 200/10 = 20 atoms/s.
These accumulated counts do not determine the instantaneous rate at the final time.

</details>

For continuous operation, report purity, recovery, and throughput over the same boundary and time interval.
An average batch yield divided by run duration is not evidence of sustained continuous production.
A constant vessel inventory requires balanced total inflow and outflow. Each species must also balance at steady state.

### Test useful output when the wall captures gas

Purity describes composition. It does not show how much useful material leaves through the product outlet.
The following calculation combines radial transport, finite removal regions, and irreversible wall capture.
It uses prescribed inputs, not measured Marathon outlet or surface properties.

Predict before opening the results: Can wall capture slightly increase product purity while reducing useful light-product flow?
Would a purity increase alone justify the design?

1. Write one gas inventory account for each isotope i.
2. Add a separate wall inventory account.
3. At steady gas inventory, set the gas accumulation term to zero.

```math-static
\begin{aligned}
\frac{dN_{g,i}}{dt}&=F_i-P_i-T_i-C_i,\\
\frac{dN_{w,i}}{dt}&=C_i,\\
F_i&=P_i+T_i+C_i\quad\text{(steady gas)}.
\end{aligned}
```

F, P, T, and C are feed, product, tails, and capture rates in atoms/s.
The gas and captured wall inventories count atoms.
The wall account assumes permanent capture without return or saturation.
Steady gas does not imply steady wall inventory.

```math-static
\begin{aligned}
x_P&=\frac{P_\ell}{P_\ell+P_h},\\
\eta_\ell&=\frac{P_\ell}{F_\ell},\\
P&=P_\ell+P_h,\\
\overline{t}_{g}&=\frac{N_g}{F_\ell+F_h}.
\end{aligned}
```

Subscripts ℓ and h identify light and heavy species.
Product purity is xₚ; steady light recovery is ηℓ; product throughput is P.
Mean gas residence time is total gas inventory divided by total feed rate at steady operation.
The earlier startup example uses available initial atoms plus incoming atoms instead of this steady-flow denominator.

<details><summary>Show the retained wall-capture results</summary>

This scenario uses 500 K, 8500 rad/s, diffusivity 0.02 square metres per second, and 7.59% light species in the feed.
The nominal removal parameter is 0.5 s.
Each removal region occupies one eighth of cylinder volume at its respective inner or outer edge.
Width is a volume fraction, not a radius fraction or physical aperture area.
Capture strength is kappa times the nominal removal parameter; kappa is a prescribed boundary-transfer coefficient.

| Quantity | Zero capture → capture strength 1 |
|---|---|
| Light-product purity | 8.0449% → 8.0805% |
| Steady light recovery | 33.5076% → 18.5219% |
| Product rate | 0.632259 → 0.347952 initial inventories/s |
| Gas inventory | 1.00346 → 0.457902 initial inventories |
| Captured fraction of total feed | 0% → 55.5775% |

At capture strength 10, purity falls to 7.9577% and light recovery falls to 10.2929%.
Purity therefore does not increase monotonically with capture in this scenario.
The calculation does not predict kilograms per day because physical inventory remains unspecified.

</details>

Calculate: For the zero-capture case, multiply gas inventory 1.00346 by nominal parameter 0.5 s.
Does the actual mean gas residence time equal the nominal parameter exactly?
Then calculate the percentage reduction in light recovery when capture strength increases from zero to one.
Keep feed fixed for this comparison.

<details><summary>Check the wall-capture interpretation</summary>

Mean gas residence time is approximately 0.50173 s, not exactly 0.5 s.
The removal parameter sets a coefficient; the transport solution determines inventory and actual residence time.
Light recovery decreases by approximately 44.7% relative to the zero-capture case.
This is a decrease of about 15 percentage points, which is a different quantity.
At fixed light feed, the useful light-product rate falls by the same relative amount.
A small purity increase therefore does not establish improved useful output.

Equal inner and outer collection volumes do not imply equal recovery, even without rotation.
Cylindrical diffusion has a radial geometry factor; inner and outer regions are not interchangeable.
Zero rotation must preserve feed composition when species transport coefficients are equal.
It does not generally require half the feed to leave through each localized outlet.

</details>

### Check the evidence before choosing a design

The [wall-capture study](reviews/graduate-outlet-wall-20261130/README.md) records all 108 cases, numerical criteria, and retained failures.
The [finite-region continuum comparison](reviews/graduate-outlet-continuum-20261130/README.md) checks a separate numerical method and explains the radial-geometry control.
These are project numerical studies, not published device measurements.
For published separation principles and practical limits, read [Zweben, Gueroult and Fisch, Sections II C, III and IV](https://w3.pppl.gov/~fisch/fischpapers/2018/Zweben_PMF_POP18.pdf).
That review does not validate our outlet geometry, wall coefficients, or Marathon performance.

Before a design decision, obtain applicable feed and outlet geometry, surface capture and return data, physical inventory, and measured product flow and composition.
Check numerical convergence and compare an operating condition that was not used to fit the inputs.
The live closed-vessel collection plot remains an inventory-cut model; it does not run this offline extraction calculation.

## Why can collection slow rotation?

Predict first: Keep applied torque constant. Supply nonrotating feed and collect rotating gas faster.
If the vessel keeps the same inventory and inertia, must its rotation speed stay unchanged?

<!-- equation:outlet-momentum -->

```math
\frac{dL}{dt}=\tau_d-\gamma L-\frac{L}{\tau_r},
\qquad \Omega_{\rm steady}=\frac{\tau_d}{I(\gamma+1/\tau_r)}.
```

Here L is angular momentum, I is fixed inertia, and Ω is angular speed.
The symbols τd and τr mean applied torque and residence time. The symbol γ is drag frequency.
This teaching reference assumes uniform removal and fixed inertia. Nonrotating feed adds particles but no angular momentum.

Open the plot. Reduce residence time to increase removal frequency.
Compare the speed with outlet removal against the reference without removal.
Then set drag to zero. The no-outlet driven reference has no finite steady speed.

<details><summary>Check the outlet-momentum prediction</summary>

Collected gas carries angular momentum away. Replacing its atoms with nonrotating feed does not replace that momentum.
At fixed drive and inertia, faster removal reduces the steady rotation speed in this reference.
Feed that already rotates would add an input term. A changing radial distribution would also change inertia.
A real outlet needs its local momentum flux; it need not remove every cell at the same frequency.

</details>

The [open-flow reference](reviews/graduate-continuous-reference-20261129/README.md) tests conditional species accounting.
The [momentum reference](reviews/graduate-open-momentum-20261129/README.md) and [thermal reference](reviews/graduate-open-thermal-20261129/README.md) test more coupled equations.
Their numerical checks do not establish device throughput.
The [phase and transport screen](reviews/graduate-neutral-applicability-20261129/README.md) explains unresolved wall transfer and temperature assumptions.
These studies remain separate from live app outputs.

Graduate investigation: Specify feed, product, and tails measurement procedures for a proposed separator.
Derive isotope, angular-momentum, and energy balances across the same boundary.
Identify which outlet or wall measurement would distinguish missing drive from missing particle inventory.
State why equilibrium composition alone cannot determine delivered product performance.

## Why use more than one stage?

One stage may not give the required purity. A stage is one separation step. Its product can become the feed for another step, which enriches it again.
A cascade connects stages through inner and outer streams.

Returning a stream to an earlier stage can recover desired atoms that would otherwise leave in the rejected gas. More stages can give higher purity but cause more internal circulation.
Internal circulation is gas flow between stages, which can exceed the new feed flow.
It requires processing capacity even though it is not additional product.

This stage reference uses equilibrium distributions at the uniform-inertia model's final speed and the specified initial gas temperature.
It does not use the coupled run's selected finite-time distribution. Each ideal stage uses these same routing probabilities.
Thus, it does not connect resolved outlet flows between physical machines.

<!-- diagram:stages -->

[Open the stages experiment](/?level=2&try=stageExperiment).

1. Select Isotope separation.
2. Record product purity, light recovery and circulation/feed.
3. [Change Ideal countercurrent stages](/?level=2&try=stageControls).
4. Compare the three quantities.
5. Change only Feed stage.

Read product purity and recovery together before comparing circulation/feed.
A circulation/feed value of 5 means five units of internal circulation per unit of new feed.
More stages can give lower recovery or higher circulation. This reference uses ideal routing and stage assumptions. It cannot give plant transients or kilograms per hour from a closed-vessel state.

## How much gas can enter a process?

A pure sample does not give a production rate. A process also needs gas to enter and leave.
A closed-vessel sample has an atom count. A continuous process needs an atom flow per second.
A pumping calculation connects pressures to gas load, which is one part of that missing flow description.

The pump and inlet pipe each have a flow limit. This reference gives the necessary upstream pressure for a specified rotating gas state:

<!-- equation:pumping -->

```math
Q=S p_w,\qquad p_u=p_a+Q/C,\qquad S_{\mathrm{eff}}=Q/p_u.
```

S is outer pump speed. C is inlet conductance, the gas-load capacity per pressure difference. The two have units m³/s. Pressure p has units Pa. Gas load Q has units Pa·m³/s. Subscripts w, a and u identify wall, axis and upstream pressures.

Pump speed alone does not give gas load. The pressure at the pump also matters, as Q = S p_w shows.
The inlet pressure must exceed the axis pressure to drive gas through the inlet restriction.
A smaller conductance C needs a larger pressure difference for the same Q.

In the diagram, trace gas from the upstream supply through the inlet and toward the pump.
These equations hold the rotating gas state fixed and ask what supply pressure would sustain that gas load.
They do not hold the upstream supply pressure fixed and predict a new vessel state.

<!-- diagram:pumping -->

[Open the pumping experiment](/?level=2&try=pumpingExperiment).

1. Select Differential pumping.
2. [Increase S](/?level=2&try=pumpControls) with no change to C.
3. Compare gas load, upstream pressure and effective inlet speed.
4. Increase only C.

At larger S, the necessary upstream pressure and gas load are higher. Effective inlet speed approaches C.
The inlet then limits the effective speed even if the outer pump becomes much larger.
Increasing conductance instead reduces the required pressure drop for a specified gas load. This is not flow at fixed upstream pressure or feedback on closed-vessel rotation.

[Routing and pumping implementation](../src/fuel-centrifuge.ts) · [Next: 05 · Fusion fuel cycle](UNDERSTANDING-MASS-SPINNER-05.md)

## Can a separator deliver useful product at acceptable power?

Treat the separator as a complete process boundary.
Feed and initial inventory enter the account. Product, tails, retained gas, and wall capture must all appear.
An enriched radius alone does not establish delivered purity, recovery, or throughput.

The [executed separator study](reviews/graduate-process-studies-20261130/README.md) joins drive, radial transport, collection, and a partial electrical account.
Its [protocol](requirements/studies/S-01-PROCESS-ACCOUNT.md) declares the cases and checks.
It is a conditional neutral-gas study, not an admitted Marathon operating point.
The browser's end-of-run cuts remain inventory cuts. They do not run this offline extraction model.

Let C₆ and C₇ be collected isotope counts over one stated collection window.
Let N₆₀ be initial light atoms and F₆ be supplied light atoms during that window:

<!-- equation:process-product -->

```math
x_P=\frac{C_6}{C_6+C_7},\qquad
\mathcal{R}_{\rm available}=\frac{C_6}{N_{60}+F_6},\qquad
\overline{\dot m}_P=\frac{m_6C_6+m_7C_7}{t_f-t_0}.
```

Derive each expression from its units and its process boundary.
An endpoint composition uses instantaneous isotope rates instead. It need not equal the collected mixture.
Feed-only recovery during startup can include atoms that were already inside the vessel.
State the denominator before comparing recoveries.

For an ideal annular current path, torque is I B (R²−a²)/2.
The electrical account includes torque times angular speed and I²Rₑ.
Integrate both powers over the same collection window before dividing by collected light atoms.
This account excludes ion slip, discharge maintenance, pumps, feed preparation, and heat-management electricity.
Its small modeled power does not establish low facility power.

The study uses five residence times, starts from rest, and holds temperature through a recorded external bath.
At 5 s residence time, integrated purity is 7.75595%, available-light recovery is 36.5233%, and average product is 0.0516946 mg/s.
At 0.05 s, these values are 7.59062%, 41.6446%, and 6.02415 mg/s.
Changing residence time also changes the supplied feed rate in this experiment.
Endpoint results are not demonstrated steady values.

[Wijnakker and Granneman](https://www.degruyterbrill.com/document/doi/10.1515/zna-1980-0815/pdf) measured rotation and heating in argon and xenon centrifuges.
Their evidence explains why drive and thermal balances matter. It does not validate the assumed lithium outlets or product assay.
The study links each published source to its transfer limit.

Predict before reading the process answer:

1. Predict whether the highest-purity case must also have the largest delivered light-isotope rate.
2. Derive the light-isotope mass fraction from atom purity and both isotope masses.
3. Calculate delivered light mass rates for the two cases above.
4. Explain why dividing collected light by supplied light alone changes the startup recovery.
5. Predict the effect of halving conductivity at fixed torque, field, and geometry.
6. Inspect the study's sensitivity envelope and numerical refinement difference. Identify which evidence has a probability interpretation.
7. Propose one measurement that could change the process conclusion. State the observable and the model term it tests.

<details>
<summary>Check the process answer</summary>

The light mass fraction is 6x_P/[6x_P+7(1−x_P)] in the stated integer-mass approximation.
The two delivered light mass rates are about 0.003475 and 0.3962 mg/s, respectively.
The higher-purity case delivers much less light isotope in this comparison.
Feed-only recovery omits initial light inventory from its denominator.
Halving conductivity doubles resistive power under this fixed-current mapping.
It does not change the neutral transport solution because conductivity does not enter that solver.
This is a dependency control, not a self-consistent discharge result.
Neither the assumed-input envelope nor a refinement difference is a measured confidence interval.

For full credit, derive the product equations and close both species balances.
Close angular momentum with feed, outlet, drive, and drag terms.
Include mechanical work and resistive heat in one stated window, and identify all omitted loads.
Distinguish numerical change, input sensitivity, experimental error, and model discrepancy.
A proposed measurement must test an applicable drive, transport, wall, or outlet term.
An attractive animation or a passing conservation check does not establish independent learner mastery.

</details>

### Can the assumed discharge maintain its ions?

The previous process study gives a partial electrical account.
A discharge must also maintain its charged population and transfer torque through ion-neutral slip.
The [executed loss study](reviews/graduate-study-losses-20261130/README.md) tests these missing demands without claiming a closed discharge.

For prescribed collision coupling Gamma, the algebraic ion torque balance gives a speed difference torque/Gamma.
Its slip heating is torque²/Gamma. The source supplies neutral mechanical work plus this slip heat under the stated assumptions.
Ion acceleration, ion outlet momentum, electrode losses, and a measured collision law remain outside this diagnostic.

An independent ion-loss time determines how many new ions the stationary discharge must make each second.
[NIST](https://physics.nist.gov/PhysRefData/Handbook/Tables/lithiumtable1.htm) gives 5.391719 eV for ground-state lithium ionization:

<!-- equation:ion-loss-floor -->

```math
\dot N_{\rm birth}=\frac{N_i}{\tau_i},\qquad
P_{\rm ion}=\frac{N_i\chi}{\tau_i},\qquad
P_{\rm ion}\le I^2R_e.
```

The last inequality is necessary only for the declared stationary electron channel without another source or recovered ionization energy.
It does not calculate a measured plasma lifetime or a complete electron distribution.
Ionization consumes electrical energy. Adding its demand to I²R would count a use and its supply twice.
Stored electron energy requires a transient balance; it does not appear in this stationary test.

For the no-wall, 5 s residence case, the one-second ion-loss demand is 0.457458 W.
The prescribed resistive power is 0.000121491 W. The required channel does not close under these assumptions.
At a 0.01 s ion-loss time, the ionization demand becomes 45.7458 W.
The algebraic slip demand adds a separate 0.0113408 W to the neutral torque-work requirement in the no-wall case.
These figures are conditional demands, not measured facility loads.

### Can wall capture improve purity while damaging the process?

The new wall boundary removes isotope inventory, angular momentum, and carried energy together.
Its capture coefficient is not a measured sticking probability. It does not describe ion loss or re-emission.
At 5 s residence time, capture strength one raises collected purity from 7.75595% to 8.56296%.
Light recovery falls from 36.5233% to 9.68564%, and average product falls from 0.0516946 to 0.0124025 mg/s.
Thus, purity alone still gives the wrong process ranking.

At strength ten, the bulk Knudsen proxy reaches about 0.790 as the gas inventory falls.
The fixed collisional transport and collision-frequency assumptions then need kinetic review.
Passing the wall energy ledger does not remove this applicability limit.
All 60 numerical cases and 24 refinement comparisons pass their declared checks.
Capture and ion-loss ranges remain sensitivity scenarios, not measured confidence intervals.

Predict before reading the loss answer:

1. Derive the ion birth rate from a stationary particle balance.
2. Calculate the ionization demand at 0.1 s. Compare it with the prescribed resistive power.
3. Explain why adding both numbers does not close the electron-energy balance.
4. List the three accounts that must change when atoms leave through the wall.
5. Compare delivered light mass rate before and after strength-one capture.
6. Explain why a small numerical residual cannot validate the strongest-capture result.

<details>
<summary>Check the discharge and wall answer</summary>

The required birth rate is N_i/tau_i. At 0.1 s, the stated demand is 4.57458 W.
It exceeds the prescribed electron-channel supply under the stationary assumptions.
The energy demand is a possible use of that supply, not another independent source.
A different voltage/current relation, another heat source, energy recovery, or a different charge balance needs explicit evidence.
The wall must remove species inventory, angular momentum, and thermal plus rotational energy.
Using the separate isotope masses, delivered light mass rate falls by about 73.4% in the strength-one comparison.
At strong capture, rarefaction and large implied slip challenge the assumed transport and collision laws.
A conservation test checks the equations' account; it cannot establish their physical applicability.

For full credit, close particle, angular momentum, and energy balances with one common boundary and collection window.
Distinguish neutral capture from ion loss, and stationary power from transient stored energy.
State the measurement needed to close each assumption before claiming real device power or yield.

</details>

### Can the ion inventory follow the neutral trajectory?

A stationary charge balance is not enough when wall capture changes the gas inventory.
Let g=f/(1−f), where f is the prescribed ion fraction.
Let tau_i include all ion removal. Assume neutral feed, no recombination, and no recovered ionization energy.
The required integrated ion production is:

```math-static
\begin{aligned}
N_{\rm birth}={}&g[N_n(T)-N_n(0)]\\
&+\frac{g}{\tau_i}\int_0^T N_n(t)\,dt.
\end{aligned}
```

The first term changes stored ion inventory. The second term replaces removed ions.
A negative total cannot describe a production-only trajectory. Do not clip it to zero.
It means the assumed inventory and removal law need another mechanism or different inputs.
This diagnostic prescribes the neutral trajectory; it does not return reaction changes to the neutral equations.

The [decision study](reviews/graduate-decision-closure-20261130/README.md) checks 4860 joint parameter/resolution rows.
All 243 finest zero-wall combinations fail the stated resistive electron-supply account.
Their necessary ion-loss times range from about 937 to 15215 s, well above the tested 0.01–1 s range.
These are conditional algebraic boundaries, not measured confinement times or a working discharge design.
Other electron losses would increase the required supply.

The assumed parameters are also not uniquely identifiable from product assay and partial power.
For a constant neutral inventory, keep g nu_in and g/tau_i fixed.
Then different ion fractions give the same slip and replacement demands at fixed conductivity.
The prescribed neutral model also gives the same product.
A charge-density measurement or an independent loss-time measurement can distinguish these cases.
Do not use more parameter fitting to claim that the ambiguity has disappeared.

Predict before reading the charge-trajectory answer:

1. Derive both terms in the integrated birth equation.
2. Explain what a negative birth count means under the stated assumptions.
3. Double g while halving nu_in and doubling tau_i. Predict slip, replacement demand, and product.
4. Explain why a small integrated demand does not prove that instantaneous electron supply is sufficient.

<details>
<summary>Check the charge-trajectory answer</summary>

Integrate dN_i/dt = birth_rate − N_i/tau_i and substitute N_i=g N_n.
A declining inventory reduces required births; an increasing inventory increases them.
A negative required birth count contradicts the production-only assumptions.
The transformation preserves g nu_in and g/tau_i, so stationary slip and replacement demand remain unchanged.
The product remains unchanged because the neutral calculation prescribes its torque and transport independently of charge.
This is a limitation of the observation/model pair, not proof that real devices behave identically.
An integrated energy inequality is necessary, but it does not resolve transient electron storage or instantaneous losses.

For full credit, distinguish a rejected scenario, an unresolved parameter, and an experimentally validated prediction.

</details>

### Distinguish terminal power from electron power

Predict first: a drive supplies 103 W. Neutral rotation uses 100 W, ion slip uses 2 W, and resistance dissipates 1 W.
The prescribed ion population requires 4 W of birth energy. Does 103 W of input prove that the discharge can sustain it?

<details>
<summary>Check the power-port answer</summary>

No. The mechanical accounts already use 102 W.
Only 1 W remains in this reduced resistive account.
Even if all 2 W of slip heat returned to electrons, 3 W would remain below the 4 W demand.
This is a necessary energy test. It does not solve the electron distribution or loss channels.

The [retained port replay](reviews/graduate-separator-port-20261130/README.md) checks 972 finest-grid cases.
A direct terminal-versus-birth comparison would appear to admit 165 cases.
The resistive account admits none. A generous slip-return account leaves 45 unresolved.
Those 45 cases are candidates for further tests, not validated operating points.

Derive J dot E = J dot (E + u cross B) + u dot (J cross B) using the scalar triple product.
Explain why a change of reference frame cannot create another energy source.
The [published fluid derivation](https://farside.ph.utexas.edu/teaching/plasma/Plasma/node56.html) supplies context.
Its MHD assumptions do not establish a lithium discharge closure.

</details>

### Change current and predict delivered product

Predict first: if current increases, does collected light-isotope mass necessarily increase?
Explain how faster rotation can change both radial separation and the time available for inner-volume collection.
State which thermal assumption can fail when the drive power increases.
Calculate the torque coefficient from B = 0.5 T, outer radius 0.12 m, and inner radius 0.036 m.
At 1.44138 A, calculate torque and the energy remaining after a 0.457458 W birth demand consumes 0.497628 W of resistive supply.

<details>
<summary>Check the current-drive answer</summary>

Higher current changes torque, rotation, radial transport, and the delivered product together.
In the conditional 0.5 s, zero-wall study, raising current by 64 times reduces light recovery from 40.25% to about 0.7945%.
Purity increases only from 0.07631 to about 0.08194.
Partial input rises from about 0.287 W to 609 W.
The refined high-current case passes the necessary birth-energy test and its declared numerical checks.
That does not prove an attainable discharge.
The fixed-temperature model does not calculate the thermal response to the larger drive.
The torque coefficient is B times the squared-radius difference, divided by two: 0.003276 N m/A.
Torque is about 0.004722 N m. Only about 0.04017 W remains for other electron losses.
The 5 s case also passes its final separate numerical checks, but recovers only about 0.06877% of available light atoms.

The [current-driven study](reviews/graduate-current-drive-20261130/README.md) preserves failed convergence comparisons and physical limits.
Its current changes torque before transport runs. Product is not copied from a lower-current trajectory.
Use delivered light mass and power with purity; do not rank the cases by purity alone.

</details>

### Include electron loss and drag heat

Predict first: does a birth-only energy test remain sufficient when electrons escape through a sheath?
The sheath is a thin electric-potential region near a surface.
Distinguish energy removed from the plasma from energy deposited by electrons at the wall.
Then explain why gas cooling can change isotope recovery at the same current.

<details>
<summary>Check the wall-energy and temperature answer</summary>

The escaping electrons carry energy as well as charge.
For the assumed Maxwellian, repelling sheath, each lost electron removes 2 Te + phi eV from the plasma.
It deposits 2 Te eV at the wall. The potential drop transfers energy to the ion stream.
Do not add the same potential energy twice.
The [published moment derivation](https://descanso.jpl.nasa.gov/SciTechBook/series1/Goebel_AppC_EnergyLoss.pdf) explains the difference.

At 1% ion fraction and Te = 1 eV, the conditional high-current case needs about 1.90 s ion lifetime.
Its earlier birth-only bound was about 0.919 s.
The new bound is about 5.8 s at 5 eV and about 20.5 s at 20 eV.
These values assume a specific end sheath. They are not measured lifetimes.
Lower ion fraction or a justified extra electron-energy source can change the result.

Gas temperature also changes the competition between centrifugal transport and thermal motion.
Returned drag work must enter gas heat and leave the external drag-export account exactly once.
The [wall-energy and thermal study](reviews/graduate-end-loss-20261130/README.md) tests that balance.
Its assumed cooling conductance is not measured.
At 1 W/K, the refined high-current cases reach 661–986 K as the returned drag fraction changes from zero to one.
Their light recovery changes from 0.828% to 0.880%; both spatial and time checks pass.
These values remain conditional on fixed transport coefficients and prescribed charge.
Its uncooled high-current results exceed the transport-fit range and cannot support device predictions.

For an assessment, derive the edge-density ratio required by the energy bound.
Use loss frequency = 2 h cs/L and lifetime = 1/loss frequency.
Explain why a small required h does not prove that axial confinement can produce it.

</details>

### Can the prescribed plasma replace its lost charge?

Predict first: can charge fraction, electron temperature, end loss, and current be chosen independently in a stationary plasma?
Use the [stationary compatibility study](reviews/graduate-stationary-compatibility-20261130/README.md) to test your answer.
Its source uses the [published lithium ionization fit](https://doi.org/10.6028/jres.087.006), with an explicit near-threshold limitation.
Its equations describe an assumed uniform, singly charged reference, not measured Marathon hardware.

<!-- equation:stationary-charge -->

```math
\dot N_i=N_i[n_0 k(T_e)-\lambda],\qquad \lambda=\frac{2h c_s}{L}
```

For a nonzero stationary population, cancel Ni and derive the condition on Te and h.
Then derive the maximum population if all resistive electron power supplies ionization and the stated electron escape energy.
Explain why that population is an optimistic ceiling, rather than the operating charge fraction.

<details>
<summary>Check the stationary compatibility answer</summary>

Particle balance requires n0 k(Te)=lambda.
The [published particle-balance account](https://descanso.jpl.nasa.gov/SciTechBook/series1/Goebel_03_Chap3_plasphys.pdf) explains why production and loss cannot be selected independently.
The restricted energy account gives Ni_max=Q/[e lambda (chi+2 Te+phi)].
Use f=Ni/(N0+Ni), with N0 the neutral population; do not confuse density and population.
The study finds 48 bracketed cases among 180 input combinations in the declared 0.5–20 eV interval.
The other cases have no bracketed answer in that interval, rather than a zero charge prediction.
The largest bracketed ceiling is 0.00069285%, far below the earlier prescribed 1%.
This result is conditional on its source, distribution, feed reservoir, and boundary model.

Now test torque transfer before copying an old product curve.
The retained all-transfer law requires slip=torque/(Ji nu_in).
Its electromagnetic mechanical work includes neutral work plus slip heat; resistive power alone is not terminal electrical power.
Twenty-one algebraic cases demand a slip rim speed at or above light speed and reject that nonrelativistic calculation.
Subluminal cases still need applicable velocity-dependent collisions and ion momentum losses.
The result diagnoses incompatible assumptions; it does not predict extreme power requirements for a real separator.

For an investigation, halve the theoretical ionization rate and solve particle balance again before changing the charge ceiling.
At fixed end ratio, a rate change also changes Te; it is not simply a proportional error bar on delivered product.
Keep rate sensitivity, numerical refinement, and experimental uncertainty separate.
Do not assign probabilities to the assumed sensitivity factors.

For full credit, identify a density observation and an end-flux observation that could reject the assumed balance.
Explain why fitting the same optical profile cannot determine both observations.

</details>

Complete the [independent study assessment](requirements/studies/MARATHON-ASSESSMENT.md) before reading its answer criteria.
Record your prediction and derivation first. Automated checks do not supply independent learner evidence.

<a id="product-and-discharge"></a>
## Connect product to discharge power

Predict first: does a lower ion fraction always reduce separator power?
Keep current and the neutral transport trajectory fixed for this question.
A lower charge inventory needs fewer replacement ions, but each ion must transfer more torque.

Let g=f/(1-f) be the ion-to-neutral number ratio.
For stationary charge, the pair-production rate must equal the ion-loss rate Ni lambda.
The [particle balance reference](https://descanso.jpl.nasa.gov/SciTechBook/series1/Goebel_03_Chap3_plasphys.pdf) derives this type of constraint.
The current calculation retains a ground-state rate model and assumed end loss.
It does not establish the complete lithium discharge.

```math-static
\begin{aligned}
P_e&=A g,\qquad P_s=\frac{B}{g},\\
A&=eN_n\lambda\epsilon,\\
B&=\frac{\mathcal T^2}{N_n m_iR^2\nu_{in}/2}.
\end{aligned}
```

Pe is the declared electron-channel requirement. Ps is ion–neutral slip heat under the constant-collision model.
Q is resistive power. Pn is work delivered to the neutral gas.
If Q supplies the electron channel, count only its remaining deficit as separate external heating.

```math-static
\begin{aligned}
P_{\rm extra}&=\max(0,P_e-Q),\\
P_{\rm unused}&=\max(0,Q-P_e),\\
P_{\rm input}&=P_n+P_s+\max(Q,P_e).
\end{aligned}
```

The unused supply requires an export channel. It cannot disappear from the account.
Electron/sheath export and ionization-energy export together equal Pe in this restricted model.
The neutral calculation separately records product energy, drag export, bath heat, and energy storage.
Do not count neutral drag export again as another input requirement.

For the declared 5 s residence scenario, the new calculation gives:

| Current multiplier | Light purity | Startup inventory recovery | Product, mg/s | Input at f=0.0001 | Input at f=0.01 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 7.756% | 36.523% | 0.0517 | 51.86 W | 5061 W |
| 4 | 9.706% | 10.883% | 0.0123 | 75.64 W | 5067 W |

These are conditional accounts, not measured efficiencies or facility requirements.
The product calculation has no radial wall capture and imposes a 500 K bath.
The collision frequency, conductivity, isotope charge model, and torque transfer remain assumptions.
Large slip can invalidate the collision law even when all accounts conserve energy.
The [executed study](reviews/graduate-study-completion-20261130/README.md) retains every level and the physical limits.

Predict the shape of input power against g before differentiating.
In the electron-dominated branch, the stationary minimum occurs at g=sqrt(B/A).
With the resistive floor, the conditional minimum uses g=max(sqrt(B/A),Q/A).
A mathematical minimum need not lie in a valid physical regime.

<details>
<summary>Check the power-tradeoff answer</summary>

Small g gives large slip heat. Large g gives large charge-replacement power.
At multiplier 1, the conditional minimum is near f=0.0000157.
Its slip is much larger than the 500 K neutral thermal speed.
The calculation therefore identifies a missing collision-law test, not a selected operating point.
Excitation, radiation, ion surface energy, charge transport, and auxiliary power still require evidence.

</details>

<a id="experimental-mass-scaling"></a>
## Test a published isotope relation

The [SRL experimental report](https://www.osti.gov/servlets/purl/345051) shows magnesium enrichment in Figures 25 and 26.
For the same radius and common rotation and temperature, its equilibrium relation gives gamma26=gamma25 squared.
The mass differences from Mg24 are 2 u and 1 u.
This comparison removes their common exponent. It does not predict its absolute value.

The new image extraction gives central enrichment values about 2.17 and 5.11.
The image-expanded interval for gamma25 squared is 2.36–7.65.
It overlaps the corresponding gamma26 interval.
The plotted error definitions, covariance, and exact common radial support remain unresolved.
This is a post-hoc component comparison, not a held-out validation or a lithium product prediction.

Predict first: can this agreement establish delivered purity, recovery, throughput, and power?

<details>
<summary>Check the experimental-comparison answer</summary>

No. Local isotope ratios do not specify collected isotope inventories.
The report records less than 1 mg of collected Mg26 on printed page 38.
Its production-machine power and feed rates on printed page 40 are projections.
Do not join those projections to measured enrichment and call the combination measured performance.
The [comparison record](requirements/studies/S-01-SRL-COMPARISON.md) retains the extraction method and limits.

</details>

Complete the [independent study submission](requirements/studies/MARATHON-SUBMISSION.md) before reading its reviewer criteria.

<a id="separator-control-volume"></a>
## Close the startup energy account

A control volume is the region enclosed by a chosen system boundary.
Choose the neutral gas, drive, and declared charge-maintenance channels together.
Keep energy storage and every boundary transfer in that same account.
Use average powers over the same startup interval.

```math-static
\begin{aligned}
&P_{\rm input}+P_{\rm feed}+P_{\rm bath}\\
&=\dot E_n+P_{\rm outlet}+P_{\rm drag}\\
&\quad+P_{\rm numerical}+P_s+P_e+P_{\rm unused}.
\end{aligned}
```

Bath power is positive into the gas. Negative bath power means that the imposed bath removes heat.
The numerical term records backward-step dissipation. It is not a measured physical loss.
Neutral drag already uses neutral drive work. Do not add it again to external input.
Ion slip and electron boundary exports use separate channels in this reduced account.
The [startup study](reviews/graduate-end-to-end-20261201/README.md) independently checks this equation for all 36 retained rows.
It also checks angular momentum and the earlier product predictions.
The energy identity follows conservation; it does not supply a missing collision or discharge law.

The mean drive voltage uses the electrical drive port only:

```math-static
\begin{aligned}
\overline V_{\rm drive}&=\frac{P_n+P_s+Q}{I},\\
e_{\ell}&=\frac{P_{\rm input}}{\dot m_{\ell}}.
\end{aligned}
```

Independent electron heating is not an inferred electrode voltage.
The second relation gives supplied energy per kilogram of light isotope inside the mixed product stream.
It does not give energy per kilogram of a specified final-purity product.
For 5 s residence and charge fraction 0.0001, the conditional startup results are:

| Current multiplier | Drive current, A | Mean drive voltage, V | Total input, W | Light mass, µg/s | Energy, GJ/kg light |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 0.02252 | 77.76 | 51.86 | 3.475 | 14.92 |
| 4 | 0.09009 | 283.50 | 75.64 | 1.035 | 73.05 |

Increasing current raises purity here, but reduces collected light mass and increases specific energy.
The assumed ion slip is 1.85 and 7.41 times the neutral thermal speed, respectively.
Thus neither row establishes the small-slip collision approximation or a supported operating point.

The old inventory recovery includes the initial vessel contents.
This startup supplies five initial inventories of feed over five residence times.
Its feed-only collected-light ratio is therefore 6/5 times its inventory recovery.
At multiplier 1, these quantities are 43.83% and 36.52%, respectively.
The feed-only ratio still contains light atoms from the initial gas.
Do not call either quantity stationary feed recovery without a stationary or inventory-resolved comparison.

Predict first: if the initial gas inventory increases, can startup recovery change without improved stationary separation?
Calculate both recovery definitions for 0.4 collected light units, 0.2 initial light units, and 0.8 supplied light units.
Then explain why total input divided by drive current does not necessarily give drive voltage.

<details>
<summary>Check the startup-account investigation</summary>

Yes. The initial inventory changes the startup denominator and can contribute to collected product.
Inventory recovery is 0.4/(0.2+0.8)=0.4. The feed-only ratio is 0.4/0.8=0.5.
Neither calculation identifies which atoms came from the feed.
A stationary study must bound storage changes and initial-inventory effects over its reported collection interval.
Independent electron heating belongs to another supply port. Dividing it by drive current assigns it to the wrong port.
A complete account still needs applicable charge transport, electron energy, electrode losses, radiation, excitation, and wall interaction data.
The no-capture boundary does not predict survival against wall deposition.

</details>

### Test whether the necessary charge ranges overlap

A conserved startup account can still require incompatible physical assumptions.
Let g=f/(1-f), Pe=A g, and S=(slip/thermal speed)g.
The retained collision model makes S independent of the selected charge fraction.
For the generous small-slip screen, require slip/thermal speed no greater than one.
If resistive heat alone supplies electrons, require Pe no greater than Q.

```math-static
\begin{aligned}
g&\geq S &&\text{small-slip screen},\\
g&\leq Q/A &&\text{resistive-only supply}.
\end{aligned}
```

At current multiplier 1, these conditions require f at least 0.0001851 and at most 0.0000000002425.
At multiplier 4, they require f at least 0.0007401 and at most 0.000000003880.
The intervals do not overlap at either current.
The restricted resistive-only model therefore fails this necessary compatibility test.
This rejects the declared channel partition and coefficients, not Marathon equipment or every possible discharge mechanism.

Separate electron heating would require at least about 92.77 W or 371.06 W within this screen.
These bounds keep the declared collision frequency, electron temperature, conductivity, and no-recovery energy partition.
They do not establish a discharge, an electrode design, or a selected operating point.
Stronger small-slip requirements would increase the required charge inventory in this model.
Applicable collision data, electron heating, boundaries, and terminal measurements are the next discriminating evidence.

Predict first: does adding neutral mechanical work to electron supply repair these incompatible intervals?
Use the earlier control-volume equation to identify which output would then lose its supply.

<details>
<summary>Check the necessary-regime answer</summary>

No. That work already supplies neutral motion and its losses.
Using it again for electrons counts the same input twice unless another energy transfer is explicitly modeled.
A separate heating mechanism can change the power account, but must satisfy its own particle and energy balances.
An overlap of necessary ranges would still not prove physical sufficiency.

</details>
