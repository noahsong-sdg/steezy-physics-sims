# New-hire path review, round 3

Four different reviewers used the deployed site at source revision `0abadc00821d5173837274956c230d7865627109`.
They examined physics, materials, engineering, and the full learning route.
They used desktop and phone browser layouts, then traced the related source paths.
These are agent reviews of the interface and explanations, not observations of human learning.

## Problems, causes, and changes

| Problem | Technical cause | Simple explanation | Change and reason for this choice |
|---|---|---|---|
| First-time users receive routes without a specified starting sequence. | The generated route lists destinations but supplies no first-visit procedure. | The reader must choose where to start before they know how the systems operate. | Add an optional physics → materials → engineering sequence with a first action for each stage. Keep all routes available. |
| The fuel route does not open its stated delay task. | The model link points to the systems page. The account is in Tutorial 5. | The button does not open the requested exercise. | Link to the existing fuel account, rather than copy the account into another page. Test the destination and delay control. |
| The materials model link skips the investigation. | Its destination is the thermal activity. Its task also fails to identify the assumed evidence case. | The reader reaches design inputs before examining material evidence. | Open the material investigation. Name the assumed evidence task. Keep the different engineering continuation. |
| The drum prompt asks about the same factor, but its cases change the factor. | The question text conflicts with the implemented relation, `N(g)/N(0) = kᵍ`. | One unchanged factor cannot explain both growth and decay in this model. | Ask when growth, stability, or decay occurs. Test factors below, equal to, and above one. The equation needs no change. |
| The heat-pipe mechanism omits the force that moves vapor. | The mechanism explains phase changes and wick return but not the vapor pressure difference. | Evaporation appears to move vapor without a cause. | Give information about the temperature-dependent equilibrium vapor pressure and the pressure difference. Keep vapor flow separate from liquid return. |
| The gas-cycle mechanism does not explain positive net work. | The text names compressor and turbine work without relating their temperatures and pressure ratios. | The reader cannot explain why turbine work can exceed compressor work. | Give information about the reversible ideal-gas case at the same pressure ratio. State the temperature condition. Keep actual cycle performance outside this model. |
| The selected conductivity cannot be reconstructed from visible terms. | The view shows estimates and half-record terms, but omits the full-record numerical substitution. | The reader cannot connect plotted energy and temperature to the final value. | Show the actual energy-fit slopes, area, SI conversions, two path gradients, two estimates, and their mean. Use the records and specified estimator. |
| The microscopic explanation names temperature without its calculation. | The explanation stops after counting degrees of freedom. | The reader cannot connect sampled motion to kelvin. | Add the kinetic-temperature equation and a small numerical example. State the motion-removal assumptions and sampling limit. |
| The evidence task and thermal activity use different assumed ranges without a reason for the change. | Their inputs are independent, but the handoff only states that no value transfers. | The accepted 25–45 range appears to become 40–60 without a reason. | State that the thermal activity uses a different sensitivity assumption. Keep its defaults and prevent an implied material qualification. |
| A changed fuel answer can keep its success message. | The answer field has no input listener to clear feedback. | The approval in the message refers to an old answer. | Clear the feedback when the answer changes. Keep the physical account unchanged. Test correct, changed, incorrect, and corrected answers. |

## Evidence and limits

Browser captures and action records are in `output/antares/round3-physics`, `round3-materials`, `round3-engineering`, and `round3-route`.
The materials regression compares reconstructed values with exported branch estimates from three different records.
It also checks failed downloads, removal of old terms, and recovery to a record with failed scientific screens.
The fuel regression failed before the correction and passed after it.
The route regression follows the links and checks the actual task controls.

The kinetic-temperature example follows [LAMMPS temperature calculation](https://docs.lammps.org/compute_temp.html).
The physics reviewer checked [NASA heat-pipe guidance](https://ntrs.nasa.gov/api/citations/19810065690/downloads/19810065690.pdf) and [MIT gas-cycle equations](https://web.mit.edu/16.unified/www/SPRING/propulsion/notes/node27.html).
The changes preserve simulation equations, recorded data, material assumptions, scientific screens, and render settings.
No new MD run or physical qualification is claimed.
An independent engineer must still review unfamiliar learner explanations.
Observed new-hire tasks remain necessary to show whether the instruction is effective.

## Local verification

- Focused unit and DOM checks: 21 passed, none failed.
- Desktop and phone checks for the changed learning paths: 26 passed.
- Checks after the final text changes: 12 passed on desktop and phone.
- All four repository typechecks passed. The infrastructure typecheck also passed after the new browser checks.
- Project lint, production build, site checks, asset checks, and glTF checks passed.
- Existing large-chunk build warnings remain.

The full unit set passed: 1893 tests, none failed.
The isolated CI gate must pass before release.
