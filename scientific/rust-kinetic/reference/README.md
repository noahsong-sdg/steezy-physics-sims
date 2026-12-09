# Reference data

Saved summaries from finished studies, each with a `*-manifest.txt` that records which inputs and solver version produced it.
These used to sit loose in `rust-kinetic/`; they were moved here on 2026-12-08.

| File | What it is |
|---|---|
| `hd-discharge-reference.csv` | The paper's published discharge inputs; compiled into `examples/hd_discharge.rs` |
| `hd-separation-reference.csv` | Separation targets digitized from the paper's Fig. 6; also compiled into `hd_discharge` |
| `hd-core-reference.csv` | 100-run, twenty-seed atomic precision campaign |
| `hd-quantum-reference.csv`, `hd-quantum-overlap.csv` | Quantum H–D collision data and its overlap check |
| `hd-scattering-reference.csv` | Audit of the historical H–D scattering tables |
| `reference-summary.csv` | 60-run periodic-box summary |
| `vessel-reference-summary.csv`, `vessel-reference-runs.csv` | 54-run finite-cylinder ensemble and its individual runs |

None of these feed result A of the talk; result A's runs are in `runs-ref/discharge-adaptive/` and `runs-new/`.
`tools/published_collection.py` rebuilds `hd-separation-reference.csv` from the paper PDF.
Old logs under `runs-ref/` still mention the previous paths: they are historical records and were left unchanged.
