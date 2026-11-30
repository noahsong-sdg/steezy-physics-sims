# S-01: Finite radial outlet regions

## Physical question

How does the prescribed extraction region change purity, recovery, throughput, and inventory?
Retain the steady reference temperature, rotation, masses, feed composition, and diffusivity.
Use x = r squared / R squared.
Feed remains uniform in volume with total rate 1/tau.
Set product removal to k in 0 <= x < w and tails removal to k in 1-w < x <= 1.
Set k = 1/(2 w tau); remove nothing elsewhere.
Use w = 0.125, 0.25, and 0.5 and tau = 0.05, 0.5, and 5 seconds.
These are prescribed finite regions, not solved physical outlet apertures.
The integral of removal coefficient remains 1/tau.
Actual inventory and mean residence time need not stay fixed.
The case w=0.5 must recover the existing uniform-removal model.

Use the same implicit radial flux solve with a removal rate for each cell.
Accumulate removal from the new inventory, consistent with backward Euler.
Keep one separate species ledger for feed, remaining gas, product, and tails.
Use 32, 64, 128, and 256 cells, all aligned with region edges.
Run for 60 tau with 8192 steps.
Before interpreting steady results, require total outlet rate to match feed within 1e-8 relative.
Require maximum finite-time species-ledger error below 1e-9.
Require finest versus previous-grid relative differences below 0.002 for purity, recovery, rate, and total inventory.
Compare w=0.5 to the independently checked continuum reference with relative error below 0.002.
Reject stale schemas, missing/duplicate cases, nonfinite values, and undeclared settings.
Retain failures without changing thresholds.

No physical outlet flow, wall capture, discharge coupling, or device throughput is qualified.
Do not convert normalized inventory rates into kilograms per day without an applicable physical inventory.
