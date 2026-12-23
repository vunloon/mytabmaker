import type { HeardNote } from './types';

const MAX_COMFORTABLE_BPM = 120;
/** Notes starting this close to a beat count as played on it. */
const ON_BEAT_SECONDS = 0.07;

function medianInterval(beats: number[]): number {
  const gaps = beats.slice(1).map((b, i) => b - beats[i]).sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)];
}

function loudnessOnBeats(beats: number[], notes: HeardNote[]): number {
  return notes
    .filter((n) => beats.some((b) => Math.abs(n.startSeconds - b) <= ON_BEAT_SECONDS))
    .reduce((sum, n) => sum + n.amplitude, 0);
}

/**
 * Keeps every other beat while the beat tracker counts faster than songs are usually written,
 * choosing the half that lines up with the louder notes. Returns the beats and their typical tempo.
 */
export function foldBeats(beats: number[], notes: HeardNote[]): { beats: number[]; bpm: number } {
  let kept = beats;
  while (kept.length >= 4 && 60 / medianInterval(kept) > MAX_COMFORTABLE_BPM) {
    const even = kept.filter((_, i) => i % 2 === 0);
    const odd = kept.filter((_, i) => i % 2 === 1);
    kept = loudnessOnBeats(odd, notes) > loudnessOnBeats(even, notes) ? odd : even;
  }
  return { beats: kept, bpm: 60 / medianInterval(kept) };
}
