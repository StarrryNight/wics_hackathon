# Contributing — how to work on this without merge conflicts

The code is split into **feature folders that talk to each other only through one shared API**
(`src/game/api.js`). If you stay inside your folder and use the API, two people almost never edit
the same lines.

## 1. Git workflow

Repo: https://github.com/StarrryNight/wics_hackathon (public). `main` is protected: changes land
through pull requests, and the **CI build must pass** (`.github/workflows/ci.yml` runs
`npm ci && npm run build` on every PR).

1. `git checkout main && git pull`, then branch: `git checkout -b <your-name>/<feature>`
   (e.g. `sam/club-fair-minigame`, `alex/start-scene`).
2. **One PR per feature/workstream**, not per tiny change — keep pushing commits to the same
   branch/PR while you work. Keep it to your folder.
3. Pull `main` into your branch often (at least a few times a day): `git pull --rebase origin main`.
   Short-lived branches = small, painless merges.
4. Open the PR early as a **Draft** so others can see what you're touching; mark it Ready when the
   checklist in the PR template is done.
5. Merge with **Squash and merge** once CI is green (a quick look from a teammate if anything
   shared changed — `src/game/api.js`, `src/plugins.js`, a registration `index.js`). The branch is
   deleted automatically.
6. If two PRs both touched a shared file, merge one, then rebase the other on `main` and re-run the
   game before merging.
7. **Don't** commit `node_modules/`, `dist/`, `data/` (all git-ignored), or reformat files you
   didn't otherwise change (reformatting = guaranteed conflicts).

## 2. Who owns what

Edit freely inside the folder you're working on. For anything in the **Shared** rows, keep changes
small, tell the team in chat, and merge quickly.

| Folder / file | What it is | Notes |
|---|---|---|
| `src/events/` | Campus events (Imagine Day, Interview) | Event content is **data** — add new events/booths as new files/entries |
| `src/minigames/` | Minigame framework + `games/*.js` | One file per game |
| `src/phone/` | Phone shell + `apps/*.js` | One file (+ css) per app |
| `src/nav/` | Walking-route pathfinding + drawing | |
| `src/ui/` | Shared UI service (dialogs, notifications, panels, HUD buttons) | |
| `src/render/`, `src/main.js`, `src/textures.js` | Engine: rendering, camera, movement, input | Perf-sensitive — run `#bench-sync` before/after |
| `src/art/` | Pixel-art kit (tiles, sprites, palette) | |
| `src/world.js` | Map data, collision, search | |
| `scripts/` | OSM → `public/ubc-2d.json` pipeline | |
| **Shared:** `src/game/api.js` | The contract between everything | **Additive changes only** — never rename/remove; document in the header |
| **Shared:** `src/plugins.js` | Imports each feature folder's `index.js` | One line per folder |
| **Shared:** `index.html`, `src/style.css` | Page shell, design tokens (`:root` CSS variables) | Prefer per-feature CSS files instead |
| **Shared:** `src/phone/index.js`, `src/minigames/index.js`, `src/events/index.js` | Registration points | Adding = one import + one register line |

**Rule of thumb:** new feature → new file. Registering it → one line in the folder's `index.js`.
CSS → a CSS file next to your JS (`import './thing.css'`), using the variables in `src/style.css`.

## 3. The shared API (`src/game/api.js`)

```js
import { game } from '../game/api.js';

await game.ready;                 // engine attached: game.world, game.player, game.cam
game.setWaypoint(x, y, 'Name');   // sets the goal (heart, route, radar)
game.on('zone:enter', ({ name }) => …);   // returns an unsubscribe fn
const ui = await game.need('ui'); // services: 'ui', 'events', 'minigames', 'phone'
game.lockInput('my-thing'); … game.unlockInput('my-thing');   // freeze the player while a UI is open
game.addOverlay((ctx, { worldToScreen, time }) => …);          // screen-space drawing each frame
game.addGroundLayer((ctx, { zoom, view }) => …);               // world-space, under buildings
game.memory.record({ kind: 'event', id, title, outcome, stats: { extracurriculars: 1, sanity: -10 },
                     resume: '…', linkedin: '…', instagram: '…' });
game.memory.stats();              // { gpa, coop, extracurriculars, projects, connections, sanity, anxiety, interviewBonus }
game.interviewChance();           // 0.05–0.95, single source of truth for interview odds
game.store.get(key) / set(key, v) // persisted in localStorage
```

Units are **metres**, `x` = east, `y` = south. The header comment in `api.js` lists every event
name and store key — **read it, and add to it when you add one**.

### Stats (from the design doc)
`gpa`, `coop` (= *work experience*; key kept for compatibility), `extracurriculars`, `projects`,
`connections`, `sanity` (0–100), plus hidden modifiers `anxiety` (0–100) and `interviewBonus`
(0–40). Targets live in `game.memory.STATS`.

