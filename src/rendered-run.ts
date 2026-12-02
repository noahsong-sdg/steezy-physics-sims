import type { FusionBeamConfig } from './fusion-reactor.js';
import type { simulateCoupledTarget } from './coupled-target.js';
import { targetMotionState, motionPopulation, neutronSample } from './reactor-motion.js';
import { runFrameAtTime } from './run-playback.js';

/** Sample a completed run for offline rendering without solving physics in Blender. */
export function renderedRun(
  source: FusionBeamConfig,
  result: ReturnType<typeof simulateCoupledTarget>,
  frameCount = 48,
  fps = 12,
) {
  if (!Number.isInteger(frameCount) || frameCount < 2 || !Number.isFinite(fps) || fps <= 0)
    throw new RangeError('Choose at least two frames and a positive frame rate.');
  const times = result.history.map((state) => state.timeS);
  if (
    times.length < 2 ||
    times.some((time, i) => !Number.isFinite(time) || time < 0 || (i > 0 && time <= times[i - 1]))
  )
    throw new RangeError('A completed run needs increasing sample times.');
  return {
    schemaVersion: 'rendered-beam-run-v2',
    source,
    config: result.config,
    fps,
    physicalDurationS: times.at(-1)!,
    scope:
      'Calculated app scenario. Weighted markers; illustrative hardware coordinates and slowed flight. No neutron scattering, attenuation or coolant-flow calculation.',
    temperatureScaleK: [293.15, 350],
    assumptions: result.assumptions,
    neutronSamples: Array.from({ length: 64 }, (_, i) => neutronSample(i, 64)),
    frames: Array.from({ length: frameCount }, (_, frame) => {
      const requestedTimeS = times[0] + ((times.at(-1)! - times[0]) * frame) / (frameCount - 1);
      const sampleIndex = runFrameAtTime(times, requestedTimeS),
        state = result.history[sampleIndex];
      const motion = targetMotionState({ result, state, source });
      return {
        frame: frame + 1,
        displayTimeS: frame / fps,
        requestedTimeS,
        sampleIndex,
        ...motion,
        beamOn: state.beamOn,
        beamMarkers: motionPopulation(motion.particleRateS, 6.24e16, 96),
        neutronMarkers: 2 * Math.ceil(motionPopulation(motion.neutronRateS, 1e11, 64) / 2),
        cumulativeNeutrons: state.cumulativeNeutrons,
        energy: state.energy,
      };
    }),
  };
}
