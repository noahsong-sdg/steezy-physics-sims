# S-01: Atomic equilibrium fugacity from caloric data

## Question and scope

Can one phase-energy model also supply an internally consistent atomic equilibrium fugacity?
Fugacity is the pressure-like quantity in a species chemical potential.
Only the ideal gas approximation makes fugacity equal atomic partial pressure.
This study excludes molecular vapor, ionization, liquid pressure corrections, and substrate-bound lithium.
It supplies an offline candidate, not a replacement for admitted app inputs.
The original caloric failure and independent pressure disagreement remain open.

## Derivation and execution path

The current phase-energy account uses liquid Shomate enthalpy and an ideal atomic gas reference.
The count model uses a separate Antoine pressure fit.
The two descriptions have different inferred latent heats.
Preserve both existing paths and outputs while constructing a separate comparison law.

Use the liquid Shomate entropy from the same coefficient interval as enthalpy:

`Sl = A ln(t) + B t + C t²/2 + D t³/3 − E/(2t²) + G`, where `t = T/1000`.

Use gas reference entropy 138.782 J/mol/K at 298.15 K and 1 bar, from the WebBook CODATA entry.
Use `Sg = Sg,ref + (5R/2) ln(T/298.15)` and the existing ideal atomic gas enthalpy.
Define `L = Hg − Hl`, `ΔG = L − T(Sg − Sl)`, and `ln(f/Pa) = ln(100000) − ΔG/(RT)`.
Within each coefficient interval, this implies `RT² d ln(f)/dT = L`.

Retain both fitted liquid intervals and any junction jump.
Do not smooth the junction or fit an entropy offset to match a pressure source.
Restrict this candidate to the overlap of existing liquid and gas caloric domains: 453.69–1600 K.

## Checks declared before the run

- Check entropy derivatives against Cp/T within 1e-8 relative error, away from the junction.
- Check the fugacity derivative identity within 1e-8 relative error at 500, 574, 600, 800, 1000, and 1500 K.
- Check an independent Python formula within 1e-12 relative error for fugacity and latent heat.
- Record the jump between the source fits at 700 K without an acceptance limit or smoothing.
- Reject invalid temperatures and nonfinite inputs.
- Check the old caloric CSV and wall-film CSV for exact identity after shared-property extension.
- Reject missing, duplicate, stale-schema, and nonfinite persisted candidate rows.

Compare with JANAF latent heats and atomic fugacities at the six selected integer temperatures.
These are diagnostic source comparisons, with no newly fitted acceptance threshold.
The gas entropy reference differs slightly from the JANAF displayed reference; retain that difference.
Physical acceptance requires applicable pressure/speciation evidence and an uncertainty budget.

## Source identities

- https://webbook.nist.gov/cgi/cbook.cgi?ID=C7439932&Mask=FFFF
- https://janaf.nist.gov/tables/Li-005.txt
- https://janaf.nist.gov/tables/Li-003.txt

The gas Shomate fit starts above this study range. Do not extrapolate it downward.

## Junction source comparison

Add an exact 700 K output row to complete all six selected integer-temperature source comparisons.
Use a five-point forward derivative on the high-temperature branch at this junction.
Use the same 1e-8 derivative limit. Do not differentiate across the jump.
Retain the initial six-point output and evidence separately from this seven-point campaign.
