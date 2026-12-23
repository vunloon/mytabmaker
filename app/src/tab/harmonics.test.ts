import { describe, expect, it } from 'vitest';
import { removeOvertones } from './harmonics';

const note = (startSeconds: number, pitchMidi: number, amplitude: number) => ({
  startSeconds,
  durationSeconds: 0.5,
  pitchMidi,
  amplitude,
});

describe('removeOvertones', () => {
  it('removes a quiet note an octave above a loud note that starts with it', () => {
    // Given a loud A4 and a quiet A5 detected at the same moment
    const notes = [note(2.29, 81, 0.36), note(2.29, 69, 0.86)];

    // When overtones are removed
    const result = removeOvertones(notes);

    // Then only the A4 remains
    expect(result.map((n) => n.pitchMidi)).toEqual([69]);
  });

  it('removes a quiet octave-and-a-fifth overtone', () => {
    // Given a loud A3 and a quiet E5 (19 semitones up) together
    const notes = [note(1.0, 57, 0.8), note(1.01, 76, 0.3)];

    // When overtones are removed
    // Then only the A3 remains
    expect(removeOvertones(notes).map((n) => n.pitchMidi)).toEqual([57]);
  });

  it('removes an overtone a little over half as loud as its note', () => {
    // Given D4 and its octave D5 at 0.53 of its loudness, as heard in a fingerstyle recording
    const notes = [note(2.42, 62, 0.83), note(2.43, 74, 0.44)];

    // When overtones are removed
    // Then only D4 remains
    expect(removeOvertones(notes).map((n) => n.pitchMidi)).toEqual([62]);
  });

  it('removes a quiet major-third overtone two octaves up', () => {
    // Given a loud B♭2 and a quiet D5 (28 semitones up, its fifth harmonic) together
    const notes = [note(3.0, 46, 0.8), note(3.02, 74, 0.35)];

    // When overtones are removed
    // Then only the B♭2 remains
    expect(removeOvertones(notes).map((n) => n.pitchMidi)).toEqual([46]);
  });

  it('keeps octaves inside a strummed chord when both are played firmly', () => {
    // Given A2 and A3 strummed together at similar loudness
    const notes = [note(5.3, 45, 0.76), note(5.33, 57, 0.46)];

    // When overtones are removed
    // Then both notes stay
    expect(removeOvertones(notes)).toHaveLength(2);
  });

  it('removes a quiet overtone of a note that is still ringing', () => {
    // Given B♭3 plucked at 1.0 s and still ringing at 1.3 s, when a quiet B♭4 is detected
    const notes = [{ ...note(1.0, 58, 0.68), durationSeconds: 0.7 }, note(1.3, 70, 0.35)];

    // When overtones are removed
    // Then only B♭3 remains
    expect(removeOvertones(notes).map((n) => n.pitchMidi)).toEqual([58]);
  });

  it('keeps a quiet octave note played after the lower note has stopped', () => {
    // Given a quiet A5 played after a loud A4 has finished ringing
    const notes = [note(1.0, 69, 0.9), note(1.6, 81, 0.3)];

    // When overtones are removed
    // Then both notes stay
    expect(removeOvertones(notes)).toHaveLength(2);
  });
});
