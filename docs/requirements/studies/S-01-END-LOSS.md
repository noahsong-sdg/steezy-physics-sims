# S-01: End-loss charge and energy constraint

## Question and source

Can the current-study energy candidates sustain a prescribed ion population after end-wall electron losses are included?
Use a conditional floating, absorbing, non-emitting, planar sheath.
Assume Maxwellian electrons and cold, singly charged ions at the sheath entrance.
Take the magnetic field normal to the end surface.
Do not apply this sheath model to cross-field side-wall transport.

[Goebel and Katz, Appendix C, equations C-1 through C-5](https://descanso.jpl.nasa.gov/SciTechBook/series1/Goebel_AppC_EnergyLoss.pdf)
distinguish electron energy removed from the plasma from electron energy deposited at the wall.
The removed energy is 2 Te + phi eV per escaping electron.
The deposited electron energy is 2 Te eV.
Here Te is electron temperature in eV and phi is the positive sheath-drop magnitude in volts.
Do not count phi twice when adding the ion wall deposition.

## Derivation

Let mi be ion mass and me be electron mass.
Let h = n_edge/n_core. This is an assumed edge-density ratio, not a measured loss coefficient.
The cold-ion Bohm speed is cs = sqrt(e Te/mi).
Equal ion and electron wall fluxes give
sqrt(e Te/(2 pi me)) exp(-phi/Te) = cs.
Thus phi/Te = 0.5 log(mi/(2 pi me)).

For two absorbing end faces and vessel length L = 0.8 m, A/V = 2/L.
An assumed common edge ratio gives ion loss frequency lambda = h cs A/V.
The ion lifetime is 1/lambda. It is not the neutral residence time.
Use the current study's neutral reference inventory and ion count Ni = f/(1-f) Nn.
The stationary birth rate must equal lambda Ni if no recombination or other loss exists.

Let chi = 5.391719 eV, the retained lithium ionization-energy value.
The combined charge/electron floor is Pe = e lambda Ni (chi + 2 Te + phi).
Ion kinetic energy entering the sheath adds Pi = e lambda Ni Te/2.
Total boundary deposition is e lambda Ni (chi + 2.5 Te + phi).
This identity assumes ion neutralization at the surface and no energy return to the plasma.
Electrons lose phi before reaching the wall. Ions gain phi while crossing the sheath.
Use either the plasma-loss account or the wall-deposition account consistently.

Compare the charge/electron floor with the retained resistive supply Q.
Report the required ion lifetime and maximum edge ratio from Pe <= Q.
Do not add a separate ion birth term after chi is included in Pe.
Exclude radiation, elastic cooling, ion thermal energy, tangential kinetic energy, and other losses from this floor.
Their omission makes a passing result necessary only.
Keep the current study's ion-slip power separate. No slip-to-electron heating fraction has been admitted.

## Declared cases and checks

Use current multipliers 1 and 64, electron temperatures 1, 5, 20 eV, and isotope masses 6, 7 u.
Use ion fractions 0.005, 0.01, 0.02 and edge ratios 1e-4, 1e-3, 1e-2, 1.
These ranges are sensitivity scenarios, not distributions or measured Marathon conditions.
There are 144 analytic rows. There is no new spatial or time discretization.
Use the retained current mapping and scalar conductivity 1 S/m.
Report a separate 1 s lifetime power test for the reference 1% ion fraction.

Implement the formulae in Rust.
Independently evaluate electron flux and energy moments with adaptive Python quadrature.
Require agreement within 1e-10 relative for nonzero outputs and sheath flux balance.
Require total plasma loss to match total wall deposition within 1e-10 relative.
Verify current-squared supply scaling, edge-ratio scaling, the equality boundary, and zero-loss behavior.
Reject stale schemas, nonfinite output, duplicate/missing cases, and undeclared inputs.
Preserve source identities and failed criteria.

## Admission limits

The edge ratio, sheath assumptions, and ion velocity distribution need evidence.
The rotating separator can violate these assumptions.
Bias, emission, reflection, magnetic geometry, presheath collisions, and axial confinement can change the loss law.
No sheath thickness, axial transport, current-voltage curve, or actual electron distribution is solved.
Do not infer a real lifetime from this conditional end-loss estimate.
Do not change app calculations or claim full charge, thermal, or experimental closure.
