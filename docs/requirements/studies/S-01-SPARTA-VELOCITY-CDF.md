# S-01: Local velocity cumulative fractions

## Question

Do weighted local velocity distributions agree with the collisionless reference and remain stable under numerical refinement?
Matching inventory and energy moments does not uniquely determine a distribution.
A cumulative fraction counts particles below a selected speed.
Test absolute axial speed and transverse speed separately in four annuli.
Use thresholds 0.5, 1, 2, and 3 times sigma, where sigma = sqrt(kT/m).
In SPARTA axisymmetric coordinates, vx is axial and sqrt(vy squared + vz squared) is transverse speed.

## Independent reference

Use the local ballistic overlap derivation from S-01-SPARTA-LOCAL.
Let S_b(c) be the transverse integral limited to speed u <= c.
Let Z(c) be the axial integral limited to absolute speed w <= min(c,ell/q).
Then the axial cumulative inventory inside final radius b is S_b(infinity) Z(c).
The transverse cumulative inventory is S_b(c) Z(infinity).
Subtract adjacent final disks to obtain an annulus.
Normalize by initial whole-cylinder physical inventory.
For q=0, recover the initial Gaussian absolute-axial and Rayleigh transverse cumulative fractions.
As c tends to infinity, recover local annular inventory.

## Campaign declared before runs

Use the four settings and eight keys of S-01-SPARTA-LOCAL-PRECISION.
Use collision strengths 0, 1, and 10, with angular parameter 1.
There are 96 runs, each sampled at q = 0, 0.25, 0.5, 0.75, 1.
Keep physical inputs, collision law, and numerical settings unchanged.
Add only diagnostic computes and statistics to the retained inputs.
Verify each particle's current cell weight through SPARTA grid2part.
Do not sum unweighted counts as physical cumulative inventory.

## Criteria

For collisionless cases, require cumulative-inventory mean error <= six between-run standard errors plus 1% of analytic annular inventory.
Compare each adjacent setting with paired keys.
Require cumulative-inventory mean difference <= six paired standard errors plus 1% of the coarse mean annular inventory.
For every final-setting cumulative inventory, require six standard errors <= 5% of its mean annular inventory.
These budgets apply to fractions within an annulus; they are not relative errors of a rare tail probability.
Keep failures and do not widen criteria.

Require cumulative inventories to be finite, nonnegative, monotone with threshold, and no greater than annular inventory within 1e-11 absolute roundoff.
Keep existing initial inventory, time, movement, and collision-summary invariants.
Check zero threshold, initial Gaussian/Rayleigh limits, and the infinite-threshold inventory limit independently.
Reject stale schemas, truncated data, duplicate times, nonfinite values, and altered input diagnostics.
Estimate sampling error across independent runs, not across cloned particles.

Passing four thresholds does not establish the full distribution, a formal confidence guarantee, full-density convergence, or experimental agreement.
The study does not change app physics.

## Sources

- [SPARTA grid2part](https://sparta.github.io/doc/variable.html).
- [SPARTA axisymmetric coordinates](https://sparta.github.io/doc/Section_howto.html).
