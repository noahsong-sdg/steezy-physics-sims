# Multilevel 256/512-cell study protocol

Declared 2026-11-30 before solver extension or acceptance runs.

## Question and prerequisites

All nine unresolved cases fail the complete 64/128-cell spatial assessment.
All 36 solves pass balance, and all final-grid quadrature checks pass.
The next study tests whether 256/512 physical cells meet the unchanged spatial limits.
Do not change rates, geometry, source definitions, or acceptance criteria.

Require verified 208-input analytic-Jacobian agreement and the complete 56-call paired benchmark before choosing that candidate.
Report its time and memory tradeoff before adoption.
Archive a separate executable and exact source copies for the larger domain.
Require the extended candidate to replay all 208 retained inputs before new acceptance runs.
Use maximum absolute population difference <=1e-6 and relative escaped-power difference <=1e-5.
Every replay solve must also pass the existing balance qualification.

## Initialization and refinement

Use all nine cases from the complete retained 64/128 study, including every spatial failure.
Begin each path with its retained balanced 128-cell state at quadrature 64/128.
Split each parent cell into two children with identical log-gap coordinates.
Check physical-width nesting and each level inventory within 1e-12 before solving.
Solve 256 cells, then split that balanced state and solve 512 cells.
A spatial failure can initialize a finer solve; a failed balance cannot.
Stop a case after failed balance and retain all attempted inputs and outputs.
Do not substitute fitted or independently calculated populations.

Compare 256/512 results using all original limits:

- Each volume-mean population absolute change <=1e-4.
- Each volume-weighted local L1 population change <=1e-4.
- Relative escaped-power change <=1e-3.

Record 128/256 changes separately.
A pass requires every population and power criterion.
Do not infer an asymptotic error bound from two meshes.
Retain unresolved cases without changing the denominator or criteria.

## Final-grid quadrature

From each balanced 512-cell solution, solve quadrature 128/128 and 64/256.
Require maximum cell-population change <=1e-6 and relative escaped-power change <=1e-5.
Every solve must meet existing residual, normalization, boundary-distance, and energy checks.
Retain quadrature results even when the spatial assessment fails.
This requires 36 calls if all nine paths reach their final grids.
Do not interpret an early stopped path as a pass or a complete refinement path.

## Resources and evidence

Run new scientific calls sequentially.
Record elapsed time and peak process RSS for every call.
Preserve exact inputs, outputs, rejected results, source and executable identities, and a complete raw manifest.
Check source identities before and after the campaign.
Use a fresh raw directory and preserve all historical executables.
Do not rebuild a binary while a process uses that binary for this study.
A failed criterion gives a retained nonzero final status.
Do not restart a live process because observation times out.

## Preparation

The conservative split helper must accept 128- and 256-cell coarse states.
Its tests must check each level inventory, physical-width nesting, noninversion, and rejection beyond the declared coarse domain.
This preparation does not extend the native solver domain or establish convergence.
A separate solver change and compatibility campaign remain required.

## Claim limits

The seven original passing cases retain their earlier 16/32-cell evidence.
Report different final meshes explicitly if a combined count is used.
Synthetic spatial qualification cannot establish real atomic-rate accuracy or device applicability.
Experimental validation, cylindrical geometry, discharge coupling, and quantitative app radiation-loss admission remain open.

## Preparation result

The split helper now accepts coarse sizes 8, 16, 32, 64, 128, and 256.
`python -m unittest discover -s scientific/electron-applicability -p test_three_level_spatial.py` passes both tests.
The inventory and noninversion test now covers all six coarse sizes.
It also rejects a 512-cell coarse input beyond the declared preparation domain.
The existing changed-mesh and local-error cancellation controls pass.
Both TypeScript typechecks, build, site check, and diff checks pass.
The build retains its existing warning about chunks larger than 500 kB.
The native solver remains limited to 128 cells. No larger-mesh solve has run.
