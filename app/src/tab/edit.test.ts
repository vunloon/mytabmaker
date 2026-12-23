import { describe, expect, it } from 'vitest';
import { deleteNote, setFret } from './edit';
import type { TabBeat } from './types';

const beat = (startTick: number, durationTicks: number, notes: [number, number][]): TabBeat => ({
  startTick,
  durationTicks,
  notes: notes.map(([string, fret]) => ({ string, fret })),
});

describe('setFret', () => {
  it('changes the fret of a note already on that string', () => {
    // Given a beat with a note on the B string at fret 3
    const beats = [beat(0, 2, [[2, 3]])];

    // When the B string is set to fret 1
    const edited = setFret(beats, { tick: 0, durationTicks: 2, string: 2 }, 1);

    // Then the note is changed and the original is untouched
    expect(edited).toEqual([beat(0, 2, [[2, 1]])]);
    expect(beats).toEqual([beat(0, 2, [[2, 3]])]);
  });

  it('adds a note to an existing beat on an empty string, keeping strings in order', () => {
    // Given a beat with notes on the B and low E strings
    const beats = [beat(4, 2, [[2, 0], [6, 3]])];

    // When the D string is set at that beat
    const edited = setFret(beats, { tick: 4, durationTicks: 2, string: 4 }, 0);

    // Then the chord has three notes from high to low
    expect(edited).toEqual([beat(4, 2, [[2, 0], [4, 0], [6, 3]])]);
  });

  it('starts a new beat in a rest', () => {
    // Given notes at ticks 0 and 8 with a rest between
    const beats = [beat(0, 2, [[1, 0]]), beat(8, 2, [[1, 3]])];

    // When a note is added in the rest at tick 4, which lasts four ticks
    const edited = setFret(beats, { tick: 4, durationTicks: 4, string: 3 }, 2);

    // Then a new beat sits between the two
    expect(edited).toEqual([beat(0, 2, [[1, 0]]), beat(4, 4, [[3, 2]]), beat(8, 2, [[1, 3]])]);
  });

  it('shortens a note that was ringing into the new beat', () => {
    // Given a note five ticks long, drawn as a quarter note and a sixteenth rest
    const beats = [beat(0, 5, [[1, 0]])];

    // When a note is added in that sixteenth rest
    const edited = setFret(beats, { tick: 4, durationTicks: 1, string: 2 }, 1);

    // Then the first note stops where the new one starts
    expect(edited).toEqual([beat(0, 4, [[1, 0]]), beat(4, 1, [[2, 1]])]);
  });
});

describe('deleteNote', () => {
  it('removes one note from a chord', () => {
    // Given a two-note beat
    const beats = [beat(0, 2, [[2, 0], [6, 3]])];

    // When the low E note is deleted
    const edited = deleteNote(beats, 0, 6);

    // Then only the B string note is left
    expect(edited).toEqual([beat(0, 2, [[2, 0]])]);
  });

  it('turns a beat into a rest when its last note is deleted', () => {
    // Given two single-note beats
    const beats = [beat(0, 2, [[2, 0]]), beat(2, 2, [[3, 2]])];

    // When the first note is deleted
    const edited = deleteNote(beats, 0, 2);

    // Then the first beat is gone and the second stays where it was
    expect(edited).toEqual([beat(2, 2, [[3, 2]])]);
  });

  it('leaves the tab unchanged when there is no note there', () => {
    // Given a single note on the B string
    const beats = [beat(0, 2, [[2, 0]])];

    // When an empty string is deleted
    const edited = deleteNote(beats, 0, 5);

    // Then nothing changes
    expect(edited).toEqual(beats);
  });
});
