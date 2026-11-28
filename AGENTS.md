# AGENTS.md — rules for AI coding agents (Codex, Claude Code, etc.)

This repo is worked on by several people **and their AI agents in parallel**. The #1 goal is
**no merge conflicts and no broken `main`**. Read this file, then `CONTRIBUTING.md` (recipes),
then the header comment of `src/game/api.js` (the shared contract) before changing anything.

## Project in one paragraph
"Résumé Rewind": a satirical uni-life game on a top-down 2D map of the real UBC campus.
Vite + vanilla JavaScript (ES modules) + Canvas 2D. **No framework, no TypeScript, no backend.**
`npm install && npm run dev` → http://localhost:5173. Units are metres, x = east, y = south.

## Hard rules
1. **Stay in your folder.** Only edit files in the folder for your task (see the table). Outside
   it, at most add **one registration line** to the shared files listed below.
2. **Never rewrite or reformat files you weren't asked to change** — no Prettier/ESLint runs over
   the repo, no renaming, no "cleanup" of other people's code, no reordering imports.
3. **`src/game/api.js` is additive-only.** You may add new methods/events/store keys and document
   them in its header. Never rename, remove or change the behaviour of existing ones.
4. **Talk to other features only through `game` (`src/game/api.js`)** — events (`game.on/emit`),
   services (`game.provide` / `await game.need`), the store, the hidden memory. Don't import
   another feature folder's internals.
5. **New feature = new file.** CSS goes in a file next to your JS (`import './x.css'`) and uses the
   CSS variables in `:root` of `src/style.css`.
6. **No new npm dependencies** unless the task explicitly says so.
7. **Performance matters**: never loop over all buildings/lines every frame; precompute. Don't
   add work to the render loop in `src/main.js` / `src/render/` unless that's your task. Check
   F3 (fps overlay) stays ~60 fps while walking.
8. **Freeze the player while your UI is open**: `game.lockInput('<your-id>')` /
   `game.unlockInput('<your-id>')`. Stop your keys from reaching the world (capture + stopPropagation).
9. **Record gameplay outcomes in the hidden memory** (`game.memory.record({...})`) with optional
   `resume` / `linkedin` / `instagram` one-liners — the phone apps build from it.
10. Before finishing: `npm run build` passes, the browser console has no errors, and your
    feature's debug URL works (see README "Debug URLs"). Don't commit `dist/`, `data/`, `node_modules/`.

## Where things go

| Task | Folder (you own) | Register in (one line) |
|---|---|---|
| Start scene / character select | `src/start/` | already imported in `src/plugins.js` |
| New player looks (character art) | `src/art/characters.js` | — (data list) |
| Minigames | `src/minigames/games/<id>.js` | `src/minigames/index.js` (`import` + `api.register(x)`) |
| Events / booths | `src/events/<event>.js` | `src/events/index.js` (see CONTRIBUTING) |
| Phone apps (Instagram, …) | `src/phone/apps/<app>.js` + `.css` | `src/phone/index.js` (`import` + `registerApp`) |
| Shared UI (dialogs, notifications, HUD buttons) | `src/ui/` | — |
| Walking route | `src/nav/` | — |
| Rendering / art / camera / movement | `src/render/`, `src/art/`, `src/main.js`, `src/textures.js` | — |
| Map data pipeline | `scripts/` → `public/ubc-2d.json` | — |

## Contracts for the upcoming work

### Start scene + character select (`src/start/`)
- `src/start/index.js` is loaded at startup. Show a full-screen start screen overlay and call
  `game.lockInput('start-scene')` immediately so the player can't move behind it.
- Available looks: `game.characters()` → `[{ id, name, palette… }]` (data in
  `src/art/characters.js`; add entries there for new characters).
- On selection: `game.setCharacter(id)` (persists store key `character`, sets
  `game.player.character`, emits `'character:change'` — the renderer redraws the player), then
  `game.unlockInput('start-scene')` and `game.emit('game:start', { character: id })`.
- Optional: skip the screen if `game.store.get('character')` is already set; add a debug hash
  (e.g. `#start`) to force it.
- Use `await game.need('ui')` for shared dialog/button styles if useful; don't edit `src/ui/`.

### Minigames (`src/minigames/games/`)
- One file per game exporting a def `{ id, title, icon, description, duration, howTo, rewards(result), mount(container, api) }`;
  see `games/demo.js` (template) and `games/interview.js` (real example), and the API notes at
  the top of `src/minigames/index.js`. `rewards()` returns stat deltas; the framework records the
  result in memory and handles the overlay, countdown, results card, Esc and input lock.
- Planned games are in the design doc (Stay Awake Simulator, Deadline Dodger, Application Spam,
  Corporate Buzzword Bingo, Club Fair Chaos, Touch Grass Simulator). Events reference minigames by
  id — e.g. the Imagine Day Robotics booth calls **`robot-fix`** (until it exists, that step is
  skipped). Grep `minigame:` in `src/events/` to see which ids events expect.
- Test with `#minigame=<id>` (add `&skipintro`, `&norecord`).

### Events / progression (`src/events/`)
- Masterlist data (locations, rewards, years, sanity costs, prerequisites, minigame ids) = `src/events/masterlist.js`.
  Minigame ids: final-exam → `final-exam`, personal-project / hackathon → `vibe-coding`, career-fair → `career-fair`,
  club → `club-fishing`, design-team → `professional-slacker`, co-op → `interview` (`resume-pong` unused).
  Until a game is registered a placeholder runs. **Perf contract:** `api.finish({ won, score, perf })`, perf 0..1
  scales rewards (fallback `won ? 1 : 0.4`); events apply the stat deltas, so don't rely on `rewards()` for them.
- Service `progress` (`game.progress`): year(), yearlyGpas(), isDone(id), status(id) -> { available, reasons[] };
  bus events `year:change { year }`, `game:graduate { stats, yearlyGpas }`. Additive helper `game.memory.setStat(key, value)`.

## Game stats (from the design doc)
`gpa`, `coop` (= "work experience"), `extracurriculars`, `projects`, `connections`,
`sanity` (0–100), hidden `anxiety` (0–100) and `interviewBonus` (0–40). Read with
`game.memory.stats()`, change only via `game.memory.record({ stats: {...deltas} })`.
