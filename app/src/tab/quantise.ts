import type { DetectedNote, TabEvent } from './types';

export const TICKS_PER_BEAT = 4;
export const TICKS_PER_BAR = 16;
/** Strings of one strum sound up to this long after the first string. */
const STRUM_SECONDS = 0.08;

/** Position in beats, following the detected beats and extending the nearest beat length before the first and after the last. */
function beatPosition(seconds: number, beats: number[]): number {
  let i = 0;
  while (i < beats.length - 2 && beats[i + 1] <= seconds) i++;
  return i + (seconds - beats[i]) / (beats[i + 1] - beats[i]);
}

/**
 * Snaps notes onto a sixteenth-note grid in 4/4 that follows the detected beats, so a player's tempo drift does not
 * push notes off their beat. Bar 1 starts on the beat of the first note. Notes within one strum, or on the same tick,
 * become one chord; each event lasts until the next one or the bar line. Needs at least two beats.
 */
export function quantise(notes: DetectedNote[], beats: number[]): TabEvent[] {
  if (notes.length === 0) return [];
  const toTick = (seconds: number) => Math.round(beatPosition(seconds, beats) * TICKS_PER_BEAT);

  const strums: { start: number; notes: DetectedNote[] }[] = [];
  for (const n of [...notes].sort((a, b) => a.startSeconds - b.startSeconds)) {
    const current = strums.at(-1);
    if (current && n.startSeconds - current.start <= STRUM_SECONDS) current.notes.push(n);
    else strums.push({ start: n.startSeconds, notes: [n] });
  }

  const earliestTick = toTick(strums[0].start);
  const shift = -Math.floor(earliestTick / TICKS_PER_BEAT) * TICKS_PER_BEAT;

  const byTick = new Map<number, { end: number; pitches: Set<number> }>();
  for (const strum of strums) {
    const start = toTick(strum.start) + shift;
    const event = byTick.get(start) ?? { end: start + 1, pitches: new Set<number>() };
    for (const n of strum.notes) {
      event.end = Math.max(event.end, toTick(strum.start + n.durationSeconds) + shift);
      event.pitches.add(n.pitchMidi);
    }
    byTick.set(start, event);
  }

  const starts = [...byTick.keys()].sort((a, b) => a - b);
  return starts.map((start, i) => {
    const { end, pitches } = byTick.get(start)!;
    const nextStart = starts[i + 1] ?? Infinity;
    const barEnd = (Math.floor(start / TICKS_PER_BAR) + 1) * TICKS_PER_BAR;
    return {
      startTick: start,
      durationTicks: Math.min(end, nextStart, barEnd) - start,
      pitches: [...pitches].sort((a, b) => a - b),
    };
  });
}
