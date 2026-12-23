import { describe, expect, it } from 'vitest';
import { chordShape, labelBeats } from './chords';
import { UKULELE, UKULELE_LOW_G } from './instruments';

const bySTring = (notes: { string: number; fret: number }[]) =>
  Object.fromEntries(notes.map((n) => [n.string, n.fret]));

const event = (startTick: number, pitches: number[], durationTicks = 4) => ({ startTick, durationTicks, pitches });

describe('chordShape', () => {
  it('uses the open shape for C major', () => {
    // Given C major (root pitch class 0)
    // When its shape is looked up
    // Then it is x32010
    expect(bySTring(chordShape({ root: 0, minor: false }))).toEqual({ 5: 3, 4: 2, 3: 0, 2: 1, 1: 0 });
  });

  it('uses the open shape for E minor', () => {
    expect(bySTring(chordShape({ root: 4, minor: true }))).toEqual({ 6: 0, 5: 2, 4: 2, 3: 0, 2: 0, 1: 0 });
  });

  it('plays B♭ as the A-shape barre at the first fret', () => {
    // Given B♭ major, which has no open shape
    // When its shape is looked up
    // Then it is the lowest barre: x13331
    expect(bySTring(chordShape({ root: 10, minor: false }))).toEqual({ 5: 1, 4: 3, 3: 3, 2: 3, 1: 1 });
  });

  it('plays F as the E-shape barre at the first fret', () => {
    expect(bySTring(chordShape({ root: 5, minor: false }))).toEqual({ 6: 1, 5: 3, 4: 3, 3: 2, 2: 1, 1: 1 });
  });

  it('plays G minor as the E-shape minor barre at the third fret', () => {
    expect(bySTring(chordShape({ root: 7, minor: true }))).toEqual({ 6: 3, 5: 5, 4: 5, 3: 3, 2: 3, 1: 3 });
  });
});

describe('labelBeats', () => {
  it('names a full B♭ major strum', () => {
    // Given one beat with B♭2, F3, B♭3, D4, F4
    const events = [event(0, [46, 53, 58, 62, 65])];

    // When beats are labelled
    const labels = labelBeats(events);

    // Then the beat is B♭
    expect(labels[0]?.name).toBe('Bb');
  });

  it('uses the song key to name a partial strum with the third missing', () => {
    // Given B♭ and F strums, then a strum where only G2, D3 and G3 were caught (no B♭ or B)
    const song = [event(0, [46, 50, 53]), event(4, [53, 57, 60]), event(8, [43, 50, 55])];

    // When beats are labelled
    const labels = labelBeats(song);

    // Then the third beat is G minor, not G major
    expect(labels.map((l) => l?.name)).toEqual(['Bb', 'F', 'Gm']);
  });

  it('uses the bass note to choose between chords sharing the same notes', () => {
    // Given G, B♭, D and F sounding, once with G and once with B♭ in the bass
    const events = [event(0, [43, 58, 62, 65]), event(4, [46, 55, 62, 65])];

    // When beats are labelled
    const labels = labelBeats(events);

    // Then the bass decides: G minor, then B♭
    expect(labels.map((l) => l?.name)).toEqual(['Gm', 'Bb']);
  });

  it('carries the previous chord through beats with no new notes', () => {
    // Given a D major strum, then an empty beat, then another strum on beat three
    const events = [event(0, [50, 57, 62, 66], 8), event(8, [50, 57, 62, 66])];

    // When beats are labelled
    const labels = labelBeats(events);

    // Then the empty second beat is still D
    expect(labels.map((l) => l?.name)).toEqual(['D', 'D', 'D']);
  });

  it('names sharps and flats the way guitarists usually write them', () => {
    const events = [event(0, [42, 49, 54, 58]), event(4, [51, 55, 58]), event(8, [44, 51, 56, 60])];
    expect(labelBeats(events).map((l) => l?.name)).toEqual(['F#', 'Eb', 'Ab']);
  });
});

describe('chordShape on ukulele', () => {
  // Frets listed from string 4 (G) to string 1 (A), as ukulele chord charts write them
  const chart = (shape: { string: number; fret: number }[]) => [4, 3, 2, 1].map((s) => bySTring(shape)[s]).join('');
  const cases: [string, number, boolean, string][] = [
    ['C', 0, false, '0003'],
    ['G', 7, false, '0232'],
    ['F', 5, false, '2010'],
    ['Am', 9, true, '2000'],
    ['D', 2, false, '2220'],
    ['Dm', 2, true, '2210'],
    ['A', 9, false, '2100'],
    ['B♭', 10, false, '3211'],
    ['Gm', 7, true, '0231'],
  ];

  for (const [name, root, minor, expected] of cases) {
    it(`plays ${name} as ${expected}`, () => {
      // Given the chord
      // When its shape is looked up for a GCEA ukulele
      // Then it is the standard chart shape, all four strings played
      expect(chart(chordShape({ root, minor }, UKULELE))).toBe(expected);
    });
  }

  it('uses the same C shape on a low G ukulele', () => {
    // Given C major
    // When its shape is looked up for a low G ukulele
    // Then the low G string is still played open
    expect(chart(chordShape({ root: 0, minor: false }, UKULELE_LOW_G))).toBe('0003');
  });
});
