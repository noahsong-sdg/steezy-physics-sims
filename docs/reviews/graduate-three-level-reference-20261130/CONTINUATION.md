# Fixed optical-depth continuation protocol

Declared before the continuation calculation, 30 November 2026.

The bounded LTE-started campaign passes 14 of 16 cases. At theta=1,
q=0.001, tau=1, the optimizer reaches a bound with residual 0.943.
At theta=5, q=0.001, tau=100000, it stops with residual 1.87e-5.
Neither meets the unchanged residual or collision-energy criteria.
Optimizer termination is therefore insufficient. These results demonstrate solver
failure, not absence of a physical equilibrium.

Keep the bounded source and all sixteen raw outputs. Use a separate runner
and fresh raw directory. Start each theta/q path at the exact optically thin
collision-plus-spontaneous-decay equilibrium. Solve tau=0.01, then double tau
through the range, inserting 1, 1000, and 100000 in sorted order.
Use only the preceding accepted population parameters as the next initial state.
Stop that path at its first failed bridge; retain every attempted bridge.
There is no adaptive subdivision or alternate-start fallback.

Keep the eight-cell physical grid, rates, population bounds, solver budget,
quadrature, residual, normalization, and energy criteria unchanged.
Record all bridge results separately from the sixteen requested cases.
Continuation is a numerical method, not physical time evolution or proof of
uniqueness or stability. Success would still leave spatial qualification,
independent native comparison, physical validation, and app admission open.
