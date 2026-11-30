# Separator research protocol

Status: active investigation. Graduate acceptance, novelty, and independent review remain open.

## Question and competing explanations

Under what physically consistent conditions can the separator deliver useful isotope recovery and throughput?
Which loss or drive mechanism sets that limit?
Do not define “useful” after a run. Until a product specification exists, report the purity–recovery–throughput–power tradeoff without a commercial pass threshold.

First test: does omitted motional voltage explain the retained ionization-power deficit?

- H1: terminal power was mistaken for resistive power. Adding motional power could supply the missing charge production.
- H2: motional power already supplies neutral rotation and ion slip. Counting it again as an electron source violates the energy balance.
- H3: a separate discharge source or energy recovery could change the result. The retained model does not determine either term.

## Derivation and limits

Use Eprime = E + u cross B. The vector identity gives
J dot E = J dot Eprime + u dot (J cross B).
This is a change of energy account, not a new energy source.
See the [University of Texas plasma fluid equations](https://farside.ph.utexas.edu/teaching/plasma/Plasma/node56.html).
Their MHD closure is not a lithium weak-ionization validation.

For the retained scalar resistance model, define Q = I squared R.
The neutral drive account gives Pn = torque times neutral rotation.
The prescribed drag law gives Ps = torque times ion–neutral slip = torque squared / Gamma.
If the same electromagnetic drive supplies both terms, a candidate port completion is
Pport = Pn + Ps + Q.
This is a conditional completion of the reduced model, not a measured terminal power or a resolved generalized Ohm law.
Its non-mechanical residual is exactly Q.
Do not add the ion birth demand to this supply and then claim energy closure.

## Declared test

Use all 4,860 retained charge-demand rows without refitting.
At each row compute Pport and subtract Pn and Ps independently.
Require residual agreement with Q within 1e-12 times the largest power, with an absolute 1e-14 W floor.
Also test an intentionally generous bound Q + Ps: allow all slip heat to return to electrons.
This bound assumes no other energy source and no recovery of neutral mechanical energy.
It does not claim that slip heats electrons in the real discharge.
Negative integrated births remain incompatible with the production-only trajectory.
An energy bound that passes is necessary only; it cannot admit an operating point.
Do not use the terminal-versus-birth comparison as an electron acceptance test.

Separate finest rows (128 cells, 2,048 steps) from convergence controls.
This algebraic replay introduces no spatial solver. It inherits the retained trajectory limits.
Hash inputs and executed sources. Test stale schema, duplicates, missing rows, and nonfinite values.

## Next discriminating work

1. Keep the public experimental disagreement. Select a distinct experiment with known current and voltage ports, contact geometry, gas state, charge diagnostics, and product observations. Do not label reused development data a holdout.
2. Solve current-driven and voltage-driven neutral trajectories when drive changes. Do not change current while retaining product from a different torque.
3. Admit electron energy and particle sources, electrode falls, wall charge loss, and energy export. Test charge, species, angular momentum, and total energy together.
4. Use joint input ranges first. Use probability intervals only with justified distributions. Test whether a decision changes across the admitted range.
5. Compare proposed conclusions with primary literature before claiming novelty. A bounded exclusion can be useful; novelty is currently unassessed.
6. Have a second person reproduce the result from committed inputs and defend the model assumptions. Record the reviewer and actual assessment evidence. Neither has occurred.

Do not escalate solver detail unless it changes a study conclusion or a declared error budget.
