import type { FrettedNote, TabBeat } from './types';

/** A place in the tab a note can go: a drawn beat or rest, and a string (1 = high E). */
export interface Slot {
  tick: number;
  durationTicks: number;
  string: number;
}

const byString = (a: FrettedNote, b: FrettedNote) => a.string - b.string;

/**
 * Puts a fret on a slot's string: changes the note already there, adds it to the beat's chord, or starts a new beat
 * in a rest, cutting short any note still ringing into it.
 */
export function setFret(beats: TabBeat[], slot: Slot, fret: number): TabBeat[] {
  const note = { string: slot.string, fret };
  const existing = beats.find((b) => b.startTick === slot.tick);
  if (existing) {
    return beats.map((b) =>
      b === existing ? { ...b, notes: [...b.notes.filter((n) => n.string !== slot.string), note].sort(byString) } : b,
    );
  }
  const next = beats.find((b) => b.startTick > slot.tick);
  const durationTicks = next ? Math.min(slot.durationTicks, next.startTick - slot.tick) : slot.durationTicks;
  const shortened = beats.map((b) =>
    b.startTick < slot.tick && b.startTick + b.durationTicks > slot.tick ? { ...b, durationTicks: slot.tick - b.startTick } : b,
  );
  return [...shortened, { startTick: slot.tick, durationTicks, notes: [note] }].sort((a, b) => a.startTick - b.startTick);
}

/** Removes the note on a string at a tick; a beat left with no notes becomes a rest. */
export function deleteNote(beats: TabBeat[], tick: number, string: number): TabBeat[] {
  return beats
    .map((b) => (b.startTick === tick ? { ...b, notes: b.notes.filter((n) => n.string !== string) } : b))
    .filter((b) => b.notes.length > 0);
}
