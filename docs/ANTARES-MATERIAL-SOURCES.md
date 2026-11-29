# SiC benchmark source trail

Checked on 26 November 2026, Pacific time.

## Original study

Wang et al., Molecular dynamics study of effects of point defects on thermal
conductivity in cubic silicon carbide, Acta Physica Sinica 71, 036501 (2022).
DOI: https://doi.org/10.7498/aps.71.20211434
Publisher: https://wulixb.iphy.ac.cn/en/article/doi/10.7498/aps.71.20211434

The original PDF was downloaded and inspected, including the rendered methods page.
Local file: scientific/antares/sources/wang-2022.pdf.
SHA-256: `2ffb5b03abaac57e40b141c1b0c20c37c364a750b804099c2f01cbf85c180be7`.

The study uses equilibrium molecular dynamics (MD) and heat-current correlations.
Its potential is Erhart and Albe, Physical Review B 71, 035211 (2005).
The cubic cells contain 512, 1000, 1728, or 2744 atoms, with periodic boundaries.
The time step is 0.3 fs. The temperatures are 600 K and 1500 K.
The pressure and temperature equilibration lasts 160000 steps, or 48 ps.
The energy-conserving stage lasts at least 32 million steps, or 9.6 ns.
The study samples every 20 steps and uses correlation times of at least 15 ps.
It reports at least 20 independent runs.
At 1500 K, it reports 67.8 W/(m K) for the perfect 1728-atom cell.
These are source-reported values, not local results.
The paper does not provide the original input deck or random seeds.

## Potential and environment

The potential file comes from the official LAMMPS repository:
https://raw.githubusercontent.com/lammps/lammps/stable/potentials/SiC_Erhart-Albe.tersoff

Local file: scientific/antares/sources/SiC_Erhart-Albe.tersoff.
SHA-256: `f883a88f364bcdfce8733d91d6068b2920e9de05ddc99afb78fb914e0278df53`.
Its header identifies the same Erhart-Albe reference as the study.
The hash identifies the downloaded bytes because the stable URL can change.

An isolated Python 3.12.13 environment runs LAMMPS version 20250722.
The requirements file records the compute packages.
MPICH supplies the runtime library required by this LAMMPS package.
No system library or global Python environment was changed.

## Transport method gate

Stock heat/flux with stress/atom is not accepted here as a verified Tersoff heat current.
The documented centroid/stress/atom alternative does not support this many-body pair style.
Official restriction: https://docs.lammps.org/compute_stress_atom.html#restrictions

Fan et al. derive and test a many-body heat current:
https://arxiv.org/abs/1503.06565
Poulos et al. describe a corrected LAMMPS implementation:
https://arxiv.org/abs/2509.26044v2
Their manuscript states that modified files are available on request.
No request has been sent, and those files have not been obtained.

Inference: matching a published conductivity with an unverified current would not establish correctness.
Resolve the current implementation or use independently measured thermostat energy transfer.
The latter requires a separate finite-length and applied-gradient study.
Do not call that alternative an exact reproduction of the equilibrium study.

## Stability pilot protocol

This protocol was written before the first local MD run.
Run a perfect 512-atom periodic crystal at 1500 K with the source potential.
Use 160000 equilibration steps and 100000 energy-conserving steps at 0.3 fs.
Use seed 829173. Repeat at 0.15 fs for the same physical duration.
The initial lattice parameter, 4.36 angstrom, is a local setup assumption.
The thermostat and pressure damping times, 0.03 and 0.3 ps, are local choices.
These settings are not recovered author inputs.

Keep the generated input, log, trajectory, final structure, and summary.
Check atom count, finite outputs, temperature, energy variation, and energy drift.
Before transport runs, require mean temperature within 5% of 1500 K.
Require absolute energy drift below 0.001 meV/(atom ps).
Require energy variation below 0.1 meV/atom.
These are local screening criteria, not experimental uncertainty bounds.
Compare both time steps before accepting the stability screen.
Use measured runtime to estimate the cost of the full source protocol.
A passing stability screen does not prove transport convergence or potential accuracy.

## Recorded stability results

Both runs completed with 512 atoms and a 30 ps energy-conserving stage.
The raw-record checker passed atom count, species count, finite values, temperature, and the initial crystal-structure screen.

| Time step | Mean temperature | Energy range | Energy drift | Result |
| --- | --- | --- | --- | --- |
| 0.3 fs | 1474.16 K | 0.27344 meV/atom | -0.006584 meV/(atom ps) | Energy range and drift failed |
| 0.15 fs | 1453.80 K | 0.05859 meV/atom | +0.001260 meV/(atom ps) | Energy drift failed |

