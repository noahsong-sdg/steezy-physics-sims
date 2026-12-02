export type ExperienceLevel = '1' | '2';
export const PLAY_DEFAULTS = { field: 0.1, voltage: 400, energy: 0.5, massB: 84 };
export type PlaySettings = typeof PLAY_DEFAULTS;
const bounds = {
  field: [0.04, 0.25, 0.01],
  voltage: [0, 800, 20],
  energy: [0, 20, 0.5],
  massB: [20, 200, 1],
} as const;

/** A versioned link describes the small, fixed collisionless playground only. */
export function readExperience(search: string) {
  const query = new URLSearchParams(search),
    candidate = query.get('level');
  // Pre-v2 links could omit level; their coordinates still describe the introductory filter.
  const legacy = query.get('v') === '1' && Object.keys(bounds).some((key) => query.has(key));
  // Links to the retired model-comparison (3) and research-record (4) levels open the Marathon workbench.
  const level: ExperienceLevel = ['1', '2'].includes(candidate ?? '')
    ? (candidate as ExperienceLevel)
    : legacy
      ? '1'
      : '2';
  const settings = { ...PLAY_DEFAULTS };
  const supplied = Object.keys(bounds).some((key) => query.has(key));
  if (!supplied) return { level, settings, invalid: false };
  if (query.get('v') !== '1') return { level, settings, invalid: true };
  for (const key of Object.keys(bounds) as (keyof PlaySettings)[]) {
    const raw = query.get(key);
    if (raw === null) continue;
    const value = Number(raw),
      [min, max, step] = bounds[key];
    if (
      !raw.trim() ||
      !Number.isFinite(value) ||
      value < min ||
      value > max ||
      Math.abs((value - min) / step - Math.round((value - min) / step)) > 1e-8
    )
      return { level, settings: { ...PLAY_DEFAULTS }, invalid: true };
    settings[key] = value;
  }
  return { level, settings, invalid: false };
}
