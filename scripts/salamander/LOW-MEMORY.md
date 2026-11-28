# Local runs with low memory use

SALAMANDER, OpenMC, MOOSE and NJOY run in the existing native Conda environment.
Docker is not part of this execution path. Do not start Docker for these runs.

Run one scientific case at a time. Finish a stage before starting the next stage.
Use one native solver thread. The transport and thermal launchers already set `OMP_NUM_THREADS=1`.
For direct Python calculations, set these variables before Python starts:

```sh
export OMP_NUM_THREADS=1
export OPENBLAS_NUM_THREADS=1
export MKL_NUM_THREADS=1
export VECLIB_MAXIMUM_THREADS=1
export NUMEXPR_NUM_THREADS=1
```

Evaluation reconstruction now defaults to one job. Use `--jobs 1` explicitly in recorded commands.
A larger `--jobs` value starts concurrent evaluated-data reconstruction and increases peak memory.
The retained version-6 campaign scripts used two concurrent processes. Keep those scripts as historical evidence.
For new campaigns, run their cases sequentially rather than copying their parallel runner unchanged.
Do not run coverage, inventory, heating-bound and native thermal campaigns at the same time.
Do not change histories, mesh resolution, reaction coverage or physical tolerances to reduce memory use.

## File integrity checks

The shared `radiation_accounting.sha` function previously used `Path.read_bytes()`.
That allocated a complete nuclear-data file before hashing it.
It now uses `hashlib.file_digest` with a bounded read buffer.
The digest and stale-input rejection behavior remain the same.
This keeps provenance checks without caching potentially changed files or skipping verification.

A fresh-process check on the retained 226499549-byte neutron archive measured:

| Measurement | Previous implementation | Bounded implementation |
| --- | ---: | ---: |
| Maximum resident size | 486653952 bytes | 261111808 bytes |
| Peak memory footprint | 397968728 bytes | 175588600 bytes |

The maximum resident size fell by about 215 MiB, or 46%.
Both runs returned SHA-256 `ed106bfddb537cf46ac944536baec3b03b08d92a8efd97ff4e782531a82f99f3`.
These measurements cover this hashing process, not a full transport or inventory campaign.
The remaining process baseline includes scientific Python imports.
Logs: `/Users/noahs/Developer/fusion-framework-benchmark/hash-memory-{before,after}.log`.

Changing source code changes provenance hashes. Retain earlier results and their original input hashes.
Do not relabel an earlier qualification result as a fresh run of the changed source.

## Host inspection

The inspected Docker daemon was unavailable. Its network helper used about 0.8 MiB of resident memory.
The Apple container service listed no running containers.
No SALAMANDER scientific job was running during the inspection.
Desktop applications and an active Blender render accounted for the largest visible resident processes.
The Mac reported about 7.3 GiB of swap in use. Swap use alone does not measure current memory pressure.
Existing scientific jobs and unrelated applications were left running.

Verification: 58 Python tests passed, including three file-hash regression tests.
`npm run typecheck`, `npm run build` and `git diff --check` passed.
The build retained its existing large-chunk warning.
