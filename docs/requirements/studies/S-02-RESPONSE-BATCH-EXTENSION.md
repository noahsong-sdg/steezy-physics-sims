# S-02: Memory-bounded response extension

Declare this rule before any extension histories start.
Keep the first confirmation campaign and its failed results unchanged.
Wait for its completed audit before selecting cases.
Select only window cases that fail the unchanged local precision gate.
If a compatibility check fails, stop this extension rule and declare a separate investigation.

Use 160 batches of 10000 particles for each selected case.
This gives the predefined 1600000-history extension with the original particles per batch.
It replaces the proposed 40-by-40000 allocation to bound particle-bank memory.
Keep the same seeds, source, geometry, material data, response functions, and weight windows.
The extension shares its initial random stream with the first stage. It is not another independent seed.
Keep the original 5% flux and 10% reaction precision limits.
Keep all existing compatibility limits unchanged.
Retain unselected cases by their exact result hashes in a new composed campaign.
Record selected case identities and failed-result hashes before transport starts.

Archive the original response code before adding the batch-count parameter.
Record both source versions and the original campaign hash.
Verify historical source bytes through the explicit archive mapping.
Do not modify old dependency receipts or replace failed results.
Require an exit code of zero before reading a result for admission.
Use the tested TCP/RxM provider and en0 interface.
Use at most two native processes at once.
Record sampled native memory separately from a measured peak.

These checks cover initial-material reaction estimates for the stated source.
They do not establish complete activation chains, measured source accuracy, or deposited decay heat.
