# SiC transport pilot protocol

This protocol precedes the first local non-equilibrium transport run.
It extends the source potential and material question recorded in ANTARES-MATERIAL-SOURCES.md.
It does not reproduce Wang et al.'s equilibrium estimator.

## Method

Use LAMMPS reservoir energy tallies and Fourier's law.
Official basis: https://docs.lammps.org/Howto_kappa.html
The method avoids the unverified instantaneous heat-current implementation for Tersoff.
Use periodic boundaries, with hot and cold slabs separated by half the box length.
The two periodic paths each carry half the average reservoir power.
Calculate `k = mean(abs(dE_hot/dt), abs(dE_cold/dt)) / (2 A abs(dT/dz))`.
Convert eV/(ps angstrom K) to W/(m K) with the factor 1602.176634.
Fit both bulk branches separately. Exclude each reservoir and its adjacent bins.

## First pilot

- Perfect cubic 3C-SiC, 3 by 3 by 12 conventional cells: 864 atoms.
- Erhart-Albe potential with the recorded SHA-256 hash.
- Time step: 0.075 fs. Target mean temperature: 1500 K.
- Seed: 829173. Langevin reservoir seeds: seed + 1 and seed + 2.
- Initial lattice parameter: 4.36 angstrom, a local setup assumption.
- NPT stage: 160000 steps, or 12 ps, at zero target pressure.
- Average the volume over the last half of this stage.
- Rescale the box to that mean volume. Preserve fractional coordinates.
- NVT stage: 80000 steps, or 6 ps, at the fixed mean volume.
- Record mean pressure to check the prepared density.
- Reservoir targets: 1600 K and 1400 K. Damping time: 0.1 ps.
- Each reservoir occupies two of 24 equal spatial bins.
- Drive the system for 200000 steps, or 15 ps.
- Retain 400000 measurement steps, or 30 ps.
- Record energy and reservoir totals every 1000 steps.
- Average spatial profiles over successive 10000-step windows, or 0.75 ps.
- Preserve inputs, stage logs, profiles, energy records, checkpoints, and metadata.

These are local choices. They are not recovered author settings.
The first run tests the method and cost. It cannot establish bulk conductivity.

## Declared checks

Check finite output, correct atom count, and complete records.
Require the fixed-volume mean temperature within 5% of 1500 K.
Require the fixed-volume mean pressure within 2000 bar of zero.
Measure the change in system energy plus reservoir energy totals.
Require conserved-energy drift below 0.001 meV/(atom ps), as in the stability screen.
Require reservoir power imbalance below 10% during the measurement stage.
Compare bulk slopes and resulting conductivity in both periodic paths.
Require the two conductivity estimates to agree within 20%.
Require each fitted bulk temperature profile to have R-squared above 0.90.
Report four consecutive 7.5 ps block estimates.
Do not treat correlated blocks as independent experimental observations.
Require relative block standard error below 15% as an initial sampling screen.
Compare the first and second measurement halves; require a difference below 20%.
Keep failed checks and raw results. Do not change thresholds after observing results.

## Sampling follow-up after the first pilot

The first L12 pilot failed branch agreement, profile linearity, block sampling, and half stability.
Test a longer measurement before introducing defects.
Repeat the same L12 setup, seed, preparation, and drive with 1600000 measurement steps, or 120 ps.
Use the same analysis thresholds and four equal measurement blocks.
This run tests whether a longer record resolves the failed screens.
It is not an independent-seed repeat.
Preserve the original 30 ps pilot for the declared equal-duration length comparison.
Compare the first 30 ps of the new record with the original before treating the run as a sampling extension.

### Independent-seed follow-up after the 120 ps record

