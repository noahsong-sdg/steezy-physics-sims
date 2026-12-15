import { DEFAULT_EXPLORER_SCENARIO, carnotWallPowerFactor, magneticPressureMPa, nbtiSystemTotalM, usableFraction, niSupply, pulseEnergyMJ, filterTimeConstantS, shallowCycleMultiplier, type ExplorerScenario } from './smes-model.js';
import { MAGNET_ARCHITECTURES } from './smes-data.js';
export const SMES_PROGRESS_KEY = 'atom-planetarium.smes.v1';
export interface LessonProgress { prediction: string; answer: string; errorAnswer: string; notes: string; visited: boolean; experimentRun: boolean; snapshot: number | null; pulsePowerMW: number; passed: boolean }
export interface SmesProgress { version: 1; lastView: 'explorer' | 'gallery' | 'economics' | 'course'; lesson: number; scenario: ExplorerScenario; lessons: LessonProgress[] }
const record = (v: unknown): Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown): string => typeof v === 'string' ? v.slice(0, 10000) : '';
export function lessonValue(index: number, x: number): number {
  switch (index) {
    case 0: return pulseEnergyMJ(8, x);
    case 1: return filterTimeConstantS(x);
    case 2: return magneticPressureMPa(x);
    case 3: return 100 * usableFraction(x);
    case 4: return carnotWallPowerFactor(x, 315, .2);
    case 5: return niSupply(0, 25, x).maxPowerMW!;
    case 6: return shallowCycleMultiplier(.1, x);
    case 7: return nbtiSystemTotalM(x);
    default: throw new RangeError('Unknown lesson');
  }
}
export const CHECK_INPUTS = [3, .08, 5, .8, 30, 2, 2, 2] as const;
export function gradeLesson(index: number, answer: string, errorAnswer: string): boolean {
  const expected = lessonValue(index, CHECK_INPUTS[index]);
  return answer.trim() !== '' && Number.isFinite(Number(answer)) && Math.abs(Number(answer) - expected) <= Math.max(.02, expected * .02) && errorAnswer === 'second';
}
export function emptySmesProgress(): SmesProgress {
  return { version: 1, lastView: 'explorer', lesson: 0, scenario: { ...DEFAULT_EXPLORER_SCENARIO }, lessons: Array.from({ length: 8 }, () => ({ prediction: '', answer: '', errorAnswer: '', notes: '', visited: false, experimentRun: false, snapshot: null, pulsePowerMW: 8, passed: false })) };
}
export function parseSmesProgress(value: unknown): SmesProgress {
  const raw = record(value), result = emptySmesProgress(), current = raw.version === 1;
  const scenario = record(raw.scenario), candidate = { ...result.scenario };
  const arch = MAGNET_ARCHITECTURES.find(a => a.id === scenario.architectureId);
  if (arch) { candidate.architectureId = arch.id; candidate.fieldT = arch.fieldT ?? candidate.fieldT; }
  const ranges = { fcHz: [.01, 1], fieldT: arch?.fieldRangeT ?? [2, 8], sMin: [.3, .9], tapePriceUSDm: [0, 100], supercapPriceUSDkWh: [3000, 40000] };
  for (const key of Object.keys(ranges) as (keyof typeof ranges)[]) {
    const n = scenario[key], [lo, hi] = ranges[key];
    if (typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi) candidate[key] = n;
  }
  if (scenario.costBasis === 'built-median') candidate.costBasis = 'built-median';
  if (scenario.bus === 'dc') candidate.bus = 'dc';
  if (current) {
    result.scenario = candidate;
    if (['explorer', 'gallery', 'economics', 'course'].includes(String(raw.lastView))) result.lastView = raw.lastView as SmesProgress['lastView'];
    if (Number.isInteger(raw.lesson) && Number(raw.lesson) >= 0 && Number(raw.lesson) < 8) result.lesson = Number(raw.lesson);
  }
  result.lessons = result.lessons.map((blank, i) => {
    const item = record(Array.isArray(raw.lessons) ? raw.lessons[i] : null);
    if (!current) return { ...blank, notes: text(item.notes) };
    const answer = text(item.answer), errorAnswer = text(item.errorAnswer);
    const [lo, hi] = [[.5, 4], [.02, .5], [2, 8], [.3, .9], [4.2, 65], [.1, 3], [.5, 3], [.5, 5]][i];
    const experimentRun = item.experimentRun === true && typeof item.snapshot === 'number' && Number.isFinite(item.snapshot) && item.snapshot >= lo && item.snapshot <= hi;
    const pulsePowerMW = typeof item.pulsePowerMW === 'number' && Number.isFinite(item.pulsePowerMW) && item.pulsePowerMW >= 2 && item.pulsePowerMW <= 20 ? item.pulsePowerMW : 8;
    return { prediction: text(item.prediction), answer, errorAnswer, notes: text(item.notes), pulsePowerMW, visited: item.visited === true, experimentRun, snapshot: experimentRun ? Number(item.snapshot) : null, passed: experimentRun && gradeLesson(i, answer, errorAnswer) };
  });
  return result;
}
let sessionProgress: SmesProgress | undefined;
let pendingWrite = false;
export function loadSmesProgress(storage?: Pick<Storage, 'getItem'> | null): SmesProgress {
  if (pendingWrite && sessionProgress) return parseSmesProgress(sessionProgress);
  try { const source = storage === undefined ? globalThis.localStorage : storage; if (!source) return sessionProgress ? parseSmesProgress(sessionProgress) : emptySmesProgress(); const saved = source.getItem(SMES_PROGRESS_KEY); return saved === null && sessionProgress ? parseSmesProgress(sessionProgress) : parseSmesProgress(JSON.parse(saved ?? 'null')); } catch { return sessionProgress ? parseSmesProgress(sessionProgress) : emptySmesProgress(); }
}
export function saveSmesProgress(progress: SmesProgress, storage?: Pick<Storage, 'setItem'> | null): boolean {
  sessionProgress = parseSmesProgress(progress);
  pendingWrite = true;
  try { const target = storage === undefined ? globalThis.localStorage : storage; if (!target) return false; target.setItem(SMES_PROGRESS_KEY, JSON.stringify(sessionProgress)); pendingWrite = false; return true; } catch { return false; }
}
