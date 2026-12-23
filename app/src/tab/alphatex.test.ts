import { describe, expect, it } from 'vitest';
import { toAlphaTex } from './alphatex';

const bodyOf = (tex: string) => tex.slice(tex.indexOf('\\staff')).split('\n').slice(1).filter((l) => !l.startsWith('\\capo')).join('\n').trim();

describe('toAlphaTex', () => {
  it('writes a tab-only guitar track with title and tempo', () => {
    // Given one quarter note
    const beats = [{ startTick: 0, durationTicks: 4, notes: [{ string: 6, fret: 0 }] }];

    // When converted
    const tex = toAlphaTex(beats, 96, 'My song');

    // Then the header carries the title, tempo and a tabs-only staff
    expect(tex).toContain('\\title "My song"');
    expect(tex).toContain('\\tempo 96');
    expect(tex).toContain('\\staff {tabs}');
  });

  it('writes the capo when one is used', () => {
    // Given one note in a tab for capo 3
    const beats = [{ startTick: 0, durationTicks: 16, notes: [{ string: 2, fret: 0 }] }];

    // When converted
    const tex = toAlphaTex(beats, 70, 't', 3);

    // Then the staff carries the capo
    expect(tex).toContain('\\staff {tabs}\n\\capo 3\n');
  });

  it('fills the rest of the bar with rests', () => {
    // Given a single quarter note at the start of the bar
    const beats = [{ startTick: 0, durationTicks: 4, notes: [{ string: 6, fret: 0 }] }];

    // When converted
    const body = bodyOf(toAlphaTex(beats, 120, 't'));

    // Then the note is followed by a dotted half rest
    expect(body).toBe('0.6.4 r.2{d} |');
  });

  it('writes chords in brackets and gaps as rests', () => {
    // Given a rest of one eighth then a chord lasting a dotted eighth
    const beats = [
      {
        startTick: 2,
        durationTicks: 3,
        notes: [
          { string: 5, fret: 0 },
          { string: 4, fret: 2 },
        ],
      },
    ];

    // When converted
    const body = bodyOf(toAlphaTex(beats, 120, 't'));

    // Then the gap and the chord are written with the right lengths
    expect(body.startsWith('r.8 (0.5 2.4).8{d} ')).toBe(true);
  });

  it('starts a new bar every sixteen ticks', () => {
    // Given whole notes in bars one and three
    const beats = [
      { startTick: 0, durationTicks: 16, notes: [{ string: 1, fret: 0 }] },
      { startTick: 32, durationTicks: 16, notes: [{ string: 1, fret: 3 }] },
    ];

    // When converted
    const body = bodyOf(toAlphaTex(beats, 120, 't'));

    // Then the empty middle bar is a whole rest
    expect(body).toBe('0.1.1 |\nr.1 |\n3.1.1 |');
  });

  it('writes the chord name above a beat, alongside a dot', () => {
    // Given a dotted-quarter F chord that carries its name
    const beats = [
      {
        startTick: 0,
        durationTicks: 6,
        notes: [
          { string: 6, fret: 1 },
          { string: 5, fret: 3 },
        ],
        chordName: 'F',
      },
    ];

    // When converted
    const body = bodyOf(toAlphaTex(beats, 120, 't'));

    // Then the dot and the chord name share one effect block
    expect(body.startsWith('(1.6 3.5).4{d ch "F"} ')).toBe(true);
  });

  it('writes beats with no notes as rests', () => {
    const beats = [{ startTick: 0, durationTicks: 16, notes: [] }];
    expect(bodyOf(toAlphaTex(beats, 120, 't'))).toBe('r.1 |');
  });
});
