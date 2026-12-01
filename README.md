# Mass Spinner physics workbench

Explore plasma separation and conditional beam-target designs. This is an educational and research workbench. It does not establish company hardware performance or a complete nuclear power plant.

Project preferences: [style and working guidelines](PROJECT-STYLE-GUIDELINES.md).

[Open the simulator](https://fieldwork-plasma-lab.fieldwork-plasma-lab.workers.dev)

| Question | Available | Still needed |
| --- | --- | --- |
| Can the beam reach the target? | Charged-beam envelope and target source coupling | Measured profiles, neutrals and molecular ions |
| How do the backings heat? | Solid/coolant scenarios and numerical refinement | Film data, actual channels and support geometry |
| What radiation follows? | Prompt transport and activation studies | Benchmark closure, deep sampling and activation completeness |
| Does the separator match experiments? | Selected public-data comparisons | Independent device validation |

See [acceptance criteria](docs/PROJECT-ACCEPTANCE.md), [experimental accuracy](docs/LIVE-MODEL-QUALIFICATION.md), and the [scope registry](web-assets/marathon-reference/model-scope.json).

A **live scenario** follows controls. A **recorded reference** is a saved case. An **animation** contains illustrative geometry and particle flight. A **numerical check** is not experimental validation. Legacy `qualified` flags apply only to each recorded check.

The [Antares learning laboratory](antares.html) connects an illustrative reactor overview to recorded SiC material calculations.
Its numerical checks do not establish reactor performance or a physical vacancy effect.

See the [graduate-level project requirements](docs/requirements/GRADUATE-PROJECT.md) for the depth standard, bounded studies, evidence gates, and work order.

See the [restart memo](docs/memos/RESTART-20261129.md) before resuming development or scientific runs.

Project guides:

- [3D Rendering Style Guidelines](docs/design/3D-RENDERING-STYLE-GUIDELINES.md)
- [Learning and Engineering Audit](docs/reviews/LEARNING-ENGINEERING-AUDIT-20261129.md)
- [Learning and Engineering Implementation](docs/reviews/LEARNING-ENGINEERING-IMPLEMENTATION-20261129.md)

## Development and evidence

```sh
npm ci
npm test
npm run typecheck
npm run build
python3 -m unittest discover -s tests -p 'test_project_evidence.py'
python3 scripts/check-project-evidence.py output/fresh-acceptance-report.json
```

Use the native scientific Python environment with NumPy and SciPy for target campaigns. Docker is not required. Run scientific cases serially to limit memory.

The plastic structural and thermal models use [Rust numerical kernels](scientific/rust-engineering/README.md). Build this library before engineering tests or target campaigns:

```sh
~/.cargo/bin/cargo +1.100.1 build --release --locked --manifest-path scientific/rust-engineering/Cargo.toml
```

The [Rust particle kernel](scientific/rust-particles/README.md) is the default for supported Cartesian-cell browser runs with Takizuka–Abe scattering.
TypeScript remains the reference and handles unsupported modes. Loading errors do not silently change solvers.
The [latest comparison](docs/reviews/rust-fixed-scan-20261128/README.md) records correctness, speed, and memory results.

```sh
python scripts/run-target-foundation.py output/fresh-target-campaign --refine-delivered
python scripts/archive-target-evidence.py output/fresh-target-campaign output/fresh-target-evidence.zip
```

Each campaign retains source snapshots, hashes, inputs, logs, versions and checks. Completed execution does not imply converged physics. `--sweeps` runs a separate coarser sensitivity campaign; failed numerical screens cannot support rankings. The archive verifies local integrity. Copy it to a separate machine or storage service for backup. Preserve unique raw results.

The project began with Marathon Fusion papers and [this plasma mass-filter tutorial](https://w3.pppl.gov/~fisch/fischpapers/2018/Zweben_PMF_POP18.pdf).
