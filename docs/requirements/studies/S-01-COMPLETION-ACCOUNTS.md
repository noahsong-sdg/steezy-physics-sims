# Separator and target decision accounts

Date: 30 November 2026. Status: prospective protocol; physical acceptance remains open.

## Separator question

What external power must support the existing product calculation when charge loss and ion slip enter the same account?
Use the existing conservative neutral solver without changing its source files.
Use current multipliers 1 and 4, residence times 0.5 and 5 s, and charge fractions 1e-6, 1e-4, and 0.01.
Use 32/64/128 radial cells and 2048/4096/8192 steps, respectively.
These are joint comparisons, not isolated spatial or time error estimates.
Keep the no-capture radial boundary, 500 K bath, diffusivity 0.02 m²/s, and drag rate 2/s.
Do not describe this no-capture product as a wall-survival prediction.

Reuse the retained stationary ground-state ionization root for mass 7 u, edge ratio 1, and rate factor 1.
Verify its source identities before use. The root does not depend on current in this restricted particle equation.
Use the prescribed conductivity 1 S/m and ion–neutral collision frequency 10000/s.
Neither coefficient follows from an admitted electron distribution or collision set.

Let Ni=f Nn/(1-f), lambda=2 cs/L, and epsilon=chi+2 Te+phi.
Then Pe=e Ni lambda epsilon and Q=I² Re.
The external electron deficit is max(0,Pe-Q); the unused electron supply is max(0,Q-Pe).
Keep both terms. Do not add Pe and Q as independent sinks without subtracting their overlap.
For uniform ion inventory, Gamma=Ni m R² nu/2 and Ps=torque²/Gamma.
Record terminal input Pn+Ps+Q+external deficit.
Its sinks are Pn+Ps+Pe+unused supply.
Split Pe into ionization-energy export and electron/sheath export without counting either twice.
The ground-state model omits excitation, ion energy at surfaces, radiation, and auxiliary loads.
The resulting input is a conditional account, not facility power or a complete discharge solution.

Require species, angular-momentum, neutral-energy, particle, and port residuals below 1e-9.
Require final purity and recovery changes below 0.001 absolute and throughput changes below 1%.
Preserve failed comparisons. Record slip speed divided by thermal speed and light speed.
Do not admit large-slip constant-collision results as physical operating points.

## Target question

Does a lower film heat capacity change the retained backing comparison?
Use fixed source histories, column, thickness, conductivity, and baseline contact.
Use film capacities 50000 and 100000 J/(m³ K) as sensitivity hypotheses.
These bracket a LiH-based order-of-magnitude comparison at the retained formula density, not measured LiT properties.
Do not substitute LiH for LiT in nuclear transport or stopping.
Use radial/coolant/time levels (32,16,0.003125), (64,32,0.0015625), and (128,64,0.00078125).
Keep depth cells unchanged. Require decreasing peak-history differences with the final difference below 0.05 K.
Require the existing 1e-5 energy criterion. Preserve all levels and failed results.
Recalculate the passive prompt bound with each changed heat capacity.
Do not transfer an earlier bound through a changed heat capacity.
Do not infer boiling, fatigue, tritium retention, or delayed activation from this calculation.

## Validation and assessment

Review a distinct published vacuum-arc experiment before choosing any numerical comparison.
Record missing inputs, observable definitions, and prior use before claiming a held-out test.
A theory paper, a different separation mechanism, or an abstract alone cannot validate the complete separator.
Archive the reviewed public source and its identity where available.

Add a reproducible unseen calculation and a submission template to the existing tutorials.
Keep initial predictions separate from calculated answers and later revisions.
An automated answer check cannot establish learner mastery or replace independent human review.
Keep actual learner submission and named review open until they occur.