The smaller time step reduced the observed errors but did not pass every declared criterion.
The final volumes differ: 5548.26 and 5491.21 cubic angstrom, respectively.
The mean pressures are -5017.89 and +19517.00 bar, respectively.
The runs therefore do not isolate time-step effects at an identical density and initial state.
Inference: compare time steps from one common equilibrated state before attributing the difference to integration error alone.
Do not relax the recorded thresholds to make these results pass.
Neither run qualifies the transport estimator or provides a conductivity result.

### Common-state time-step comparison

Use the completed 0.15 fs run's final.data as the common initial state.
Its SHA-256 is `e465e4668152a3eb82c03b04ac6b68988e4d79d221bec9e0d412ea15cb21af31`.
Preserve its positions, velocities, and volume. Do not minimize or create new velocities.
Run 30 ps at each time step: 0.3, 0.15, and 0.075 fs.
Use 100000, 200000, and 400000 steps, respectively.
Apply the original energy-screen thresholds without changes.
Also verify identical initial atom identities, positions, velocities, and box bounds from the raw trajectories.
The runner now records more output digits to separate integration drift from text-rounding error.
This comparison diagnoses integration error at the saved density.
It does not establish zero-pressure transport properties.

The first comparison runs completed their dynamics but could not parse their energy files.
The custom numeric format omitted spaces between adjacent columns.
The format now includes a leading space before each value.
An integration regression test runs the corrected writer and reads all four numeric columns.
The same test independently recalculates retained snapshots and compares their energy with the direct record.
The recovered values agree within the test tolerances: relative 1e-10 and absolute 1e-7.

The comparison analysis uses recalculated energies from the retained full-precision snapshots.
The original malformed files remain unchanged for diagnosis.
The recovered records sample every 1000 steps, rather than every 100 steps.
Energy ranges therefore describe retained samples; they do not bound errors between those samples.
The analysis records identify this recovery and its reduced sampling density.

The common-state report verifies identical initial atoms, box, initial energy, and 30 ps duration.
All three initial energies are -3058.36514705673 eV.

| Time step | Energy range, meV/atom | Drift, meV/(atom ps) | Declared screens |
| --- | --- | --- | --- |
| 0.3 fs | 0.201256 | -0.000231 | Range failed |
| 0.15 fs | 0.062718 | -0.001464 | Drift failed |
| 0.075 fs | 0.013431 | +0.000366 | All passed on retained samples |

Use 0.075 fs as a candidate for the next transport pilot.
This is a local numerical choice, not the source study's time step.
The common state retains approximately 1.9 GPa of mean pressure.
Prepare and check the mean density before claiming zero-pressure material properties.
The browser still shows the original failed run as an explicit numerical-check example.

## Time-step check at the prepared transport density

Two 30 ps NVE runs now start from the same 864-atom prepared transport state.
The source checkpoint SHA-256 is `5b6f9bc1405d5e4f961e19cbd039141868070490aeca70ab6eb2f8e4db44989a`.
Their initial energy is −5143.15490735569 eV.
The comparison verifies identical atoms, box, initial energy, and physical duration.
The report is `scientific/antares/runs/prepared-comparison.json`.

| Time step | Sampled energy range, meV/atom | Drift, meV/(atom ps) | Declared local screens |
| --- | --- | --- | --- |
| 0.075 fs | 0.0092421 | −0.00013989 | All passed |
| 0.0375 fs | 0.0026083 | +0.000002999 | All passed |

Both raw-record checkers and the common-state comparison returned exit 0.
This supports local integration stability at the prepared density.
It does not establish time-step convergence of conductivity.
No transport coefficient was calculated in these thermostat-free numerical checks.

The rendered atom view can select both prepared runs and the original failed pilot.
The prepared exports select actual frames at matching 0.3 ps intervals, without interpolating positions.
Their source frame counts are 401 and 801. Both exported records contain 101 frames.
Every temperature sample remains in each export.
The JSON records include the raw trajectory hash and the frame-selection stride.
The original pilot differs in density and box, so only the prepared pair isolates the time step.

Export the completed, checked records with these commands:

```sh
scientific/antares/.venv/bin/python scripts/antares/export_sic_pilot.py scientific/antares/runs/prepared-l12-dt0075 web-assets/data/antares-sic-prepared-0075.json --snapshot-stride 4
scientific/antares/.venv/bin/python scripts/antares/export_sic_pilot.py scientific/antares/runs/prepared-l12-dt00375 web-assets/data/antares-sic-prepared-00375.json --snapshot-stride 8
```

