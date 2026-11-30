# Newton–GMRES replay protocol

Declared before implementation on 30 November 2026.

Build a separate executable with `--cfg newton_gmres`. Keep the existing default and analytic dense builds. Use the verified complete residual directional product for each linear solve. Use restart size 32, at most 256 linear iterations, and relative residual tolerance 1e-10. Do not add preconditioning or a dense fallback in this first test.

Keep the population domain, maximum sixty Newton iterations, nonlinear residual limit 1e-12, and strict residual-decrease line search unchanged. Keep the exported energy and population checks unchanged.

Replay all 244 retained inputs independently: 108 original continuation calls, 64 original spatial calls, 36 fine calls, and 36 finer calls. Use identical input bytes. Compare with each retained output. Require population difference at most 1e-6 and relative escaped-power difference at most 1e-5. Each result must also pass the existing balance, normalization, domain, and energy checks. Retain failed calls and continue other independent inputs.

Verify baseline manifests before execution. Record candidate source, executable, helper, and baseline identities. Retain every input, output, timing record, and a final raw manifest. Report partial success without weakening limits. Do not infer spatial or physical qualification from replay agreement. A separate paired benchmark is required before selecting this solver for larger-grid work.

## Implementation and active replay

The separate candidate build passes all 76 combined tests. The unchanged default build passes all 23 tests. Type checks, build, and site checks pass. The existing large-chunk warning remains. The candidate reports unused dense-solver and diagnostic-field warnings.

The [start record](gmres-start.json) identifies the frozen candidate and replay inputs. The 244-input campaign is active. It has retained linear-convergence failures; no complete replay acceptance is claimed. A [separate restart diagnostic](GMRES-RESTART-DIAGNOSTIC.md) passes two selected failed inputs. The diagnostic does not change the running campaign.
