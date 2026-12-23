import { GUITAR, type Instrument } from './instruments';
import { TICKS_PER_BAR } from './quantise';
import type { TabBeat } from './types';

/** Note lengths in sixteenth-note ticks, longest first, with their alphaTex duration and whether it is dotted. */
const DURATIONS: [number, string, boolean][] = [
  [16, '1', false],
  [12, '2', true],
  [8, '2', false],
  [6, '4', true],
  [4, '4', false],
  [3, '8', true],
  [2, '8', false],
  [1, '16', false],
];

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const noteName = (pitch: number) => `${NOTE_NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;

function longestFitting(ticks: number): [number, string, boolean] {
  return DURATIONS.find(([length]) => length <= ticks)!;
}

function withEffects(value: string, dotted: boolean, chordName?: string): string {
  const effects = [dotted ? 'd' : null, chordName ? `ch "${chordName}"` : null].filter(Boolean);
  return effects.length === 0 ? value : `${value}{${effects.join(' ')}}`;
}

function rests(ticks: number): string[] {
  const tokens: string[] = [];
  while (ticks > 0) {
    const [length, value, dotted] = longestFitting(ticks);
    tokens.push(`r.${withEffects(value, dotted)}`);
    ticks -= length;
  }
  return tokens;
}

function noteToken(beat: TabBeat, value: string, dotted: boolean): string {
  const notes = beat.notes.map((n) => `${n.fret}.${n.string}`);
  const body = notes.length === 1 ? notes[0] : `(${notes.join(' ')})`;
  return `${body}.${withEffects(value, dotted, beat.chordName)}`;
}

/** Builds an alphaTex document with one tab-only track in 4/4 for the instrument, frets counted from the capo. */
export function toAlphaTex(beats: TabBeat[], bpm: number, title: string, capo = 0, instrument: Instrument = GUITAR): string {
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
      const [length, value, dotted] = longestFitting(beat.durationTicks);
      tokens.push(noteToken(beat, value, dotted), ...rests(beat.durationTicks - length));
      cursor = beat.startTick + beat.durationTicks;
    }
    tokens.push(...rests(barEnd - cursor));
    bars.push(`${tokens.join(' ')} |`);
  }

  const safeTitle = title.replace(/"/g, "'");
  const header = [`\\title "${safeTitle}"`, `\\tempo ${Math.round(bpm)}`, '.', `\\track "${instrument.trackName}"`, '\\staff {tabs}'];
  if (instrument !== GUITAR) header.push(`\\tuning ${instrument.tuning.map(noteName).join(' ')}`, `\\instrument ${instrument.midiProgram}`);
  if (capo > 0) header.push(`\\capo ${capo}`);
  return [...header, bars.join('\n')].join('\n');
}