For transport, use independently tallied reservoir energy transfer to avoid the unresolved instantaneous-current implementation.
This is a non-equilibrium method, not a reproduction of the source's equilibrium estimator.
Official method description: https://docs.lammps.org/Howto_kappa.html
The periodic geometry requires two heat-flow paths and the corresponding factor of two.
Check reservoir energy balance, steady temperature profiles, applied-gradient effects, and cell-length effects before reporting conductivity.

The browser shows the 0.3 fs run as a failed numerical stability test.
Its 101 snapshots cover 0 to 30 ps at 0.3 ps intervals.
These intervals do not resolve individual atomic vibration periods.
The renderer uses discrete recorded positions, without interpolated paths.
The temperature plot contains all 1001 recorded samples.

## Reproduce the local pilot

Use Python 3.12 and the locked requirements in scripts/antares/requirements.lock.
Download the potential from the official URL above.
Keep its filename and verify the recorded hash.
The runner rejects a different potential hash and an existing output directory.

```sh
uv venv scientific/antares/.venv --python 3.12
uv pip sync --python scientific/antares/.venv/bin/python scripts/antares/requirements.lock
scientific/antares/.venv/bin/python scripts/antares/sic_pilot.py --potential scientific/antares/sources/SiC_Erhart-Albe.tersoff --output scientific/antares/runs/stability-dt030
scientific/antares/.venv/bin/python scripts/antares/check_sic_pilot.py scientific/antares/runs/stability-dt030
scientific/antares/.venv/bin/python scripts/antares/export_sic_pilot.py scientific/antares/runs/stability-dt030 web-assets/data/antares-sic-pilot.json
```

Use a new output directory if the recorded run already exists.
The checker exits with status 1 when a stability criterion fails.
Keep the failed record for diagnosis.
For the comparison, use `--timestep-fs 0.15 --equilibration 320000 --production 200000`.
The measured total runtimes were 211.13 and 435.26 seconds, with concurrent runs.
At the measured 512-atom rate, twenty 32-million-step runs would require approximately six days.
The source study uses larger cells, so that estimate is only a lower-order cost guide.
It is not a measured runtime for the full study.

## Material relevance

https://art.inl.gov/programs/triso-fuel-qualification/ identifies the five generic TRISO layers.
It identifies SiC as a structural layer and fission-product barrier.
This does not identify Antares-specific microstructure.
Do not substitute a fitted conductivity curve for an atomistic calculation.

## Zero-temperature implementation check

The potential authors provide a separate check in Table XII of the original paper.
Source: https://materialsmodeling.org/assets/publications/ErhAlb05a.pdf
Local file: scientific/antares/sources/erhart-albe-2005.pdf.
SHA-256: `97b2c5ff2fa05bbe122d6d2cb9a39c7c11409bfb118b77be47e40aed1fe60975`.
PDF page 11 was rendered to verify the table columns.
The comparison uses the authors' potential results, not their experimental column.
The declared tolerances are 0.002 angstrom, 0.002 eV/atom, and 2 GPa.

`check_sic_static.py` minimizes a periodic 216-atom crystal at zero pressure.
It calculates bulk modulus from pressure derivatives at two volume strains and from energy curvature.
The strain and estimator checks each require agreement within 0.1 GPa.
Inputs, the minimized state, the volume scan, and the report remain in `scientific/antares/runs/static-source-check`.

| Quantity | Paper, potential column | Local result |
| --- | --- | --- |
| Lattice parameter, angstrom | 4.359 | 4.359328 |
| Cohesive energy, eV/atom | −6.340 | −6.339174 |
| Bulk modulus, GPa | 224 | 224.2026 |

All declared checks pass.
The energy-curvature modulus is 224.2044 GPa.
This verifies a local implementation baseline. It does not validate phonon transport or vacancy effects.

Table XIV also shows a defect-model limitation at the paper's stated chemical-potential reference.
Its potential carbon-vacancy energies are 1.90–1.93 eV, compared with DFT values of 4.2–5.11 eV.
The silicon-vacancy value is 4.55 eV, compared with DFT values of 8.01–8.2 eV.
Do not infer equilibrium defect populations from this potential without further validation.
The transport comparison must use a prescribed vacancy fraction, not a predicted irradiation dose.

### Local vacancy implementation check

Equation 10 and Table XIV were inspected in the original rendered paper.
The local check uses neutral defects at `Delta mu = 0`.
It calculates elemental bulk references with the same potential and subtracts a matched perfect-cell energy first.
This avoids an extensive error from the rounded printed cohesive energies.
The targets and convergence limits were recorded in the transport protocol before the calculation.

