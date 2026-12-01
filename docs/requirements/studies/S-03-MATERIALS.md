# S-03 protocol: finite-cell SiC transport and vacancy inference

**Declared:** 29 November 2026, Pacific time.\
**State:** Prospective follow-up; no new trajectory is admitted by this protocol yet.\
**Requirement basis:** [Graduate requirements](../GRADUATE-PROJECT.md), S-03 and G-01 through G-12.

## Question and decision

Separate a carbon-vacancy contribution from sampling, preparation, volume, finite-size, and estimator effects.
The initial decision concerns finite-cell conductivity at the declared temperature and structure.
No dose law, bulk property, or Antares component prediction follows automatically.

The primary observable is the vacancy/perfect conductivity ratio at the retained perfect-cell reference volume.
Secondary outputs are the volume response, two-path heat flux, temperature gradients, pressure, and reservoir energy balance.
The earlier 1920 ps pair is development evidence, not an independent confirmation sample.
Its approximately 3.77% difference cannot establish the vacancy contribution.

## Fixed method and physical range

Retain the declared Erhart–Albe potential hash, 3C-SiC structure, and 1500 K mean-temperature target.
Retain 0.075 fs integration, the existing preparation procedure, and explicit reservoir geometry.
Begin from the L12, three-transverse-cell configuration and one identified carbon vacancy.
Use the established 1600/1400 K reservoir targets and 0.1 ps damping for the primary comparison.
Retain all local screens in the [transport protocol](../../ANTARES-TRANSPORT-PROTOCOL.md).

Use reservoir energy and both periodic heat paths to calculate conductivity.
Retain the factor of two and SI conversion in the estimator.
Report each branch, fit region, reservoir width, and actual measured temperature difference.
Do not treat reservoir targets as the measured sample gradient.

## Separate preparation and volume effects

Use the two retained prepared-box volumes as explicit scenario volumes, with their file hashes.
They are known development inputs, not new measured material properties.
At each volume, calculate both perfect and vacancy-containing structures.
This gives a two-by-two structure/volume comparison.

Match the box geometry and physical reservoir widths within each same-volume contrast.
Record atom number, density, pressure, preparation history, and the removed atom identity.
Do not assume equal numerical seeds produce paired velocities after atom removal.
Use independent trajectory uncertainty rather than a false paired estimator.

## Independent sampling and inference

Assign condition indices 0 through 3 to perfect/reference, vacancy/reference, perfect/vacancy-volume, and vacancy/vacancy-volume.
For replicate indices 0 through 3, use initial seed 1500001 + 10000 × condition + 1000 × replicate.
Reserve seed + 1 and seed + 2 for the two reservoirs.
Check uniqueness across all initial and reservoir seed values before execution.
Verify actual engine and reservoir seeds do not overlap previous production seed groups.
Use separate fresh output directories and retain every attempted trajectory.
The initial measurement duration is 1920 ps per trajectory after the unchanged preparation and drive stages.

A separate pilot must estimate runtime and sampling adequacy before the full matrix starts.
A pilot selected after inspecting its result cannot enter the confirmation sample.
Do not run the full matrix merely because a small process test passes.

For the new study, define a practically resolved effect as a conductivity change of at least 10% in the finite-cell model.
This is a declared study resolution target, not an established component-design threshold.
Target a 95% interval half-width no greater than 5% of each condition's mean conductivity.
Calculate uncertainty across independent trajectories; account for time correlation within each trajectory.
Do not count correlated time blocks as independent simulation replicates.

Use the perfect-reference-volume vacancy/perfect ratio as the primary contrast.
For each condition, calculate the arithmetic mean and sample variance across independent trajectory conductivity estimates.
Construct a nominal 95% Student-t interval for each condition mean.
For the primary ratio, use a log-ratio delta approximation with variance s_v²/(n_v mean_v²) + s_p²/(n_p mean_p²).
Use Welch–Satterthwaite degrees of freedom for those two variance contributions.
Exponentiate the log-ratio interval endpoints.
This small-sample approximation requires positive means and independent trajectories; inspect its assumptions and report its limitations.
Do not use this interval when a required local transport screen fails.
A sampling-adequacy pilot must assess skew and stability before confirmation production starts.
Report all four condition means and the volume interaction separately.
An interval wholly above 1.10 or below 0.90 supports the declared directional effect in that finite cell.
An interval wholly within 0.90–1.10 supports equivalence only at the declared 10% resolution.
Otherwise report the effect as unresolved.
Do not stop when a preferred effect first appears.
If initial replication misses the precision target, declare a separate fixed-size extension before new production trajectories.
Retain the first analysis and account for all sampling in the final inference.

## Finite-size and estimator checks

Separate longitudinal and transverse-size changes from duration and reservoir changes.
Keep physical reservoir width fixed when testing longitudinal size.
Assess the temperature-fit region and reservoir dependence before interpreting an apparent length trend.
Do not fit a bulk extrapolation before demonstrating that its assumptions apply.

Compare an independent suitable estimator or second transport method against the reservoir calculation.
Check that the method correctly handles the chosen many-body potential and heat-current definition.
If that check is unavailable, leave estimator independence open.
The published bulk-conductivity discrepancy remains a required interpretation issue even when local numerical screens pass.

## Evidence and limits

Retain full trajectories, preparation records, energies, profiles, hashes, versions, timings, and rejected cases.
Match raw records to every derived export before browser integration.
Review every S-03 deliverable and G-01 through G-12 in the [evidence record](../GRADUATE-EVIDENCE.md).
A bounded inconclusive result is acceptable only if its uncertainty and competing explanations meet the declared study requirements.
