# Strict target scheduling continuation

Declare before the continuation on 30 November 2026.
Preserve the sequential campaign at a completed level boundary.
Record its process stop and receipt hash in a separate checkpoint file.
Retain its receipt and all completed level files without changes.

Continue the same 18 input cases and the same two numerical levels in a new folder.
Reuse completed levels only after source, input, backend, receipt, and level hashes pass.
Use four independent case processes with one BLAS/OpenMP thread each.
This changes scheduling only. Keep the physical model, grids, time steps, eight exclusions, and acceptance limits unchanged.
Run the independent final audit on all 36 retained level files.
The initial machine has 10 logical CPUs and 32 GiB of physical memory.
Four workers limit solver memory to approximately 1 GiB, based on the first sequential solves.
Record measured memory separately; do not treat this estimate as a measured bound.
