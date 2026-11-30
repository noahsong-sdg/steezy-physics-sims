# Finite-force velocity control

Date: 2026-11-30. Status: numerical control passes; physical electrical closure remains open.

## Gap and method

The current first-harmonic electrical approximation fails its applicability screen in all 36 retained cases.
A finite-force distribution method needs separate positivity, transport, and energy checks.
The [prospective protocol](../../requirements/studies/S-01-FINITE-FORCE-CONTROL.md) was committed before implementation and acceptance runs.

The separate Rust solver advances a stationary one-dimensional velocity equation with a fixed Gaussian relaxation bath.
The equation is alpha df/dv + f = M(v), where alpha is acceleration divided by collision frequency and thermal speed.
It uses positive upwind finite volumes and a direct recurrence.
It retains finite forcing without truncating the distribution to its first perturbation.
The equation remains linear in the distribution.
The model bath removes momentum and energy; those quantities are not conserved within the electron population alone.
No lithium cross section, magnetic field, reaction, wall, or electrical boundary-value model enters this control.

The [original relaxation-model abstract](https://journals.aps.org/pr/abstract/10.1103/PhysRev.94.511) provides historical context.
That source describes a conserving construction; our fixed-bath verification equation is explicitly different.
The full source paper was not acquired, and its numerical examples are not reproduced here.

## Independent solution and energy accounting

Characteristics give f(v) = integral exp(-t) M(v-alpha t) dt over nonnegative t.
Independent Gaussian and exponential moments give density=1, mean=alpha, and second moment=1+2 alpha².
Thus applied work and bath energy loss both equal alpha² in the exact unbounded model.
The reference profile uses a stable logarithmic Gaussian cumulative distribution.
Twenty additional characteristic-integral comparisons agree with that closed form within 6.38378239e-15.
The [analytic profile check](analytic-profile-check.json) retains each result.
This supplements the independent moment and profile comparisons in the declared campaign.

Upwind discretization adds numerical diffusion.
Let h be the velocity spacing, F the outgoing number flux, and vN the final cell center.
The finite-domain discrete identities are:

- source density - density = F.
- mean - source mean = alpha density - F(vN+h).
- second moment - source second moment = 2 alpha mean + alpha h density - F(vN+h)².

The code tests these identities, including a deliberately truncated domain with substantial outgoing flux.
It reports the physical energy mismatch separately from the discrete ledger.
It does not subtract numerical diffusion to manufacture physical agreement.

## Complete campaign

The [summary](summary.json) retains all sixteen calls across four forces and four grids.
All sixteen calls pass positivity and discrete ledger checks.
All four 262144-cell cases pass the declared density, drift, second-moment, energy, and sampled-profile limits.
At alpha=0.1, grids 32768, 65536, and 131072 fail the physical energy-mismatch limit.
These coarse failures remain retained; the finest grid resolves that limit.

| alpha | Finest relative physical energy mismatch | Maximum sampled profile absolute error |
| --- | --- | --- |
| 0.1 | 0.000534057613 | 0.00000206960522 |
| 1 | 0.000122070312 | 0.0000158212215 |
| 5 | 0.0000854492189 | 0.0000218959941 |
| 10 | 0.0000808715821 | 0.0000255088002 |

Every finest call has peak process RSS 1818624 bytes, about 1.73 MiB.
The solver stores profile samples instead of the entire velocity array.
These are absolute resource measurements, not a performance comparison against another solver.
Sample comparisons do not establish a global profile-norm bound.

## Checks and provenance

- `rustc --edition=2021 --test scientific/electron-applicability/finite_force.rs -o /tmp/finite-force-tests` and `/tmp/finite-force-tests`: four tests pass.
- The sixteen-call campaign completes with exit code zero.
- Verification checks all 49 raw manifest entries and source, runner, and executable identities.
- The independent characteristic-integral cross-check passes twenty comparisons.
- Both TypeScript typechecks, build, site check, and diff checks pass.

The build retains its existing large-chunk warning.
The summary records Python, NumPy, and SciPy versions.
Raw directory: `/Users/noahs/Developer/plasma-private-data/finite-force-20261130`.
Source copies are archived after raw-manifest verification and retain their separately recorded identities.
The radiation campaign's ten frozen scientific sources and executable remain unchanged.

## Remaining physical work

This control verifies finite-force advection and the selected relaxation law.
It does not supply a nonlinear Boltzmann collision operator or lithium conductivity.
The next kinetic work needs energy-dependent collision channels, magnetic response, and electron energy/charge feedback.
Wall losses, electrical boundary conditions, complete applicable data, and matched observations remain necessary.
Keep device electrical-closure acceptance and quantitative app admission open.
