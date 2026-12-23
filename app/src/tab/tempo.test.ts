import { describe, expect, it } from 'vitest';
import { foldBeats } from './tempo';

const steady = (intervalSeconds: number, count: number, offset = 0) =>
  Array.from({ length: count }, (_, i) => offset + i * intervalSeconds);
const note = (startSeconds: number, pitchMidi: number, amplitude: number) => ({
  startSeconds,
  durationSeconds: 0.3,
  pitchMidi,
  amplitude,
});

describe('foldBeats', () => {
  it('keeps every other beat when the tracker counts at double speed', () => {
    // Given beats every 0.4 s (150 BPM)
    const beats = steady(0.4, 8);

    // When folded
    const result = foldBeats(beats, []);

    // Then half of them remain and the tempo is 75 BPM
    expect(result.beats).toHaveLength(4);
    expect(result.bpm).toBeCloseTo(75);
  });

  it('keeps the beats that line up with the louder bass notes', () => {
    // Given beats every 0.4 s, with loud bass notes on the odd beats and quiet treble notes on the even ones
    const beats = steady(0.4, 8);
    const notes = beats.map((t, i) => (i % 2 === 1 ? note(t, 43, 0.9) : note(t, 62, 0.3)));

    // When folded
    const result = foldBeats(beats, notes);

    // Then the odd beats are kept
    expect(result.beats[0]).toBeCloseTo(0.4);
  });

  it('keeps all beats when the tempo is already in the usual range', () => {
    const beats = steady(0.6, 8);
    const result = foldBeats(beats, []);
    expect(result.beats).toEqual(beats);
    expect(result.bpm).toBeCloseTo(100);
  });

  it('reports the typical tempo even when one gap is unusual', () => {
    // Given steady 0.6 s beats with one long gap
    const beats = [0, 0.6, 1.2, 1.8, 3.0, 3.6, 4.2];
    expect(foldBeats(beats, []).bpm).toBeCloseTo(100);
  });
});
