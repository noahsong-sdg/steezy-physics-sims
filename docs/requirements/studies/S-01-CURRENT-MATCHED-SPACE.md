# S-01: Matched spatial check

The final time comparison passes: mass throughput changes by 0.544%.
The combined space/time comparison fails at 1.638% because its coarse result uses an earlier time resolution.
Preserve both results.

Run the 5 s, multiplier-64, zero-wall case at 256 cells and 65,536 time steps.
Compare it with the retained 512-cell result at the same time resolution.
Use the unchanged 1% observable criteria, birth-demand allowance, and balance criteria.
Require the retained pure time comparison to pass separately.
Do not convert the failed combined comparison into a passing spatial estimate.
Physical qualification and app admission remain false.
