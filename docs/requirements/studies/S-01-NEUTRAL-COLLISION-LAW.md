# S-01: Conditional neutral collision-law calibration

## Question

Does the available lithium viscosity fit uniquely determine a neutral collision operator?
Use the Bouledroua 2006 monatomic fit, mu(T) = 3.14e-8 T^0.863 Pa s, from 100 to 3000 K.
Keep mass 7 u as the existing scenario convention. This is not an isotope-specific experimental calibration.
Use the variable soft sphere (VSS) family described by SPARTA.
Define alpha as its angular parameter. Alpha = 1 gives isotropic variable hard sphere scattering.
Do not select alpha from viscosity alone.

## Derivation

Let omega = 0.863, a = 0.5 - omega, and E = m g²/4 for equal masses and relative speed g.
Write the total collision cross section as sigma(E) = C_alpha (E/kTref)^a, with Tref = 500 K.
The VSS angle follows cos(chi) = 2 u^(1/alpha) - 1 for uniform u in [0,1].
Its angular moments are A1 = mean(1-cos(chi)) = 2/(alpha+1) and A2 = mean(sin²(chi)) = 4 alpha/[(alpha+1)(alpha+2)].
Thus the viscosity cross section is A2 sigma(E), while the momentum-transfer cross section is A1 sigma(E).
These are different angular weights.

Bouledroua Eq. 3 gives mu = (5/4) sqrt(m pi kT)/I(T).
Equation 5 gives I(T) = integral y³ sigma_V(kTy) exp(-y) dy.
Therefore C_alpha = (5/4) sqrt(m pi kTref)/[mu(Tref) A2 Gamma(4+a)].
Every alpha can reproduce the same viscosity after this normalization.
The momentum-transfer rate then depends on A1/A2 and is not fixed by that match.
This is a model-family ambiguity, not a measured uncertainty distribution.

## Declared checks

Use alpha = 1, 1.5, 2 and temperatures 100, 500, 1000, 3000 K.
The Rust campaign reports 12 rows, with its 500 K isotropic normalization fixed before the run.
Independently reconstruct viscosity using SciPy energy quadrature and angular quadrature, each with 1e-12 integration tolerances.
Require relative viscosity error below 1e-8 and angular moment error below 1e-8.
Require momentum-transfer cross-section ratios 1, 7/9, and 2/3 relative to alpha = 1, within 1e-8.
Reject nonfinite/nonpositive temperature, relative speed, or alpha. Restrict temperature to the source fit interval.
Test the isotropic angle law and speed-rate power 2-2 omega.
Keep this candidate offline. It does not establish a measured differential cross section, diffusion coefficient, or device prediction.

## Sources

- Bouledroua, 2006, equations 3–6 and abstract: https://www.jspf.or.jp/JPFRS/PDF/Vol7/jpfr2006_07-217.pdf
- SPARTA collision-model definitions: https://sparta.github.io/doc/collide.html
- SPARTA collision rate implementation: https://raw.githubusercontent.com/sparta/sparta/master/src/collide_vss.cpp

The first source supplies transport moments, not a tabulated differential scattering law for this scenario.
The SPARTA sources establish model definitions, not lithium-specific parameters.
