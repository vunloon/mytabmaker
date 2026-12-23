import { describe, expect, it } from 'vitest';
import { quantise } from './quantise';

const note = (startSeconds: number, durationSeconds: number, pitchMidi: number) => ({
  startSeconds,
  durationSeconds,
  pitchMidi,
});

/** Beat times for a steady tempo, starting at the first beat. */
const steadyBeats = (bpm: number, firstBeat: number) => Array.from({ length: 40 }, (_, i) => firstBeat + (i * 60) / bpm);

describe('quantise', () => {
  // At 120 BPM a beat is 0.5 s and a sixteenth-note tick is 0.125 s.

  it('snaps slightly early and late notes to the nearest sixteenth', () => {
    // Given two quarter notes played a little off the beat
    const notes = [note(0.01, 0.5, 60), note(0.49, 0.5, 62)];

    // When quantised at 120 BPM with the first beat at 0 s
    const events = quantise(notes, steadyBeats(120, 0));

    // Then they land on ticks 0 and 4, each a quarter note long
    expect(events).toEqual([
      { startTick: 0, durationTicks: 4, pitches: [60] },
      { startTick: 4, durationTicks: 4, pitches: [62] },
    ]);
  });

  it('merges notes that start together into one chord', () => {
    // Given three notes strummed within a few milliseconds
    const notes = [note(0.0, 1.0, 52), note(0.02, 1.0, 45), note(0.03, 1.0, 57)];

    // When quantised
    const events = quantise(notes, steadyBeats(120, 0));

    // Then they form a single half-note chord, lowest pitch first
    expect(events).toEqual([{ startTick: 0, durationTicks: 8, pitches: [45, 52, 57] }]);
  });

  it('keeps a slow strum together as one chord even when it crosses a grid line', () => {
    // Given a strum whose strings sound over 70 ms, crossing the 0.0625 s half-tick boundary
    const notes = [note(0.0, 1.0, 46), note(0.03, 1.0, 53), note(0.05, 1.0, 58), note(0.07, 1.0, 62)];

    // When quantised at 120 BPM
    const events = quantise(notes, steadyBeats(120, 0));

    // Then all four strings form one chord on the first tick
    expect(events).toEqual([{ startTick: 0, durationTicks: 8, pitches: [46, 53, 58, 62] }]);
  });

  it('does not merge quick separate notes into an endless chord', () => {
    // Given notes every 50 ms, a fast run rather than one strum
    const notes = [note(0.0, 0.05, 60), note(0.05, 0.05, 62), note(0.1, 0.05, 64), note(0.15, 0.05, 65)];

    // When quantised at 240 BPM (a sixteenth is 0.0625 s)
    const events = quantise(notes, steadyBeats(240, 0));

    // Then a group never spans more than the strum window from its first note
    expect(events.map((e) => [e.startTick, e.pitches])).toEqual([
      [0, [60, 62]],
      [2, [64, 65]],
    ]);
  });

  it('cuts a ringing note short when the next note starts', () => {
    // Given a long note followed by another note one beat later
    const notes = [note(0, 2.0, 60), note(0.5, 0.5, 62)];

    // When quantised
    const events = quantise(notes, steadyBeats(120, 0));

    // Then the first note lasts only until the second starts
    expect(events[0]).toEqual({ startTick: 0, durationTicks: 4, pitches: [60] });
  });

  it('does not let a note run past the end of its bar', () => {
    // Given a note on beat 1 and a note starting on beat 4 that rings for two beats
    const notes = [note(0, 0.5, 55), note(1.5, 1.0, 60)];

    // When quantised
    const events = quantise(notes, steadyBeats(120, 0));

    // Then the second note stops at the bar line
    expect(events[1]).toEqual({ startTick: 12, durationTicks: 4, pitches: [60] });
  });

  it('aligns the grid to the first beat and keeps notes played before it', () => {
    // Given a pickup note one beat before the first detected beat at 1.0 s
    const notes = [note(0.5, 0.5, 55), note(1.0, 0.5, 60)];

    // When quantised
    const events = quantise(notes, steadyBeats(120, 1.0));

    // Then the pickup is at tick 0 and the first beat at tick 4
    expect(events.map((e) => e.startTick)).toEqual([0, 4]);
  });

  it('does not add a pickup beat for a note detected a hair before the first beat', () => {
    // Given the first note detected one millisecond before the first beat
    const notes = [note(0.499, 0.5, 57), note(1.0, 0.5, 60)];

    // When quantised with the first beat at 0.5 s
    const events = quantise(notes, steadyBeats(120, 0.5));

    // Then the first note sits on tick 0, not a beat later
    expect(events.map((e) => e.startTick)).toEqual([0, 4]);
  });

  it('starts bar 1 on the beat of the first note when beat tracking starts earlier', () => {
    // Given beats from 0 s but the music only starting on the third beat, at 1.0 s
    const notes = [note(1.0, 0.5, 60), note(1.5, 0.5, 62)];

    // When quantised at 120 BPM
    const events = quantise(notes, steadyBeats(120, 0));

    // Then the first note opens bar 1 instead of following a half-bar rest
    expect(events.map((e) => e.startTick)).toEqual([0, 4]);
  });

  it('follows the player when the tempo drifts', () => {
    // Given beats that slow down (0.5 s, 0.6 s, then 0.7 s apart) and a note on each beat and half-beat
    const beats = [0, 0.5, 1.1, 1.8, 2.5];
    const notes = [note(0, 0.25, 60), note(0.5, 0.3, 62), note(0.8, 0.3, 64), note(1.1, 0.35, 65), note(1.45, 0.35, 67), note(1.8, 0.7, 69)];

    // When quantised to the detected beats
    const events = quantise(notes, beats);

    // Then every note stays on its beat or half-beat instead of drifting
    expect(events.map((e) => e.startTick)).toEqual([0, 4, 6, 8, 10, 12]);
  });

  it('keeps the last beat length for notes after the final detected beat', () => {
    // Given beats 0.5 s apart that stop at 1.0 s, a note on the first beat and a note at 1.5 s
    const events = quantise([note(0, 0.5, 55), note(1.5, 0.5, 60)], [0, 0.5, 1.0]);

    // Then the later note lands on beat 4
    expect(events[1].startTick).toBe(12);
  });

  it('returns nothing when no notes were detected', () => {
    expect(quantise([], steadyBeats(120, 0))).toEqual([]);
  });
});