The 120 ps record passes branch agreement, profile linearity, and block sampling, but fails half stability.
Its measurement halves differ by 31.4%, above the unchanged 20% limit.
The original repeat used initial seed 829174 with the same 120 ps measurement.
Correction: this changes preparation but overlaps one bath seed with the first run.
The first run uses velocity/hot/cold seeds 829173/829174/829175.
The repeat uses 829174/829175/829176. Both use bath seed 829175 in different roles.
Do not call their bath driving statistically independent without further evidence.
Keep both completed records and their failed screens. This overlap does not establish the cause of either failure.
Use initial seed 929173 for the next 120 ps L12 repeat, with bath seeds 929174 and 929175.
These three seed identifiers do not overlap either earlier seed block.
Retain the same potential, 1500 K preparation, 1600/1400 K baths, 0.1 ps damping, and fractional bath width.
Retain 160000 NPT, 80000 NVT, 200000 drive, and 1600000 measurement steps at 0.075 fs.
Write `transport-l12-long-seed929173`. Keep all original analysis thresholds.
Record actual executed seeds in exports. Distinct seeds address initialization overlap; they do not prove convergence.

### Fourfold sampling extension after the control series

The original 120 ps seed-829173 run fails half stability. The completed disjoint-seed,
damping, and applied-temperature-difference controls also retain sampling failures.
Before selecting a transport setup or adding defects, extend the original record to 480 ps.
Use seed 829173 rather than choosing a seed from a preferred diagnostic result.
Retain three transverse cells, length 12, 0.075 fs steps, the original fractional bath width,
0.1 ps damping, 1600/1400 K targets, and every original preparation and drive setting.
Use `--measurement 6400000`, writing `transport-l12-480ps-seed829173`.
Require byte-identical NPT, NVT, prepared checkpoint, and measurement-initial checkpoint
against `transport-l12-long-seed829173`. Compare the first 1601 energy rows and first
160 spatial-profile blocks with that run before treating this as a sampling extension.
The four analysis blocks now span 120 ps each. Preserve the same block-error and
half-stability limits and all original fit and physical screens. Keep the complete record
even if it fails. This extends duration, not the number of independent trajectories,
and does not by itself qualify length, gradient, or transverse-size convergence.

## Interpretation at nanometer lengths

Li et al., *Influence of Boundaries and Thermostatting on Nonequilibrium Molecular Dynamics Simulations of Heat Conduction in Solids*.
Source: https://arxiv.org/abs/1905.11024, equations 1–4 and section II.2.
The primary study compares NEMD with independent transport methods.
It cautions against interpreting only the linear interior gradient as a material conductivity at nanoscale lengths.
The study uses graphene and fixed transport boundaries. It does not validate this periodic SiC calculation.

Keep every original gradient-based screen and failed result.
A longer record can test sampling error, but cannot by itself remove boundary-related transport effects.
Before a material claim, also analyze reservoir-to-reservoir conductance per area with a clearly defined geometry.
For this periodic setup, use `G = mean reservoir power / (2 A measured reservoir temperature difference)`.
The analysis reports this quantity in W/(m² K), with four block estimates and their standard error.
The block estimates are sampling diagnostics, not independent simulations.
Use measured fixed-group temperatures, rather than the thermostat target difference.
Return no estimate when the measured hot-minus-cold temperature difference is zero or negative.
Check stationarity, reservoir coupling, length, and transverse-size dependence before interpreting that quantity.
Do not convert it to bulk conductivity without a supported length convention and a convergence check.
The current length series also increases the physical reservoir width because it retains two of 24 spatial bins.
It cannot isolate transport length from reservoir width. A later comparison must hold reservoir width fixed.

## Fixed-width control

Use `--reservoir-width-A WIDTH` to retain a physical reservoir width as the cell length changes.
The original L12 width is its prepared longitudinal box length divided by 12.
Use that measured width in later L24 and L48 controls. Preserve the completed fractional-width pilots.
The default still uses two of 24 bins so the original setup remains reproducible.
The effective width is stored in metadata and in each exported lesson record.
Older completed records use the documented two-of-24-bin convention during export.
The export marks that basis explicitly. It does not change the raw record.

