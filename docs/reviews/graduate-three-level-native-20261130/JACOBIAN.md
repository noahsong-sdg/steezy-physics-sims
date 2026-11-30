# Coupled analytic Jacobian protocol

Declared 30 November 2026, before coupled implementation or acceptance runs.

## Question

Can analytic derivatives reduce the cost of further mesh refinement without changing the coupled solution?
The field sensitivity component passes its separate tests.
It does not yet supply a complete population-balance Jacobian.
Retain the current central-difference solver as the independent comparison.
Do not change physical inputs, mesh definitions, line search, or solve tolerances.

## Derivative chain

Each cell uses two coordinates y0 and y1.
Set a = exp(y0), b = exp(y1), and unnormalized weights w = [1, 3 exp(-a), 5 exp(-a-b)].
The populations are p = w/sum(w).
For either coordinate z, define v = d(log(w))/dz.
Then dp_k/dz = p_k [v_k - sum_j(p_j v_j)].
Use v = [0,-a,-a] for y0 and v = [0,0,-b] for y1.
The population derivatives must sum to zero.

For a line with upper level u, lower level l, and degeneracy ratio r, define D = p_l-p_u/r.
The cell depth is tau times cell width times D.
The source is S = p_u/(r D).
Thus dD = dp_l-dp_u/r and dS = (dp_u D-p_u dD)/(r D²).
Pass both local derivatives to the field sensitivity sweep.

For each cell, assemble the radiative transition rates and their field derivatives.
Differentiate both the populations and the rates in incoming and outgoing transition sums.
The normalized residual is R = (I-O)/(I+O).
Its derivative is 2(O dI-I dO)/(I+O)².
Omitting this denominator derivative gives the wrong Jacobian away from balance.

## Component acceptance

Compare every Jacobian element with independent central residual perturbations.
Use all combinations tau = 0.01, 1, 1000, 100000; theta = 1, 5; q = 0.001, 0.1.
Use eight cells, quadrature 16/64, and a deterministic asymmetric perturbation of the thin initial state.
Keep all coordinates inside the existing domain.
At perturbation steps 1e-4 and 5e-5, require absolute Jacobian differences <=1e-7.
Check population derivative normalization within 1e-14 and local derivatives against central perturbations.
Also compare residual values with the existing evaluator within 1e-13 absolute error.
Retain failing elements, inputs, and outputs; investigate failures before changing any criterion.

## Coupled acceptance

Replay all 108 baseline inputs and 64 original spatial inputs against retained compatible results.
Require every solve to pass the existing population and energy qualification.
Require maximum absolute population change <=1e-6 and relative escaped-power change <=1e-5.
Numerical iteration counts and formatted output need not remain identical after a Jacobian change.
Also replay all completed finer-mesh acceptance inputs after that campaign is terminal and verified.
Use the same comparison criteria, and retain its spatial failures.
Do not infer spatial convergence from agreement between Jacobian methods.

## Performance comparison

After correctness acceptance, run seven alternating pairs per selected input.
Select tau = 1 and 100000, theta = 1, q = 0.001, and cells = 32 and 128.
Use exact retained balanced-coarse initialization inputs at quadrature 64/128.
Run each process sequentially. Preserve inputs, executable hashes, source hashes, output, elapsed time, and peak RSS.
Report median time, individual samples, and peak RSS for both methods.
Disclose other local work and distinguish process memory from derivative-array storage.
Do not claim an improvement if timing or memory does not support that claim.

## Admission boundary

The candidate remains separate until these comparisons finish.
An accepted Jacobian changes numerical cost, not physical validation.
It does not supply real atomic rates, measured geometry, or a discharge energy closure.
No result from this protocol permits quantitative app radiation-loss integration.

## Retained derivative failure and follow-up protocol

The initial central-difference comparison fails the original 1e-7 criterion.
Maximum differences at steps 1e-4, 5e-5, 2.5e-5, and 1.25e-5 are:
7.32795752e-7, 1.83219118e-7, 4.58052876e-8, and 1.15459100e-8.
The approximately fourfold reductions indicate the leading quadratic truncation error of the reference difference.
This is evidence about the comparison method, not permission to mark the original gate passed.
Exact candidate sources and both failed logs remain in:
`/Users/noahs/Developer/plasma-private-data/three-level-jacobian-derivative-initial-20261130`.
Its manifest records each retained file identity.

Before the follow-up comparison, declare a fourth-order extrapolated reference:
D4(h) = [4 D2(h/2)-D2(h)]/3.
Here D2 is the original central residual difference.
This removes its leading quadratic error without changing the analytic candidate.
Use both h=1e-4 and h=5e-5, every original state, and every Jacobian element.
Require absolute error <=1e-9, a tighter bound than the original comparison.
Retain raw central differences and their original failures in the diagnostic output.
Keep residual and population checks unchanged.
The original gate remains failed; report this follow-up as separate evidence.
Do not begin coupled acceptance unless the follow-up passes.

## Benchmark input correction before measurements

The declared tau=1, theta=1, q=0.001 case has a retained 32-cell input but no retained 128-cell input.
The finer campaign only calculated the nine original spatial failures.
Do not invent a retained input or compare different initializations.
For 128 cells, replace tau=1 with tau=1000 at the same theta and q.
Keep tau=1 and tau=100000 at 32 cells, and tau=100000 at 128 cells.
This correction precedes benchmark execution and does not change any accuracy criterion.
Use the qualified direct central-difference executable `/tmp/three-level-fine` as the comparator.
The historical dense-matrix executable would mix the Jacobian change with an earlier field optimization.
Require seven alternating pairs for each of these four cases: 56 calls in total.
