import type { DetectedNote, TabEvent } from './types';

export const TICKS_PER_BEAT = 4;
export const TICKS_PER_BAR = 16;
/** Strings of one strum sound up to this long after the first string. */
const STRUM_SECONDS = 0.08;

/**
 * Snaps notes onto a sixteenth-note grid in 4/4, aligned to the first detected beat.
 * Notes within one strum, or on the same tick, become one chord; each event lasts until the next one or the bar line.
 */
export function quantise(notes: DetectedNote[], bpm: number, firstBeatSeconds: number): TabEvent[] {
  if (notes.length === 0) return [];
  const beatSeconds = 60 / bpm;
  const tickSeconds = beatSeconds / TICKS_PER_BEAT;
  const earliest = Math.min(...notes.map((n) => n.startSeconds));
  const lead = firstBeatSeconds - earliest - tickSeconds / 2;
  const beatsBefore = Math.max(0, Math.ceil(lead / beatSeconds));
  const origin = firstBeatSeconds - beatsBefore * beatSeconds;
  const toTick = (seconds: number) => Math.round((seconds - origin) / tickSeconds);

  const byTick = new Map<number, { end: number; pitches: Set<number> }>();
  let strumStart = -Infinity;
  for (const n of [...notes].sort((a, b) => a.startSeconds - b.startSeconds)) {
    if (n.startSeconds - strumStart > STRUM_SECONDS) strumStart = n.startSeconds;
    const start = Math.max(0, toTick(strumStart));
    const end = Math.max(start + 1, toTick(strumStart + n.durationSeconds));
    const event = byTick.get(start) ?? { end, pitches: new Set<number>() };
    event.end = Math.max(event.end, end);
    event.pitches.add(n.pitchMidi);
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