Retain the original interior fit indices for the first control.
The physical-width option cannot exceed the original excluded reservoir region.
This condition keeps the initial thermostat regions outside the unchanged fits.
Narrow reservoirs therefore retain conservative exclusions. A fit-region sensitivity check remains necessary.
The rendered bands use physical width divided by box length, rather than a fixed fraction.

The short 384-atom, 4 angstrom smoke run tests setup, output, and export only.
Its short preparation fails the pressure screen. It does not qualify transport or select a production duration.

### First physical-width control

Repeat the L24 pilot with `--reservoir-width-A 4.4244844954839211`.
Retain seed 829173, the same preparation, the 15 ps drive, and the 30 ps measurement.
Preserve every original analysis threshold and fit index.
This comparison changes only bath width at L24. It does not establish length convergence.
Compare the NPT record, NVT record, and prepared checkpoint against the completed L24 pilot.
Require identical preparation before interpreting any change as a bath-width effect.
Keep both records, including failed screens. No defect run follows from this control alone.

### Second physical-width control

Repeat the completed L48 pilot with `--reservoir-width-A 4.4244844954839211`.
Retain seed 829173, three transverse cells, 0.075 fs steps, and all original stage durations.
Use 160000 NPT steps, 80000 NVT steps, 200000 drive steps, and 400000 measurement steps.
Use the same potential and reservoir targets, 1600 and 1400 K.
Write results to `transport-l48-fixed-width-seed829173`. Preserve the original fractional-width L48 record.
Require byte-identical NPT, NVT, and prepared checkpoint records before interpreting the width comparison.
Keep all original analysis thresholds, spatial bins, and excluded fit indices.
Compare the physical-width L12, L24, and L48 settings without assuming that short records establish convergence.
The L24 width control still fails branch agreement. This control does not authorize a material-property claim.

## Reservoir damping control

The original runner used a fixed Langevin damping time of 0.1 ps for both baths.
Use `--reservoir-damping-ps` to select a finite positive damping time. The default remains 0.1 ps.
LAMMPS uses this time in both friction and random-force terms. It controls reservoir coupling, not intrinsic phonon scattering.
Reference: https://docs.lammps.org/fix_langevin.html, syntax and force equations.
Read the executed hot and cold commands when exporting. Require both damping times to agree.
If metadata records damping, require it to match those commands. Do not infer a missing value from a default.

Before a production comparison, repeat the existing 384-atom smoke run with the unchanged default.
Use two transverse cells, length 12, width 4 angstrom, seed 829173, and 1600/1400 K targets.
Use 10000 NPT, 10000 NVT, 10000 drive, and 40000 measurement steps at 0.075 fs.
Require byte-identical preparation, energy, profiles, and final structure against `transport-fixed-width-smoke`.
Repeat those settings with damping 0.2 ps. Require identical preparation and correctly recorded changed bath commands.
These short runs test parameter execution and preservation of the default. They do not qualify conductivity or select a production damping time.
Preserve the original analysis screens and failed physical results in both exports.

### First production damping comparison

Repeat the 120 ps L12 run with damping 0.2 ps instead of 0.1 ps.
Use seed 829173, three transverse cells, length 12, and the original fractional bath width.
Retain 160000 NPT, 80000 NVT, 200000 drive, and 1600000 measurement steps at 0.075 fs.
Retain the same potential, 1600/1400 K bath targets, spatial bins, fits, and all analysis limits.
Write the new record to `transport-l12-long-damping02-seed829173`.
Require identical NPT, NVT, and prepared checkpoint records against `transport-l12-long-seed829173`.
This is one paired-seed coupling diagnostic. It does not establish independent-seed uncertainty or a material property.
The 0.1 ps record still fails half stability. Keep that result and do not select a damping time from a preferred conductivity.

## Applied temperature-difference control

