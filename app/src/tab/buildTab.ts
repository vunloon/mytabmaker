import { toAlphaTex } from './alphatex';
import { assignFrets } from './fretboard';
import { quantise } from './quantise';
import { removeOvertones } from './harmonics';
import type { HeardNote } from './types';

/** Turns detected notes and tempo into an alphaTex tab. */
export function buildTab(notes: HeardNote[], bpm: number, firstBeatSeconds: number, title: string): string {
  const events = quantise(removeOvertones(notes), bpm, firstBeatSeconds);
  const shapes = assignFrets(events.map((e) => e.pitches));
  const beats = events.map((e, i) => ({ startTick: e.startTick, durationTicks: e.durationTicks, notes: shapes[i] }));
  return toAlphaTex(beats, bpm, title);
}
