import { describe, expect, it } from 'vitest';
import { mergeRingingRepeats } from './sustain';

const note = (startSeconds: number, durationSeconds: number, pitchMidi: number, amplitude: number) => ({
  startSeconds,
  durationSeconds,
  pitchMidi,
  amplitude,
});

describe('mergeRingingRepeats', () => {
  it('treats a fading re-detection of a still-ringing note as the same note', () => {
    // Given D4 plucked at 2.42 s ringing until 3.33 s, and detected again more quietly at 3.32 s
    const notes = [note(2.42, 0.91, 62, 0.83), note(3.32, 0.7, 62, 0.71), note(3.32, 0.69, 58, 0.68)];

    // When ringing repeats are merged
    const result = mergeRingingRepeats(notes).filter((n) => n.pitchMidi === 62);

    // Then one D4 remains, lasting until the end of the repeat
    expect(result).toHaveLength(1);
    expect(result[0].startSeconds).toBe(2.42);
    expect(result[0].durationSeconds).toBeCloseTo(1.6);
  });

  it('merges a re-detection that rides on a louder pluck of another string', () => {
    // Given a ringing note detected again, just as loud, at the moment a louder string is plucked
    const notes = [note(1.0, 0.5, 50, 0.5), note(1.5, 0.4, 50, 0.5), note(1.5, 0.5, 53, 0.8)];

    // When ringing repeats are merged
    // Then the repeat is dropped and the other string's note stays
    expect(mergeRingingRepeats(notes).map((n) => [n.startSeconds, n.pitchMidi])).toEqual([
      [1.0, 50],
      [1.5, 53],
    ]);
  });

  it('keeps a repeated pluck played on its own just as the note ends', () => {
    // Given the open D string plucked at 4.58 s and again, alone and as loud, at 5.42 s
    const notes = [note(4.58, 0.84, 53, 0.56), note(5.42, 0.4, 53, 0.56)];

    // When ringing repeats are merged
    // Then both plucks stay
    expect(mergeRingingRepeats(notes)).toHaveLength(2);
  });

  it('keeps a real re-pluck after the string has died away', () => {
    const notes = [note(2.86, 0.56, 53, 0.61), note(3.73, 0.29, 53, 0.6)];
    expect(mergeRingingRepeats(notes)).toHaveLength(2);
  });

  it('merges a chain of fading re-detections into one note', () => {
    // Given B♭3 detected three times back to back, each quieter than the one before
    const notes = [note(3.32, 0.69, 58, 0.68), note(4.01, 0.17, 58, 0.52), note(4.18, 0.42, 58, 0.38)];

    // When ringing repeats are merged
    // Then one B♭3 remains
    expect(mergeRingingRepeats(notes).map((n) => n.startSeconds)).toEqual([3.32]);
  });

  it('compares a repeat with the previous detection, not the first one', () => {
    // Given a fading re-detection at 6.75 s, then a real, louder pluck at 7.17 s of the same pitch
    const notes = [note(6.31, 0.44, 50, 0.62), note(6.75, 0.42, 50, 0.42), note(7.17, 0.29, 50, 0.65)];

    // When ringing repeats are merged
    // Then the real pluck at 7.17 s stays
    expect(mergeRingingRepeats(notes).map((n) => n.startSeconds)).toEqual([6.31, 7.17]);
  });

  it('leaves different pitches alone', () => {
    const notes = [note(1.0, 1.0, 60, 0.8), note(1.5, 0.5, 62, 0.5)];
    expect(mergeRingingRepeats(notes)).toHaveLength(2);
  });
});