Repeat the 120 ps L12 seed-829173 record with targets 1550 and 1450 K,
using `--half-difference 50` instead of 100. Declare this control before execution.
Keep three transverse cells, length 12, fractional bath width, 0.1 ps damping,
the same potential and seed block, and the 0.075 fs integration step.
Retain 160000 NPT, 80000 NVT, 200000 drive, and 1600000 measurement steps.
Write `transport-l12-long-delta100-seed829173`.
Require byte-identical NPT, NVT, and prepared checkpoint records against
`transport-l12-long-seed829173` before interpreting the paired comparison.
Keep all original fit indices and acceptance thresholds, including failed screens.
Compare measured bath differences and reservoir power as well as diagnostic conductivity.
This tests response to the imposed difference at one size and seed; it cannot establish
linear response, independent uncertainty, or bulk convergence by itself.

## First transverse-size control

Compare the 3 by 3 by 12, 864-atom, 120 ps seed-829173 record with a
4 by 4 by 12, 1536-atom record. Declare this control before execution.
Use `--transverse 4 --length 12 --seed 829173 --measurement 1600000`.
Retain the potential, 1500 K preparation, 1600/1400 K baths, 0.1 ps damping,
fractional bath width, 0.075 fs step, and original preparation/drive durations.
Write `transport-t4-l12-long-seed829173`.
The enlarged cell needs its own NPT/NVT preparation. Do not require or claim
identical coordinates, prepared longitudinal length, or bath-group membership.
Record all three actual box dimensions, reservoir width, pressure, and temperature.
Use the measured cross-sectional area in the existing two-path flux estimator.
Keep every original fit index, sampling screen, and failed result.
This is an initial transverse-size diagnostic at one length and seed, not proof
of transverse convergence or an independent-seed uncertainty estimate.

### Disjoint-seed repeat of the wider transverse cell

The first 4 by 4 by 12, 120 ps run passes all 15 declared local screens.
Before using that record as a qualified baseline, repeat it with initial seed 929173
and bath seeds 929174/929175. Declare this repeat before execution.
Retain four transverse cells, length 12, the potential, 1500 K preparation,
1600/1400 K bath targets, 0.1 ps damping, fractional bath width, and 0.075 fs steps.
Keep 160000 NPT, 80000 NVT, 200000 drive, and 1600000 measurement steps.
Write `transport-t4-l12-long-seed929173`. Retain every original screen and fit index.
The different initial seed requires its own preparation; do not claim matched coordinates.
Compare actual prepared dimensions and all diagnostics, keeping failed results if present.
Distinct seed identifiers and two passing local records, if obtained, would still not
establish transverse/length convergence, independent material validation, or defect effects.

### Second transverse-size control

The 4 by 4 by 12 seed-829173 record passes local screens, while the 3 by 3
record fails half stability. A third width is needed to test whether the first
wider cell is sufficient rather than selecting it because it passed.
Declare a 5 by 5 by 12, 2400-atom control before execution.
Use seed 829173, 120 ps measurement, and all original potential, preparation,
drive, time-step, bath-temperature, damping, fractional-width, and fit settings.
Write `transport-t5-l12-long-seed829173` with `--transverse 5 --length 12
--seed 829173 --measurement 1600000`.
Retain the original local screens and record actual prepared dimensions.
This cell needs its own preparation, not identical coordinates with smaller cells.
Compare width dependence only after all records are complete, retaining failed screens.
As an initial width-sensitivity criterion, require the two widest diagnostic means
to differ by less than 10% of their symmetric mean, with both passing local screens.
This local criterion is declared before the new result and is not a statistical
equivalence test. Seed variation, duration, longitudinal size, and material validation
remain separate requirements even if the width comparison passes.

## Before a material claim

### Equal-duration bath and gradient extensions