`check_sic_vacancies.py` checks both vacancy species in 216-, 512-, and 1000-site perfect cells.
Each size uses an unperturbed start and two independent small-displacement starts.
All structures allow internal and isotropic volume relaxation at zero pressure.
These displacement starts explore local relaxation. They are not finite-temperature MD replicas.

| Perfect lattice sites | Carbon-vacancy energy, eV | Silicon-vacancy energy, eV |
| --- | ---: | ---: |
| 216 | 1.9009155 | 4.5525304 |
| 512 | 1.9034921 | 4.5542750 |
| 1000 | 1.9046399 | 4.5550466 |

The entries are the lowest retained minimum for each size and species.
The two largest sizes differ by approximately 0.00115 eV and 0.00077 eV, respectively.
All eight declared implementation checks pass in `scientific/antares/runs/vacancy-source-check-r3/verification.json`.
Inputs, initial structures, final structures, and every minimum are retained beside that record.
The earlier command-error and incomplete-relaxation attempts remain in their separate output directories.
Passing the potential table check does not resolve its discrepancy with the source-reported DFT energies.
It does not establish equilibrium vacancy populations, defect scattering, or thermal conductivity.

## Independent measurement source inspected

Goela, Pickering, and Burns, *Chemical vapor deposited SiC for high heat flux applications*, SPIE 2855, November 1996.
The file URL contains 1991, but the inspected document identifies the 1996 proceedings.
Source: https://wp.optics.arizona.edu/optomech/wp-content/uploads/sites/53/2016/10/Goela-1991.pdf
Local file: scientific/antares/sources/goela-high-heat-flux.pdf.
SHA-256: `039dd8b4e539bef8035ede8be88cfa46057ef49da54c4075c75458fb60624f1b`.

PDF pages 2–4 were rendered and inspected because the document has no useful searchable body text.
The specimens are polycrystalline beta-SiC, with reported average grain sizes of 5–10 micrometers.
Figure 2 compares samples from two furnace areas.
The authors derived conductivity from laser-flash diffusivity, heat capacity, and room-temperature density.
The plotted endpoints at −150 and 1800 degrees Celsius use extrapolated diffusivity.
This is independent material evidence, but it is not a perfect-crystal simulation benchmark.
Two local marker-center readings now bracket 1500 K. They have not qualified the local calculation.
Keep temperature units, specimen differences, and measurement uncertainty explicit in any later comparison.
The Taylor, Groot, and Ferrier report cited by Wang remains unretrieved.

### Retained Figure 2 reading

The original PDF page 4, printed page 5, contains the CVD-SiC conductivity plot.
The local pixel record is `scripts/antares/goela-figure2-pixels.json`.
It retains the render command, axis anchors, selected marker-center bounds, and PDF hash.
The two overlapping specimen series are not separated into independent data points.
The axis-reading tolerance is a local assumption of one pixel.
The marker-center bounds are local reading assumptions, not source-reported error bars.

Run `scientific/antares/.venv/bin/python scripts/antares/digitize_goela.py scientific/antares/sources/goela-high-heat-flux.pdf scientific/antares/runs/goela-figure2-reference.json`.
The script rejects a different source hash. It converts 1500 K to 1226.85 degrees Celsius.
Linear interpolation between the selected markers gives approximately 64 W/(m K).
The selected pixel-corner envelope is approximately 56–71 W/(m K).
That envelope excludes experimental error and interpolation-model error. It is not a confidence interval.
The record provides independent material context, not a perfect-crystal or finite-cell validation target.
Do not tune the local potential, length correction, or sampling duration to this reading.

The original Taylor report was not recovered during the additional title and report-number searches.
The Nilsson 1997 DOI, `10.1068/htec142`, redirected to a publisher page-not-found response.
No numerical values were taken from search summaries or secondary citations.

## Nanoscale transport interpretation source

Li et al., https://arxiv.org/abs/1905.11024.
The original text and equations 1–4 were inspected.
Local PDF: scientific/antares/sources/li-2019-boundaries.pdf.
SHA-256: `ff81358d08caadf12e797dac32f8904255b2944b304f44400f833c932f60022e`.
The transport protocol records its implications and the different boundary conditions.
The existing gradient estimates remain diagnostics with all original failed screens.
The analysis now reports reservoir-to-reservoir conductance as an additional finite-cell diagnostic.
It uses measured bath temperatures and the two periodic paths. It does not replace the original screens.
