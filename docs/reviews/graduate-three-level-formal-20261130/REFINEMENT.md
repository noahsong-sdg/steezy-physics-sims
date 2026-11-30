# Formal-transfer quadrature follow-up

Declared before implementation and calculation, 30 November 2026.

The initial 144-call comparison passes 119 calls. At 32/128, two intensity
comparisons fail, with maximum source-normalized error 1.51240e-6.
Order dependence warrants a separate refinement test, not a threshold change.

For all 48 lines, run 64/256, 32/256, and 64/128. Compare each call against
the same retained eight-cell analytic reference, with source-normalized maximum
intensity error and each relative boundary error <=1e-6. Compare the lower
angular and frequency settings separately with 64/256 using those same limits.
Keep all physical inputs and the independent 128-point analytic reference fixed.
If disagreement remains, retain it for further diagnosis.

Extend only the diagnostic probe's allowed orders through 64 angles and 256
frequencies. Do not change the native sweep, two-level solver or its limits.
Preserve exact initial probe and runner sources with the failed campaign.
Require the old 144 outputs to remain byte-identical under the extended probe.
Retain all new inputs, outputs, source identities, and a verified manifest.
Success qualifies fixed-population transfer only. Coupled native populations,
spatial resolution, physical validation, and app admission remain open.
