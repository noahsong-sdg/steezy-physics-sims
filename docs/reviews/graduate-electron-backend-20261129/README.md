# Electron backend and lithium data admission review

## Decision

Keep LoKI-MC as a candidate for prescribed-gas magnetic swarm checks.
Do not use the inspected revision as a complete replacement for the coupled lithium closure.
A self-consistent electron–electron collision operator was not found in its inspected Monte Carlo path.
Lithium collision-data coverage also needs further work before a kinetic device calculation.
No solver-performance comparison or lithium kinetic validation is claimed by this review.

## Source checkout and execution-path evidence

The [official LoKI-MC repository](https://github.com/LoKI-Suite/LoKI-MC) is checked out at:
`/Users/noahs/Developer/LoKI-MC`.
The inspected commit is `69b72d68756aa3d504ddd72da0b5eced783ae214`.
The sparse checkout includes documentation, source, input examples, and installation instructions.
It excludes compiled binaries and unused external dependency trees. The checkout occupies approximately 131 MB.
The worktree is clean. No upstream files were changed.

Read `Documentation/1_User_manual_LoKI-MC_v1.1.1.pdf` before inspecting or running the code.
The manual describes uniform AC/DC electric fields, DC magnetic fields, prescribed gas populations, and supplied collision cross sections.
The README's advertised version differs from the latest bundled manual filename; the commit identifies the inspected source.

The Monte Carlo constructor in `Code/LoKI-MC/Sources/BoltzmannMC.C` builds its event list from gas collision arrays.
Its `performCollision` method selects gas-target events using cross sections, gas populations, and target thermal velocities.
The magnetic acceleration path calculates cyclotron frequency from the supplied field.
`evaluatePower` initializes `electronElectron` to zero. That name does not establish a working Coulomb operator.
A source search found no electron-density dependency in the Monte Carlo source or a self-consistent electron-pair collision path.
`coulombScreen` supplies a selectable angular distribution for an existing collision. It is not such a pair operator.
These are findings about this revision and the inspected path, not every possible extension of LoKI-MC.

The source can still support useful crossed-field swarm comparisons within its admitted collision set.
It cannot by itself resolve the [thermalization question](../graduate-electron-regime-20261129/README.md).
The manual's installation script also installs system packages and removes a build directory.
That script was read but not executed. No native executable was built or run in this review.

## Lithium data sources

The [CCC atomic database](https://atom.curtin.edu.au/ccc-db/index.html) provides a neutral-lithium selection form.
Its ground-state menu distinguishes elastic, excitation, total ionization, and momentum-transfer channels.
The returned pages cite Bray, [Physical Review A 49, 1066 (1994)](https://doi.org/10.1103/PhysRevA.49.1066).
An elastic integral cross section must not silently replace a momentum-transfer cross section.
The separate MTCS channel permits that distinction to be checked directly.
The retrieved units are cm²; multiply by 1e-4 to obtain m².

Raw responses, selected queries, parsed tables, and hashes remain in:
`/Users/noahs/Developer/plasma-private-data/ccc-lithium`.
This review does not establish redistribution rights for those raw tables.
The data inventory does not interpolate, extrapolate, or create missing transitions.
A failed HTTP request remains a recorded acquisition failure, not a zero cross section.
A listed transition alone does not prove adequate energy coverage.

The existing Younger ionization fit and effective ADAS rates do not supply the complete kinetic collision set.
Effective rates cannot be inverted into unique energy-resolved cross sections.
A complete admission also needs low-energy elastic scattering, excitation and reverse channels, ionization energy sharing, and charged-particle processes where applicable.
The [LXCat category definitions](https://us.lxcat.net/instructions/categories.php) distinguish complete and partial neutral-scattering sets.
No complete lithium set was admitted by this search.

## Retrieved coverage and retained failures

Eight of ten requested channels returned numeric tables.
Elastic scattering has 35 points; momentum transfer has 34 points.
The retrieved excitation channels are 2p, 3s, 3p, 3d, and 4s.
The total-ionization channel has 13 points.
Every retrieved channel ends at 15 eV.
Both 4p and 4d requests returned HTTP 500; these are missing acquisitions.
This does not prove that the underlying physical data do not exist.

At an assumed Maxwellian temperature of 20 eV, approximately 68.2% of electrons have energies above 15 eV.
At 5 eV, that fraction is approximately 11.2%.
These fractions follow from the normalized Maxwellian energy distribution, checked against an incomplete-gamma calculation.
They do not bound the missing rate contribution, which also depends on the unprovided cross section.
The existing coupled pilot includes both temperatures.
The retrieved tables therefore cannot form a complete kinetic input for that pilot without further evidence.
The local inventory preserves source URLs, response hashes, point counts, ranges, and HTTP failures.
`backend-provenance.json` binds the inspected manual and source files to hashes.

## Next physical work

Check the retrieved MTCS and inelastic ranges against the electron energies that contribute to each required observable.
Obtain missing ranges or retain their unresolved contribution explicitly.
Select a kinetic backend only after checking the required electron–electron and inelastic operators.
Use analytic collision controls and independent electron-distribution comparisons before device coupling.
Keep numerical solver agreement separate from physical cross-section accuracy and device applicability.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
`git diff --check` passed. The existing bundle-size warning remains.
This review changes documentation only. No solver or browser regression test was added.
The Maxwellian coverage calculation passed its independent incomplete-gamma check.
