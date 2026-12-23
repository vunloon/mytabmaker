import { useEffect, useRef } from 'react';

/** A pop-up guide to making, playing, editing and saving a tab. */
export function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className="help"
      aria-labelledby="help-title"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <div className="help-body">
        <header>
          <h2 id="help-title">How to use Guitar Tab Maker</h2>
          <button type="button" aria-label="Close help" onClick={onClose}>
            ×
          </button>
        </header>

        <h3>1. Make a tab from a recording</h3>
        <ol>
          <li>
            Pick the <b>Instrument</b> you want to play: guitar, or ukulele in standard GCEA or low G tuning.
          </li>
          <li>
            Click <b>Open audio or tab file</b> and choose a recording of solo guitar or ukulele (MP3, WAV, M4A…).
          </li>
          <li>Wait while it listens for notes and finds the beat. A 2–3 minute song takes about 20 seconds on a recent computer.</li>
          <li>The tab appears below. Everything runs in your browser; the recording is not uploaded anywhere.</li>
        </ol>
        <p className="help-note">
          <b>Works best for solo guitar or ukulele.</b> Singing, bass, piano or other instruments in the recording get mixed into the
          tab as extra notes, and heavy distortion adds false ones.
        </p>

        <h3>2. Play along</h3>
        <ul>
          <li>
            <b>Play</b> / <b>Pause</b> and <b>Stop</b>. The bar being played is shaded, a blue line marks the beat and the
            notes sounding turn blue. The page follows the music while it plays.
          </li>
          <li>
            <b>Speed</b> slows the playback down to 25% for practice, or speeds it up to 150%.
          </li>
          <li>Click a beat to start playback from there.</li>
        </ul>

        <h3>3. Instrument, capo and strummed songs</h3>
        <ul>
          <li>
            <b>Instrument</b> writes the tab for guitar or ukulele, whatever was recorded. A guitar song written for ukulele
            keeps its melody, but notes lower than the ukulele can play move up an octave, so the bass line sounds higher.
          </li>
          <li>
            <b>Capo: Auto</b> picks the capo that gives the easiest shapes and shows which fret it chose. Pick a fret, or
            None, to write the tab for that capo instead. Frets in the tab count from the capo.
          </li>
          <li>
            <b>Strummed song: show chord shapes</b> turns strums into standard chord shapes with chord names. Leave it off
            for fingerstyle.
          </li>
        </ul>

        <h3>4. Fix the tab</h3>
        <p>
          The app gets most notes right, but expect some extra notes (often ringing strings heard twice) and a few missing
          ones. Click any string at any beat or rest to put an orange cursor there, then:
        </p>
        <table>
          <thead>
            <tr>
              <th>To</th>
              <th>Keyboard</th>
              <th>Mouse</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Add or change a note</td>
              <td>
                Type the fret. Type two digits quickly for 10 and above, e.g. <kbd>1</kbd> <kbd>2</kbd>.
              </td>
              <td>
                Enter it in the <b>Fret</b> box and click <b>Set</b>
              </td>
            </tr>
            <tr>
              <td>Delete a note</td>
              <td>
                <kbd>Delete</kbd> or <kbd>Backspace</kbd>
              </td>
              <td>
                <b>Delete</b>
              </td>
            </tr>
            <tr>
              <td>Move the cursor</td>
              <td>
                <kbd>←</kbd> <kbd>→</kbd> between beats, <kbd>↑</kbd> <kbd>↓</kbd> between strings
              </td>
              <td>Click another string</td>
            </tr>
            <tr>
              <td>Undo</td>
              <td>
                <kbd>⌘</kbd>+<kbd>Z</kbd> (Mac) or <kbd>Ctrl</kbd>+<kbd>Z</kbd>
              </td>
              <td>
                <b>Undo</b>
              </td>
            </tr>
            <tr>
              <td>Hide the cursor</td>
              <td>
                <kbd>Esc</kbd>
              </td>
              <td>
                <b>×</b> in the edit bar
              </td>
            </tr>
          </tbody>
        </table>
        <ul>
          <li>Adding a note on a rest starts a new note there. Press Play to hear your change straight away.</li>
          <li>
            While a tab has edits, Capo and chord mode are locked, because changing them rebuilds the tab from the audio.
            Use <b>Discard edits</b> first if you want to change them.
          </li>
        </ul>

        <h3>5. Save your work</h3>
        <ul>
          <li>
            Edits are <b>saved automatically in this browser</b>. Open the same recording again and your edited tab comes
            back. <b>Discard edits</b> returns to the tab the app made.
          </li>
          <li>
            <b>Download .gp</b> saves a Guitar Pro file you can keep, share, or open in Guitar Pro, MuseScore or TuxGuitar.
            Open it here again with <b>Open audio or tab file</b> to carry on editing.
          </li>
          <li>Saved edits stay in this browser only and are found by file name and size, so download a .gp to be safe.</li>
        </ul>
      </div>
    </dialog>
  );
}
