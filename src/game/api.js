// Shared game API — the contract between the engine (src/main.js) and feature modules
// (src/ui, src/events, src/minigames, src/phone). Import it with:
//   import { game } from '../game/api.js';
//
// Rules: keep this file small. Additive changes only (new methods/events) — never rename or
// remove something another module may rely on. Document new events/keys below.
//
// ── Engine-provided (set by main.js via game._attach) ─────────────────────────────────────────
//   game.world        World instance (src/world.js): buildings, places, search(), nearestBuilding(),
//                     buildingAt(), onLand(), toLatLon(), fromLatLon(). Units: metres, x=east, y=south.
//   game.player       { x, y, angle, moving, sprint }  (read; you may set x/y to teleport)
//   game.cam          { x, y, zoom }
//   game.setWaypoint(x, y, name)   game.toast(msg)   game.toggleMap(open?)
//   game.worldToScreen(x, y) -> [sx, sy] CSS px      game.screenToWorld(sx, sy) -> {x, y}
//   game.mapMode      boolean (world map open)
//   await game.ready  resolves once the engine is attached
//   game.demo         boolean  DEMO MODE (src/demo): on via URL hash #demo (kept for the session), toggled with
//                     Ctrl+Shift+D. Features check it: 2.5x walk speed, G = jump to goal, N = next year, minigames
//                     skip intro/countdown and run ~35% as long, instant dialogue text, prerequisites ignored and
//                     sanity costs x0.3. game.setDemo(on?) flips it (emits 'demo:change'); game.demoParams = the numbers.
//
// ── Events (game.on(name, fn) returns an unsubscribe fn) ──────────────────────────────────────
//   'frame'            { dt, time }                  every rendered frame
//   'zone:enter'       { name, index }               player arrived at a named building
//   'waypoint:set'     { x, y, name }
//   'waypoint:reached' { x, y, name }
//   'map:toggle'       { open }
//   'store:change'     { key, value }
//   'input:lock'       { locked }                    input lock state changed
//   'memory:record'    { entry, stats }              something was added to the hidden memory
//   'game:start'       { character }                 start scene finished; gameplay begins (src/start)
//   'character:change' { id }                        player look changed (game.setCharacter)
//   'minigame:start'   { id }                        a minigame overlay opened (src/minigames)
//   'minigame:end'     { id, won, score, quit }      round finished or was quit (Esc)
//   'store:reset'      { kept }                      game.store.reset() wiped progress
//   'memory:stat'      { key, value, stats }         game.memory.setStat() changed a stat
//   'year:change'      { year }                      a new school year began (src/events/progression.js)
//   'demo:change'      { on }                        demo mode switched (game.setDemo / Ctrl+Shift+D)
//   'game:graduate'    { stats, yearlyGpas }         the Year-4 Final Exam was taken: the run is over
//
// ── Store keys (game.store) — persisted in localStorage ───────────────────────────────────────
//   'coins'            number   currency earned from events/minigames
//   'completedEvents'  string[] ids of finished events
//   'minigameBest'     { [id]: number }  best score per minigame (src/minigames)
//   'eventProgress'    { 'imagine-day': true, 'imagine-day/<boothId>': true } finished event booths (src/events)
//   'character'        string   chosen character id (game.setCharacter; read game.player.character)
//   (add yours here)
//   Additive helpers: game.store.keys() -> string[];  game.store.reset(keep = []) deletes every key
//   except `keep`, emits 'store:change' per removed key then 'store:reset'.
//
//
// ── Hidden memory (game.memory) — what the player has done; NOT shown in the HUD. ────────────
//   Source of truth for the future phone apps (résumé / LinkedIn / Instagram write-ups).
//   game.memory.record({ kind, id, title, place?, outcome?, stats?, tags?, resume?, linkedin?, instagram? })
//       kind: 'event' | 'minigame' | 'choice';  stats: deltas e.g. { extracurriculars: 1, sanity: -5 }
//       resume/linkedin/instagram: optional one-line write-ups for that app. Returns the stored entry
//       (adds { at: ISO time }). Applies stat deltas and emits 'memory:record' { entry, stats }.
//   game.memory.setStat(key, value)  ADDITIVE: set a stat to an absolute value (clamped; e.g. sanity reset to 100 on a new
//       year, cumulative GPA). Emits 'memory:stat' { key, value, stats }. Prefer record({ stats }) for deltas.
//   game.memory.all()     -> entries, oldest first        game.memory.stats() -> current stats
//   game.memory.STATS     -> stat definitions { key: { label, start, target } } (from the design doc)
//   Stored under store keys 'memory' (entries) and 'stats'.
//   Stats: gpa, coop (= "work experience"), extracurriculars, projects, connections, sanity (0–100),
//   and hidden modifiers anxiety (0–100) and interviewBonus (0–40 pct points).
//   game.interviewChance() -> 0.05–0.95 = 0.4 + interviewBonus/100 − anxiety×0.004
//       (numbers in INTERVIEW_ODDS; exposed as game.interviewChance.params)
//   game.addGroundLayer(fn(ctx, { time, zoom, view })) -> remove fn; world-space drawing under buildings
//       (engine calls game._drawGround each frame once wired; game.hasGroundLayers()).
//   Design docs: "Résumé Rewind" concept doc + event masterlist (shared by the team).
//
// ── Services (game.provide / await game.need) ─────────────────────────────────────────────────
//   'ui'         provided by src/ui        (dialogs, panels, HUD buttons, notifications —
//                full API in the JSDoc at the top of src/ui/index.js). Also reachable as game.ui.
//   'minigames'  provided by src/minigames (register/start minigames)
//   'events'     provided by src/events    (campus events: { event, booths(), talk(boothId) }; F = talk)
//   'phone'      provided by src/phone     (phone + apps; HUD 📱 button):
//                open(appId?)  close()  isOpen()  registerApp({ id, name, icon, color, order?, open(container, phone) })
//                app.open renders into `container` (may return a cleanup fn); `phone` = { close(), home(),
//                open(appId), setTitle(text), notify(msg, opts) }. Debug hash: #phone or #phone=<appId>.
//   events.active() -> [{ id, title, icon, place, description, x, y, booths, done, total,
//                         available, isDone, reasons[], sanityCost, years }] (Events app; src/events/index.js)
//   'progress'   provided by src/events (progression.js): year(), yearlyGpas(), cumulativeGpa(), isDone(id),
//                isCompleted(id), status(id) -> { available, done, reasons[], cost }, graduated(). Persisted in store key 'progress'.

