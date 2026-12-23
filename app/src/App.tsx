import { AlphaTabApi, exporter, importer, ScrollMode, synth } from '@coderline/alphatab';
import { useEffect, useRef, useState } from 'react';
import type { AnalysisMessage } from './audio/analysis.worker';
import { decodeAudio } from './audio/decode';
import { HelpDialog } from './HelpDialog';
import { moveSlot, slotAtPoint, slotRect, snapSlot, type Rect } from './editor/layout';
import { toAlphaTex } from './tab/alphatex';
import { buildBeats, type CapoSetting } from './tab/buildTab';
import { deleteNote, setFret, type Slot } from './tab/edit';
import { fromScore } from './tab/fromScore';
import { INSTRUMENTS, instrumentById, type InstrumentId } from './tab/instruments';
import { forgetTab, loadTab, saveTab, savedTabKey, type SavedTab } from './tab/savedTabs';
import type { TabBeat } from './tab/types';

type AnalysisResult = Extract<AnalysisMessage, { type: 'done' }>;
type Source = { kind: 'audio'; result: AnalysisResult; title: string } | { kind: 'tab'; tab: SavedTab };

type Status = { kind: 'idle' } | { kind: 'working'; text: string } | { kind: 'ready'; text: string } | { kind: 'error'; text: string };

const TAB_FILE = /\.(gp|gpx|gp3|gp4|gp5)$/i;
const FRET_TYPING_MS = 700;
const STICKY_BAR_ROOM = -70;

