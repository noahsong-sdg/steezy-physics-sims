# Numerical references

These models have no current browser consumer. They remain here because their
numerical tests preserve useful checks, reference calculations and historical
scope. `npm test` still runs those tests alongside the live model tests.

- `marathon/`: target loading/exposure, coating balance, decay networks, hydrogen
  tracing, collision observables, radial refinement, recorded distributions,
  homogeneous failure estimates, collector acceptance, Landau reference and the
  historical Section III scope inventory.
- `antares/`: the plant energy account and component decision calculations.

Some references use live model types or functions; location does not establish
independent verification. They are excluded from the browser module graph and
checked by the tooling TypeScript configuration. Preserve their equations,
fixtures and tests when changing ownership.
