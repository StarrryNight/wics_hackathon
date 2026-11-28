# Résumé Rewind — 2-minute demo

Turn demo mode on by adding `#demo` to the URL (e.g. `http://localhost:5173/#demo`, then refresh) or press **Ctrl+Shift+D** in game to toggle; a "DEMO MODE" bar appears in the HUD while it is on (`game.demo` is the flag). Reset first (clear `localStorage` key `ubc-explorer:v1`, or `game.store.reset()`).
Normal play is unchanged when demo mode is off.

## Run-of-show (target 2:00, hard stop 2:15)

| Time | Beat | Do / say | Features shown |
|---|---|---|---|
| 0:00 | Start screen | "Résumé Rewind: four years of UBC, one suspiciously impressive résumé." Pick a character. | Start screen, character select |
| 0:10 | The campus | Walk 2 s with WASD + hold Shift, scroll to zoom. "That is the real UBC, from OpenStreetMap." Press **M** for the world map, then Esc. | Real-campus map, sprint, world map |
| 0:25 | Set a goal | Press **/**, type "Hackathon" (or phone, Events, Go). Bold route line appears; press **G** (demo) to hop to the goal. | Search, route line, phone Events app, demo jump |
| 0:35 | Event scene | Press **F** at the building. 16:9 pixel scene + dialogue (demo: text is instant, click to advance). | Event scenes, dialogue |
| 0:50 | Minigame | Starts with no intro/countdown, short round. Play it (win or lose, both are funny). | One of six minigames, rewards, sanity |
| 1:05 | Résumé updates | Open phone, Résumé. "It wrote what I actually did, in recruiter language." | Hidden memory, Google-Docs résumé popup |
| 1:20 | LinkedOut | Phone, LinkedOut. Scroll the feed (chance mechanic); point at NPC posts and the post about the event. | LinkedIn-style popup, feed-scroll chance |
| 1:35 | Co-op wheel | **G** to Co-op, **F**, short scene, interview chance wheel. "Odds come from everything you did." | Interview wheel, `game.interviewChance` |
| 1:50 | Graduate | Press **N** (demo: fast-forward a year; repeat to year 4) to reach graduation. | Year progression, sanity, prerequisites, graduation |
| 2:00 | Close | Final résumé on the graduation card. "Everything is a pixel; every pixel is a lie." | Wrap-up |

Cut order if running long: world map, LinkedOut scroll, Co-op wheel.
Optional Year 1 flavour if time allows: Imagine Day booths along Main Mall (`#imagine-day`).

## Fallbacks
- Minigame misbehaves or hangs: **Esc** quits it; say "and that is how it goes".
- Route/goal stuck: **G** jumps to the current goal; or open the world map and Shift+click to teleport.
- Scene/dialogue stuck: Esc closes it; press **F** again.
- Phone app blank: close (Esc) and reopen; `#phone=resume` debug URL loads straight to it (progress persists).
- Anything broken: reload with `#demo`. Progress lives in localStorage, so reload is safe mid-demo.
- No network is needed after first load. Pre-warm: load once and play a throwaway run before presenting.

## Demo-mode changes (all additive, gated on `game.demo`)
1. `game.demo` flag in `src/game/api.js` (URL hash `#demo`, toggle Ctrl+Shift+D), documented in the header.
2. Minigames (`src/minigames/index.js`): skip intro and countdown, scale `duration` to ~35% (min 6 s).
3. Typewriter/dialogue (`src/ui`, event scenes): instant text.
4. Movement (`src/main.js`): walk and sprint multiplied by 2.5 (scales the `WALK`/`SPRINT` constants on main, not hard-coded), and **G** teleports to the current waypoint.
5. Year/sanity: cheaper sanity costs and **N** = next year shortcut; quick graduation path.
6. Pre-unlocked prerequisites so any event can be entered in any order.
7. A visible "DEMO MODE" bar in the HUD (top centre) listing the shortcuts: G = jump to goal, N = next year, Ctrl+Shift+D = off.
