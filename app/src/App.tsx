import { AlphaTabApi, synth } from '@coderline/alphatab';
import { useEffect, useRef, useState } from 'react';
import type { AnalysisMessage } from './audio/analysis.worker';
import { decodeAudio } from './audio/decode';
import { buildTab, type CapoSetting } from './tab/buildTab';
import { MAX_CAPO } from './tab/fretboard';
import { foldTempo } from './tab/tempo';

type Analysis = { result: Extract<AnalysisMessage, { type: 'done' }>; title: string };

type Status =
  | { kind: 'idle' }
  | { kind: 'working'; text: string }
  | { kind: 'ready'; bpm: number; noteCount: number }
  | { kind: 'error'; text: string };

function analyse(pitchAudio: Float32Array, rhythmAudio: Float32Array, onProgress: (text: string) => void) {
  return new Promise<Extract<AnalysisMessage, { type: 'done' }>>((resolve, reject) => {
    const worker = new Worker(new URL('./audio/analysis.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<AnalysisMessage>) => {
      const message = e.data;
      if (message.type === 'progress') {
        onProgress(message.stage === 'notes' ? `Listening for notes… ${message.percent}%` : 'Finding the beat…');
        return;
      }
      worker.terminate();
      if (message.type === 'done') resolve(message);
      else reject(new Error(message.message));
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message));
    };
    worker.postMessage({ pitchAudio, rhythmAudio }, [pitchAudio.buffer, rhythmAudio.buffer]);
  });
}

export default function App() {
  const tabElement = useRef<HTMLDivElement>(null);
  const api = useRef<AlphaTabApi | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [playing, setPlaying] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [chordMode, setChordMode] = useState(false);
  const [capoSetting, setCapoSetting] = useState<CapoSetting>('auto');
  const [capoUsed, setCapoUsed] = useState<number | null>(null);
  const analysis = useRef<Analysis | null>(null);

  useEffect(() => {
    const instance = new AlphaTabApi(tabElement.current!, {
      core: { fontDirectory: '/font/' },
      display: { staveProfile: 'Tab' },
      player: { enablePlayer: true, enableCursor: true, soundFont: '/soundfont/sonivox.sf2' },
    });
    instance.playerReady.on(() => setPlayerReady(true));
    instance.playerStateChanged.on((e) => setPlaying(e.state === synth.PlayerState.Playing));
    api.current = instance;
    return () => instance.destroy();
  }, []);

  async function handleFile(file: File) {
    try {
      setStatus({ kind: 'working', text: 'Reading the audio…' });
      api.current?.stop();
      const { pitchAudio, rhythmAudio } = await decodeAudio(file);
      const result = await analyse(pitchAudio, rhythmAudio, (text) => setStatus({ kind: 'working', text }));
      analysis.current = { result, title: file.name.replace(/\.[^.]+$/, '') };
      showTab(chordMode, capoSetting);
      setStatus({ kind: 'ready', bpm: Math.round(foldTempo(result.bpm)), noteCount: result.notes.length });
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
    }
  }

  function showTab(asChords: boolean, capo: CapoSetting) {
    if (!analysis.current) return;
    const { result, title } = analysis.current;
    const tab = buildTab(result.notes, result.bpm, result.firstBeatSeconds, title, asChords, capo);
    setCapoUsed(tab.capo);
    api.current?.tex(tab.tex);
  }

  function changeChordMode(asChords: boolean) {
    setChordMode(asChords);
    api.current?.stop();
    showTab(asChords, capoSetting);
  }

  function changeCapo(value: string) {
    const capo: CapoSetting = value === 'auto' ? 'auto' : Number(value);
    setCapoSetting(capo);
    api.current?.stop();
    showTab(chordMode, capo);
  }

  function changeSpeed(value: number) {
    setSpeed(value);
    if (api.current) api.current.playbackSpeed = value;
  }

  return (
    <main>
      <header>
        <h1>Guitar Tab Maker</h1>
        <p>Upload a recording of solo acoustic guitar and get a tab you can play along with.</p>
      </header>

      <section className="controls">
        <label className="upload">
          Choose audio file
          <input
            type="file"
            accept="audio/*"
            disabled={status.kind === 'working'}
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
        </label>
        <button disabled={status.kind !== 'ready' || !playerReady} onClick={() => api.current?.playPause()}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <button disabled={status.kind !== 'ready'} onClick={() => api.current?.stop()}>
          Stop
        </button>
        <label className="speed">
          Speed {Math.round(speed * 100)}%
          <input type="range" min={0.25} max={1.5} step={0.05} value={speed} onChange={(e) => changeSpeed(Number(e.target.value))} />
        </label>
        <label className="capo">
          Capo
          <select value={String(capoSetting)} onChange={(e) => changeCapo(e.target.value)}>
            <option value="auto">Auto{capoSetting === 'auto' && capoUsed !== null ? ` (fret ${capoUsed})` : ''}</option>
            {Array.from({ length: MAX_CAPO + 1 }, (_, fret) => (
              <option key={fret} value={fret}>
                {fret === 0 ? 'None' : `Fret ${fret}`}
              </option>
            ))}
          </select>
        </label>
        <label className="mode">
          <input type="checkbox" checked={chordMode} onChange={(e) => changeChordMode(e.target.checked)} />
          Strummed song: show chord shapes
        </label>
      </section>

      <p className={`status ${status.kind}`} role="status">
        {status.kind === 'idle' && 'No file yet.'}
        {status.kind === 'working' && status.text}
        {status.kind === 'ready' && `Done: ${status.noteCount} notes at about ${status.bpm} BPM.`}
        {status.kind === 'error' && `Something went wrong: ${status.text}`}
      </p>

      <div className="tab" ref={tabElement} />
    </main>
  );
}
