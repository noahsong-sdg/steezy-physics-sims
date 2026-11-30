# Radial neutral transport with surface inventory

## Question and scope

Declare this protocol before running the campaign.
Does radial supply to a reversible side-wall reservoir change conditional collection relative to a reflecting wall?
Use the fixed-rotation, fixed-temperature reference as the starting point.
Keep its distributed feed and volume-removal regions explicit.
Do not call those regions physical outlet geometry.

The shared radial step currently imposes zero particle flux at the outer face.
Add a boundary source and sink to that step, with zero values preserving its original behavior.
Retain a surface inventory for each isotope.
This extension solves particle accounting only. It does not admit the prescribed rotation, temperature, or surface rates physically.

## Equations and boundary approximation

Use equal-volume cells in y=r²/R² with R=0.12 m.
Retain temperature 500 K, angular speed 8500 rad/s, and prescribed mass diffusivity 0.02 m²/s.
Use masses 6 u and 7 u, with initial/feed light fraction 0.0759.
Initial gas inventory is one, uniformly distributed. Both surface inventories start at zero.
Set feed and total gas-removal frequency to 1/tau. Run for 5 tau.
Product removes gas from the inner half-volume. Tails remove gas from the outer half-volume.

For each isotope, let q be last-cell inventory, S be surface inventory, and n be cell count.
Let a and d have units s^-1.
The gas-to-wall transfer is n a q. The wall-to-gas transfer is d S.
The factor n converts last-cell inventory to a uniform-volume concentration proxy.
It preserves the side-wall transfer coefficient under mesh refinement.
For a uniform gas, total adsorption is a times total gas inventory.
Equivalently, the side-wall transfer velocity is a R/2.
Use last-cell mean concentration as the wall concentration approximation.
Do not claim resolved wall concentration or exact Robin-face accuracy.

    dS/dt = n a q - d S
    dN_gas/dt = F - product_rate - tails_rate - n a q + d S

Place both surface terms in the outer radial cell.
Use backward Euler for gas, surface, and collected inventories at the same endpoint.
Eliminate S_new=(S_old+dt n a q_new)/(1+dt d).
The radial solve then receives boundary sink n a/(1+dt d) and boundary source d S_old/(1+dt d).
These terms preserve positivity and the joint gas/surface balance.
They do not supply phase energy, angular momentum, capacity, chemistry, or isotope-dependent sticking.

## Campaign and numerical gates

Use tau=0.05, 0.5, and 5 s.
Sweep a tau over 0, 1, and 100. Sweep d tau over 0 and 1.
These are mathematical sensitivity cases, not measured ranges.
Use separate resolution pairs (cells,steps): (32,2048), (64,2048), (128,512), (128,1024), (128,2048).
Retain all 90 rows.

Require each isotope's gas+surface+product+tails account to agree with available inventory within relative error 1e-10.
Compare each finest case with a continuous matrix-exponential solution of the full radial/surface/collection system.
Compare gas, surface, product, and tails inventories separately, normalized by each isotope's available inventory.
Require the finest independent, last spatial, and last time differences below 0.005.
This budget resolves a one-percent-of-available-inventory effect to better than half its size.
It is not a hardware accuracy claim.
Record purity, integrated light recovery, and product rate together.
Require relative last spatial/time and independent differences below 0.01 for those positive outputs.
Preserve failed gates without changing thresholds.

Test the zero-boundary regression, closed gas/surface conservation, empty-surface behavior, and invalid transfer rates.
Compile and run the original reference campaign. Require byte-identical output against its retained pre-change results.
Run inherited numerical tests and the repository's required checks.
Keep app integration, thermal/momentum surface coupling, wall-property admission, and experimental validation open.