### Hidden memory
Every meaningful thing the player does → `game.memory.record(...)`. The phone apps build the
Résumé / LinkedOut / (future) Instagram views from these entries, using the optional
`resume`, `linkedin`, `instagram` one-liners. If you add an activity, write those lines.

## 4. Recipes

### Add a booth or step to Imagine Day
Edit `src/events/imagine-day.js` — it's plain data; the shape is documented at the top of the file.
A booth = `{ id, name, icon, color, start, after, nodes }`; a node can `say`, offer `choices`,
go `next`, `record` a memory entry, launch a `minigame`, or `goto` another booth.

### The event masterlist, years and progression
- **`src/events/masterlist.js`** is the ONE place to tune the 7 yearly activities (Final Exam, Personal Project,
  Career Fair, Club, Design Team, Hackathon, Co-op): building, years/sanity cost (`sanity: [Y1..Y4]`, `null` = not offered),
  frequency (`year`/`game`), prerequisites, base rewards, write-ups, plus the **minigame-id table** (`MINIGAMES`)
  and the performance rules (`PASS_PERF`, `scaleCount`, GPA = round(4.0 × perf, 2)).
- **Performance contract:** a minigame calls `api.finish({ won, score, perf })` with `perf` in 0..1; `minigames.start()`
  passes it through on the result. Without `perf` events use `won ? 1 : 0.4`. Events run minigames with `noRecord`
  and apply ALL stat deltas themselves (`activities.js`, one `memory.record`), so don't also double count in `rewards()`.
  Until a game with the intended id is registered, `placeholder-minigame.js` runs instead.
- **`progression.js`** = service `progress` (`year()`, `yearlyGpas()`, `isDone(id)`, `status(id) -> { available, reasons[] }`, ...),
  persisted in store key `progress`; bus events `year:change { year }` and `game:graduate { stats, yearlyGpas }`.
  Taking the Final Exam ends the year (sanity back to 100, per-year flags reset); Year 4 = graduation.
- Imagine Day is Year 1 only: two rows of booths along the whole of Main Mall on the Totem Park side. Generated booths
  (design teams + clubs) are listed in `imagine-day.js`; club booths mark "Club" completed (no longer a prerequisite), design-team booths
  remember the team name for the Design Team write-up. Debug hashes: `#year=N`, `#event=<id>`, `#imagine-day`.
- Scenes: the intro of each activity plays through `game.scenes` (ids = event ids) if available, else a plain dialog.

### Add a new event
Masterlist activity: add an entry to `EVENTS` in `masterlist.js` (+ a `MINIGAMES` id, + a scene art id if you want
an illustration). Booth-style event: follow `imagine-day.js` and wire it in `src/events/index.js` (nearest-spot check
for **F**, `active()` for the phone's Events app).

### Tune the interview odds
The formula lives in one place: `INTERVIEW_ODDS` in `src/game/api.js`
(`0.4 + interviewBonus/100 − anxiety×0.004`, clamped 5–95%). The wheel's breakdown reads the same
numbers. LinkedOut's feed numbers are the `FEED` object in `src/phone/apps/linkedin.js`.

### Add a minigame
Create `src/minigames/games/<id>.js` exporting a def, then in `src/minigames/index.js` add
`import x from './games/<id>.js'; api.register(x);`. Def shape (see `games/demo.js`):

```js
export default {
  id: 'club-fair', title: 'Club Fair Chaos', icon: '📣', description: '…', duration: 15,
  howTo: ['Click relevant clubs', 'Avoid mailing lists'],
  rewards: ({ won, score }) => (won ? { extracurriculars: 1, connections: 1 } : { sanity: -5 }),
  mount(container, api) {           // api: ctx (800×500), loop, onKey, onPointer, setScore,
    …                               //      timeLeft, onTimeUp, finish({ won, score }), …
    return () => { /* cleanup */ };
  },
};
```
Test with `#minigame=<id>`. The framework records the result into memory for you.

### Add a phone app (e.g. Instagram)
Create `src/phone/apps/<app>.js` (+ `.css`) exporting
`{ id, name, icon, color, order, open(container, phone) { …; return cleanup } }`,
then import + `registerApp(...)` it in `src/phone/index.js`. Read data from `game.memory.all()`
and re-render on `game.on('memory:record', …)`. Test with `#phone=<id>`.

## 5. Before you push — checklist

- [ ] `npm run build` passes
- [ ] No errors in the browser console (open the game + your feature's debug URL)
- [ ] Walking still feels smooth (F3 shows ~60 fps)
- [ ] Only files in your folder changed (+ at most one registration line in a shared file)
- [ ] New events / store keys / memory fields documented in the `api.js` header