The original L12 480 ps seed-829173 record passes local screens at 0.1 ps damping
and 1600/1400 K targets. Its 120 ps damping and gradient controls retain sampling failures.
Extend both controls to 480 ps before interpreting coupling or applied-gradient sensitivity.
Keep three transverse cells, length 12, seed 829173, the potential, fractional bath width,
160000 NPT, 80000 NVT, 200000 drive, and 0.075 fs steps. Use 6400000 measurement steps.
Write `transport-l12-damping02-480ps-seed829173` with 0.2 ps damping and 1600/1400 K targets.
Write `transport-l12-delta100-480ps-seed829173` with 0.1 ps damping and 1550/1450 K targets.
Require byte-identical NPT/NVT and prepared files against each original 120 ps control.
Require matching measurement-initial states and exact first 120 ps energy/profile prefixes.
Keep all original local checks. Do not select endpoints from intermediate estimates.
For each control, compare its full conductivity estimate with the original 480 ps result.
Require both records to pass local checks and the symmetric relative difference to be below 10%.
This is an initial sensitivity screen, not statistical equivalence or independent material validation.
If a screen fails, retain the failure without selecting a preferred bath setting or changing thresholds.
Compare actual bath differences, reservoir powers, and both interior gradients alongside conductivity.

Reproduce this screen from raw records with:

```sh
scientific/antares/.venv/bin/python scripts/antares/compare_transport_baths.py \
  scientific/antares/runs/transport-l12-480ps-seed829173 \
  scientific/antares/runs/transport-l12-damping02-480ps-seed829173 \
  scientific/antares/runs/transport-l12-delta100-480ps-seed829173 \
  --output scientific/antares/bath-sensitivity-480ps.json
```

The command recalculates all three analyses and includes source hashes and physical inputs.
It rejects unmatched settings and returns exit code 1 when the declared screen fails.
The retained 480 ps screen fails because both controls retain failed local checks.

### Equal-duration fixed-width length extensions

The 480 ps three-transverse-cell L12 record passes all local screens.
The 30 ps fixed-width L24 and L48 records retain failed profile or sampling checks.
Before a length extrapolation, extend both fixed-width records to the same 480 ps duration.
Use three transverse cells, seed 829173, and reservoir width 4.424484495483921 angstrom.
Keep 160000 NPT, 80000 NVT, 200000 drive, and 6400000 measurement steps at 0.075 fs.
Keep the potential, 1600/1400 K targets, 0.1 ps damping, fit bins, and all original screens.
Write `transport-l24-fixed-width-480ps-seed829173` and `transport-l48-fixed-width-480ps-seed829173`.
Require byte-identical NPT, NVT, prepared, and measurement-initial files against each original fixed-width run.
Require exact equality of each original 30 ps energy/profile prefix.
Retain every completed record, including failures. Do not select a measurement endpoint from interim estimates.
Compare lengths only after local screens pass. Inspect both branch estimates and block variation.
Fit inverse conductivity against inverse length using L12 and L24 only if the intercept is positive.
Reserve L48 as the prediction check. Require its predicted conductivity to agree within 10% of the measured estimate.
Failure rejects this extrapolation; it does not justify changing the threshold or dropping a length.
A passing check supports this extrapolation model, not independent material validation or a defect effect.

### Vacancy potential check

Before defect transport, reproduce the source potential's neutral vacancy energies at zero temperature.
Use Erhart and Albe equation 10 at `Delta mu = 0` and Table XIV.
The unmodified Tersoff-style file does not add a separate C–C overbinding correction.
Use the table's `w/o` column: carbon vacancy 1.93 eV and silicon vacancy 4.55 eV.
These are potential-implementation targets, not independent DFT validation.

Calculate the Si, diamond-C, and 3C-SiC bulk chemical potentials with the same potential.
Subtract a matched perfect-cell energy before adding the missing-atom chemical potential.
Do not subtract an extensive reference assembled from rounded printed cohesive energies.
For carbon removal, use `mu_C_effective = (mu_SiC - mu_Si + mu_C) / 2`.
For silicon removal, use `mu_Si_effective = (mu_SiC + mu_Si - mu_C) / 2`.
Here `mu_SiC` is per SiC formula unit; elemental chemical potentials are per atom.

