# Equal-mean electron-distribution sensitivity

## Question and method

Mean electron energy does not determine a unique electron energy distribution.
The coupled pilot assumes a Maxwellian distribution without establishing its applicability.
This reference quantifies one consequence of changing that assumed shape.
It is a sensitivity example, not a new kinetic solver or a device prediction.

Compare a Maxwellian with parameter T against a normalized mixture with temperatures T/2 and 5T.
The mixture weights are 8/9 and 1/9, so both distributions have mean energy 3T/2.
A rate is linear in the normalized energy distribution.
Thus the mixture rate is `(8 k(T/2) + k(5T))/9`.
The mixture need not be stationary under any specified plasma forcing.
Its chosen temperatures and weights are scenario assumptions, not measured uncertainty.

Use the retained [Younger 1982 fit](https://doi.org/10.6028/jres.087.006) for neutral lithium 2s ionization.
The [data-admission review](../graduate-electron-data-20261129/README.md) records its scope and limitations.
The below-10-eV discrepancy with measurements remains relevant to this example.
This study does not alter the cross section or establish an experimentally accurate rate.

## Declared numerical evidence

Use mean-temperature parameters 0.5, 1, 2, 5, 10, and 20 eV.
Compare upper integration energies 2,000 and 4,000 eV.
Refine threshold-scaled Simpson integration through 512, 1,024, and 2,048 intervals per segment.
All 36 rows completed.
A separate adaptive quadrature reconstructs the formula and checks both the baseline and mixture.

| Check | Maximum relative difference | Criterion |
| --- | ---: | ---: |
| Finest interval refinement | 3.93e-11 | below 0.001 |
| Upper-energy comparison | 4.31e-10 | below 0.001 |
| Independent adaptive quadrature | 2.68e-12 | below 0.001 |

The selected finest ratios are:

| Mean-temperature parameter, eV | Mixture / Maxwellian 2s rate |
| --- | ---: |
| 0.5 | 906.902 |
| 1 | 10.4863 |
| 2 | 1.10378 |
| 5 | 0.527202 |
| 10 | 0.657390 |
| 20 | 0.817208 |

A hot minority can increase a threshold-selected rate strongly at low mean energy.
It does not always increase the rate at fixed mean energy.
The cold majority and the energy dependence of cross section times speed both matter.
These ratios are not bounds on unknown physical electron distributions.
Ten Rust tests passed, including mean-energy preservation and a different-rate counterexample.

## Tutorial use and limits

Tutorial 6 now derives the normalized rate integral and mixture identity.
It asks the learner to predict equality and direction before revealing selected ratios.
The graduate exercise asks for a same-mean counterexample and the evidence needed to select a physical distribution.
This places the explanation within the existing model-accuracy tutorial.
It does not add a separate course or expose the unqualified coupled closure as a device result.

The first desktop/phone test failed because an exact text locator expected one sentence to occupy a complete paragraph.
Markdown combines adjacent sentences into one paragraph. The answer itself was present and its table rendered.
The test now checks the answer container's content and retains the scope statement.
Initial failure traces remain in `output/graduate-lithium-shape-20261129/browser-initial-failure`.

## Reproduction and artifacts

Retained output is `output/graduate-lithium-shape-20261129`.
It contains `rates.csv`, `audit.py`, `evidence.json`, and `tests.log`.
This campaign uses the public theoretical fit, not restricted OPEN-ADAS numerical tables.

From the repository root, run:

```sh
/Users/noahs/.cargo/bin/rustc --edition=2021 --test scientific/electron-applicability/lithium_shape.rs -o /tmp/lithium-shape-tests
/tmp/lithium-shape-tests
/Users/noahs/.cargo/bin/rustc --edition=2021 -O scientific/electron-applicability/lithium_shape.rs -o /tmp/lithium-shape
/tmp/lithium-shape > output/graduate-lithium-shape-20261129/rates.csv
/Users/noahs/Developer/salamander-env/envs/moose/bin/python output/graduate-lithium-shape-20261129/audit.py
npx playwright test e2e/electron-shape-lesson.spec.ts
```

## Rendering correction and final checks

The next browser run found no rendered equations.
The tutorial used dollar-delimited LaTeX, but its Markdown renderer does not process that syntax.
Thus the learner saw source notation instead of formatted mathematics.
The correction uses native MathML for three short equations and plain inline symbols.
This keeps the existing renderer and avoids adding a second equation-processing path.
It does not add plot behavior to these equations.
Both desktop and phone checks now require three equation elements, visible mathematics, and no dollar-delimited source.
They also check answer disclosure, the evidence link, page width, and browser errors.
Both browser cases passed. Retained screenshots show readable answer text and tables.
The earlier math failure remains in `browser-math-failure` within the output directory.

Ten Rust tests and the independent 36-row adaptive quadrature audit passed.
`npm run typecheck`, `npm run typecheck:infrastructure`, `npm run build`, and `npm run check:site` passed.
`git diff --check` passed. The existing build chunk-size warning remains.
These checks do not establish experimental accuracy, a physical electron distribution, or independent learner mastery.
