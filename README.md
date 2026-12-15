# Atom Planetarium

Explore plasma separation and conditional beam-target designs. This is an educational and research workbench. It does not establish company hardware performance or a complete nuclear power plant.

Project preferences: [style and interface guide](docs/STYLE-GUIDE.md).

[Open the simulator](https://atom-planetarium.pages.dev)

| Question | Available | Still needed |
| --- | --- | --- |
| Can the beam reach the target? | Charged-beam envelope and target source coupling | Measured profiles, neutrals and molecular ions |
| How do the backings heat? | Solid/coolant scenarios and numerical refinement | Film data, actual channels and support geometry |
| What radiation follows? | Prompt transport and activation studies | Benchmark closure, deep sampling and activation completeness |
| Does the separator match experiments? | Selected public-data comparisons | Independent device validation |

See [experimental accuracy](docs/LIVE-MODEL-QUALIFICATION.md), [public-data qualification](docs/PUBLIC-DATA-QUALIFICATION.md), and the [scope registry](web-assets/marathon-reference/model-scope.json).

A **live scenario** follows controls. A **recorded reference** is a saved case. An **animation** contains illustrative geometry and particle flight. A **numerical check** is not experimental validation. Legacy `qualified` flags apply only to each recorded check.

The [Antares learning laboratory](src/studies/antares/page.html) connects an illustrative reactor overview to recorded SiC material calculations.
Its numerical checks do not establish reactor performance or a physical vacancy effect.

Public development guides:

- [Architecture](docs/architecture.md)
- [Style & interface guide](docs/STYLE-GUIDE.md)
- [Beam transport](docs/ANTARES-BEAM-TRANSPORT.md)

Private research notebooks, campaign receipts, and internal reviews are maintained
outside this public checkout. They are not prerequisites for building the app.

## Development and evidence

Use the Node and npm versions declared in `package.json`. From the repository root:

```sh
npm ci --ignore-scripts --no-audit --no-fund
node --import tsx --test tests/marathon/documentation-page.test.ts
python3 -m unittest discover -s tests -p test_deploy_credentials.py -v
npm run typecheck
npm run build
```

The focused checks above cover public documentation and the deployment credential
guard. The [Verify workflow](.github/workflows/verify.yml) defines the complete
unit, browser, asset, and release gates; `npm test` runs the complete TypeScript
unit suite locally. A successful build or numerical check does not establish
experimental accuracy.

`npm run clean` removes legacy `playwright-report/` and `test-results/` outputs. Build, dev and local browser sessions own unique directories under ignored `.site/`; clean preserves them so active sessions cannot lose their files. Inspect abandoned session directories before removing them.

Normal builds check the retained scenario validator without changing it. After a schema or generator edit, update explicitly with `npm run update:scenario-validator`. Official release sealing requires a clean source tree matching the build receipt; development builds remain available in dirty checkouts. Build, release commands and browser snapshotting share `.release-lock`; a competing owner fails clearly. Inspect an abandoned lock before removing it.
Save any browser diagnostics you need before cleaning. Release generations,
scientific evidence, local simulation output, and dependencies are retained.

The [Rust particle kernel](scientific/rust-particles/README.md) documents its build,
parity tests, and research runner. TypeScript remains the reference for unsupported
modes. Loading errors do not silently change solvers.

The project began with Marathon Fusion papers and [this plasma mass-filter tutorial](https://w3.pppl.gov/~fisch/fischpapers/2018/Zweben_PMF_POP18.pdf).
