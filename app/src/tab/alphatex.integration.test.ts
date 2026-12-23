import { importer, model } from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { buildTab } from './buildTab';

const beatsOf = (score: model.Score) => score.tracks[0].staves[0].bars.flatMap((bar) => bar.voices[0].beats);

describe('generated tab loads in alphaTab', () => {
  it('turns detected notes into a score alphaTab can read', () => {
    // Given an A minor strum, a pickup and a short melody at 100 BPM
    const beat = 0.6;
    const notes = [
      { startSeconds: 0.3, durationSeconds: 0.3, pitchMidi: 52, amplitude: 0.8 },
      ...[45, 52, 57, 60, 64].map((p) => ({ startSeconds: beat, durationSeconds: beat * 2, pitchMidi: p, amplitude: 0.8 })),
      { startSeconds: beat * 3, durationSeconds: beat * 0.75, pitchMidi: 69, amplitude: 0.8 },
      { startSeconds: beat * 3.75, durationSeconds: beat * 0.25, pitchMidi: 71, amplitude: 0.8 },
      { startSeconds: beat * 4, durationSeconds: beat * 4, pitchMidi: 72, amplitude: 0.8 },
    ];

    // When the full pipeline runs in notes mode and alphaTab parses the result
    const score = importer.ScoreLoader.loadAlphaTex(buildTab(notes, 100, beat, 'Test riff', false));

    // Then the score has the title, tempo, one guitar track and the expected notes
    expect(score.title).toBe('Test riff');
    expect(score.tempo).toBe(100);
    expect(score.tracks).toHaveLength(1);
    const playedPitches = beatsOf(score).flatMap((b) => b.notes.map((n) => n.realValue));
    expect(playedPitches).toEqual([52, 45, 52, 57, 60, 64, 69, 71, 72]);
    const quarterNote = 960;
    for (const bar of score.tracks[0].staves[0].bars) {
      const length = bar.voices[0].beats.reduce((sum, b) => sum + b.playbackDuration, 0);
      expect(length).toBe(quarterNote * 4);
    }
  });

  it('shows partial strums as full chord shapes with names in chord mode', () => {
    // Given a B♭ song at a detected 148 BPM: partial strums of B♭, B♭ again, then F, and one picked note
    const beat = 60 / 74;
    const strum = (start: number, pitches: number[]) =>
      pitches.map((p, i) => ({ startSeconds: start + i * 0.02, durationSeconds: beat, pitchMidi: p, amplitude: 0.7 }));
    const notes = [
      ...strum(0, [46, 53, 62]),
      ...strum(beat, [58, 62, 65]),
      ...strum(beat * 2, [41, 53, 57]),
      { startSeconds: beat * 3, durationSeconds: beat, pitchMidi: 69, amplitude: 0.7 },
    ];

    // When the pipeline runs in chord mode and alphaTab parses the result
    const score = importer.ScoreLoader.loadAlphaTex(buildTab(notes, 148, 0, 'Song', true));

    // Then the tempo is halved, each strum is a full standard shape, names appear only on changes,
    // and the picked note stays a single note
    expect(score.tempo).toBe(74);
    const staff = score.tracks[0].staves[0];
    const played = beatsOf(score).filter((b) => b.notes.length > 0);
    const frets = played.map((b) =>
      [...b.notes]
        .sort((x, y) => x.string - y.string) // alphaTab numbers strings from the low E upwards
        .map((n) => n.fret)
        .join(''),
    );
    expect(frets).toEqual(['13331', '13331', '133211', '5']);
    const names = played.map((b) => (b.chordId ? staff.getChord(b.chordId)?.name : null));
    expect(names).toEqual(['Bb', null, 'F', null]);
  });
});
