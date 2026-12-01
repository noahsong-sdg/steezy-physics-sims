# Initial angular flux: boundary-path assessment

## Question

Can insufficient inactive ray length retain an incorrect initial angular flux in the steel detector scores?
The [longer iteration study](../graduate-steel-long-forward-20261130/README.md) does not resolve response convergence.
This assessment tests a possible cause before another native run.
It does not change the solver or acceptance criteria.

## Checked execution path

The retained rectangular domain has six vacuum planes.
Its side lengths are 127, 165.66, and 127 cm.
Its diagonal is 244.33836293140706 cm.
The inactive ray length equals this diagonal.

In the installed native source, `VacuumBC::handle_particle` treats random rays explicitly.
It reflects the integration ray, then sets every angular-flux group to zero.
`RandomRay::event_advance` transports angular flux during the inactive segment without writing active contributions.
It divides a boundary segment when that segment crosses the inactive-length threshold.

## Geometric argument

A straight segment inside a convex rectangular box cannot exceed the box diagonal.
Therefore every sampled interior ray reaches a vacuum boundary within one diagonal.
At that boundary, the native code removes all dependence on its initial angular flux.
Reflection keeps the numerical integration ray alive; it does not retain the outgoing physical angular flux.
The zero incoming angular flux represents the physical vacuum condition.
A ray starting exactly at a boundary or corner does not increase this geometric distance bound.

Thus, the declared inactive length removes initial angular-flux memory before active scoring, within the native geometry calculation.
This conclusion concerns the initial condition of each integration ray.
It does not establish convergence of the scattering source between iterations.
It also does not establish group, mesh, ray-count, or detector-response convergence.

## Decision and limits

Do not attribute the observed drift to insufficient removal of initial angular flux without contrary execution evidence.
A longer dead zone can change the sampled tracks and numerical estimates.
This argument does not claim identical output for different dead-zone lengths.
It also does not test floating-point boundary tracking or establish a general solver remedy.

The highest-value next transport check concerns source iteration and stochastic integration, rather than initial angular-flux attenuation.
Keep normalized-source CE work and app admission closed.
The [evidence record](evidence.json) retains source hashes and the checked distance calculation.
The native source was read without modification.

The [OpenMC guide](https://docs.openmc.org/en/stable/usersguide/random_ray.html#inactive-ray-length-dead-zone) explains inactive ray length and initial angular-flux attenuation.
The installed boundary implementation, rather than the general mean-free-path guidance alone, supports this model-specific conclusion.
