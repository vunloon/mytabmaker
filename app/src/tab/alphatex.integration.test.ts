import { importer, model } from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { buildTab } from './buildTab';
import { UKULELE, UKULELE_LOW_G } from './instruments';

const steadyBeats = (bpm: number, firstBeat: number) => Array.from({ length: 40 }, (_, i) => firstBeat + (i * 60) / bpm);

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
    const score = importer.ScoreLoader.loadAlphaTex(buildTab(notes, steadyBeats(100, beat), 'Test riff', false, 0).tex);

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
    const score = importer.ScoreLoader.loadAlphaTex(buildTab(notes, steadyBeats(148, 0), 'Song', true, 0).tex);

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

  it('writes a G-shape fingerstyle bar for capo 3 and still plays the pitches that were heard', () => {
    // Given the first bar of a B♭ fingerstyle pattern, one eighth note every 0.43 s
    const eighth = 0.43;
    const played = [[46, 62], [53], [58], [53], [45, 65], [53], [60], [53]];
    const notes = played.flatMap((pitches, i) =>
      pitches.map((p) => ({ startSeconds: i * eighth, durationSeconds: eighth, pitchMidi: p, amplitude: 0.7 })),
    );

    // When the pipeline chooses the capo itself and alphaTab parses the result
    const { tex, capo } = buildTab(notes, steadyBeats(140, 0), 'Fingerstyle', false, 'auto');
    const score = importer.ScoreLoader.loadAlphaTex(tex);

    // Then it picks capo 3, writes the G-shape frets, and playback pitches match what was heard
    expect(capo).toBe(3);
    expect(score.tracks[0].staves[0].capo).toBe(3);
    const beats = beatsOf(score).filter((b) => b.notes.length > 0);
    const written = beats.map((b) => b.notes.map((n) => n.fret).sort((x, y) => x - y).join('+'));
    expect(written).toEqual(['0+3', '0', '0', '0', '2+3', '0', '2', '0']);
    const heard = beats.map((b) => b.notes.map((n) => n.realValue).sort((x, y) => x - y));
    expect(heard).toEqual(played);
  });

  it('writes a guitar part as ukulele tab, moving notes below the ukulele up an octave', () => {
    // Given a guitar's low E2 bass under an E4, then a C4 E4 G4 C5 arpeggio, one note every 0.5 s
    const played = [[40, 64], [60], [64], [67], [72]];
    const notes = played.flatMap((pitches, i) =>
      pitches.map((p) => ({ startSeconds: i * 0.5, durationSeconds: 0.5, pitchMidi: p, amplitude: 0.7 })),
    );

    // When the pipeline writes it for a GCEA ukulele and alphaTab parses the result
    const score = importer.ScoreLoader.loadAlphaTex(buildTab(notes, steadyBeats(120, 0), 'Uke', false, 0, UKULELE).tex);

    // Then the staff is a four-string GCEA ukulele with a nylon guitar sound,
    // the E2 joins the E4 it doubles, and every other note plays at the pitch heard
    const staff = score.tracks[0].staves[0];
    expect(staff.tuning).toEqual(UKULELE.tuning);
    expect(score.tracks[0].playbackInfo.program).toBe(UKULELE.midiProgram);
    const heard = beatsOf(score)
      .filter((b) => b.notes.length > 0)
      .map((b) => b.notes.map((n) => n.realValue).sort((x, y) => x - y));
    expect(heard).toEqual([[64], [60], [64], [67], [72]]);
  });

  it('plays G3 on the open low string of a low G ukulele', () => {
    // Given a single G3
    const notes = [{ startSeconds: 0, durationSeconds: 1, pitchMidi: 55, amplitude: 0.7 }];

    // When the pipeline writes it for a low G ukulele
    const score = importer.ScoreLoader.loadAlphaTex(buildTab(notes, steadyBeats(120, 0), 'Low G', false, 0, UKULELE_LOW_G).tex);

    // Then it is the open fourth string, sounding G3
    const [note] = beatsOf(score).flatMap((b) => b.notes);
    expect(score.tracks[0].staves[0].tuning).toEqual(UKULELE_LOW_G.tuning);
    expect([note.fret, note.realValue]).toEqual([0, 55]);
  });

  it('writes ukulele chord shapes in chord mode', () => {
    // Given a strummed C major on guitar (C3 E3 G3 C4 E4)
    const notes = [48, 52, 55, 60, 64].map((p, i) => ({ startSeconds: i * 0.02, durationSeconds: 1, pitchMidi: p, amplitude: 0.7 }));

    // When the pipeline writes it in chord mode for a ukulele
    const score = importer.ScoreLoader.loadAlphaTex(buildTab(notes, steadyBeats(120, 0), 'Strum', true, 0, UKULELE).tex);

    // Then the strum is the C shape 0003, named C
    const [beat] = beatsOf(score).filter((b) => b.notes.length > 0);
    const chart = [...beat.notes].sort((x, y) => x.string - y.string).map((n) => n.fret).join('');
    expect(chart).toBe('0003');
    expect(score.tracks[0].staves[0].getChord(beat.chordId!)?.name).toBe('C');
  });
});