Use cubic cells with 3, 4, and 5 conventional cells along each edge.
Remove the atom nearest the box center on the specified sublattice.
Allow internal and isotropic volume relaxation at zero pressure.
Compare the unperturbed structure with two displacement seeds, 829173 and 829174.
Use a random displacement of up to 0.01 angstrom in each coordinate.
Retain every minimum and use the lowest energy for each size and vacancy type.
Require the two largest cells to agree within 0.02 eV.
Require agreement with the rounded potential table within 0.05 eV.
Check final pressure, force residual, atom count, and species count.
Require absolute pressure below 1 bar and maximum force norm below 0.00001 eV/angstrom.
Keep failures. Do not infer equilibrium populations or irradiation dose from this check.

### Single-carbon-vacancy workflow check

The runner supports `--carbon-vacancy` as an explicit workflow option.
Remove one carbon nearest the first heat-path midpoint before initial minimization.
Retain the original perfect lattice and the unrelaxed defective structure.
Record the removed original ID, coordinates, species, original site count, and vacancy fraction.
Compact surviving atom IDs for the unchanged default velocity initializer.
The removed ID refers to the original lattice, before compaction.
The default perfect-crystal workflow must retain byte-identical raw smoke outputs.
Test the vacancy workflow with two transverse cells and length 12, or 384 original sites.
Use 10000 NPT, 10000 NVT, 10000 drive, and 40000 measurement steps only for this workflow check.
Require 192 silicon and 191 carbon atoms after removal, with the missing site between reservoirs.
Retain all failed physical screens. This smoke run cannot qualify defect transport.
Do not publish it through the perfect-crystal lesson or include it in the perfect length extrapolation.
Production defect calculations remain subject to the perfect-control qualification below.

### Perfect-control qualification

Repeat the time-step screen at the prepared density.
Use the saved 3 by 3 by 12 prepared state for this comparison.
Run 30 ps without thermostats at 0.075 fs and 0.0375 fs.
Preserve the same positions, velocities, box, and potential in both runs.
Apply the existing energy-range and energy-drift screens without changing their thresholds.
Compare at least three cell lengths, including a larger length not used in the first extrapolation.
Use 12, 24, and 48 longitudinal cells for the first length comparison.
Keep the three-cell transverse dimensions and all stage durations fixed for this comparison.
Check transverse size, reservoir damping, and at least two applied temperature differences.
Use independent initial seeds to measure run-to-run variation.
Check whether a finite-length extrapolation is supported by the data.
Compare the perfect-crystal result with the original study and independent material evidence.
Then compare one explicit vacancy type and concentration with the perfect control.
State vacancy fraction relative to original lattice sites. Do not call it irradiation dose.
Keep the browser's diagnostic snapshots separate from qualified material-property results.

## Export for the rendered lesson

Run `export_transport.py RUN OUTPUT.json` only after the run writes metadata and final checkpoints.
The exporter recalculates the analysis from raw energy and temperature records.
It rejects incomplete time records, incorrect atom counts, and incorrect spatial-bin identities.
It retains failed physical screens so the lesson can explain a negative result.
The output includes each temperature profile, both reservoir-energy traces, and the conserved-energy change.
It also includes parameters, analysis results, and SHA-256 hashes of the source records.
Positive hot energy means energy added to the crystal.
Positive cold energy means energy removed from the crystal.
Both traces start at zero at the first retained measurement sample.
Their slopes, not their offsets, determine reservoir power.
The exported scope remains a finite-cell pilot even when its local screens pass.

## Interior fit-region diagnostic after the 480 ps length series

The complete fixed-width length series passes local screens and its reserved prediction check.
The bath-sensitivity screen still fails. Do not use this diagnostic to replace those failed screens.

