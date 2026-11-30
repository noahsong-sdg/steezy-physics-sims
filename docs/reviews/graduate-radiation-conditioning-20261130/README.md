# Population sensitivity of escaped radiation

Date: 30 November 2026. Status: diagnostic identity checked; spatial acceptance unchanged.

## Question and derivation

Why can a population refinement pass its absolute criterion while escaped flux fails its relative criterion?
Use the fixed-temperature, uniform-total-density two-level model from the [coupled protocol](../graduate-two-level-radiation-20261130/PROTOCOL.md).
This diagnostic does not introduce an escape approximation or another physical model.

Let p be the physical-volume mean upper fraction, a=exp(-theta), and q=C_down/A.
The local collisional source is q[a(1-p_i)-p_i/3].
Integrate over physical volume and use the unit sum of cell fractions:

```text
F_collision = tau*q*[a-(a+1/3)*p]
dF_collision/dp = -tau*q*(a+1/3)
Delta F_collision = -tau*q*(a+1/3)*Delta p
```

The last identity is exact for fixed tau, theta, and q; it is not a first-order truncation.
At steady state, escaped flux equals this net collisional source within the energy-accounting residual.
Thus a relative flux-change budget b requires an absolute mean-population change no larger than:

```text
b*abs(F_coarse)/(tau*q*(a+1/3))
```

This requirement can be much smaller than the separate population budget.
In simple terms, nearly equal excitation and de-excitation contributions leave a small net cooling rate.
A small population difference can change that small remainder substantially.

## Retained-output audit

The script reads the 32 retained native outputs for the earlier 128/256-cell comparisons.
It reconstructs collisional flux from their scalar mean populations and predicts the flux difference algebraically.
It does not rerun, replace, or reinterpret their acceptance criteria.

Across 16 cases, the maximum relative flux-identity error is 1.15723e-10.
The maximum absolute discrepancy between observed and predicted relative flux changes is 8.17742e-11.
The [case table](summary.csv) and [input identities](summary.json) retain each result and source hashes.

For tau=100000, theta=1, epsilon=0.001, the derivative is -111.04127.
The earlier mean-population change is 7.05516e-5, below the separate 1e-4 limit.
Its flux change is 1.85290%, above the 0.1% limit.
For that coarse flux, meeting the flux limit would require a population change at most 3.80763e-6.
This explains why the two criteria can yield different decisions without an energy-accounting contradiction.
It does not prove spatial convergence or absolute error against the continuum solution.

## Checks and limits

`python -m unittest discover -s scientific/electron-applicability -p 'test_radiation_conditioning.py'` passes both tests in the scientific environment.
The independent control directly sums unequal-volume collision terms, tests the derived change budget, and detects an inconsistent ledger.
The diagnostic uses only local retained synthetic outputs; no app schema, calculation, or external-data permission changes.
Keep the physical model and app-admission limits from the parent studies.

Reproduction command from the repository root:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/electron-applicability/check_radiation_conditioning.py docs/reviews/graduate-two-level-mesh-20261130/summary.csv /Users/noahs/Developer/plasma-private-data/two-level-mesh-20261130 docs/reviews/graduate-radiation-conditioning-20261130/summary.json
```

Both TypeScript checks, `npm run build`, and `npm run check:site` pass for this revision.
The build retains its existing large-chunk warning.
The diagnostic is separate from the native execution path, so it cannot change the active fine-mesh calculation.
