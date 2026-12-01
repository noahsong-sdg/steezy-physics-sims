# Offline beam-target transport

For activation and cooldown progress, see [Activation status](ACTIVATION-STATUS.md) and [Activation data repair](ACTIVATION-TAIL.md).
These reports distinguish emitted energy, deposited heat and results approved for app use.
The latest continuation is [Charged decay emission and thermal comparison](CHARGED-BOUND.md).

This case exports the app's material-mode defaults into SALAMANDER/OpenMC inputs.
Both material cases use transported neutron/photon heating.
The app shows recorded cases under Target → References → SALAMANDER beam-target reference.
For live fixed-source heating, select Target → Settings → Radiation heating and choose either backing.
Read [LIVE-RADIATION.md](LIVE-RADIATION.md) for current scope, convergence and reproduction.
Read [ACTIVATION-STATUS.md](ACTIVATION-STATUS.md) for new leakage and delayed-photon diagnostics and the remaining coverage gaps.
Read [CONTROLLER-STATUS.md](CONTROLLER-STATUS.md) for current controller checks and publication instructions.
Read [FILM-THERMAL-RESULTS.md](FILM-THERMAL-RESULTS.md) for native sampling and combined-temperature verification.
The neutron film field now passes its checks. Remaining secondary film deposition has a separate thermal sensitivity bound.
[RESULTS.md](RESULTS.md) retains the initial collision-only study and its unresolved film-heating gate.

## Scope and assumptions

- Beam: 100 keV D+, 10 mA, uniform circular area of 0.01 m².
- Film: 1 μm, 1e21 LiT formula units/m², equal Li7 and H3 atom inventories.
- Preserve both film thickness and column. Do not substitute bulk LiT density.
- Backing: 1 mm. Cases: pure copper and a 316 stainless reference composition.
- Copper density: 8.96 g/cm³. Stainless density: 8.0 g/cm³. These are explicit scenario inputs.
- Stainless mass fractions use certified central values from NIST SRM 1155a, Table 1.
  Normalize the listed constituents. Omit trace and reference-only constituents.
  Source: https://tsapps.nist.gov/srmext/certificates/1155a.pdf
- Backing radius equals the illuminated radius. The drawing's larger rim has illustrative dimensions.
- The vessel, coolant tubes, and other illustrative parts are excluded.
- Each source bin uses the app's reaction probability and conditional mean neutron energy.
  Source positions are uniform within each depth bin. Directions are isotropic in the laboratory frame.
  This preserves the existing display approximation. It does not resolve physical energy-angle correlations.
- Photon transport is enabled. `heating` uses the collision estimator.
  Secondary electron energy deposits locally (`electron_treatment=led`). Electron transport remains unresolved.
- The mesh maps cell-integrated heating. It does not solve temperature or provide thermal feedback.

The exported neutron power is 0.0702164662 W. Film heat from charged particles is 14.4655544 W.
Transmitted beam power is 985.5516545 W. Keep these heat sources separate to prevent double counting.
Do not present neutron heating alone as full target heating.

## Corrected errors

HIT syntax validation passed. The first SALAMANDER smoke run failed before transport:

```text
*** ERROR ***
/Users/noahs/Developer/fusion-framework-benchmark/runs/beam-copper-smoke/transport.i:10.5:
Mesh/disk/quad_subdomain_id: quad_subdomain_id must not equal tri_subdomain_id

Abort(1) on node 0 (rank 0 in comm 0): application called MPI_Abort(MPI_COMM_WORLD, 1) - process 0
ERROR conda.cli.main_run:execute(149): `conda run /Users/noahs/Developer/SALAMANDER/salamander-opt -i transport.i` failed. (See above for error)
```

Full log: `/Users/noahs/Developer/fusion-framework-benchmark/runs/beam-copper-smoke/run.log`.

Cause: the disk generator requires distinct triangle and quadrilateral block IDs.
The input assigned both to zero. This is a mesh-construction error, not a transport result.
In simple terms, two different element groups shared an ID that must distinguish them.
The fix preserves distinct disk IDs, then maps both IDs into each material during extrusion.
This changes mesh labels without changing physical geometry. The corrected copper smoke run passed.

The user authorized correction of routine input errors after this initial stop.

The first stainless input requested C12, but the installed library provides natural carbon as C0.
The exporter expanded elements before selecting its nuclear-data library.
In simple terms, it requested an isotope that this dataset does not contain.
It now selects that library first. OpenMC then chooses the available natural-carbon representation.
This uses the library's own composition rules instead of manually replacing isotopes.

The particle heating breakdown originally omitted electron and positron deposition.
OpenMC deposits their energy locally, even when it does not transport them.
The breakdown now includes all four particle categories. Their sum matches total heating.
The total heating tally itself already included this energy.

The JSON reader now converts NumPy integer metadata to Python integers before serialization.
This preserves the actual statepoint settings without changing the simulation.
The simulation had completed, but its report could not be saved.
An explicit integer conversion fixes the affected fields without a general custom JSON encoder.

## Completed checks

- `tsx scripts/salamander/export-source.ts`: passed; source rate and energy totals agree with the app.
- `python -m unittest discover -s scripts/salamander -v`: passed, including both material exports and stale source rejection.
  The exporter now reuses its cell filter, which also removes the duplicate-filter warning.
- `hit validate .../beam-copper-smoke/transport.i`: passed syntax validation.
- Historical failed runs remain in separate directories. New runs do not replace their evidence.
- Both materials: 40 successful transport runs completed. Backing gates pass; the film spatial gate fails.
- `npm run typecheck`: passed.
- `npm run build`: passed; Vite reported large output chunks.

Convergence evidence and gate results are recorded in the study report.

## Reproduction

Run from the app root. Use the existing isolated `moose` environment.
The matching OpenMC Python package and its `endf` dependency were installed in that environment.

```sh
./node_modules/.bin/tsx scripts/salamander/export-source.ts /tmp/beam-source.json
/Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scripts/salamander -v
```

`beam_target.py` creates a new directory and refuses to overwrite an existing run.
Run the complete study with:

```sh
/Users/noahs/Developer/salamander-env/envs/moose/bin/python scripts/salamander/convergence.py
```

The study resumes completed cases from `runs.json`. It preserves a failed directory and uses a separate retry directory.
It rejects resumed cases whose source snapshot differs from the current export.
Study files: `/Users/noahs/Developer/fusion-framework-benchmark/beam-target-convergence/`.

## Historical initial study protocol

The study compares 100, 400, and 1600 source bins with three independent seeds.
It uses 30 batches at 1000, 10000, and 100000 particles per batch.
It checks material heat, depth heat, and particle contributions with their standard errors.
It refines mapping sectors from 32 to 64 to 128 and depth tallies from 8 to 16 bins per material.
Transfer checks account for Cardinal's rounded `EV_TO_JOULE=1.6022e-19` constant.
The constant occurs in `cardinal/include/base/OpenMCCellAverageProblem.h`.
Its difference from the SI conversion is approximately 0.00146%.
Report empty tally bins as unresolved; zero variance without scored events does not prove convergence.
The thin film may require variance reduction to resolve rare collisions.

The later film study completed combined thermal and coupling checks before app integration.
Current results and limitations are in [LIVE-RADIATION.md](LIVE-RADIATION.md).
