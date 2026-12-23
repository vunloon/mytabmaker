export interface DetectedNote {
  startSeconds: number;
  durationSeconds: number;
  pitchMidi: number;
}

/** A group of pitches that start together, positioned on a sixteenth-note grid. */
export interface TabEvent {
  startTick: number;
  durationTicks: number;
  pitches: number[];
}

/** String 1 is the high E string, string 6 the low E string. */
export interface FrettedNote {
  string: number;
  fret: number;
}

export interface TabBeat {
  startTick: number;
  durationTicks: number;
  notes: FrettedNote[];
  /** Shown above the beat when the chord changes. */
  chordName?: string;
}

/** A detected note with its loudness from 0 to 1. */
export interface HeardNote extends DetectedNote {
  amplitude: number;
}