const listeners = new Map();
const services = new Map();
const waiting = new Map();
const locks = new Set();
const overlays = [];
let resolveReady;

const STORE_KEY = 'ubc-explorer:v1';
const storeData = (() => { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; } })();

// ---- demo mode flag (see header). Hash '#demo' or '#...&demo' turns it on; the session remembers toggles. ----
const DEMO_HASH = /(^#|&)demo(&|=|$)/;
const demoState = (() => {
  let on = DEMO_HASH.test(location.hash);
  try {
    if (on) sessionStorage.setItem('ubc-demo', 'on'); else on = sessionStorage.getItem('ubc-demo') === 'on';
  } catch { /* storage blocked */ }
  return { on };
})();

export const game = {
  ready: new Promise((r) => (resolveReady = r)),

  // ---- demo mode ----
  get demo() { return demoState.on; },
  demoParams: { speed: 2.5, sanity: 0.3, time: 0.35, minTime: 6 }, // walk x, sanity-cost x, minigame-duration x, min seconds
  setDemo(on = !demoState.on) {
    on = !!on;
    if (on === demoState.on) return on;
    demoState.on = on;
    try { sessionStorage.setItem('ubc-demo', on ? 'on' : 'off'); } catch { /* ignore */ }
    if (!on && DEMO_HASH.test(location.hash)) { // drop #demo so a reload doesn't switch it back on
      const rest = location.hash.slice(1).split('&').filter((x) => x !== 'demo' && !x.startsWith('demo=')).join('&');
      history.replaceState(null, '', location.pathname + location.search + (rest ? '#' + rest : ''));
    }
    game.emit('demo:change', { on });
    return on;
  },

  // ---- event bus ----
  on(name, fn) {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(fn);
    return () => listeners.get(name)?.delete(fn);
  },
  emit(name, data) {
    for (const fn of listeners.get(name) || []) {
      try { fn(data); } catch (err) { console.error(`[game] '${name}' listener failed`, err); }
    }
  },

  // ---- services: one module provides, others await ----
  provide(name, impl) {
    services.set(name, impl);
    game[name] = impl;
    for (const r of waiting.get(name) || []) r(impl);
    waiting.delete(name);
  },
  need(name) {
    if (services.has(name)) return Promise.resolve(services.get(name));
    return new Promise((r) => { if (!waiting.has(name)) waiting.set(name, []); waiting.get(name).push(r); });
  },

  // ---- input lock: while any lock is held the player can't move (dialogs, minigames, phone) ----
  lockInput(reason) { const was = locks.size > 0; locks.add(reason); if (!was) game.emit('input:lock', { locked: true }); },
  unlockInput(reason) { const was = locks.size > 0; locks.delete(reason); if (was && !locks.size) game.emit('input:lock', { locked: false }); },
  get inputLocked() { return locks.size > 0; },

  // ---- screen-space overlays drawn by the engine each frame, above the world, in CSS px ----
  // fn(ctx, { time, dt, W, H, worldToScreen, mapMode }) — ctx transform is already set to CSS px.
  addOverlay(fn) { overlays.push(fn); return () => { const i = overlays.indexOf(fn); if (i >= 0) overlays.splice(i, 1); }; },
  _drawOverlays(ctx, info) {
    for (const fn of overlays) { ctx.save(); try { fn(ctx, info); } catch (err) { console.error('[game] overlay failed', err); } ctx.restore(); }
  },

  // ---- tiny persistent store ----
  store: {
    get(key, fallback) { return key in storeData ? storeData[key] : fallback; },
    set(key, value) {
      storeData[key] = value;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(storeData)); } catch { /* private mode */ }
      game.emit('store:change', { key, value });
    },
    add(key, n) { game.store.set(key, (game.store.get(key, 0) || 0) + n); },
    keys() { return Object.keys(storeData); },
    reset(keep = []) {
      const removed = Object.keys(storeData).filter((k) => !keep.includes(k));
      for (const k of removed) delete storeData[k];
      try { localStorage.setItem(STORE_KEY, JSON.stringify(storeData)); } catch { /* private mode */ }
      for (const k of removed) game.emit('store:change', { key: k, value: undefined });
      game.emit('store:reset', { kept: keep });
    },
  },

  // ---- called once by main.js ----
  _attach(engine) {
    Object.assign(game, engine);
    resolveReady(game);
  },
};

