# S-02 electron precision check

Repeat the option4 target checks for copper and stainless steel with 800000 events per case.
Keep the final native binary, material files, source spectrum, geometry, and 100 eV production floor unchanged.
Use three settings per backing: (cut, step) = (0.1, 1), (0.01, 1), and (0.01, 0.1) micrometres.
Use independent seeds 10101–10103 for copper and 20201–20203 for steel.
Run at most two native processes together.
Check every event energy balance and every retained input identity.

For film, backing, and escape fractions, compare successive settings.
The seeds are independent. Combine their ratio standard errors by the square root of their summed squares.
Resolve a 0.005 fraction difference only when the observed difference plus three combined standard errors is below 0.005.
Report failures without changing this criterion.
This is a numerical precision check, not a simultaneous confidence statement or physical validation.
Do not infer Livermore convergence from option4 convergence.
Keep app admission false pending the full transport and thermal study.
