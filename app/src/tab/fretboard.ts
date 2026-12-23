import type { FrettedNote } from './types';

/** Open-string pitches in standard tuning, string 1 (high E) first. */
const STANDARD_TUNING = [64, 59, 55, 50, 45, 40];
export const MAX_FRET = 19;
export const MAX_CAPO = 7;
const MAX_SPAN = 4;
const FRET_HEIGHT_COST = 0.1;
const SPAN_COST = 0.3;
const DROPPED_NOTE_COST = 5;

type Option = { shape: FrettedNote[]; dropped: number };

/** Lists every way to play the pitches on distinct strings within one hand span, frets counted from the capo. */
function shapesFor(pitches: number[], capo: number): FrettedNote[][] {
  const shapes: FrettedNote[][] = [];
  const place = (index: number, current: FrettedNote[]) => {
    if (index === pitches.length) {
      shapes.push([...current]);
      return;
    }
    STANDARD_TUNING.forEach((openPitch, i) => {
      const fret = pitches[index] - openPitch - capo;
      const string = i + 1;
      if (fret < 0 || fret > MAX_FRET - capo || current.some((n) => n.string === string)) return;
      const next = [...current, { string, fret }];
      if (span(next) <= MAX_SPAN) place(index + 1, next);
    });
  };
  place(0, []);
  return shapes;
}

function span(shape: FrettedNote[]): number {
  const fretted = shape.map((n) => n.fret).filter((f) => f > 0);
  return fretted.length === 0 ? 0 : Math.max(...fretted) - Math.min(...fretted);
}

/** Lowest fretted position of the shape, or null when only open strings are played. */
function handPosition(shape: FrettedNote[]): number | null {
  const fretted = shape.map((n) => n.fret).filter((f) => f > 0);
  return fretted.length === 0 ? null : Math.min(...fretted);
}

function optionCost({ shape, dropped }: Option): number {
  return shape.reduce((sum, n) => sum + n.fret * FRET_HEIGHT_COST, 0) + span(shape) * SPAN_COST + dropped * DROPPED_NOTE_COST;
}

function moveCost(from: FrettedNote[], to: FrettedNote[]): number {
  const a = handPosition(from);
  const b = handPosition(to);
  return a === null || b === null ? 0 : Math.abs(a - b);
}

/** Removes out-of-range pitches, then the highest pitches, until the chord is playable. */
function playableOptions(pitches: number[], capo: number): Option[] {
  const unique = [...new Set(pitches)];
  const lowest = Math.min(...STANDARD_TUNING) + capo;
  const highest = Math.max(...STANDARD_TUNING) + MAX_FRET;
  const kept = unique.filter((p) => p >= lowest && p <= highest).sort((a, b) => a - b);
  while (kept.length > STANDARD_TUNING.length) kept.pop();
  for (;;) {
    const shapes = shapesFor(kept, capo);
    if (shapes.length > 0) return shapes.map((shape) => ({ shape, dropped: unique.length - kept.length }));
    kept.pop();
  }
}

/** Finds the cheapest sequence of shapes: low frets, small stretches, little hand movement. */
function solve(chords: number[][], capo: number): { shapes: FrettedNote[][]; cost: number } {
  const options = chords.map((c) => playableOptions(c, capo));
  if (options.length === 0) return { shapes: [], cost: 0 };

  let costs = options[0].map(optionCost);
  const back: number[][] = [];
  for (let i = 1; i < options.length; i++) {
    const prev = options[i - 1];
    const choices = options[i].map((option) => {
      let best = 0;
      let bestCost = Infinity;
      prev.forEach((p, j) => {
        const c = costs[j] + moveCost(p.shape, option.shape);
        if (c < bestCost) {
          bestCost = c;
          best = j;
        }
      });
      return { best, cost: bestCost + optionCost(option) };
    });
    back.push(choices.map((c) => c.best));
    costs = choices.map((c) => c.cost);
  }

  const cost = Math.min(...costs);
  let index = costs.indexOf(cost);
  const shapes: FrettedNote[][] = [options[options.length - 1][index].shape];
  for (let i = back.length - 1; i >= 0; i--) {
    index = back[i][index];
    shapes.unshift(options[i][index].shape);
  }
  return { shapes, cost };
}

/** Picks a string and fret for every note, frets counted from the capo, minimising hand movement across the piece. */
export function assignFrets(chords: number[][], capo = 0): FrettedNote[][] {
  return solve(chords, capo).shapes;
}

/** Suggests the capo position that makes the music easiest to play, preferring no capo on a tie. */
export function suggestCapo(chords: number[][]): number {
  let best = 0;
  let bestCost = Infinity;
  for (let capo = 0; capo <= MAX_CAPO; capo++) {
    const { cost } = solve(chords, capo);
    if (cost < bestCost) {
      bestCost = cost;
      best = capo;
    }
  }
  return best;
}
