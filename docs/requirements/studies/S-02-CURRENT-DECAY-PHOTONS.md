# S-02: Current-target decay-photon control

Use the completed current-target inventories. Verify their dependencies and compressed histories before source construction.
Require the nominal conditional unsupported-path probability below 1e-9 for each inventory.
Record the branch-envelope probability separately. A failed branch check prevents a complete activation claim.
Use the evaluated photon spectra at 10 and 15 seconds.
Keep each cylindrical inventory region separate in space.
Normalize photon number once. Convert tally energy to watts with the total photon rate.

For each backing, use inventory seed 808 and energy grid 2.
Run 40 batches of 2500 photons, transport seed 111.
Refine to 40 batches of 10000 photons, transport seed 222.
At 15 seconds, add inventory seed 707 and energy grid 1 with the fine photon settings.
This gives ten fresh transport cases. Do not use statepoint restart.

Score target deposition, whole-assembly deposition, and outward photon energy at the single vacuum sphere.
Require emitted photon power to equal deposited plus escaped power within five summed standard errors plus 1e-15 W.
Compare refined total target deposition within five summed standard errors plus 5% of the larger estimate.
Apply the same compatibility test to the combined neutron-seed and energy-grid control.
Keep empty bins distinct from upper bounds. Keep charged emission distinct from deposited energy.

These controls apply to the nominal evaluated inventory. The residual-state envelope remains a separate sensitivity.
They do not establish complete isomer production, charged-particle ranges, measured device agreement, or live solver admission.