Use the complete L12, L24, and L48 480 ps records. Keep reservoir powers and all raw data unchanged.
Compare the original zero-based bin indices 3–10 and 15–22 with two narrower interior regions.
Remove one bin from each end: indices 4–9 and 16–21.
Remove two bins from each end: indices 5–8 and 17–20.
Report both slopes, R-squared values, branch conductivities, and each mean relative to the original mean.
Retain source hashes and every result. Do not choose a preferred region or refit the reserved prediction.
This diagnostic has no new pass threshold. It measures estimator sensitivity and cannot qualify bulk conductivity.

## Matched-duration disjoint-seed repeat

The 480 ps length series contains one initial seed block at each length.
Extend the already declared L12 seed-929173 trajectory to 480 ps.
Do not select a different seed or stop at an intermediate result.
Retain every setting from `transport-l12-long-seed929173`, except measurement duration.
Use 6400000 measurement steps and write `transport-l12-480ps-seed929173`.
Require byte-identical NPT, NVT, prepared, and measurement-initial records against its 120 ps predecessor.
Require equality of the first 1601 energy rows and 160 temperature-profile blocks.
Analyze all 480 ps with the original 15 screens and original fit regions.
Report both complete seed estimates, their symmetric relative difference, and every failed screen.
Do not add a new agreement threshold or infer independence from distinct seed identifiers alone.
Keep the failed bath controls separate. This repeat cannot replace their qualification requirement.

After both records finish, recalculate from raw files:

```sh
scientific/antares/.venv/bin/python scripts/antares/compare_transport_seeds.py \
  scientific/antares/runs/transport-l12-480ps-seed829173 \
  scientific/antares/runs/transport-l12-480ps-seed929173 \
  --output scientific/antares/seed-comparison-480ps.json
```

The report retains preparation box dimensions, temperatures, pressures, executed seeds, and source hashes.
Its command exit code indicates report generation, not scientific qualification.

Check the completed extension against its predecessor with `scripts/antares/check_transport_prefix.py SHORT LONG --output REPORT.json`.
Use the scientific Python environment for this command.
The checker requires complete exports, equal physical settings, four identical preparation files, and exact measurement prefixes.
It permits the legacy width-provenance label when the numerical width matches.
Its pass result proves trajectory identity. It does not prove independent replication or transport qualification.

## Recorded transport positions for the browser

Use `export_transport_atoms.py` only with a complete transport record.
The exporter validates the canonical transport export before reading the trajectory.
Keep the transport snapshot kind distinct from stability records.
Retain exact positions, fixed periodic bounds, atom identities, species, snapshot times, and raw-source hashes.
Keep the first and last frames when selecting every fourth recorded snapshot.
For the 480 ps reference, this selects 161 of 641 frames at 3 ps intervals.
Keep the recorded whole-cell temperature samples separate from species colors.
Do not interpolate missing motion or describe the playback as resolved phonon propagation.

```sh
scientific/antares/.venv/bin/python scripts/antares/export_transport_atoms.py \
  scientific/antares/runs/transport-l12-480ps-seed829173 \
  web-assets/data/antares-sic-transport-l12-480ps-atoms.json
```

The browser must match the snapshot record to its canonical transport record before displaying reference labels.
Name the 12-cell seed-829173 reference when another transport comparison is selected.
Rendering a completed record does not qualify its conductivity or establish defect effects.


## Declared 1920 ps bath-sampling study

The 480 ps gradient control fails block sampling and half-record stability.
Its relative block standard error is 0.26232744. Its relative half change is 0.28729108.
The damping control fails half-record stability, with relative change 0.21679599.
The two complete reference seed records pass local checks but do not remove those failures.

Extend the reference, damping control, and gradient control to 25600000 measurement steps, or 1920 ps.
Keep every other setting, fit bin, local check, and the 10 percent symmetric-difference limit unchanged.
Use seed 829173 and retain all three complete 480 ps records as failed or passed evidence.
The directory names are `transport-l12-1920ps-seed829173`, `transport-l12-damping02-1920ps-seed829173`, and `transport-l12-delta100-1920ps-seed829173`.
Each new run must preserve its complete 480 ps energy/profile prefix and all four preparation files.
These extensions are nested trajectories, not independent repeats.

