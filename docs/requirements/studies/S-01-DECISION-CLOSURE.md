# Separator charge and power decision study

Declare before execution on 30 November 2026.
Reuse all 60 verified neutral wall-capture rows without changing their trajectories.
A prescribed ion fraction implies N_i=g N_n, where g=f/(1−f).
Define the effective ion-loss time to include all ion removal, without recovered ionization energy.
Assume neutral feed and no recombination in this diagnostic.
Then integrated required births equal N_i(final)−N_i(initial)+integral(N_i)/tau_i.
Retain a negative required birth rate as an incompatible production-only charge trajectory.
Do not clip that rate or call it negative ionization heat.

Compare the mean ground-state birth demand with mean resistive electron supply.
An excess rejects this conditional electrical account. A smaller demand does not establish a discharge solution.
Keep neutral mechanical power and ion-slip heat separate from electron-channel supply.
The necessary total electrical input is mechanical work plus slip heat plus resistive supply.
A hypothetical extra electron source must enter separately; do not add ionization demand twice.
The diagnostic does not feed charge changes back into neutral species or momentum.
It therefore cannot establish a mass-closed coupled device model.

Use f=0.005,0.01,0.02; nu=5000,10000,20000/s; sigma=0.5,1,2 S/m; tau_i=0.01,0.1,1 s.
These joint corners and center inputs define scenarios, not probability distributions.
Use all five retained neutral resolutions: 4860 rows in total.
Compare independent Python reconstruction within 1e-10 relative plus 1e-12 absolute for dimensional outputs; use 1e-30 J/atom absolute for specific particle energy.
Require all source identities and 60 neutral balance/refinement gates to remain valid.
Report the required lifetime and conductivity boundary, including an unattainable lifetime where inventory growth consumes all supply.
Do not infer a measured lifetime, conductivity, or charge fraction from the algebraic boundaries.

Demonstrate identifiability limits with transformed f,nu,tau_i combinations at zero wall capture.
Holding g nu and g/tau_i fixed preserves slip and replacement demand at fixed neutral trajectory and conductivity.
Product assay alone also cannot identify these prescribed charge parameters.
Reserve an unseen algebraic case for learner assessment. Do not label a model-generated answer as learner evidence.
