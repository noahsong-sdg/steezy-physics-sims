# Reversible surface inventory review

## Decision and traced gap

Keep the result outside live app predictions.
The radial model reflects atoms at the wall. The thermal model transfers heat but has no surface atom inventory.
Thus their conservation checks cannot assess particle storage at the wall.
In simple terms, atoms attached to a wall remain in the system but cannot leave through the gas outlet immediately.

This separate reference implements the [declared protocol](../../requirements/studies/S-01-SURFACE-INVENTORY.md).
It is the smallest conservative test of that missing account.
It uses two finite inventories instead of an imposed infinite evaporation source or an unexplained disappearance term.
It does not change an existing thermal or radial execution path.
Unknown rates remain independent sensitivity inputs. They are not lithium properties.

## Model and method

The gas receives feed, exchanges atoms with the surface, and supplies one outlet.
The surface releases atoms in proportion to its own inventory.
An initially empty surface cannot emit atoms without first receiving them.
There is no capacity, chemistry, isotope separation, latent heat, rotation, or spatial boundary layer.
This linear reservoir is not a condensation model or an equilibrium vapor-pressure boundary.

Backward Euler solves gas and surface inventories together.
An expanded positive determinant avoids cancellation between large transfer terms.
Collection uses the same endpoint gas inventory, preserving the total atom account.
Nonfinite and negative inputs or outputs fail; inventories are not clipped.
An independent Python calculation uses an augmented continuous matrix exponential, including accumulated collection and feed.
It does not reproduce the Rust time-stepping method.

## Conditional results

Every case starts with one gas reference inventory and receives five more during five residence times.
Without wall transfer, five reference inventories leave through the outlet.
The following continuous reference values illustrate mathematical sensitivity.
They do not rank physical surfaces.

| Adsorption frequency × residence time | Desorption frequency × residence time | Gas remaining | Surface inventory | Collected inventory |
| --- | --- | --- | --- | --- |
| 1 | 0 | 0.500023 | 2.749989 | 2.749989 |
| 1 | 1 | 0.933766 | 0.892829 | 4.173405 |
| 100 | 0.01 | 0.010487 | 5.928502 | 0.061011 |
| 100 | 100 | 0.958701 | 0.958494 | 4.082806 |

For positive desorption, eventual gas inventory is feed divided by outlet frequency.
This stationary account alone hides the time needed to fill the surface reservoir.
Reversible storage can therefore reduce finite-time delivery without permanently destroying atoms.
For zero desorption and positive adsorption, surface inventory continues to accumulate; the total system has no stationary inventory.
No surface measurement or physical rate interval is established here.

## Verification and reproduction

The campaign contains 144 rows: three residence times, sixteen rate pairs, and three time resolutions.
The largest atom-account residual is 8.59e-14 relative to six available reference inventories.
The largest finest-grid independent error is 2.58e-5 in the same normalization.
The largest last-refinement difference is 7.72e-5.
Both are below the predeclared 0.005 criterion.
All refinement sequences reduce independent error within the stated roundoff allowance.
The parser rejects the previous thermal campaign schema.

Five Rust tests pass. They check no-wall flow, irreversible storage, reversible closed equilibrium, empty-surface behavior, and invalid inputs.

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/continuous-extraction/surface.rs -o /tmp/surface-tests
/tmp/surface-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/continuous-extraction/surface.rs -o /tmp/surface-reference
/tmp/surface-reference > output/graduate-surface-inventory-20261129/results.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scientific/continuous-extraction/audit_surface.py
```

Results, tests, the independent audit, and source/input hashes are retained in `output/graduate-surface-inventory-20261129/`.

## Remaining physical requirements

Determine or bound surface rates, coverage effects, isotope effects, and the applicable wall composition and temperature.
Resolve local gas supply to the surface before transferring uniform-box rates to the rotating vessel.
Couple transferred particles to momentum, binding/phase energy, and wall heat before interpreting thermal results.
Compare uptake and release transients with applicable observations to distinguish transfer from long-term storage.
The numerical reference supports part of S-01.05 and G-05/G-06. Physical admission and full-study acceptance remain open.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check` passed.
The existing build chunk-size warning remains.
No browser path changes in this reference; browser tests are not evidence for its physical equations.
