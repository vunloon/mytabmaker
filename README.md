# My Tab Maker

Tab maker for transcribing guitar recording into guitar tab, or ukulele tab. You can play along with the tab, edit it and download it. Everything runs in the browser: audio never leaves your computer.

## What you need

- Node.js 22.12 or newer (`node -v` to check)
- npm (comes with Node)

## First-time setup

```bash
cd app
npm install
```

## Start the server

```bash
cd app
npm run dev
```

Open the address it prints, usually http://localhost:5173. To choose the port yourself (the scoring scripts expect 5179):

```bash
npx vite --port 5179 --strictPort
```

The page reloads by itself when you change the code, so there is no need to restart the server after edits.

## Stop the server

- In the terminal running it: press **Ctrl+C**.
- If it is running in the background or in another terminal, stop whatever is using its port:

  ```bash
  lsof -ti :5179 | xargs kill      # use 5173 if you started it with npm run dev
  ```

- From inside Claude Code, type the same command with `!` in front, so it runs in the session:

  ```
  ! lsof -ti :5179 | xargs kill
  ```

## Compile

```bash
cd app
npm run build        # type check, then compile into app/dist
npm run preview      # serve the compiled app locally to try it
```

`npm run build` stops with an error if the type check fails. To run only the type check: `npx tsc -b`.

`app/dist` is a static site: upload it to Vercel or Cloudflare Pages. No backend is needed.

## Test and lint

```bash
cd app
npm test                                        # all tests
npx vitest run src/tab/edit.test.ts             # one file
npx vitest run -t "uses the open shape for C major"   # one test by name
npm run lint
```

## Use the app

1. Pick the **Instrument**: Guitar, Ukulele (GCEA) or Ukulele (low G).
2. Click **Open audio or tab file** and choose a recording (MP3, WAV, M4A…) or a `.gp` file. A 2–3 minute song takes about 20 seconds.
3. Press **Play** to hear it. The playing note is highlighted. Click a note to start from there.
4. Fix wrong notes: click a string and type a fret. Delete removes a note, the arrow keys move, and ⌘/Ctrl+Z undoes.
5. Edits save in the browser by themselves. **Download .gp** keeps a copy you can open in Guitar Pro, TuxGuitar or here again.

The **Help** button on the page has the full guide. Works best for solo guitar or ukulele: singing or other instruments get mixed into the tab.

## More

- `PLAN.md`: the product plan and phases.
- `CLAUDE.md`: how the code fits together, for working on it.
