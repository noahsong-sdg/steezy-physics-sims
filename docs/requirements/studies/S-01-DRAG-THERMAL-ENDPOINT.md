# S-01: High-current temperature endpoint follow-up

The first thermal campaign stops at the high-current, zero-return, 1 W/K case with 64 cells.
The legacy thermal campaign remains byte-identical.
The temperature root requires a 1e-14 relative residual while its nested rotation root uses 1e-12.
At large rotational energy, the nested error can exceed the temperature residual target.
The observed failure is an endpoint solve failure, not an observed energy-balance failure.

Retain the failed run and executed sources.
Keep the legacy temperature root setting at 1e-14.
Set the current-study caller temperature-root setting to 1e-12.
Keep all physical inputs, nine cases, and five resolutions unchanged.
Keep the declared 1e-10 conservation limits and 1% observable refinement criteria unchanged.
Record this numerical setting in the source and receipt.
Passing the solve does not establish that the observable or energy criteria pass.
