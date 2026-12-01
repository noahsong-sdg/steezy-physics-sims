# Retained multigroup scattering balance

## Verified problem

The retained importance library has incomplete outgoing scattering data for 24 of 70 incoming groups in `air_4` at 294 K.
Each affected row has positive total cross section minus absorption, but zero neutron scattering production entries.
The largest relative balance residual is approximately 99.971% of the total cross section.
The other six material datasets satisfy this balance within 1.33e-15 relative error.
The original library hash matches the retained full-energy pilot record.

This defect concerns the multigroup importance surrogate.
It does not establish a defect in the continuous-energy benchmark interaction data.
It also does not establish the cause of the observed forward-response drift.
Earlier convergence failures remain valid evidence about the exact retained input, but do not qualify it physically.

## Execution path and cause

`Model.convert_to_multigroup` generates the retained material library through a stochastic slab calculation.
The export path uses a consistent neutron-production scattering matrix and a separate multiplicity matrix.
The native random-ray source update requests `NU_SCATTER` and uses those production coefficients directly.
The checked source path does not multiply neutron production by multiplicity a second time.

For incoming group g and outgoing group h, let P(g,h) be the production cross section and M(g,h) its neutron multiplicity.
The non-multiplying scattering cross section is P(g,h)/M(g,h) where production is nonzero.
The required data identity is:

`total(g) = absorption(g) + sum_h P(g,h)/M(g,h)`.

A zero production entry contributes zero and needs no assigned multiplicity.
A positive production entry requires positive multiplicity.
The 1e-8 relative tolerance checks numerical bookkeeping; it is not a physical benchmark error budget.
This gate applies to the isotropic, order-zero, nonnegative scattering data used by this preparation path.
It does not claim support for arbitrary angular or signed transport-corrected libraries.

In simple terms, the bad rows remove neutrons through a scattering cross section but specify no outgoing scattered neutrons.
The preparation code previously checked neither this identity nor missing outgoing rows.
The exact cause of the missing export entries requires a separate tally and generation review.
Insufficient sampling is a possible explanation, not a verified cause in this assessment.

## Fix and reason

Add one shared balance check before importance transport or response-source preparation.
Apply it immediately after new library generation and when the high-level preparation paths reuse a retained library.
Keep the low-level XML importer available for inspecting rejected historical models.
Record passing balance results in new preparation manifests.
Include the new helper identity in the existing generation and fast-preparation manifests.

Reject an incomplete library without changing its data.
Do not fill missing rows with elastic scattering, rescale measured reactions, or reinterpret missing scattering as absorption.
Those changes would require physical evidence for the outgoing energy distribution.
This local gate enforces the actual cross-section identity and prevents further production runs with the known incomplete input.
It does not repair the library or change app results.

## Retained evidence

- [Read-only audit command](../../../output/graduate-steel-mgxs-balance-20261130/audit.py).
- [Material balances and affected energy groups](../../../output/graduate-steel-mgxs-balance-20261130/audit.json).
- [Balance implementation](../../../scientific/reactor-engineering/steel_multigroup_balance.py).

The audit independently sums row contributions with `math.fsum`.
It verifies the library hash before and after inspection, and checks the actual guard rejection.
It retains exact energy bounds and cross sections for every affected group.
No library, native source, or executable was modified.

## Verification

Use `/Users/noahs/Developer/salamander-env/envs/moose/bin/python` for the Python commands.

- `-m unittest discover -s scientific/reactor-engineering -p test_steel_multigroup_balance.py`: eight tests pass.
- `-m unittest discover -s scientific/reactor-engineering -p 'test_steel_*importance.py'`: nine tests pass.
- `-m unittest discover -s scientific/reactor-engineering -p test_steel_cadis_pilot.py`: six tests pass.
- The retained-library audit passes; library acceptance remains false.
- `npm run typecheck`: pass.
- `npm run typecheck:infrastructure`: pass.
- `npm run build`: pass, with the existing large-chunk warning.
- `npm run check:site`: pass.
- `git diff --check`: pass.

Regression cases cover asymmetric group ordering, neutron multiplication, missing rows, void data, and invalid inputs.
A persisted incomplete library is rejected without mutation.
Both reuse paths reject it before transport or response-tally preparation.
The generation path rejects a bad export before ray conversion and preserves a failed manifest.
The earlier response-source test fixture now supplies the required library field and checks the balance call.

The next library must pass this data check before source, ray, group, and mesh convergence studies resume.
Physical benchmark closure and app admission remain open under S-02.05.
