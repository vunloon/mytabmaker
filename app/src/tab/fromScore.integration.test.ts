import { exporter, importer, Settings } from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { toAlphaTex } from './alphatex';
import { fromScore } from './fromScore';
import type { TabBeat } from './types';

const tab: TabBeat[] = [
  { startTick: 0, durationTicks: 2, notes: [{ string: 2, fret: 0 }, { string: 6, fret: 3 }], chordName: 'G' },
  { startTick: 2, durationTicks: 2, notes: [{ string: 4, fret: 0 }] },
  { startTick: 8, durationTicks: 4, notes: [{ string: 3, fret: 2 }] },
  { startTick: 16, durationTicks: 16, notes: [{ string: 1, fret: 12 }] },
];

describe('fromScore', () => {
  it('reads back a tab that went through a Guitar Pro file', () => {
    // Given the app's tab with a capo, a chord name and a rest, saved as a Guitar Pro file
    const written = importer.ScoreLoader.loadAlphaTex(toAlphaTex(tab, 74, 'Song', 3));
    const bytes = new exporter.Gp7Exporter().export(written, new Settings());

    // When the file is opened again
    const read = fromScore(importer.ScoreLoader.loadScoreFromBytes(bytes));

    // Then the beats, capo, tempo and title are the same
    expect(read).toEqual({ title: 'Song', bpm: 74, capo: 3, beats: tab });
  });
});
