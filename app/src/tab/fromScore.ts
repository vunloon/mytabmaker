import type { model } from '@coderline/alphatab';
import { instrumentByTuning, type InstrumentId } from './instruments';
import type { TabBeat } from './types';

const MIDI_TICKS_PER_SIXTEENTH = 240;

/** Reads the first track of an alphaTab score, such as an opened Guitar Pro file, back into the app's tab beats. */
export function fromScore(score: model.Score): { title: string; bpm: number; capo: number; instrument: InstrumentId; beats: TabBeat[] } {
  const staff = score.tracks[0].staves[0];
  const stringCount = staff.tuning.length;
  const beats: TabBeat[] = staff.bars
    .flatMap((bar) => bar.voices[0].beats)
    .filter((beat) => beat.notes.length > 0)
    .map((beat) => {
      const chordName = beat.chordId ? staff.getChord(beat.chordId)?.name : undefined;
      return {
        startTick: Math.round(beat.absoluteDisplayStart / MIDI_TICKS_PER_SIXTEENTH),
        durationTicks: Math.round(beat.playbackDuration / MIDI_TICKS_PER_SIXTEENTH),
        notes: beat.notes
          .map((n) => ({ string: stringCount + 1 - n.string, fret: n.fret }))
          .sort((a, b) => a.string - b.string),
        ...(chordName ? { chordName } : {}),
      };
    });
  return { title: score.title, bpm: score.tempo, capo: staff.capo, instrument: instrumentByTuning(staff.tuning).id, beats };
}
