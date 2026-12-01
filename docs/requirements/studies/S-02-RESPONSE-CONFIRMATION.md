# S-02: Independent bounded-response confirmation

The 200000-history copper pilot meets local precision criteria in its saved result.
Its initial attempt fails MPI finalization, so require a clean repeat with a tested OFI interface before admission.
Keep the failed process exit, raw statepoint, and postmortem result unchanged.
A compiled MPI reduction/finalize probe fails with the default bridge interface.
It passes with FI_PROVIDER=tcp;ofi_rxm and FI_TCP_IFACE=en0.
A UCX setting passes a version query but fails the full transport finalization; do not use it as evidence.
Record that setting for the new runs. Do not ignore nonzero process exits.

The pilot result shows that the earlier two-million-history starting budget is unnecessary for a first confirmation.
Declare a smaller confirmation stage before sampling its independent cases.
Use 40 batches and 10000 particles per batch: 400000 histories per case.
Use independent seeds 505 and 606, depths 16 and 32, both backings, and bounded weight windows.
Use two analogue controls per backing at depth 16 with matching seeds and counts.
All twelve cases use the same current physical source and initial-material response definitions.
The pilot seed 303 does not count as independent confirmation.

Keep all earlier scientific tolerances unchanged: 5% local flux error and 10% local reaction error.
Keep the five-standard-error plus 5% seed, spatial, response, and sampling-mode compatibility rules.
Record raw response differences separately from uncertainty-aware compatibility.
A field which samples zero still fails precision admission.
A failed initial stage remains failed.
Before any extension, declare the cases and preserve their failed results.
The predefined extension is 40000 particles per batch with the same 40 batches and seeds.
An extension is a new numerical stage, not a new independent random sample or a confidence guarantee.
Use at most two native runs at once and record sampled process memory.
Keep native process failures separate from physical precision failures.

The confirmation resolves only the numerical source and initial-material reaction checks it actually passes.
It does not establish complete radioactive products, daughter paths, decay deposition, or physical validation.
