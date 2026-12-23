import { TICKS_PER_BAR } from './quantise';
import type { TabBeat } from './types';

/** Note lengths in sixteenth-note ticks, longest first, with their alphaTex duration. */
const DURATIONS: [number, string][] = [
  [16, '1'],
  [12, '2{d}'],
  [8, '2'],
  [6, '4{d}'],
  [4, '4'],
  [3, '8{d}'],
  [2, '8'],
  [1, '16'],
];

function longestFitting(ticks: number): [number, string] {
  return DURATIONS.find(([length]) => length <= ticks)!;
}

function rests(ticks: number): string[] {
  const tokens: string[] = [];
  while (ticks > 0) {
    const [length, value] = longestFitting(ticks);
    tokens.push(`r.${value}`);
    ticks -= length;
  }
  return tokens;
}

function noteToken(beat: TabBeat, value: string): string {
  const notes = beat.notes.map((n) => `${n.fret}.${n.string}`);
  const body = notes.length === 1 ? notes[0] : `(${notes.join(' ')})`;
  return `${body}.${value}`;
}

/** Builds an alphaTex document with one tab-only guitar track in 4/4. */
export function toAlphaTex(beats: TabBeat[], bpm: number, title: string): string {
  const lastTick = Math.max(0, ...beats.map((b) => b.startTick + b.durationTicks));
  const barCount = Math.max(1, Math.ceil(lastTick / TICKS_PER_BAR));
  const bars: string[] = [];

  for (let bar = 0; bar < barCount; bar++) {
    const barStart = bar * TICKS_PER_BAR;
    const barEnd = barStart + TICKS_PER_BAR;
    const tokens: string[] = [];
    let cursor = barStart;
    for (const beat of beats.filter((b) => b.startTick >= barStart && b.startTick < barEnd)) {
      tokens.push(...rests(beat.startTick - cursor));
      if (beat.notes.length === 0) {
        tokens.push(...rests(beat.durationTicks));
        cursor = beat.startTick + beat.durationTicks;
        continue;
      }
      const [length, value] = longestFitting(beat.durationTicks);
      tokens.push(noteToken(beat, value), ...rests(beat.durationTicks - length));
      cursor = beat.startTick + beat.durationTicks;
    }
    tokens.push(...rests(barEnd - cursor));
    bars.push(`${tokens.join(' ')} |`);
  }

  const safeTitle = title.replace(/"/g, "'");
  return [`\\title "${safeTitle}"`, `\\tempo ${Math.round(bpm)}`, '.', '\\track "Guitar"', '\\staff {tabs}', bars.join('\n')].join('\n');
}
