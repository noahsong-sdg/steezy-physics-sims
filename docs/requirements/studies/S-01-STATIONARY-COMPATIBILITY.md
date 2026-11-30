# Stationary charge and electron-energy compatibility

**Declared:** 30 November 2026, before execution.\
**Decision:** Test whether the prescribed separator charge inputs can coexist in a restricted stationary model.

Use the existing synthetic cylinder: R=0.12 m, L=0.8 m, neutral density n0=10/(kB 500) per cubic metre.
Keep this neutral density fixed. A feed reservoir must replace ionized neutrals; its thermal and surface costs are not solved.
Use the existing radial current normalization and conductivity as an explicit assumption.
Use only ground-state 2s electron-impact ionization from the Younger fit and an assumed Maxwellian electron distribution.
Do not import restricted collision tables or infer physical qualification from this calculation.

For a nonzero quasineutral, singly charged population, the volume source is ne n0 k(Te).
Two cold-ion Bohm end losses have frequency lambda=2 h cs/L.
Assume no recombination, excited states, charge injection, reflection, or side losses in this restricted model.
Stationary particle balance then requires n0 k(Te)=lambda.
The declared edge/core ratio h lies between zero and one; this restricts this depleted-edge model only.
Solve this equality on Te=0.5–20 eV by bisection.
If the endpoints do not bracket a root, report no bracketed solution in this interval.
Do not extrapolate, assign a zero solution, or claim that no other physical discharge exists.
Do not claim uniqueness outside this interval or a stability result.

Use the retained floating, absorbing, non-emitting sheath drop phi=Te ln(mi/(2 pi me))/2.
Use the charge/electron energy cost epsilon=5.391719+2 Te+phi eV per lost pair.
Set the reference resistive supply Q=I² ln(1/0.3)/(2 pi L sigma).
With every supplied electron joule assigned to these channels, Ni_max=Q/(e lambda epsilon).
Report f_max=Ni_max/(n0 V+Ni_max).
This is an optimistic energy ceiling under the declared reaction and boundary model, not a predicted operating ion fraction.
Extra electron losses lower the ceiling at fixed Te and particle account.
Recombination, a different distribution, charge sources, or changed boundaries require new balances and can change the result.
Cold-ion entrance kinetic energy is separate; do not silently add it to this electron-channel budget.

Use h=0.001,0.01,0.1,0.3,1; isotope mass endpoints 6 and 7 u;
current multipliers 1 and 64; sigma=0.5,1,2 S/m; and ionization-rate factors 0.5,1,2.
The rate factors define assumed source sensitivity, not measured uncertainty bounds or a complete theory envelope.
Do not transfer a neutral product trajectory to the changed charge ceiling: ion-neutral torque transfer would also change.

Use Simpson intervals/cutoff pairs (512,2000 eV), (1024,1000 eV), (1024,2000 eV).
Require number and energy residuals below 1e-9, separate finest interval/cutoff changes below 0.1%, and an independent adaptive-rate/root comparison below 0.1%.
A missing branch must remain missing at all three levels.
Verify analytic source and power-scaling controls, invalid-domain checks, stale schema, missing/duplicate rows, and changed source identities.
Preserve complete raw rows, source/output hashes, commands, and failures.
Keep physical admission and app calculation integration closed.

The derivation follows the particle source/loss account in [Goebel and Katz, Chapter 3, Eq. 3.6-43](https://descanso.jpl.nasa.gov/SciTechBook/series1/Goebel_03_Chap3_plasphys.pdf).
Use the source-specific fit and its near-threshold caveat from [Younger (1982)](https://doi.org/10.6028/jres.087.006).
The existing [ionization overlap review](../../reviews/graduate-ionization-overlap-20261130/README.md) records disagreement with another theory.
This study does not resolve that disagreement, complete the collision set, validate a Maxwellian, or determine conductivity.
