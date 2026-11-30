# Agreement and resolution lesson

30 November 2026. Implemented and browser-checked; learner assessment open.

Tutorial 03 already distinguishes balance from optimizer termination and from
resolution. It did not explain why independent solver agreement can coexist
with spatial failure. Both solvers can solve the same coarse equations; in
simple terms, they can agree on the same approximation.

The added section separates implementation/solve error, discretization error,
and physical model discrepancy through an exact additive identity. It states
that the identity supplies no error bounds, and keeps input/measurement
uncertainty separate. The retained three-level study supplies the concrete
8.83% refinement failure. Prediction questions test shared error, independent
checks, and cancellation of local changes. Answers start closed. An unseen
case asks the learner to distinguish numerical and measurement tolerances.

This extends the existing tutorial and source link. It avoids a separate course
surface or any change to simulation outputs. No actual learner result or
scientific acceptance follows from renderer/browser tests.

Checks:

- `tsx --test tests/radiation-learning.test.ts`: four tests pass.
- `playwright test e2e/radiation-learning.spec.ts`: eight tests pass across desktop and phone. Evidence links, closed/open answers, horizontal overflow, and runtime errors are checked.
- `npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, `npm run check:site`, and `git diff --check`: pass. The existing bundle-size warning remains.

The first new renderer fixture used a short Git hash. The source-link renderer
correctly rejected it. The fixture now uses the full retained commit identity;
no renderer rule or physics threshold changed.
