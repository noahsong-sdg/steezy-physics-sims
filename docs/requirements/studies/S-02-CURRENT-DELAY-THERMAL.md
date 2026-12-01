# S-02: Conditional delayed-temperature response

Use the current inventories for both seeds, energy grids, and backings.
Require their nominal and residual-branch unsupported-path bounds below 1e-9.
Use the largest time-uniform regional recoverable-emission bound across these controls.
Retain the five-standard-error rate allowance used by the inventory envelope.

Test two deposition hypotheses. First, deposit each region's emission uniformly within that region.
Second, deposit the whole target emission uniformly within the beam-footprint film.
Apply each constant source from zero to 15 seconds. This also retains initial tritium activity.
The first hypothesis neglects inter-region radiation transfer. The second tests a concentrated film source.
Neither hypothesis bounds arbitrary microscopic hot spots or unreported nuclear channels.

Use film heat capacities 50000 and 100000 J/(m³ K), with each backing's retained thermal coefficients.
Use radial/film/backing/coolant counts (32,8,16,16), (64,16,32,32), and (128,32,64,64).
Use maximum steps 0.003125, 0.0015625, and 0.00078125 seconds.
Require the last full-history temperature difference below 0.005 K.
Require energy residuals below 1e-8 J or 1e-8 times added energy, whichever is larger.
Check conservation during cylindrical source remapping.

Report added temperature separately from the retained beam and prompt-neutron response.
Linear superposition applies only to the same fixed coefficients and operator.
Keep physical qualification, charged-range closure, complete isomer production, and app admission false.
