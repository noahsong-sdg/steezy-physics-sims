# S-02: Group-fold control for initial target material

Declare this control before calculating folded responses.
Use only the current-source spectrum campaign and its native material definitions.
Compare group-folded capture and (n,2n) reactions with direct continuous-energy tallies from the same run.
Use evaluated MT 102 and MT 16 from the exact transport library.
Sum initial nuclide number density times microscopic cross section for each material.
Integrate linear cross sections through the retained exact group integrator.
Use constant flux density within each energy group, as in the existing activation rate path.

Require each folded/direct difference below 5% of the larger response plus five summed standard errors.
The folded and direct estimates share histories. Do not assume their errors are independent.
Report the largest relative difference and every failed region for each reaction and run.
Also compare the coarse and fine grids, but do not treat their combined change as an isolated energy error.
These controls cover initial-material total reaction rates only.
They do not test separate final-state production, daughter reactions, decay, or deposited decay energy.
Keep empty spectrum bins and all preceding precision failures visible.
Do not change the tolerance after seeing the result.
