# Interactive controller checks

Date: 2026-11-27

This file retains the historical primary-only controller check. The later live radiation connection,
current code hashes and verification workflow are in [LIVE-RADIATION.md](LIVE-RADIATION.md).

The frozen-source controller check now passes the 1 mK temperature criterion for both backing cases. This qualification uses 8 film cells, 64 graded backing cells, and relative and absolute tolerances of 1e-8. It does not qualify the interactive defaults or arbitrary material coefficients.

The app now shows the verified native cases under Target → References → SALAMANDER beam-target reference. Those recorded curves use combined charged-particle and resolved nuclear heating. They do not follow current controls or add returning nuclear heating to the live controller.

## Results

| Check | Copper | Stainless steel 316 |
| --- | ---: | ---: |
| Controller versus combined-heating MOOSE reference | 0.371288 mK | 0.371774 mK |
| Comparison plus reference discretization and source sensitivity | 0.449706 mK | 0.450246 mK |
| Nuclear source sensitivity bound | 0.493085 µK | 0.547028 µK |
| Resolved nuclear deposition | 183.456 µW | 211.398 µW |

The time refinement from relative tolerance 1e-7 to 1e-8 changed the maximum/back-face curves by 0.713259 mK. Backing refinement from 16 to 32 cells changed them by 0.972300 mK. Refinement from 32 to 64 cells changed them by 0.244011 mK. The finest comparison budget adds the MOOSE time error, MOOSE space error, and conditional nuclear source sensitivity to the direct controller difference.

The comparison uses the union of all accepted controller half steps and native reference output times. It covers startup and shutdown, rather than only the displayed samples. The 64-cell controller accepted 49,135 steps. Its maximum raw packing residual was zero. The packing guard remained 64 machine epsilons times the film-cell count.

The source, column density, geometry, and thermal assumptions match the earlier transport study. Both materials still use the same example thermal coefficients. These results do not establish measured copper, steel, or LiT performance. The film secondary-heating map remains unresolved. Its bounded temperature effect remains in the source sensitivity budget.

## Root causes and fixes

**Backing mesh.** Uniform backing cells missed the early heat flow near the 1 µm film. In simple terms, the first backing cell was too thick. Quadratic cell edges now resolve that region. The interface heat split and displayed field boundaries use the same geometry. This retains the existing conservative solver. It avoids a second thermal implementation. Old uniform-cell results fail the surface geometry check.

**Temperature error scale.** The earlier estimate normalized temperature error with absolute Kelvin values. Thus, a 293 K offset increased the permitted error. The solver now measures relative error against temperature change from the initial state. Absolute temperature tolerance has units of kelvin. This removes dependence on the temperature origin. A regression test shifts both temperatures by 500 K. At unchanged default settings, the earlier diagnostic error fell from 155 mK to 33 mK. Those defaults remain outside this qualification.

**Isotope roundoff.** Small fusion losses were repeatedly subtracted from a population near one. The vacancy population retained the small increments, while the large tritium population lost rounding bits. This caused raw site packing to drift. The same arithmetic issue can affect sources and losses in mixed transport cases.

The isotope solve now subtracts a constant reference before factorization. Constant references have zero diffusion. One residual-correction solve recovers arithmetic lost during assembly and solution. TwoSum retains each reconstructed population's rounding remainder for the next step. In simple terms, the solver retains small changes instead of discarding them at each step. It does not clamp, normalize, or project populations. It keeps the same backward Euler equations and positive Schur factorization. This correction addresses the arithmetic cause without increasing the packing threshold or adding a higher-precision dependency.

Tests cover 100,000 small transfers, sub-epsilon losses, independent two-cell diffusion modes, and repeated source/loss geometric series. Mixed tests cover reaction, replacement, release, renewal, and weak-to-stiff diffusion. The previously failing fixed-step controller case now completes 10,000 steps with conserved sites and isotope ledgers.

**Runtime and accuracy.** The first corrected run reached the 50,000-attempt budget. A new optional runtime budget permits explicit benchmark runs up to one million attempts. Old configurations retain the 50,000 limit. Invalid budgets fail validation. This changes a resource limit, not a physical tolerance. The benchmark requests 200,000 attempts.

The earlier absolute tolerance of 1e-12 requested picokelvin startup accuracy. That run completed after the isotope repair, but still failed the 1 mK criterion at relative tolerance 1e-7. Tightening the absolute tolerance alone did not fix the later thermal error. The accepted profile uses relative and absolute tolerances of 1e-8. Backing meshes up to 64 cells and relative tolerance 1e-8 are now admitted for these refinement checks.

**Reference publication.** The exporter checks controller convergence and exact reproduction of the physical source before writing the app dataset. Original source hashes and native evidence remain unchanged. Separate hashes identify the current controller. The panel shows both materials, combined-heating curves, sampling error, source sensitivity, and the source conditions. A recorded panel is appropriate because the native calculations qualify one frozen source. They do not supply a general evolving radiation-heating law.

## Verification

The 56 targeted isotope, controller, conduction, surface, identity, and worker tests passed. The 24 UI and Marathon integration tests passed. The five Python tests passed. Both desktop and phone browser checks passed. These checks include chart visibility, keyboard inspection, both backing cases, and the published dataset. Typecheck, build, and diff checks passed. The build retained its existing large-chunk warning. Browser results are recorded in `reference-browser.log` in the evidence directory.

The 16-cell case and the relative-tolerance-1e-7 cases remain failed accuracy controls. The study commands retain their nonzero status for those failed cases. `verify_controller.py` separately checks refinement and the finest accepted profile. It returned zero. No native Monte Carlo histories were rerun: the physical source snapshot and unchanged standalone conduction code matched the original evidence.

Evidence directory: `/Users/noahs/Developer/fusion-framework-benchmark/film-thermal`.

```sh
./node_modules/.bin/tsx scripts/salamander/check-controller.ts /Users/noahs/Developer/fusion-framework-benchmark/film-thermal 16,32,64 1e-8 1e-8
./node_modules/.bin/tsx scripts/salamander/check-controller.ts /Users/noahs/Developer/fusion-framework-benchmark/film-thermal 32 1e-7 1e-8
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scripts/salamander/verify_controller.py
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scripts/salamander/export-reference.py
./node_modules/.bin/tsx --test tests/target-isotopes.test.ts tests/coupled-target.test.ts tests/target-conduction.test.ts tests/coupled-target-adversarial-v35.test.ts tests/coupled-identity-v43.test.ts tests/surface-state.test.ts tests/worker.test.ts
./node_modules/.bin/tsx --test tests/beam-target-reference-ui.test.ts tests/marathon-integration-v35.test.ts tests/reference-controls-v43.test.ts tests/marathon35-ui.test.ts
/Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scripts/salamander -v
npm run typecheck
npm run build
npm run test:browser -- e2e/salamander-reference.spec.ts
git diff --check
```

## Remaining live-model work

The verified fixed-source live connection now exists for both materials; see [LIVE-RADIATION.md](LIVE-RADIATION.md).
It rejects unsupported beam energies, columns, geometries and coefficient changes, and distinguishes primary and thermal ledgers.
General evolving-source transport, activation and a complete radiation escape/reaction-Q balance remain open.
