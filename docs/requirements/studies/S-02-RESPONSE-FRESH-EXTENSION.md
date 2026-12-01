# S-02: Fresh capture-precision extension after failed restart test

The fixed-source restart pilot does not reproduce an uninterrupted calculation.
Differences are substantial, not roundoff. Do not use restart for precision admission.
The installed shared-secondary-bank path uses a cumulative track counter for random seeds.
Its restart reader does not restore that counter from the statepoint.
The pilot rejects the proposed continuation before any production histories use it.
Keep the failed pilot and its original protocol unchanged.

Use fresh transport for the two failed copper seed-505 cases only.
Run 320 batches of 10000 particles, for 3200000 histories per case.
If a case still fails the unchanged precision gate, preserve it before a fresh 640-batch calculation.
Keep geometry, materials, physical source, weight windows, and seed unchanged.
These stages share random-stream prefixes. Do not call them independent seeds or pool their history counts.
Keep all original precision and compatibility limits unchanged.
Archive the previous response source and verify it against the failed stage receipt before modifying the batch-count guard.
Require successful native exits, complete raw identities, and a fresh composed-campaign audit.
Use at most two native processes at once and the tested TCP/RxM environment.
Keep physical qualification and app admission false.
