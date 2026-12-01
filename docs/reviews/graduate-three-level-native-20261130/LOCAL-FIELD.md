# Local formal-field sensitivities

Declared before implementation on 30 November 2026.

A cell's incoming intensity does not depend on that cell's population during a one-way prescribed-source sweep. Thus, its own two derivatives require only the local depth and source terms. Global population coupling remains in the complete directional product.

For each ray, let `d` be the optical depth and `L=1-(1-exp(-d))/d`. The local mean is `(1-L)*I+L*S`. Its local derivative is `L'*(S-I)*dd+L*dS`. Apply the same angular and frequency weights as the full sensitivity method. Compute the nominal intensity normally in both directions.

Store two derivatives per cell instead of the N-by-2N matrix. Do not compute escaping-flux derivatives in this component. They are not needed for local preconditioner blocks.

Test 8, 32, and 128 nonuniform cells at depth scales 1e-8, 1, and 1e5. Use the declared sinusoidal sources and two derivative inputs from the full formal-field tests. Require nominal means within 2e-14 and local derivative entries within 2e-12 of the full matrix. At eight cells, compare each local derivative with an independent central perturbation at step 1e-4. Require absolute error below 2e-9. Test zero derivatives and invalid inputs. Do not infer coupled-block qualification from this component alone.

## Result

All nine declared mesh/depth cases pass. The maximum difference from the full matrix diagonal is zero in these cases. The maximum independent perturbation difference is 3.7834568811234703e-11. Both new tests and the 29 inherited component tests pass.

The implementation stores two local derivative entries per cell. Each ray visits a cell once in each direction. Its incoming intensity contains contributions from other cells, so it has no derivative with respect to the current cell's own parameters. The complete directional operator still carries changes between cells. This distinction permits exact local blocks without discarding global coupling from the solve.

All seven archived source/log hashes pass verification. The [summary](local-field-summary.json) records source and test executable identities. Raw evidence is in `/Users/noahs/Developer/plasma-private-data/slab-local-derivative-20261130`.

No full-solver time or memory measurement follows from these tests. Next, include local population changes and normalized rate-balance derivatives. Compare the resulting 2-by-2 blocks with the full coupled Jacobian before integration.

Checks pass: `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site`. The build retains its existing large-chunk warning. Diff checks pass. No default solver or browser behavior changes.
