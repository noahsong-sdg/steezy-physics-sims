# S-02: Importance window input-format correction

## Cause and correction

The pilot completed, but the first CE launch rejected zero cutoff in XML.
The native reader rejected the input before transport started.
Retain that failed launch and its original inputs.
Use a separate HDF5-window comparison with the same pilot and declared budgets.
The native HDF5 reader supports the zero value without an executable change.
Copy the pilot file and change only the three declared window controls.
Verify unchanged meshes, energy bounds, and lower/upper window bounds after reading the copy.
Use separate output directories and record the copied file identity.

The original protocol remains unchanged.
Use its precision limits and run budgets.