function analyse(pitchAudio: Float32Array, rhythmAudio: Float32Array, onProgress: (text: string) => void) {
  return new Promise<AnalysisResult>((resolve, reject) => {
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

const noteCount = (beats: TabBeat[]) => beats.reduce((sum, b) => sum + b.notes.length, 0);

const highestFret = (tab: SavedTab) => instrumentById(tab.instrument).maxFret - tab.capo;

export default function App() {
  const tabElement = useRef<HTMLDivElement>(null);
  const api = useRef<AlphaTabApi | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [playing, setPlaying] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [chordMode, setChordMode] = useState(false);
  const [capoSetting, setCapoSetting] = useState<CapoSetting>('auto');
  const [instrumentId, setInstrumentId] = useState<InstrumentId>('guitar');
  const [tab, setTab] = useState<SavedTab | null>(null);
  const [edited, setEdited] = useState(false);
  const [history, setHistory] = useState<TabBeat[][]>([]);
  const [selection, setSelection] = useState<Slot | null>(null);
  const [cursor, setCursor] = useState<Rect | null>(null);
  const [fretInput, setFretInput] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const source = useRef<Source | null>(null);
  const storageKey = useRef<string | null>(null);
  const keepScroll = useRef<number | null>(null);
  const lastDigit = useRef<{ at: number; tick: number; string: number; fret: number } | null>(null);
  const latest = useRef({ tab, selection, history });
  latest.current = { tab, selection, history };

  useEffect(() => {
    const instance = new AlphaTabApi(tabElement.current!, {
      core: { fontDirectory: '/font/', includeNoteBounds: true },
      display: { staveProfile: 'Tab' },
      player: { enablePlayer: true, enableCursor: true, soundFont: '/soundfont/sonivox.sf2', scrollMode: ScrollMode.Off, scrollOffsetY: STICKY_BAR_ROOM },
    });
    instance.playerReady.on(() => setPlayerReady(true));
    instance.playerStateChanged.on((e) => {
      const isPlaying = e.state === synth.PlayerState.Playing;
      setPlaying(isPlaying);
      instance.settings.player.scrollMode = isPlaying ? ScrollMode.Continuous : ScrollMode.Off;
      instance.updateSettings();
    });
    instance.postRenderFinished.on(() => {
      if (keepScroll.current !== null) window.scrollTo(window.scrollX, keepScroll.current);
      keepScroll.current = null;
      const { selection } = latest.current;
      const snapped = selection && instance.score ? snapSlot(instance.score, selection) : null;
      setSelection(snapped);
      setCursor(snapped ? slotRect(instance, snapped) : null);
    });
    api.current = instance;
    return () => instance.destroy();
  }, []);

  useEffect(() => {
    setCursor(selection && api.current ? slotRect(api.current, selection) : null);
    const note = selection && tab?.beats.find((b) => b.startTick === selection.tick)?.notes.find((n) => n.string === selection.string);
    setFretInput(note ? String(note.fret) : '');
  }, [selection, tab]);

  function show(next: SavedTab) {
    setTab(next);
    api.current?.tex(toAlphaTex(next.beats, next.bpm, next.title, next.capo, instrumentById(next.instrument)));
  }

  function restoreOr(fresh: SavedTab, text: string) {
    const saved = storageKey.current ? loadTab(localStorage, storageKey.current) : null;
    setHistory([]);
    setSelection(null);
    setEdited(!!saved);
    if (saved) setChordMode(saved.chordMode);
    setInstrumentId((saved ?? fresh).instrument ?? 'guitar');
    show(saved ?? fresh);
    setStatus({ kind: 'ready', text: saved ? 'Showing your edited tab, saved in this browser.' : text });
  }

  function fromAudio(asChords: boolean, capo: CapoSetting, id: InstrumentId = instrumentId): SavedTab | null {
    if (source.current?.kind !== 'audio') return null;
    const { result, title } = source.current;
    return { title, chordMode: asChords, ...buildBeats(result.notes, result.beats, asChords, capo, instrumentById(id)) };
  }

  async function handleFile(file: File) {
    try {
      api.current?.stop();
      storageKey.current = savedTabKey(file);
      if (TAB_FILE.test(file.name)) {
        const score = importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(await file.arrayBuffer()));
        const opened = { ...fromScore(score), chordMode: false };
        if (!opened.title) opened.title = file.name.replace(/\.[^.]+$/, '');
        source.current = { kind: 'tab', tab: opened };
        restoreOr(opened, `Opened ${file.name}: ${noteCount(opened.beats)} notes.`);
        return;
      }
      setStatus({ kind: 'working', text: 'Reading the audio…' });
      const { pitchAudio, rhythmAudio } = await decodeAudio(file);
      const result = await analyse(pitchAudio, rhythmAudio, (text) => setStatus({ kind: 'working', text }));
      source.current = { kind: 'audio', result, title: file.name.replace(/\.[^.]+$/, '') };
      const fresh = fromAudio(chordMode, capoSetting)!;
      restoreOr(fresh, `Done: ${result.notes.length} notes at about ${Math.round(fresh.bpm)} BPM.`);
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
    }
  }

  function changeChordMode(asChords: boolean) {
    setChordMode(asChords);
    api.current?.stop();
    const next = fromAudio(asChords, capoSetting);
    if (next) show(next);
  }

  function changeCapo(value: string) {
    const capo: CapoSetting = value === 'auto' ? 'auto' : Number(value);
    setCapoSetting(capo);
    api.current?.stop();
    const next = fromAudio(chordMode, capo);
    if (next) show(next);
  }

  function changeInstrument(id: InstrumentId) {
    const { maxCapo } = instrumentById(id);
    const capo = capoSetting !== 'auto' && capoSetting > maxCapo ? maxCapo : capoSetting;
    setInstrumentId(id);
    setCapoSetting(capo);
    api.current?.stop();
    const next = fromAudio(chordMode, capo, id);
    if (next) show(next);
  }

  function changeSpeed(value: number) {
    setSpeed(value);
    if (api.current) api.current.playbackSpeed = value;
  }

  function applyEdit(beats: TabBeat[]) {
    const { tab: current, history: past } = latest.current;
    if (!current) return;
    const next = { ...current, beats };
    setHistory([...past, current.beats]);
    setEdited(true);
    if (storageKey.current) saveTab(localStorage, storageKey.current, next);
    api.current?.stop();
    keepScroll.current = window.scrollY;
    show(next);
  }

  function undo() {
    const { tab: current, history: past } = latest.current;
    if (!current || past.length === 0) return;
    const next = { ...current, beats: past[past.length - 1] };
    setHistory(past.slice(0, -1));
    if (storageKey.current) saveTab(localStorage, storageKey.current, next);
    keepScroll.current = window.scrollY;
    show(next);
  }

  function discardEdits() {
    if (storageKey.current) forgetTab(localStorage, storageKey.current);
    const original = source.current?.kind === 'tab' ? source.current.tab : fromAudio(chordMode, capoSetting);
    setHistory([]);
    setEdited(false);
    setSelection(null);
    if (original) show(original);
    setStatus({ kind: 'ready', text: 'Edits discarded.' });
  }

  function typeFret(slot: Slot, fret: number) {
    const current = latest.current.tab;
    if (!current || !Number.isInteger(fret) || fret < 0 || fret > highestFret(current)) return;
    applyEdit(setFret(current.beats, slot, fret));
  }

  function removeNote(slot: Slot) {
    const current = latest.current.tab;
    if (current?.beats.some((b) => b.startTick === slot.tick && b.notes.some((n) => n.string === slot.string)))
      applyEdit(deleteNote(current.beats, slot.tick, slot.string));
  }

  function download() {
    const score = api.current?.score;
    if (!score || !tab) return;
    const bytes = new exporter.Gp7Exporter().export(score, api.current!.settings);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([bytes.slice()], { type: 'application/octet-stream' }));
    link.download = `${tab.title}.gp`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }

  function clickTab(e: React.MouseEvent) {
    const surface = tabElement.current?.querySelector('.at-surface');
    if (!api.current || !surface || !latest.current.tab) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const box = surface.getBoundingClientRect();
    setSelection(slotAtPoint(api.current, e.clientX - box.left, e.clientY - box.top));
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (document.querySelector('dialog[open]')) return;
      const { selection: slot, tab: current } = latest.current;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
        return;
      }
      if (!slot || !current || !api.current?.score) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        setSelection(moveSlot(api.current.score, slot, e.key));
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        removeNote(slot);
      } else if (e.key === 'Escape') {
        setSelection(null);
      } else if (/^[0-9]$/.test(e.key)) {
        const digit = Number(e.key);
        const last = lastDigit.current;
        const sameSpot = last && last.tick === slot.tick && last.string === slot.string && Date.now() - last.at < FRET_TYPING_MS;
        const twoDigits = sameSpot ? last.fret * 10 + digit : -1;
        const fret = twoDigits >= 10 && twoDigits <= highestFret(current) ? twoDigits : digit;
        lastDigit.current = { at: Date.now(), tick: slot.tick, string: slot.string, fret };
        typeFret(slot, fret);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const canRebuild = source.current?.kind === 'audio' && !edited;
  const canChooseInstrument = source.current?.kind !== 'tab' && !edited;
  const instrument = instrumentById(tab?.instrument ?? instrumentId);
  const surfaceBox = tabElement.current?.querySelector('.at-surface')?.getBoundingClientRect();
  const areaBox = tabElement.current?.parentElement?.getBoundingClientRect();
  const offset = surfaceBox && areaBox ? { x: surfaceBox.left - areaBox.left, y: surfaceBox.top - areaBox.top } : { x: 0, y: 0 };

  return (
    <main>
      <header className="page-header">
        <div>
          <h1>Guitar Tab Maker</h1>
          <p>Upload a recording of solo guitar or ukulele and get a guitar or ukulele tab you can play along with.</p>
        </div>
        <button className="help-button" onClick={() => setHelpOpen(true)}>
          Help
        </button>
      </header>
      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />

      <section className="controls">
        <label className="upload">
          Open audio or tab file
          <input
            type="file"
            accept="audio/*,.gp,.gpx,.gp3,.gp4,.gp5"
            disabled={status.kind === 'working'}
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
        </label>
        <button disabled={!tab || !playerReady} onClick={() => api.current?.playPause()}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <button disabled={!tab} onClick={() => api.current?.stop()}>
          Stop
        </button>
        <label className="speed">
          Speed {Math.round(speed * 100)}%
          <input type="range" min={0.25} max={1.5} step={0.05} value={speed} onChange={(e) => changeSpeed(Number(e.target.value))} />
        </label>
        <label className="instrument" title={edited ? 'Discard your edits to change this' : undefined}>
          Instrument
          <select disabled={!canChooseInstrument} value={instrument.id} onChange={(e) => changeInstrument(e.target.value as InstrumentId)}>
            {INSTRUMENTS.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
        <label className="capo" title={edited ? 'Discard your edits to change this' : undefined}>
          Capo
          <select disabled={!canRebuild} value={String(capoSetting)} onChange={(e) => changeCapo(e.target.value)}>
            <option value="auto">Auto{capoSetting === 'auto' && tab ? ` (fret ${tab.capo})` : ''}</option>
            {Array.from({ length: instrument.maxCapo + 1 }, (_, fret) => (
              <option key={fret} value={fret}>
                {fret === 0 ? 'None' : `Fret ${fret}`}
              </option>
            ))}
          </select>
        </label>
        <label className="mode" title={edited ? 'Discard your edits to change this' : undefined}>
          <input type="checkbox" disabled={!canRebuild} checked={chordMode} onChange={(e) => changeChordMode(e.target.checked)} />
          Strummed song: show chord shapes
        </label>
      </section>

      {tab && (
        <section className="controls edit-bar">
          <button disabled={history.length === 0} onClick={undo}>
            Undo
          </button>
          <button onClick={download}>Download .gp</button>
          {edited && <button onClick={discardEdits}>Discard edits</button>}
          {selection ? (
            <form
              className="note-tools"
              onSubmit={(e) => {
                e.preventDefault();
                if (fretInput !== '') typeFret(selection, Number(fretInput));
              }}
            >
              <label>
                Fret
                <input type="number" min={0} max={tab ? highestFret(tab) : instrument.maxFret} value={fretInput} onChange={(e) => setFretInput(e.target.value)} />
              </label>
              <button type="submit">Set</button>
              <button type="button" onClick={() => removeNote(selection)}>
                Delete
              </button>
              <button type="button" aria-label="Close" onClick={() => setSelection(null)}>
                ×
              </button>
            </form>
          ) : (
            <span className="hint">Click a string to edit. Type a fret, Delete removes, arrows move, ⌘/Ctrl+Z undoes.</span>
          )}
        </section>
      )}

      <p className={`status ${status.kind}`} role="status">
        {status.kind === 'idle' && 'No file yet.'}
        {(status.kind === 'working' || status.kind === 'ready') && status.text}
        {status.kind === 'error' && `Something went wrong: ${status.text}`}
      </p>

      <div className="tab-area">
        <div className="tab" ref={tabElement} onClick={clickTab} />
        {cursor && selection && (
          <div className="edit-cursor" style={{ left: offset.x + cursor.x, top: offset.y + cursor.y, width: cursor.w, height: cursor.h }} />
        )}
      </div>
    </main>
  );
}
