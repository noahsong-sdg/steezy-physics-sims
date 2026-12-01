# Antares simulation performance

## Evidence and decision

The 480 ps reference log reports 98.21 percent pair-force time and 0.02 percent output time.
The path is Python driver, LAMMPS time integration, then the serial Tersoff force kernel.
The kernel computes atomic forces. It is the measured performance limit.
Keep the raw output and physical settings. Test parallel force evaluation instead.

The installed LAMMPS version is 20250722. MPICH is version 5.0.2.
The machine has ten physical CPU cores. The installed OPENMP package reports serial execution only.
Three interleaved serial kernel tests give median rates of 980.13 and 979.63 steps/s.
Standard Tersoff and `tersoff/omp` therefore show no measured speed difference.
Their initial forces, energies, final temperatures, and energy drifts match exactly.

Two interleaved MPI repetitions use the same 864-atom measurement-initial state and unchanged potential.
Each test measures 10000 NVE steps at 0.075 fs per step.
NVE means integration at constant particle count, volume, and total energy, without reservoir forces.

| MPI processes | Median steps/s | Relative throughput |
| --- | ---: | ---: |
| 1 | 910.31 | 1.00 |
| 2 | 1026.73 | 1.13 |
| 4 | 1501.98 | 1.65 |

These tests use explicit TCP settings and run alongside the three existing simulations.
The individual four-process rates vary from 967.70 to 2036.25 steps/s.
An earlier default-provider test reaches 2347.40 steps/s. Keep it separate because the provider differs.
Do not promise a fixed speed improvement from these short measurements.

Initial force differences are at most 5.33e-15 eV/angstrom.
Initial potential-energy differences are at most 1.19e-11 eV.
These comparisons support initial force agreement only. They do not establish reservoir or conductivity equivalence.

## Reproduce the benchmark

The benchmark requires the scientific Python environment and its sibling `mpiexec` and `lmp` executables.
Use a new output directory for each command.
On this machine, the following explicit settings avoid the failed default network provider.
They apply only to this command. The script does not select an alternate provider automatically.

```sh
FI_PROVIDER=tcp FI_TCP_IFACE=en0 \
scientific/antares/.venv/bin/python scripts/antares/benchmark_transport_mpi.py \
  --state scientific/antares/runs/transport-l12-480ps-seed829173/measurement-initial.data \
  --potential scientific/antares/sources/SiC_Erhart-Albe.tersoff \
  --output scientific/antares/performance/mpi-new-comparison \
  --steps 10000 --repeats 3
```

The script retains each input, MPI process log, LAMMPS log, and initial force dump.
The report records source hashes, numerical differences, timing results, and MPI environment settings.
A nonzero MPI exit stops the benchmark. It does not produce a successful report from partial output.

Retained evidence:

- `scientific/antares/performance/tersoff-benchmark.json`: three serial-kernel repetitions.
- `scientific/antares/performance/mpi-benchmark.json`: original default-provider timing comparison.
- `scientific/antares/performance/mpi-script-smoke-tcp-en0/report.json`: completed 100-step MPI smoke test.
- `scientific/antares/performance/mpi-interleaved-tcp-en0/report.json`: two complete 10000-step MPI repetitions.
- Failed `mpi-script-smoke*` directories: network initialization or shutdown errors.

## Apply the result

Keep the three live serial trajectories unchanged. Their exact prefixes are required by the declared study.
The current Python runner creates directories and writes files in one process.
Launching it directly through MPI would make processes compete for the same output files.
A future MPI runner must separate rank-zero file operations from collective LAMMPS commands.
It must record process count, potential hash, software version, and the complete scientific settings.
It must pass the same numerical, reservoir, and transport checks before a new scientific comparison.

Three simultaneous four-process jobs exceed this machine's ten physical cores.
Measure total study throughput before choosing job concurrency and process count.
Do not change time steps, fit regions, sampling endpoints, or checks to obtain faster passing results.

LAMMPS documents serial and threaded OPENMP builds and recommends workload-specific timing tests:
[OPENMP package](https://docs.lammps.org/Speed_omp.html).

## Verification

- `python -m py_compile scripts/antares/benchmark_transport_mpi.py`: passed in the scientific environment.
- The documented benchmark command with `--steps 100 --repeats 1`: passed at all three process counts.
- The documented benchmark command with `--steps 10000 --repeats 2`: passed at all three process counts.
- Six direct invalid integer-boundary cases: rejected before filesystem access.
- `npm run typecheck`: passed.
- `npm run build`: passed with the existing large-chunk warning.
- `git diff --no-index --check -- /dev/null PATH`: empty output for the new script and both changed documents.

No browser source changed in this performance investigation.
The new benchmark does not establish a new scientific transport result.
