# FNG importance domain: correction and detector checks

**Date:** 29 November 2026, Pacific time.
**Result:** Corrected importance integration passes its declared pilot screen. Deep-detector precision still fails.
**Qualification:** No benchmark closure, device validation, or app integration.

## Verified error and correction

The retained fast-importance model samples integration rays inside a cube from -1 to 1 cm on every axis.
Its physical vacuum boundaries instead enclose these coordinates:

| Axis | Lower plane, cm | Upper plane, cm |
| --- | ---: | ---: |
| x | -63.5 | 63.5 |
| y | -14.1 | 151.56 |
| z | -59.5 | 67.5 |

The installed `Model.convert_to_random_ray` replaces infinite reported geometry limits with -1 and 1.
The complex cell union reports unbounded limits despite its physical vacuum planes.
The resulting integration source does not cover the three-dimensional domain.
The retained model also lacks source-region decomposition matching its weight-window mesh.

In simple terms, the numerical integration sampled ray starts in a small central cube instead of across the apparatus.
Its importance map also used a different spatial representation from the source calculation.
The [OpenMC guide](https://docs.openmc.org/en/stable/usersguide/random_ray.html#ray-source) requires full-domain ray sampling.
The same guide specifies matching source-region and weight-window meshes.

The correction derives the domain from its six vacuum planes.
It assigns that box to the ray source and to the shared mesh.
Inactive and active ray distances become one and five domain diagonals: 244.338363 and 1221.691815 cm.
The helper rejects incomplete or nonrectangular boundary definitions instead of guessing a replacement domain.
Both importance-generation paths use it.
This local correction avoids changing the physical benchmark or the OpenMC geometry converter.

The importance model retains its isotropic multigroup source surrogate.
Its geometry, materials, and neutron-source XML remain unchanged; the audit checks them directly.
The continuous-energy calculations retain the official directional source and reaction-rate tallies.
An inaccurate importance map does not itself demonstrate bias in a correctly weighted continuous-energy estimator.
Its effect on sampling efficiency must be measured separately.

## Declared pilot and results

The [protocol](../../requirements/studies/S-02-TARGET.md#corrected-fng-importance-domain-pilot) precedes the new calculations.
The pilot uses the retained multigroup library, 5,000 rays per batch, 20 batches, 10 inactive batches, and seed 2601.
Mesh dimensions remain 10/27/10; bounds and source-region decomposition change to cover the physical domain.
The target remains integrated 1–20 MeV deep-detector flux, not an IRDFF reaction response.

| Quantity | Corrected pilot |
| --- | ---: |
| Forward source-region miss rate | 0.1879% |
| Adjoint source-region miss rate | 0.2079% |
| Declared miss-rate limit, each solve | 1% |
| Source regions | 13,970 |
| Positive weight-window bins | 13,500 / 189,000 |
| Forward solve time | 11.668 s |
| Adjoint solve time | 11.031 s |
| Maximum resident set | 371,589,120 bytes |

The old fast pilot has 1,290 positive bins and 506 source regions.
These counts describe coverage; they do not establish detector precision or a convergence order.
Different ray budgets prevent attributing the entire change in sampling efficiency to one corrected setting.
The corrected pilot exits successfully and passes both declared miss-rate screens.

The [domain audit](../../../output/graduate-steel-domain-20261129-r3/domain-audit.json) verifies input hashes, native binary identity, unchanged model inputs, and source snapshots.
The native OpenMC commit is `a533fcd7f39f9f20bd769a37723c20c009bde079`.
The project correction is commit `14a8296`; the continuous-energy follow-up was declared in `a291946`.

## Continuous-energy checks

Both independent seeds retain 100,000 histories, 12 history splits, maximum split 2, and maximum lower-bound ratio 10.
The [summary](../../../output/graduate-steel-domain-20261129-r3/ce-summary.json) retains every declared detector response.
The [audit](../../../output/graduate-steel-domain-20261129-r3/ce-audit.json) verifies hashes, statepoint seeds, history counts, and precision decisions.

| Seed | Positive deep responses | Zero responses across all locations | Native elapsed time, s | Maximum resident set, bytes |
| --- | ---: | ---: | ---: | ---: |
| 2701 | 7 / 19 | 17 | 4.8589 | 332,824,576 |
| 2801 | 10 / 19 | 12 | 5.3807 | 335,822,848 |

No detector pair passes the unchanged 10% per-run standard-error and independent-seed screen.
The smallest positive deep-response relative standard error is approximately 48%; several estimates have 100% error.
Zero-score responses remain unresolved, not zero physical responses.
The older fast runs have many zero scores, but different seeds prevent a controlled efficiency comparison from these counts alone.

## Runtime failures retained

The first launch could not find `openmc`; it did not start transport.
The second launch completed both solves but failed during MPI shutdown on a local network interface.
Neither launch enters the admitted pilot result.
The third launch uses the configured binary path and `FI_PROVIDER=tcp`, then exits successfully.
One continuous-energy launch also omitted the cross-section environment variable and stopped during initialization.
Its log remains beside the successful retry; it contributes no transport histories.

All logs and failed directories remain intact.
Use the configured environment for a fresh importance run:

```sh
env PATH="/Users/noahs/Developer/SALAMANDER/cardinal/install/bin:$PATH" \
 FI_PROVIDER=tcp OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 \
 /Users/noahs/Developer/salamander-env/envs/moose/bin/python \
 scientific/reactor-engineering/steel_fast_importance.py \
 output/physics-validation-continuation/fng-cadis-pilot-v5 output/fresh-steel-domain \
 --rays 5000 --batches 20 --inactive 10 --seed 2601
```

For continuous-energy execution, also set `OPENMC_CROSS_SECTIONS` to the library path recorded in the official model manifest.
Use fresh output paths. Preserve logs and native exit codes.

## Remaining work

The root input errors are corrected; the detector-precision requirement remains open.
The present native split counter increases by two at each binary weight-window split.
A limit of 12 therefore permits six such events along a lineage before the counter stops further window splitting.
This is not a global particle-bank or memory bound.
A bounded split-control study should assess the cost and precision tradeoff before increasing histories substantially.
Response-specific importance, energy resolution, and benchmark discrepancy remain separate open questions.
No physical gate or app qualification flag changes in this step.

## Checks

- Six importance-domain tests pass, including old saved settings, shared-mesh roundtrip, and unchanged physical source.
- The existing multigroup-import regression passes.
- Full engineering suite: 75 tests pass.
- App and infrastructure typechecks, build, site check, and `git diff --check` pass.

```sh
env OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 /Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scientific/reactor-engineering -p 'test_*.py'
npm run typecheck
npm run typecheck:infrastructure
npm run build
npm run check:site
git diff --check
```

No interface change occurred. No fresh browser or learner-assessment result is claimed.
