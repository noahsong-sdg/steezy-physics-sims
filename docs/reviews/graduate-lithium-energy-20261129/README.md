# Lithium reaction-energy ledger

## Problem, source definitions, and implementation

The transient charge solver does not account for emitted radiation or stored ionization potential.
Without that distinction, a later electron-energy equation could count energy twice or omit recombination potential release.
The new offline Rust command keeps excitation radiation, recombination radiation, and net potential transfer separate.

The [PPPL impurity-radiation study](https://bp-pub.pppl.gov/pub_report/2016/PPPL-5270%20Report.pdf), equations 2–3, distinguishes electron cooling from radiation.
Electron cooling includes radiation and the signed ionization-potential transfer.
At charge equilibrium, net potential transfer vanishes and these quantities agree within the model.
This source supports the ledger definition; it does not validate lithium device conditions.

For each adjacent transition, use `I[z] (ne S[z] f[z] - ne A[z+1] f[z+1])` for potential power.
Integrate that power with the same new populations used by backward Euler.
Compare integrated transfer with the change in population-weighted potential energy.
Sum radiation and signed transfer to obtain the energy required from the fixed electron bath.
This sum can be negative. Do not clamp it to a cooling-only value.

The [PLT96 source](https://open.adas.ac.uk/element/detail/adf11/plt96/plt96_li.dat) and [PRB96 source](https://open.adas.ac.uk/element/detail/adf11/prb96/prb96_li.dat) specify W cm³.
Multiply PLT by the lower charge fraction and PRB by the higher charge fraction.
Multiplication by electron density in cm^-3 gives power per lithium nucleus.
The PLT file uses parent index zero. A separate parser entry enforces that identity.
Reaction and PRB parsing retain parent index one. No permissive index fallback was added.
The shared logarithmic field now has a unit-neutral name because rate and power tables have different units.

Use [NIST lithium ionization energies](https://physics.nist.gov/cgi-bin/ASD/ie.pl?format=0&spectra=Li&units=1):
5.391714996, 75.6400970, and 122.45435913 eV.
These ground-state ledger inputs do not change the historical Younger fit thresholds.
This ledger neglects evolving excited-state stored energy, photon reabsorption, and external electron sources.

A separate ledger checks the energy definition before adding temperature feedback.
This choice preserves the verified reaction path and exposes sign and indexing errors directly.
It does not replace the required electron-temperature equation.

## Declared campaign and numerical evidence

Use all 400 native nodes, both initial states, and three reaction-scaled durations.
Each of the 2,400 cases uses 512, 1,024, and 2,048 steps, giving 7,200 endpoint records.
An independent Python parser builds an augmented generator and integrates both radiation channels with a matrix exponential.

| Steps | Maximum relative error across either radiation channel |
| --- | ---: |
| 512 | 1.16048% |
| 1,024 | 0.579233% |
| 2,048 | 0.289366% |

Errors decrease in every case within the declared numerical-indifference rule.
All finest errors pass the declared 0.5% criterion.
Maximum finest potential-energy error is 8.17e-5 of the fully stripped potential-energy scale, below 1e-3.
Maximum potential-transfer identity residual is 4.47e-13, below 1e-10.
The test binary reports 17 passing tests, including duplicated inherited parser tests through the two module paths.
New controls cover constant and zero radiation, opposite potential-transfer signs, invalid powers, and explicit PLT parent identity.

## Local evidence and commands

The [OPEN-ADAS terms](https://open.adas.ac.uk/terms-and-conditions) restrict redistribution and website incorporation.
Keep data and numerical tables in `/Users/noahs/Developer/plasma-private-data/open-adas`.
This directory contains `energy-input-provenance.json`, `energy-evidence.json`, `lithium-energy.csv`, and `audit-energy.py`.
Source URLs, download hashes, code hashes, and output hashes are retained there.

From the repository root, run:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/electron-applicability/lithium_energy.rs -o /tmp/lithium-energy-tests
/tmp/lithium-energy-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/electron-applicability/lithium_energy.rs -o /tmp/lithium-energy
/tmp/lithium-energy /Users/noahs/Developer/plasma-private-data/open-adas/acd96_li.dat /Users/noahs/Developer/plasma-private-data/open-adas/scd96_li.dat /Users/noahs/Developer/plasma-private-data/open-adas/plt96_li.dat /Users/noahs/Developer/plasma-private-data/open-adas/prb96_li.dat > /Users/noahs/Developer/plasma-private-data/open-adas/lithium-energy.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python /Users/noahs/Developer/plasma-private-data/open-adas/audit-energy.py
```

## Limits

This work verifies a fixed-bath energy ledger, not physical lithium cooling accuracy.
Electron density, electron temperature, and effective-rate applicability remain prescribed assumptions.
Wall losses, electrical power delivery, electron balance, and radiation transport remain open.
No new result enters the app.

## Repository checks

`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
`git diff --check` passed. The existing bundle-size warning remains.
The rebuilt equilibrium and transient commands produced byte-identical CSV output for their retained inputs.
No browser runtime check was needed for this offline command.
