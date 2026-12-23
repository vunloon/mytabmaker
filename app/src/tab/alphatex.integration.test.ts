import { importer } from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { buildTab } from './buildTab';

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

    // When the full pipeline runs and alphaTab parses the result
    const score = importer.ScoreLoader.loadAlphaTex(buildTab(notes, 100, beat, 'Test riff'));

    // Then the score has the title, tempo, one guitar track and the expected notes
    expect(score.title).toBe('Test riff');
    expect(score.tempo).toBe(100);
    expect(score.tracks).toHaveLength(1);
    const allBeats = score.tracks[0].staves[0].bars.flatMap((bar) => bar.voices[0].beats);
    const playedPitches = allBeats.flatMap((b) => b.notes.map((n) => n.realValue));
    expect(playedPitches).toEqual([52, 45, 52, 57, 60, 64, 69, 71, 72]);
    const quarterNote = 960;
    for (const bar of score.tracks[0].staves[0].bars) {
      const length = bar.voices[0].beats.reduce((sum, b) => sum + b.playbackDuration, 0);
      expect(length).toBe(quarterNote * 4);
    }
  });
});
