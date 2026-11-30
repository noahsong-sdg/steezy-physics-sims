# Coupled two-level atoms and slab radiation

Date: 30 November 2026. Status: numerical comparison passes; high-opacity spatial convergence fails.

## Result and claim boundary

The Rust model now solves atomic populations together with absorption, spontaneous emission, and stimulated emission.
Re-emitted photons contribute to the radiation field and can excite atoms elsewhere.
The total atom inventory remains fixed in each physical cell.
The electron bath remains prescribed.

All 16 fixed cases pass the independent population comparison, nonlinear residual, and energy ledger criteria.
Eight low-opacity cases pass all final separate resolution checks.
Eight high-opacity cases fail the spatial criteria.
All angular and frequency refinement checks pass their fixed criteria.
The failed spatial checks keep the high-opacity results unqualified.

The largest 32-to-64-cell change is about 0.01042 in mean upper-state fraction.
The largest relative escaped-flux change is about 10.37 percent.
These changes are resolution evidence, not established physical error estimates.
The [full cases](summary.csv) and [summary](summary.json) retain every pass and failure.

## Why the earlier calculation was insufficient

First-flight transport terminates a photon at its first absorption.
That calculation cannot determine what happens after the atom re-emits or collisionally de-excites.
Multiplying spontaneous power by first-flight escape would omit those population and energy transfers.

The new calculation couples those processes through the statistical-equilibrium and transfer equations.
It updates opacity when excited-state population changes.
It therefore avoids prescribing the ground inventory while solving the excited inventory.
This is a two-level numerical model, not the complete nine-state lithium model.

## Governing relations

Use upper/lower weight ratio `r=3` and dimensionless thermal parameter `θ=hν/(k_B T_e)`.
Let `q=C_down/A` and use collision detailed balance `C_up=r C_down exp(-θ)`.
The normalized source and profile-averaged intensity use photon-occupation units.
The thermal occupation is `B=1/expm1(θ)`.

Statistical equilibrium and the Einstein relations give:

`S=(1-ε)J+εB`, with `ε=q(1-exp(-θ))/(1+q(1-exp(-θ)))`.

The upper-state fraction and relative net opacity are:

`p_u=3S/(1+4S)` and `D=1/(1+4S)`.

Thus `p_l+p_u=1` and `D=p_l-p_u/3`.
The opacity includes the stimulated-emission subtraction.
The [Avrett notes](https://lweb.cfa.harvard.edu/~avrett/nonltenotes.pdf) use an unnormalized collision ratio in some expressions.
The normalized ε here equals that ratio divided by one plus that ratio.
The [protocol](PROTOCOL.md) fixes this convention before the calculations.

The model uses complete frequency redistribution in one narrow Gaussian line.
It treats photon energy as the line-centre energy in its energy ledger.
It omits continuum processes, ionization, atomic transport, velocity gradients, and polarization.
These are explicit scope limits, not verified negligible effects.

## Discretization and independent method

Rust uses uniform physical cells with constant source and opacity inside each cell.
It integrates each ray exactly over a cell, including the cell-averaged intensity.
A radiation operator maps every cell source into every cell mean intensity.
For fixed opacity, a dense linear solve determines the sources.
An outer iteration updates population-dependent opacity and checks the full nonlinear source residual.
An iteration-limit exit returns failure rather than an accepted result.

Python independently integrates cell kernels through exponential integrals.
That method has no angular quadrature.
A SciPy nonlinear root solve supplies the independent eight-cell population comparison.
The two methods agree within 1.090e-7 absolute upper-state fraction, against the fixed 1e-6 criterion.
The largest native nonlinear residual divided by B is below 9.865e-14.
The largest relative escaped-versus-collisional energy difference is below 2.502e-10.

The escaped boundary flux comes from emergent intensities.
The collisional energy source comes separately from upward and downward atomic collision rates.
Their agreement checks a coupled energy ledger rather than defining one term from the other.
Equal vacuum boundaries produce symmetric populations and equal boundary fluxes.

The prior slab quadrature is reused through a visibility-only change to its shared function.
Its numerical behavior is unchanged; the [22-case repeat](slab-repeat.json) passes.
Historical slab evidence retains its original identities.
Current identities are recorded [separately](identity.json).

## Remaining resolution work

The physical grid remains uniform.
At high reference depth, the escaping flux depends strongly on near-surface regions.
The retained spatial changes show that 64 uniform cells do not resolve every declared case.
They do not yet prove which spatial distribution or higher resolution will meet the budgets.
Test surface-focused physical cells or further uniform refinement against the same criteria.
Retain the current failed cases as the baseline.
Do not weaken the budgets or infer a real-device radiation loss from these results.

## Learning exercise

Predict how photon reabsorption changes upper-state population relative to a model with vacuum photon escape everywhere.
Then explain why high collisional de-excitation can convert an absorbed excitation back into electron energy.
Derive the opacity subtraction from the two Einstein stimulated-transition terms.
Finally, explain why a converged nonlinear residual does not establish spatial convergence.
No learner assessment has yet been recorded.

## Reproduction

Compile `scientific/electron-applicability/two_level_transfer.rs` with `rustc --edition=2021 -O`.
Run `check_two_level_transfer.py` with the native executable, public summary path, and local raw-output directory.
The campaign returns nonzero while any declared numerical or resolution criterion fails.
The present nonzero exit is expected because eight spatial cases remain failed.
No data or quantitative radiation-loss prediction enters the app.

## Verification and retained output

Three Rust tests pass for the linear source solve and reused quadrature controls.
`python -m unittest discover -s scientific/electron-applicability -p test_two_level_transfer.py` passes five tests.
These tests cover the thermal limit, boundary symmetry, energy, cell-kernel reciprocity, fixed-source agreement, and 13 invalid native inputs.
The full 16-case campaign returns exit code 1 because eight spatial cases fail; all numerical comparison criteria pass.
The repeat preserves 112 native and independent per-cell output files locally, with a manifest hash in the public summary.
Its case-table hash is unchanged after adding raw-output retention.
`npm run typecheck` and `npm run typecheck:infrastructure` pass.
`npm run build` and `npm run check:site` pass.
The build retains its existing large-chunk warning.
Whitespace checks pass.