Four times the sampling would halve standard error under independent, stationary block assumptions.
Those assumptions are unverified. This scaling motivates the fixed endpoint; it does not predict a passing result.
Do not select an intermediate endpoint, change the bath setting, or average away failed local checks.
Compare only the full, matched 1920 ps results with the original analysis.
Retain all three final outcomes and raw source hashes, including failures.
If a check still fails, reassess the method and sampling evidence before declaring another extension.
Passing this study would not establish bulk conductivity, experimental agreement, or defect effects.


After all three 1920 ps records complete, run:

```sh
scientific/antares/.venv/bin/python scripts/antares/compare_transport_baths.py \
  scientific/antares/runs/transport-l12-1920ps-seed829173 \
  scientific/antares/runs/transport-l12-damping02-1920ps-seed829173 \
  scientific/antares/runs/transport-l12-delta100-1920ps-seed829173 \
  --measurement-steps 25600000 \
  --output scientific/antares/bath-sensitivity-1920ps.json
```

The comparison defaults to the original 480 ps study and accepts only the two declared durations.
It rejects mixed durations and preserves all original local checks and the 10 percent comparison limit.
The report records its measurement steps and duration explicitly.

### Declared single-carbon-vacancy finite-cell comparison

The completed 1920 ps bath study passes its unchanged local and sensitivity screens.
Its report is `scientific/antares/bath-sensitivity-1920ps.json`.
The bulk extrapolation remains inconsistent with the source-study value and independent material evidence.
This discrepancy prevents a validated bulk-material claim. It does not prevent a labelled finite-cell method comparison.

Compare the completed `transport-l12-1920ps-seed829173` reference with one explicit carbon vacancy.
Use 3 by 3 by 12 cells, 864 original sites, and 863 remaining atoms.
The vacancy fraction is 1/864 of original sites, approximately 0.115741 percent.
Use the existing midpoint selection and retain both vacancy-creation structures and the original removed-site identity.
Use seed 829173, bath seeds 829174 and 829175, and the unchanged source potential.
Keep the 0.075 fs step, 160000 NPT steps, 80000 NVT steps, and 200000 drive steps.
Use 25600000 measurement steps, or 1920 ps, without intermediate endpoint selection.
Keep 1600/1400 K bath targets, 0.1 ps damping, and the default one-twelfth reservoir width.
Each structure follows its own existing pressure-equilibration procedure. Record both resulting volumes and bath widths.
The comparison therefore includes the equilibrium-volume response to vacancy creation.
Equal seed integers do not create paired atom velocities after atom deletion and ID compaction.

Apply the same 15 local screens. Retain every failed check and the complete measurement.
Report both estimates and their ratio only after completion, with block variation and half-record stability.
No defect-effect threshold, statistical significance, concentration trend, or independent replication is declared.
One vacancy occupies one periodic heat path. Inspect both branches before interpreting their mean.
Do not relax branch agreement to accept the defective record.
Do not map this vacancy fraction to irradiation dose or Antares operating conditions.
This result cannot establish bulk conductivity, irradiation damage, or a validated material-property change.

```sh
scientific/antares/.venv/bin/python scripts/antares/sic_transport.py \
  --output scientific/antares/runs/transport-l12-carbon-vacancy-1920ps-seed829173 \
  --potential scientific/antares/sources/SiC_Erhart-Albe.tersoff \
  --measurement 25600000 --carbon-vacancy
```

After completion, use `compare_transport_vacancy.py PERFECT_RUN VACANCY_RUN --output REPORT.json`.
The tool recalculates both exports from complete raw records.
It rejects stale durations, mismatched settings, incorrect vacancy identity, and missing creation-structure hashes.
It retains branch estimates, block variation, half stability, and every failed local check.
Its exit code indicates report generation. It does not declare a defect effect or material validation.
