# Antares learning experience

## Goal

Build a broad interactive introduction before the focused materials study.
Rendering, physical explanation, and reproducible calculations form one product.
Use the existing Marathon learning loop: predict, adjust, inspect, explain, compare.

## Public basis checked on 26 November 2026

- https://antaresindustries.com/ names seven R1 subsystems: shielding/cradle,
  graphite/boron-carbide control drums, TRISO/prismatic graphite core, sodium
  heat pipes, fin/tube exchanger, nitrogen Brayton cycle, and power distribution.
  This is a company description, not an independently verified performance record.
- https://www.energy.gov/ne/articles/triso-particles-most-robust-nuclear-fuel-earth
  describes generic TRISO fuel and its carbon and SiC coatings.
- https://www.sbir.gov/awards/216872 documents a separate neutral-particle-beam
  program. It proposes power-source integration without publishing a complete
  integrated plant design. Keep its overview separate from reactor geometry.
- https://www.pnnl.gov/publications/molecular-dynamics-modeling-thermal-conductivity-irradiated-sic-function-cascade
  identifies a SiC irradiation/heat-transport study as a benchmark candidate.
  A summary is insufficient to reconstruct its simulation inputs.

## Integration trace

The main page mounts the existing centrifuge and Marathon modules through main.ts.
Laurelin already uses a separate HTML entry and Vite input.
Use the same entry pattern for Antares. Add a navigation link to the main page.
Keep component descriptions and introductory equations independent of rendering.
The scene reads selected components and completed lesson results.
The scene does not calculate material properties or advance physical state.

## Delivery sequence and evidence

1. Seven selectable reactor components with a shared 3D schematic and inspector.
   Add orbit controls, an assembly cutaway, exploded view, reset, and accessible
   component buttons. Mark geometry and construction finishes as illustrative.
2. Short physical experiments for each component. Separate normalized teaching
   models from measured performance. Add linked plots, assumptions, and comparisons.
3. TRISO layer cutaway connected to core selection, then an atomic material view.
   Use explicit scale labels. Lattice motion illustrates a mechanism unless it
   replays identified simulation coordinates.
4. One SiC defect/thermal-conductivity benchmark. Inspect original methods,
   supplementary files, potential parameters, and data before selecting it.
   Record missing artifacts. Preserve inputs, outputs, versions, seeds, and analysis.
   Define convergence and comparison criteria before candidate results.
5. Link the benchmark data to the atomic view and property plots. Add DFT only
   to resolve a demonstrated uncertainty. Do not equate vacancy fraction with dose.
6. Verify source equations, limits, invariants, and benchmark agreement separately.
   Run required repository typecheck/build. Inspect desktop/mobile browser flows,
   screenshots, keyboard controls, playback, legends, scale changes, and data links.

## Completion evidence

See `ANTARES-COMPLETION-AUDIT.md` for the requirement evidence and limits.
See `ANTARES-STATUS.md` for the final calculation and browser checks.
The original potential benchmarks pass; the local transport comparison remains scientifically inconclusive.
The project does not claim a reproduction of Wang’s equilibrium method or validated bulk conductivity.
