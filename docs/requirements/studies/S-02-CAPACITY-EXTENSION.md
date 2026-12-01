# Declared capacity refinement extension

The first capacity sequence retains full-history differences near 0.08 K at the final comparison.
These fail the unchanged 0.05 K criterion despite much smaller changes in the maximum temperatures.
After the four initial cases finish, retain that campaign unchanged.
Add one level (256 radial cells, 128 coolant cells, 0.000390625 s) for each backing and capacity.
Use four independent one-thread workers and keep all source and physical inputs fixed.
Compare with the retained 128-cell histories at every retained time.
Require a decreasing difference below 0.05 K and the original energy criterion.
Do not infer isolated error order or a rigorous continuum error bound from this joint extension.
Use a new output folder and verify the parent source and result identities before reuse.
