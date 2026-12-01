# Isothermal surface momentum and energy accounts

## Scope and assumptions

Declare this protocol before the campaign.
Extend the existing condensed-film particle step with gas angular momentum and explicit energy accounts.
Reuse its particle solve without changing the 432-row particle baseline.
This remains a uniform mixed-gas reference, not resolved side-wall or discharge physics.

Let gas inertia be I=i0 G, with i0=mean_mass R²/2, R=0.12 m, and mean_mass=(0.0759*6+0.9241*7) u.
Feed and all surface returns have zero mean angular momentum.
Capture removes the mean gas angular momentum per atom, not the local side-wall value m R² Omega.
Total capture remains aG across the bound/film branches.
Thus `L'=torque-(gamma+lambda+a)L` and `Omega=L/I`.
Capture transfers angular momentum to the external wall support.
Even immediate capture/release with zero net wall storage can remove momentum.

Gas temperature and feed temperature remain 500 K.
Use u=3 k T/2 as prescribed bulk energy per transferred atom.
This is a mixed-volume energy convention, not the half-range surface-flux kinetic-energy moment.
Use stationary stored-state reference energies -Es and -Ef per bound and film atom.
Set Es=2 eV and Ef=1 eV as synthetic accounting inputs, not fitted lithium binding energies.
The total stored energy is `E=uG+L²/(2I)-Es B-Ef M`.
The chosen rates need not obey detailed balance. First-law accounting does not establish thermodynamic or material validity.

## Continuous accounts

Let Krot=L²/(2I), D=dB, and Efilm be the supply-limited film return rate.
Distinguish the following powers and torque transfers:

    drive = torque Omega
    drag = gamma I Omega²
    outlet_energy = lambda (u G + Krot)
    capture_rotation = a Krot
    mixing = (i0 Omega²/2)(F+D+Efilm)
    surface_reference = (u+Es)B' + (u+Ef)M'
    wall_momentum = a L

Positive surface_reference exports energy from the declared gas/stored-state system; release can make it negative.
Mixing accounts for nonrotating feed/returns joining a rotating mixed gas.
Keep mixing separate from capture and binding. Do not label their sum as measured wall heat.
Drag energy leaves this gas model; it is not also added as gas heat.
Require `E'=drive+uF-outlet_energy-drag-capture_rotation-mixing-surface_reference`.

## Discrete identity

Use backward Euler for momentum at the particle endpoint.
Evaluate flow powers at the same endpoint.
Compute integrated surface_reference directly from changes in B and M.
Recover integrated film return using the same supply constraint as the particle step.
Keep `Dnum=I_old (Omega_new-Omega_old)²/2` separate from physical energy transfer.
The discrete energy account includes `-Dnum` on its right side.
Derive this term from the exact difference of L²/(2I); do not tune heat to force conservation.
Reject nonzero angular momentum in an empty gas and nonfinite inputs/results.

## Campaign and gates

Use the same 432 particle cases, resolutions, initial film inventories, and particle parameters as the condensed-film protocol.
Start gas rotation at rest. Set gamma=2 s^-1 and torque=2 i0*8500 per reference inventory.
Require the reused particle campaign to remain byte-identical to its retained baseline.

Require atom, angular-momentum, and discrete energy residuals below 1e-10 in their declared ledger scales.
Use the sum of absolute input/output energy accounts plus absolute initial/final stored energies for energy normalization.
Normalize angular momentum by total absolute applied and removed momentum.
Require finest numerical dissipation / positive drive work below 0.01.

Compare final speed against analytic continuous L and independent event-driven gas inventory.
Require finest independent and last time-refinement relative speed error below 0.01.
Compare drive, drag, outlet energy, capture rotation, mixing, and signed surface_reference independently.
Normalize each energy difference by max(available inventory*1 eV, absolute independent flow).
Require finest independent and last time-refinement errors below 0.005.
These budgets concern numerical accounting, not device heat or speed accuracy.

Integrate continuous flow powers independently along event-resolved Radau population trajectories.
Use trajectory tolerances 1e-10 and 1e-12 and adaptive quadrature.
Require reference energy differences below 1e-7 in the same normalization.
Test reversed torque, zero capture, capture/return at zero net storage, empty-gas rejection, and signed release energy.
Retain all failed evidence and unchanged budgets.
Keep thermal evolution, local wall moments, physical rates, half-range energy transfer, and app integration open.
