import { describe, expect, it } from 'vitest';
import { foldTempo } from './tempo';

describe('foldTempo', () => {
  it('halves a tempo detected at double speed', () => {
    // Given the beat tracker reports 147.6 BPM
    // When the tempo is folded
    // Then the song is counted at 73.8 BPM
    expect(foldTempo(147.6)).toBeCloseTo(73.8);
  });

  it('keeps a tempo that is already in the usual range', () => {
    expect(foldTempo(100)).toBe(100);
    expect(foldTempo(120)).toBe(120);
  });

  it('halves repeatedly for very fast detections', () => {
    expect(foldTempo(250)).toBeCloseTo(62.5);
  });
});
