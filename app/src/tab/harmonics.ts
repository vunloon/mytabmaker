import type { DetectedNote } from './types';

/** Octave, octave plus a fifth, and two octaves: the overtones a guitar string sounds most strongly. */
const OVERTONE_INTERVALS = [12, 19, 24];
const SAME_ONSET_SECONDS = 0.05;
const MAX_OVERTONE_LOUDNESS = 0.5;

/** Removes quiet notes that are really overtones of a louder note starting at the same moment. */
export function removeOvertones<T extends DetectedNote & { amplitude: number }>(notes: T[]): T[] {
  return notes.filter(
    (candidate) =>
      !notes.some(
        (base) =>
          OVERTONE_INTERVALS.includes(candidate.pitchMidi - base.pitchMidi) &&
          Math.abs(candidate.startSeconds - base.startSeconds) <= SAME_ONSET_SECONDS &&
          candidate.amplitude < base.amplitude * MAX_OVERTONE_LOUDNESS,
      ),
  );
}
