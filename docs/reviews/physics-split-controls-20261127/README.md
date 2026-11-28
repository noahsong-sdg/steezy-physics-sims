# Detector sampling and split controls

All results in this study remain offline and unqualified. The app data did
not change. The previous OKTAVIAN, activation and physical support gates
remain open.

## Excessive particle splitting

The previous FW-CADIS transport pilot exceeded 1.7 million secondary tracks
in batch 4 and 1.5 GB RSS. It was stopped without a completed estimate.

The generated lower windows span 4.90e-31 to 0.5. The largest ratio between
adjacent positive depth bins is 2.10e27. The file sets
`max_lower_bound_ratio=1`. In the native `apply_weight_window` function, the
dynamic adjustment requires a value greater than one. The installed native
`settings.cpp` sets the default history split limit to 10,000,000.

In simple terms, a particle can enter a region that asks for many copies.
The original settings permit repeated splitting before any useful limit
applies. The coarse importance map also has disabled bins and sharp jumps.

The new transport adapter uses native controls: `max_split=2`,
`max_history_splits=12`, and `max_lower_bound_ratio=10`. It keeps the original
source, geometry, materials, tallies, window values and weight cutoff.
These are sampling controls, not changes to transport physics. They do not
provide a global memory bound. Physical secondary production still occurs.

Native controls were chosen because they retain OpenMC's weight accounting
and leave the importance map available for diagnosis. A custom splitter or
a fitted transport source would add unnecessary implementation or physics
changes. The selected limits are a cost screen, not an optimal policy.

Two 100,000-history slab seeds pass five-combined-SE consistency with an
analog slab. Two more seeds also pass when the windows in the second half
of the slab are reduced by 1e20. This stresses the observed weight jump.
These checks support the native control path; they do not validate FNG tails.

| FNG seed | Histories | Native elapsed time | Largest logged secondary generation | Zero measured responses |
| --- | ---: | ---: | ---: | ---: |
| 2001 | 100,000 | 6.3463 s | 958 | 46 |
| 2101 | 100,000 | 6.3558 s | 945 | 45 |

Only zero and four of the 19 measured deep responses have positive scores,
respectively. Neither run passes the 10% relative MC standard-error screen.
Low cost alone is not better sampling. The generation count is not peak RSS.

## Multigroup material import

Reloading the saved importance model failed with no nuclides or macroscopic
data on material 1. The installed `Material.from_xml_element` reads nuclides
but omits the `macroscopic` element. Re-exporting that model loses its
material dataset names.

In simple terms, the reload kept the material labels but lost their data links.
The new importer restores each exact macroscopic dataset name from the
original XML. It rejects an unexpected mixture or a conflicting name.
This local correction avoids changing the shared OpenMC installation and
reuses the retained multigroup data. It does not rebuild or change that data.

The first failed trial and an exact source snapshot remain in
`output/physics-validation-split-controls/`. The old failed manifest retains
its original digest; use the snapshot to inspect that version.

## Fast-neutron importance trial

The original target weights every CASMO-70 energy bin. The new trial targets
integrated 1-20 MeV flux in the final five group-1 detector cells. This is a
sampling hypothesis for threshold detectors, not an IRDFF reaction adjoint.
It uses the same multigroup library, 100,000 rays per batch, 100 batches and
30 inactive batches. The original CE source remains unchanged.

The study plan declares seeds 2301 and 2401, 100,000 histories per run, and
the same split controls before their execution. Precision requires positive
scores, at most 10% relative MC standard error in each run, and five-combined-SE
seed consistency. General convergence and benchmark agreement remain separate.

The new importance calculation completed. It produced 1,290 positive window
bins out of 189,000. This alone does not establish useful coverage.

| Fast-target seed | Histories | Native elapsed time | Largest logged secondary generation | Zero measured responses | Maximum RSS |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2301 | 100,000 | 5.2863 s | 553 | 48 | 335,151,104 bytes |
| 2401 | 100,000 | 4.8118 s | 527 | 47 | 333,529,088 bytes |

The OS reports maximum RSS from `/usr/bin/time -l`. Peak memory footprint is
a distinct OS metric: 274,301,792 and 272,647,008 bytes, respectively.
Only zero and one of the 19 measured deep responses have positive scores.
The fast importance trial also fails the declared precision screen.
Neither importance map is ready for benchmark production.

The split controls reduce transport cost for these pilots. They do not solve
the importance problem. Resolve spatial/angular and detector-response
importance before increasing the CE history count. The isotropic, coarse
multigroup source remains an importance surrogate, not a replacement for
the experiment's source.

## Evidence and regression checks

Local evidence is under `output/physics-validation-split-controls/`:
`slab-control.json`, `slab-extreme-control.json`, `all-energy-summary.json`,
`study-plan.json`, native logs, statepoints and hashed input manifests.

Regressions cover unchanged source and window values through XML export,
retained split controls, stale benchmark XML, restored macroscopic names,
conflicting names, and rejection of zero or noisy scores as precise results.

The new precision report verifies distinct seeds, unchanged geometry,
materials, source terms and tallies, and native history counts. It retains
calculation-to-experiment ratios without fitting them.

Checks from `/Users/noahs/Developer/mass-spinner`:

- `/Users/noahs/Developer/salamander-env/envs/moose/bin/python -m unittest discover -s scientific/reactor-engineering -p 'test_*.py'`: 55 passed.
- `npm run typecheck`: passed.
- `npm run build`: passed; existing chunk-size advisory remains.
- `git diff --check`: passed.
- Current slab reports, FNG summaries and transport manifest input hashes: verified.

Review: app data and public interfaces are unchanged. Stale XML is rejected
before a new run directory is created. No credentials or external write paths
were added. No physical qualification gate was loosened.

Source: [OpenMC weight-window controls](https://docs.openmc.org/en/latest/pythonapi/generated/openmc.WeightWindows.html).
The installed C++ code was checked directly because its split default differs
from the published settings documentation.
