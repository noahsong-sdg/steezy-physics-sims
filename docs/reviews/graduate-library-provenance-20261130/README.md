# Record the cross-section library actually used

## Problem and execution path

The reusable importance runner reads the library reference from `model.xml`.
Its balance check and native export use `model.materials.cross_sections`.
The manifest instead hashes a file named `mgxs.h5` in the source directory.
Those paths can differ after a model adopts a replacement library.

In simple terms, the record can identify an old file while transport reads the new file.
It can also fail on an absent old filename despite a valid referenced replacement.
This breaks the evidence chain for a library comparison.

## Fix and reason

Build the library hash entry from the loaded model's actual cross-section reference.
Keep the model and prior pilot identities in the manifest.
Keep the existing balance check and its result.
The original case retains the same library hash when both paths identify the same file.

This local change follows the existing data path directly.
It does not add a library search rule or choose a replacement automatically.
It does not change the transport model, source, or public app.

## Verification

A regression case supplies a persisted balanced replacement outside the source directory.
The old conventional filename is absent.
The test stops at the mocked transport call, then checks the saved manifest.
It verifies the referenced library hash, balance result, and restoration of the working directory.
The initial test expectation used the temporary directory alias; it now follows the resolved reference returned by OpenMC.

Use `/Users/noahs/Developer/salamander-env/envs/moose/bin/python` for the Python commands.

- `-m unittest discover -s scientific/reactor-engineering -p test_steel_multigroup_balance.py`: nine tests pass.
- `-m unittest discover -s scientific/reactor-engineering -p 'test_steel_*importance.py'`: nine tests pass.
- `npm run typecheck`: pass.
- `npm run typecheck:infrastructure`: pass.
- `npm run build`: pass, with the existing large-chunk warning.
- `npm run check:site`: pass.
- `git diff --check`: pass.