// ---- hidden memory: log of what the player did + résumé stats ----
const STATS = {
  gpa: { label: 'GPA', start: 0, target: 3.8 },
  coop: { label: 'Work experience', start: 0, target: 2 }, // key stays 'coop'; design doc calls it work experience
  extracurriculars: { label: 'Extracurriculars', start: 0, target: 3 },
  projects: { label: 'Personal projects', start: 0, target: 2 },
  connections: { label: 'Professional connections', start: 0, target: 10 },
  sanity: { label: 'Sanity', start: 100, target: null },
  // hidden modifiers (not résumé items)
  anxiety: { label: 'Anxiety', start: 0, target: null }, // 0–100; raised by e.g. doom-scrolling LinkedIn
  interviewBonus: { label: 'Interview prep', start: 0, target: null }, // 0–40 percentage points
};
const CLAMP = { sanity: [0, 100], gpa: [0, 4.33], anxiety: [0, 100], interviewBonus: [0, 40] };
game.memory = {
  STATS,
  stats() {
    const saved = game.store.get('stats', {});
    return Object.fromEntries(Object.entries(STATS).map(([k, d]) => [k, k in saved ? saved[k] : d.start]));
  },
  all() { return game.store.get('memory', []).slice(); },
  setStat(key, value) {
    const st = game.memory.stats();
    if (!(key in st)) return;
    const [lo, hi] = CLAMP[key] || [-Infinity, Infinity];
    st[key] = Math.max(lo, Math.min(hi, Math.round(value * 100) / 100));
    game.store.set('stats', st);
    game.emit('memory:stat', { key, value: st[key], stats: st });
  },
  record(entry) {
    const e = { ...entry, at: new Date().toISOString() };
    game.store.set('memory', [...game.store.get('memory', []), e]);
    if (entry.stats) {
      const st = game.memory.stats();
      for (const [k, v] of Object.entries(entry.stats)) if (k in st) st[k] = Math.round((st[k] + v) * 100) / 100;
      for (const [k, [lo, hi]] of Object.entries(CLAMP)) if (k in st) {
        const max = k === 'sanity' ? (getCharacter(game.store.get('character'))?.maxSanity || hi) : hi;
        st[k] = Math.max(lo, Math.min(max, st[k]));
      }
      game.store.set('stats', st);
    }
    game.emit('memory:record', { entry: e, stats: game.memory.stats() });
    return e;
  },
};

