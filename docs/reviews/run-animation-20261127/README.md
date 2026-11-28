# Calculated run playback and Blender animation

## Cause and change

The apparatus received a selected target snapshot. Its particle clock moved the markers, but did not advance the selected physical state.
The new playback controls advance through completed solver samples. Both render paths now receive the same state sequence.
The export contains accepted snapshots. Blender does not recalculate physics or interpolate across beam shutdown.
This keeps the existing worker and model as the calculation path.

Playback cancels on source changes, manual seeks, inactive views, and hidden pages.
Pending calculations cannot export animation data. A completed run can restart or rewind.

## Checks

- `tsx --test tests/run-playback.test.ts tests/marathon35-ui.test.ts tests/coupled-identity-v43.test.ts`: 18 passed.
- `tsx --test tests/run-playback.test.ts tests/rendered-run.test.ts tests/reactor-motion.test.ts tests/reactor-motion-layer.test.ts`: 14 passed.
- `tsx --test tests/run-playback.test.ts`: 2 passed after animation-export state assertions.
- `npm run typecheck`: passed.
- `npm run build`: passed. The build retained its chunk-size advisory.
- `playwright test e2e/rendered-run.spec.ts`: desktop and phone passed, with no page errors.
- Standalone TypeScript check of `scripts/export-rendered-run.ts`: passed.
- `git diff --check`: passed.
- `npm run typecheck:tests`: blocked by existing `stoppingModel` type errors in `tests/target-radiation.test.ts`.

Blender 5.3 rendered the calculated 15-second example as 48 frames at 12 frames per second.
The renderer used two CPU threads, eight samples, and 640 × 360 pixels.
FFmpeg encoded the frames into a four-second H.264 video.
The initial, operating, and final frames were inspected.
The readouts show physical time, beam state, neutron rate, and maximum cell temperature.
The target colour has a fixed temperature scale. It does not represent thermal emission.

The example is an app scenario with radiation heating off. These checks do not validate a new transport or activation model.
See `docs/RENDERED-RUNS.md` for the physical scope and render commands.
