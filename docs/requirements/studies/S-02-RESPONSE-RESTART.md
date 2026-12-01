# S-02: Retained-history capture extension

The first extension retains two failed local capture gates: 10.44% and 10.59%.
Keep those results and their completed audit unchanged.
All other local scores and all compatibility comparisons pass.

Before production continuation, test fixed-source restart against an uninterrupted calculation.
Use the retained copper depth-16 model, seed 505, and 200 particles per batch.
Run eight batches, restart to sixteen, and compare with a fresh sixteen-batch calculation.
Require identical direct and response means, errors, tally sums, and squared sums.
Verify geometry, materials, source, tally identities, and native exits.
This small test establishes restart reproducibility, not reaction precision.

If the restart test passes, continue only the two failed copper seed-505 cases.
Keep 10000 particles per batch and all physical and sampling settings unchanged.
Extend the original 160 batches to 320 batches, for 3200000 histories.
If either still fails precision, retain that stage and continue that case to 640 batches.
The next stage then contains 6400000 histories, not additional independent samples.
Preserve every parent statepoint and result identity.
Keep the 5% flux, 10% reaction, and original compatibility limits unchanged.
Do not pool history counts twice or treat a restart as another random seed.

Copy existing geometry, material, and tally XML bytes exactly.
Change only the batch count and final statepoint batch in settings XML.
Require identical seed and particles per batch before native restart.
Require the saved realization count and restart batch to agree with the parent receipt.
Record the installed restart implementation and executable identities.
Use at most two native processes at once and the tested TCP/RxM environment.
Keep physical qualification and app admission false.