// Interview success chance (0.05–0.95). Single source of truth: the interview event rolls against
// this and the LinkedIn app may display it. Tune the numbers here.
const INTERVIEW_ODDS = { base: 0.4, anxietyPerPoint: 0.004, min: 0.05, max: 0.95 }; // tune here
game.interviewChance = () => {
  const s = game.memory.stats();
  const o = INTERVIEW_ODDS;
  return Math.max(o.min, Math.min(o.max, o.base + s.interviewBonus / 100 - s.anxiety * o.anxietyPerPoint));
};
game.interviewChance.params = INTERVIEW_ODDS; // read-only view for UIs that show the breakdown

// World-space ground layers: drawn by the engine after ground/roads, BEFORE buildings/trees, so they
// sit "on the floor" (e.g. a navigation route). fn(ctx, { time, zoom, view:[minX,minY,maxX,maxY] }),
// ctx transform is world metres. Falls back gracefully if the engine doesn't call _drawGround yet.
const groundLayers = [];
game.addGroundLayer = (fn) => { groundLayers.push(fn); return () => { const i = groundLayers.indexOf(fn); if (i >= 0) groundLayers.splice(i, 1); }; };
game._drawGround = (ctx, info) => {
  for (const fn of groundLayers) { ctx.save(); try { fn(ctx, info); } catch (err) { console.error('[game] ground layer failed', err); } ctx.restore(); }
};
game.hasGroundLayers = () => groundLayers.length > 0;

// Character selection: the start scene (src/start) picks; the renderer draws game.player.character.
// Looks are data in src/art/characters.js and registered by the art/render side via
// game.registerCharacters(list); the first one is the default.
let characterList = [];
game.registerCharacters = (list) => { characterList = list.slice(); };
game.characters = () => characterList.slice();
game.setCharacter = (id) => {
  game.store.set('character', id);
  if (game.player) game.player.character = id;
  game.emit('character:change', { id });
};
game.ready.then(() => { if (game.player) game.player.character = game.store.get('character', characterList[0]?.id ?? 'default'); });

if (typeof window !== 'undefined') window.game = game; // handy in the console

//
// Character selection and academic year state (src/start and src/art/characters.js)
//   game.characterConfig(id)       -> centralized character config
//   game.characterActivityCost(id, activity, baseCost) -> clamped activity cost
//   game.characterEventUnlocked(id, eventId, context) -> character-aware prerequisite check
//   game.initializeCharacter(id)  -> one-time confirmation reset for a new playthrough
//   game.advanceAcademicYear()    -> increments year and resets sanity to character max
// Store keys: 'academicYear' number 1–4; 'character' string.

import { getCharacter, getActivityCost, isEventUnlocked } from '../art/characters.js';

Object.assign(game, {
  characterConfig(id) { return getCharacter(id); },
  characterActivityCost(id, activity, baseCost) {
    return Math.round(getActivityCost(id, activity, baseCost) * 100) / 100;
  },
  characterEventUnlocked(id, eventId, context = {}) {
    const stats = game.memory.stats();
    return isEventUnlocked(id, eventId, {
      year: game.store.get('academicYear', 1),
      completedEvents: game.store.get('completedEvents', []),
      projects: stats.projects,
      extracurriculars: stats.extracurriculars,
      ...context,
    });
  },
  initializeCharacter(id) {
    const char = getCharacter(id);
    const stats = Object.fromEntries(Object.entries(STATS).map(([k, def]) => [k, def.start]));
    for (const [key, value] of Object.entries(char.startingStats)) stats[key] = value;
    stats.sanity = char.maxSanity;

    game.store.set('memory', []);
    game.store.set('stats', stats);
    game.store.set('academicYear', 1);
    game.store.set('completedEvents', []);
    game.store.set('eventProgress', {});
    game.store.set('minigameBest', {});
    game.store.set('coins', 0);
    game.store.set('progress', {}); // year system (src/events/progression.js) starts fresh too
    game.setCharacter(id);
    game.emit('game:start', { character: id });
  },
  advanceAcademicYear() {
    const year = game.store.get('academicYear', 1);
    if (year >= 4) return;
    const nextYear = year + 1;
    const char = getCharacter(game.store.get('character'));
    const stats = game.memory.stats();
    stats.sanity = char.maxSanity;
    game.store.set('academicYear', nextYear);
    game.store.set('stats', stats);
    game.emit('academicYear:change', { year: nextYear, sanity: char.maxSanity });
  },
});
