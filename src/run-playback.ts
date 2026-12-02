/** Hold the latest calculated sample. Never interpolate across a beam switch. */
export function runFrameAtTime(times: readonly number[], timeS: number) {
  if (!times.length || !Number.isFinite(timeS))
    throw new RangeError('Playback needs samples and a finite time.');
  let low = 0,
    high = times.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (times[mid] <= timeS) low = mid + 1;
    else high = mid;
  }
  return Math.max(0, low - 1);
}
