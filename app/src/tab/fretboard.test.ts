import { describe, expect, it } from 'vitest';
import { assignFrets, suggestCapo } from './fretboard';
import { GUITAR, UKULELE, UKULELE_LOW_G } from './instruments';

const sortByString = (notes: { string: number; fret: number }[]) =>
  [...notes].sort((a, b) => a.string - b.string);

describe('assignFrets', () => {
  it('plays the open low E on the sixth string', () => {
    // Given a single low E (MIDI 40)
    const chords = [[40]];

    // When frets are assigned
    const result = assignFrets(chords);

    // Then it is the open sixth string
    expect(result).toEqual([[{ string: 6, fret: 0 }]]);
  });

  it('plays A minor as the open chord shape', () => {
    // Given the notes of an open A minor chord (A2 E3 A3 C4 E4)
    const chords = [[45, 52, 57, 60, 64]];

    // When frets are assigned
    const [shape] = assignFrets(chords);

    // Then it is the familiar x02210 shape
    expect(sortByString(shape)).toEqual([
      { string: 1, fret: 0 },
      { string: 2, fret: 1 },
      { string: 3, fret: 2 },
      { string: 4, fret: 2 },
      { string: 5, fret: 0 },
    ]);
  });

  it('keeps the hand in position rather than jumping to the lowest fret', () => {
    // Given B4 (best at fret 7 on string 1) followed by D4
    const chords = [[71], [62]];

    // When frets are assigned
    const result = assignFrets(chords);

    // Then D4 stays at fret 7 on string 3 instead of jumping to fret 3 on string 2
    expect(result).toEqual([[{ string: 1, fret: 7 }], [{ string: 3, fret: 7 }]]);
  });

  it('drops notes the guitar cannot play', () => {
    // Given a pitch below the low E and one above the highest fret
    const chords = [[30, 40, 64 + GUITAR.maxFret + 5]];

    // When frets are assigned
    const result = assignFrets(chords);

    // Then only the playable low E remains
    expect(result).toEqual([[{ string: 6, fret: 0 }]]);
  });

  it('trims chords with more notes than strings into a playable shape', () => {
    // Given eight pitches at once
    const chords = [[40, 45, 50, 55, 59, 64, 67, 71]];

    // When frets are assigned
    const [shape] = assignFrets(chords);

    // Then the shape uses at most six different strings and a hand span of four frets
    expect(shape.length).toBeGreaterThan(0);
    expect(shape.length).toBeLessThanOrEqual(6);
    expect(new Set(shape.map((n) => n.string)).size).toBe(shape.length);
    const fretted = shape.map((n) => n.fret).filter((f) => f > 0);
    if (fretted.length > 0) {
      expect(Math.max(...fretted) - Math.min(...fretted)).toBeLessThanOrEqual(4);
    }
  });

  it('counts frets from the capo', () => {
    // Given B♭2 and D4 played with a capo on fret 3, as in a G-shape arrangement
    const chords = [[46, 62]];

    // When frets are assigned with capo 3
    const [shape] = assignFrets(chords, 3);

    // Then it is the G-shape bass on the low E and the open B string: 3.6 + 0.2
    expect(sortByString(shape)).toEqual([
      { string: 2, fret: 0 },
      { string: 6, fret: 3 },
    ]);
  });

  it('drops notes below the capo', () => {
    // Given low F2, which a capo on fret 3 makes impossible to play
    // When frets are assigned with capo 3
    // Then nothing can be played
    expect(assignFrets([[41]], 3)).toEqual([[]]);
  });

  it('returns an empty shape for an empty chord', () => {
    // Given an event with no pitches
    // When frets are assigned
    // Then the shape is empty
    expect(assignFrets([[]])).toEqual([[]]);
  });
});

describe('suggestCapo', () => {
  it('suggests capo 3 for a B♭ fingerstyle pattern played with G shapes', () => {
    // Given a bar sounding G-shape picking three semitones up (B♭, then F over A)
    const chords = [[46, 62], [53], [58], [53], [45, 65], [53], [60], [53]];

    // When a capo is suggested
    // Then it is fret 3, where the pattern uses open strings and low frets
    expect(suggestCapo(chords)).toBe(3);
  });

  it('suggests no capo for music that already sits in open positions', () => {
    // Given an open A minor chord and an open E melody note
    expect(suggestCapo([[45, 52, 57, 60, 64], [64], [59], [57]])).toBe(0);
  });
});

describe('assignFrets on ukulele', () => {
  it('plays a C major chord as the open C shape on GCEA', () => {
    // Given C4 E4 G4 C5
    // When frets are assigned for a ukulele
    const result = assignFrets([[60, 64, 67, 72]], 0, UKULELE);

    // Then it is 0003: open G, C and E strings and the third fret on the A string
    expect(sortByString(result[0])).toEqual([
      { string: 1, fret: 3 },
      { string: 2, fret: 0 },
      { string: 3, fret: 0 },
      { string: 4, fret: 0 },
    ]);
  });

  it('plays G4 on the open high G string', () => {
    // Given a single G4
    // When frets are assigned for a GCEA ukulele
    // Then it is the open fourth string, not the third fret of the E string
    expect(assignFrets([[67]], 0, UKULELE)).toEqual([[{ string: 4, fret: 0 }]]);
  });

  it('plays G3 on the open string of a low G ukulele', () => {
    // Given a single G3, below a GCEA ukulele's range
    // When frets are assigned for a low G ukulele
    // Then it is the open fourth string
    expect(assignFrets([[55]], 0, UKULELE_LOW_G)).toEqual([[{ string: 4, fret: 0 }]]);
  });

  it("moves a guitar's bass note up into the ukulele's range", () => {
    // Given a guitar's open low E (E2)
    // When frets are assigned for a ukulele
    // Then it is played two octaves up, on the open E string
    expect(assignFrets([[40]], 0, UKULELE)).toEqual([[{ string: 2, fret: 0 }]]);
  });

  it('plays a note once when it lands on another after moving up', () => {
    // Given G2 and G4 together
    // When frets are assigned for a ukulele
    // Then only one G4 is played
    expect(assignFrets([[43, 67]], 0, UKULELE)).toEqual([[{ string: 4, fret: 0 }]]);
  });

  it('suggests no more than a fifth-fret capo', () => {
    // Given music that would sit best with a capo higher than the ukulele allows
    const chords = [[68, 73, 76], [73], [76], [80]];

    // When a capo is suggested for a ukulele
    // Then it is within the ukulele's limit
    expect(suggestCapo(chords, UKULELE)).toBeLessThanOrEqual(UKULELE.maxCapo);
  });
});
