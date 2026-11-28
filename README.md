# Résumé Rewind — UBC Explorer

A satirical uni-life game on a top-down 2D map of the **real UBC Vancouver campus**. Walk around
campus, join events, play minigames, and build a suspiciously impressive résumé.

Design docs: *Résumé Rewind* concept doc + event masterlist (shared separately by the team).

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # production build into dist/
```

No backend — everything runs in the browser. Progress is saved in `localStorage`
(key `ubc-explorer:v1`; clear it to reset).

## Controls

| Key | Action |
|---|---|
| WASD / arrows | Walk |
| Shift (hold) | Sprint |
| Scroll / Q E | Zoom |
| F | Talk / interact at an event |
| / | Search a building and set it as your goal |
| M (or click the radar) | World map — click = set goal, Shift+click = teleport |
| 📱 button | Phone (Events, Résumé, LinkedOut apps) |
| ? button / H | How to play |
| Esc | Close map / panel / phone / minigame |
| F3 | Performance overlay |

## What's in the game right now

- **Map**: real buildings, walkways, roads, parks, coastline from OpenStreetMap; 2.5D buildings,
  collisions, cached tile renderer (60 fps target). Pixel-art kit in `src/art/`
  (preview: `/art-preview.html`).
- **Events**: *Imagine Day* (booths along Main Mall, branching dialogue chains) and *Interview*
  (Robert H. Lee Alumni Centre, chance-based minigame).
- **Navigation**: set a goal → dotted walking route on the ground + heart marker + radar dot.
- **Phone**: Events app (tap → navigate there), Résumé app, LinkedOut app (checking the feed
  raises interview prep *or* anxiety).
- **Hidden memory**: everything the player does is logged with stat changes; the phone apps read it.

## Debug URLs

Append to `http://localhost:5173/`:

| Hash | Does |
|---|---|
| `#map` | open the world map |
| `#at=49.2665,-123.2500` | spawn at a lat/lon |
| `#imagine-day` | spawn next to the first Imagine Day booth |
| `#interview` | spawn next to the interview event |
| `#phone`, `#phone=events`, `#phone=resume`, `#phone=linkedin` | open the phone / an app |
| `#resume-demo&phone=resume`, `#linkedin-demo&phone=linkedin` | seed fake memory (only if empty) and open the app |
| `#minigames`, `#minigame=<id>` (`&skipintro`, `&norecord`) | minigame picker / start one |
| `#perf`, `#bench`, `#bench-sync` | perf overlay / scripted sprint benchmark (`[bench]` in console) |
| `#help` | open the help panel |
| `#start` | show character selection |
| `#cutscene` | replay the opening cutscene |

## Map data

`public/ubc-2d.json` is generated and committed, so you don't need to rebuild it.
To regenerate: `npm run fetch-osm-2d` (downloads OSM into `data/`, git-ignored) then `npm run map2d`.
Map data © OpenStreetMap contributors (ODbL) — keep the on-screen attribution.

## Working on it as a team

**Read [CONTRIBUTING.md](CONTRIBUTING.md) before your first PR.** AI agents (Codex / Claude Code) follow [AGENTS.md](AGENTS.md) — it has the folder-ownership map,
the shared API, and recipes for adding events, minigames and phone apps without merge conflicts.
