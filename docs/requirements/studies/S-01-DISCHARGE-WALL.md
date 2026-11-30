# Separator discharge and wall-loss follow-up

Declare this protocol before execution on 30 November 2026.
Reuse the process study's physical inventory, geometry, distributed feed/removal, temperature, and residence times.
Keep its constant neutral torque and diffusivity. Add outer cylindrical wall capture with no re-emission.
Use the existing fitted half-cell wall resistance and conservative radial flux solver.
Wall loss removes species, angular momentum at radius R, and thermal plus rotational energy.
Solve rotation and wall loss together at each implicit endpoint.
Keep numerical dissipation separate from the isothermal bath.

Use dimensionless wall capture strengths kappa tau = 0, 0.1, 1, and 10.
Kappa is the boundary coefficient in F(1)=kappa y(1), not a measured sticking probability.
Use three residence times and five independent space/time levels from the process study.
Require balances below 1e-10 and finest separate output changes below 1%.
Include wall species and wall angular momentum in their complete accounts.
Check zero capture against the original step, zero drive, reversed drive, equal masses, and closed inventory.

Calculate a separate algebraic ion torque-transfer diagnostic.
Assume singly charged lithium with ion fraction 0.01 and ion-neutral collision frequency 1e4/s.
Set ion inertia to neutral inertia times 0.01/0.99.
Neglect ion inertia evolution and other ion torques only in this diagnostic.
Then slip speed is torque/Gamma and slip power is torque squared/Gamma.
Gamma is ion inertia times collision frequency.
This does not supply a self-consistent discharge solution.

Screen ion replacement at prescribed ion-loss times 0.01, 0.1, and 1 s.
Use 5.391719 eV per new ground-state lithium ion, from the NIST handbook.
Compare this minimum electron-channel demand with prescribed I²R.
Do not add that demand to I²R: ionization is a possible use of that same electrical energy.
A demand above I²R rejects this assumed closed electrical account unless another source supplies the difference.
Retain ion slip heat separately from neutral mechanical work and resistive power.
Do not infer actual ion loss from neutral wall capture.
All coefficient ranges are sensitivity scenarios, not measured probability distributions.
Keep physical qualification and app integration closed.
