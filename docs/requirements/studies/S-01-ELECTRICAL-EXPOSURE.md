# S-01: Contribution from inconsistent first-order response

Date: 30 November 2026. Status: prospective numerical protocol.

## Question and boundary

How much of the retained finite-window electrical response comes from energies where its first-order distribution becomes negative?
Use the 36 completed cases from the electrical power regime study without changing their fields or inputs.
This is a conditional diagnostic, not a new discharge model or an experimental error estimate.
Do not extend the 0.05–15 eV collision table or change the previous acceptance criteria.

## Definitions

Let p(energy) be the normalized Maxwellian energy density on the full positive energy axis.
The supplied window contains probability W, the integral of p over that window.
At each energy, the assumed angular distribution is proportional to 1 + A cos(theta).
Its negative angular mass relative to the isotropic shell population is zero for A <= 1.
For A > 1, direct angular integration gives (A - 1)^2/(4 A).
This signed approximation is not a probability distribution when it has a negative part.

Calculate four quantities:

1. W: full-Maxwellian probability inside the supplied window.
2. Fraction of that window probability at energies where A > 1.
3. Fraction of the window's dissipative response integral at energies where A > 1.
4. Integrated negative angular mass divided by W.

For parallel forcing, the response weight is energy times p divided by collision frequency.
For perpendicular forcing, multiply that weight by nu squared/(nu squared + omega squared).
Hall response contributes no heating for the retained boundary condition.
The field is the unchanged field from the preceding power study.
These fractions do not bound integrated current error, omitted energy ranges, or device heating error.

## Numerical method and acceptance

Use the existing Rust log-log cross-section interpolator without changing it.
Split each segment at its analytic stationary point and each A = 1 crossing.
Find crossings by bisection on monotone pieces.
Apply composite Simpson integration with 128, 256, and 512 intervals on each resulting piece.
Compare finest results with independent Python adaptive quadrature.
The Python comparison must find crossings through independent numerical segment optimization and root finding.
Compare all four quantities with an absolute tolerance of 1e-6.
Require both finest/refined and finest/independent differences to meet this tolerance.
This is a numerical diagnostic budget, not a physical acceptance budget.

Test constant-amplitude all/none cases, an interior super-unit interval, and zero forcing.
Check the analytic angular integral independently.
Reject stale input identities, incomplete case sets, nonfinite values, duplicate rows, and stale output schemas.
Keep raw state-dependent results in the existing private data area.
Preserve the preceding studies and their source identities unchanged.
Record compiler, commands, source hashes, output hashes, runtime, and peak resident memory.
Do not infer language speed from a single short native run.

## Decision

A small affected response fraction would not establish physical accuracy.
A large fraction would show that the inconsistency affects a substantial part of this conditional response integral.
Either result leaves complete collision data, distribution response, electrical boundaries, and experimental comparison open.
Do not admit these calculations as physical app outputs.
