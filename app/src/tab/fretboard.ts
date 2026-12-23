import type { FrettedNote } from './types';

/** Open-string pitches in standard tuning, string 1 (high E) first. */
const STANDARD_TUNING = [64, 59, 55, 50, 45, 40];
export const MAX_FRET = 19;
const MAX_SPAN = 4;
const FRET_HEIGHT_COST = 0.1;
const SPAN_COST = 0.3;

/** Lists every way to play the pitches on distinct strings within one hand span. */
function shapesFor(pitches: number[]): FrettedNote[][] {
  const shapes: FrettedNote[][] = [];
  const place = (index: number, current: FrettedNote[]) => {
    if (index === pitches.length) {
      shapes.push([...current]);
      return;
    }
    STANDARD_TUNING.forEach((openPitch, i) => {
      const fret = pitches[index] - openPitch;
      const string = i + 1;
      if (fret < 0 || fret > MAX_FRET || current.some((n) => n.string === string)) return;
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

function shapeCost(shape: FrettedNote[]): number {
  return shape.reduce((sum, n) => sum + n.fret * FRET_HEIGHT_COST, 0) + span(shape) * SPAN_COST;
}

function moveCost(from: FrettedNote[], to: FrettedNote[]): number {
  const a = handPosition(from);
  const b = handPosition(to);
  return a === null || b === null ? 0 : Math.abs(a - b);
}

/** Removes out-of-range pitches, then the highest pitches, until the chord is playable. */
function playableShapes(pitches: number[]): FrettedNote[][] {
  const lowest = Math.min(...STANDARD_TUNING);
  const highest = Math.max(...STANDARD_TUNING) + MAX_FRET;
  const kept = [...new Set(pitches)].filter((p) => p >= lowest && p <= highest).sort((a, b) => a - b);
  while (kept.length > STANDARD_TUNING.length) kept.pop();
  for (;;) {
    const shapes = shapesFor(kept);
    if (shapes.length > 0) return shapes;
    kept.pop();
  }
}

/** Picks a string and fret for every note, minimising hand movement across the whole piece. */
export function assignFrets(chords: number[][]): FrettedNote[][] {
  const options = chords.map(playableShapes);
  if (options.length === 0) return [];

  let costs = options[0].map(shapeCost);
  const back: number[][] = [];
  for (let i = 1; i < options.length; i++) {
    const prev = options[i - 1];
    const choices = options[i].map((shape) => {
      let best = 0;
      let bestCost = Infinity;
      prev.forEach((p, j) => {
        const c = costs[j] + moveCost(p, shape);
        if (c < bestCost) {
          bestCost = c;
          best = j;
        }
      });
      return { best, cost: bestCost + shapeCost(shape) };
    });
    back.push(choices.map((c) => c.best));
    costs = choices.map((c) => c.cost);
  }

  let index = costs.indexOf(Math.min(...costs));
  const result: FrettedNote[][] = [options[options.length - 1][index]];
  for (let i = back.length - 1; i >= 0; i--) {
    index = back[i][index];
    result.unshift(options[i][index]);
  }
  return result;
}
