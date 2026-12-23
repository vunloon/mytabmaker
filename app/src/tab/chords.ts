import { GUITAR, type Instrument } from './instruments';
import { TICKS_PER_BEAT } from './quantise';
import type { FrettedNote, TabEvent } from './types';

export interface Chord {
  /** Pitch class of the root, 0 = C. */
  root: number;
  minor: boolean;
}

export interface ChordLabel extends Chord {
  name: string;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
const MAJOR_DEGREES_IN_KEY = [0, 5, 7];
const MINOR_DEGREES_IN_KEY = [2, 4, 9];
const NON_CHORD_TONE_PENALTY = 0.5;
const MISSING_FIFTH_COST = 3;
const MAX_CHORD_SPAN = 4;
const BASS_ROOT_BONUS = 0.5;
const IN_KEY_BONUS = 0.25;

/** Frets from string 6 to string 1; null means the string is not played. */
type Fingering = (number | null)[];

const OPEN_SHAPES: Record<string, Fingering> = {
  C: [null, 3, 2, 0, 1, 0],
  D: [null, null, 0, 2, 3, 2],
  Dm: [null, null, 0, 2, 3, 1],
  G: [3, 2, 0, 0, 0, 3],
};
const E_SHAPE = { major: [0, 2, 2, 1, 0, 0], minor: [0, 2, 2, 0, 0, 0], rootPitchClass: 4 };
const A_SHAPE = { major: [null, 0, 2, 2, 2, 0], minor: [null, 0, 2, 2, 1, 0], rootPitchClass: 9 };

export const chordName = (chord: Chord) => NOTE_NAMES[chord.root] + (chord.minor ? 'm' : '');

const chordTones = (chord: Chord) => [chord.root, chord.root + (chord.minor ? 3 : 4), chord.root + 7].map((p) => p % 12);

const ALL_CHORDS: Chord[] = Array.from({ length: 24 }, (_, i) => ({ root: i % 12, minor: i >= 12 }));

/**
 * Standard fingering for the instrument. Guitar: an open chord where one exists, otherwise the barre shape lowest on
 * the neck. Other instruments: every string plays a chord note, with the lowest total of frets.
 */
export function chordShape(chord: Chord, instrument: Instrument = GUITAR): FrettedNote[] {
  return instrument.id === 'guitar' ? guitarShape(chord) : searchedShape(chord, instrument);
}

function guitarShape(chord: Chord): FrettedNote[] {
  const open = OPEN_SHAPES[chordName(chord)];
  const eFret = (chord.root - E_SHAPE.rootPitchClass + 12) % 12;
  const aFret = (chord.root - A_SHAPE.rootPitchClass + 12) % 12;
  const [shape, fret] = eFret <= aFret ? [E_SHAPE, eFret] : [A_SHAPE, aFret];
  const fingering = open ?? (chord.minor ? shape.minor : shape.major).map((f) => (f === null ? null : f + fret));
  return fingering.flatMap((f, i) => (f === null ? [] : [{ string: 6 - i, fret: f }]));
}

const searchedShapes = new Map<string, FrettedNote[]>();

function searchedShape(chord: Chord, instrument: Instrument): FrettedNote[] {
  const key = `${instrument.id}:${chordName(chord)}`;
  const cached = searchedShapes.get(key);
  if (cached) return cached;
  const [root, third, fifth] = chordTones(chord);
  const fretsFor = (open: number) =>
    Array.from({ length: instrument.maxFret + 1 }, (_, f) => f).filter((f) => chordTones(chord).includes((open + f) % 12));
  let best: { frets: number[]; cost: number } | null = null;
  const place = (frets: number[]) => {
    if (frets.length === instrument.tuning.length) {
      const classes = frets.map((f, i) => (instrument.tuning[i] + f) % 12);
      if (!classes.includes(root) || !classes.includes(third)) return;
      const cost = frets.reduce((a, b) => a + b, 0) + (classes.includes(fifth) ? 0 : MISSING_FIFTH_COST);
      if (!best || cost < best.cost) best = { frets, cost };
      return;
    }
    for (const fret of fretsFor(instrument.tuning[frets.length])) {
      const fretted = [...frets, fret].filter((f) => f > 0);
      if (fretted.length && Math.max(...fretted) - Math.min(...fretted) > MAX_CHORD_SPAN) continue;
      place([...frets, fret]);
    }
  };
  place([]);
  const shape = (best as { frets: number[] } | null)?.frets.map((fret, i) => ({ string: i + 1, fret })) ?? [];
  searchedShapes.set(key, shape);
  return shape;
}

function bestMajorKey(weights: number[]): number {
  const coverage = (key: number) => MAJOR_SCALE.reduce((sum, step) => sum + weights[(key + step) % 12], 0);
  return weights.map((_, key) => key).reduce((best, key) => (coverage(key) > coverage(best) ? key : best), 0);
}

function inKey(chord: Chord, key: number): boolean {
  const degree = (chord.root - key + 12) % 12;
  return (chord.minor ? MINOR_DEGREES_IN_KEY : MAJOR_DEGREES_IN_KEY).includes(degree);
}

function scoreChord(chord: Chord, weights: number[], bassPitchClass: number, key: number): number {
  const tones = chordTones(chord);
  const strongest = Math.max(...weights);
  let score = weights.reduce((sum, w, pc) => sum + (tones.includes(pc) ? w : -NON_CHORD_TONE_PENALTY * w), 0);
  if (bassPitchClass === chord.root) score += BASS_ROOT_BONUS * strongest;
  if (inKey(chord, key)) score += IN_KEY_BONUS * strongest;
  return score;
}

/**
 * Names the chord on every beat from the strums (events of two or more notes) that start in it.
 * Beats without a strum keep the previous chord.
 */
export function labelBeats(events: TabEvent[]): (ChordLabel | null)[] {
  const beatCount = Math.ceil(Math.max(0, ...events.map((e) => e.startTick + e.durationTicks)) / TICKS_PER_BEAT);
  const strums = events.filter((e) => e.pitches.length >= 2);
  const songWeights = new Array(12).fill(0);
  strums.forEach((e) => e.pitches.forEach((p) => (songWeights[p % 12] += e.durationTicks)));
  const key = bestMajorKey(songWeights);

  const labels: (ChordLabel | null)[] = [];
  for (let beat = 0; beat < beatCount; beat++) {
    const inBeat = strums.filter((e) => Math.floor(e.startTick / TICKS_PER_BEAT) === beat);
    if (inBeat.length === 0) {
      labels.push(labels.at(-1) ?? null);
      continue;
    }
    const weights = new Array(12).fill(0);
    inBeat.forEach((e) => e.pitches.forEach((p) => (weights[p % 12] += e.durationTicks)));
    const bass = Math.min(...inBeat.flatMap((e) => e.pitches)) % 12;
    const best = ALL_CHORDS.reduce((a, b) => (scoreChord(b, weights, bass, key) > scoreChord(a, weights, bass, key) ? b : a));
    labels.push({ ...best, name: chordName(best) });
  }
  return labels;
}
