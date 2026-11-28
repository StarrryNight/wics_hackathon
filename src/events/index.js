// events module — the masterlist activities (src/events/masterlist.js) + Year-1 Imagine Day booths.
// See src/game/api.js for the shared contract. Files:
//   masterlist.js    DATA: the 7 yearly activities (locations, rewards, years, frequency, prerequisites, sanity, minigame ids)
//   progression.js   year / yearly GPAs / done flags / prerequisites (service 'progress'; bus 'year:change', 'game:graduate')
//   activities.js    runs one activity: scene intro → minigame → rewards (one memory record) → year progression
//   spots.js         building door + map marker (raised 0.45 × building height, lock / ✓ states)
//   imagine-day.js   DATA: Year-1 booths (two rows along the whole of Main Mall, Totem Park side)
//
// F near a building (a few metres from its walls) → that building's activity. If two activities share a building
// (Career Fair + Co-op at the Alumni Centre) F first asks which one. F near a booth → its dialog chain.
// Services (await game.need('events')): booths(), talk(boothId), active() (phone Events app), event (Imagine Day data).
// Debug hashes: #year=N  #event=<id> (spawn at its building)  #imagine-day  (combine: #year=2&event=hackathon).
import { game } from '../game/api.js';
import { IMAGINE_DAY } from './imagine-day.js';
import { fallbackUI } from './fallback-ui.js';
import { drawBooths } from './markers.js';
import { EVENTS, EVENT_BY_ID, TALK_RADIUS as SPOT_RADIUS, buildingFor, costOf, yearRange } from './masterlist.js';
import { progress } from './progression.js';
import { placeSpot, wallDistance, drawSpot } from './spots.js';
import { runActivity, explainLocked } from './activities.js';
import './events.css';

const EV = IMAGINE_DAY;
const TALK_RADIUS = 8;     // metres from a booth

let booths = [];           // [{ def, x, y, nx, ny }]  (nx, ny) = unit vector pointing at the mall
let spots = new Map();     // building name -> spot (from spots.js), built once
let here = [];             // this year's spots: [{ spot, evs: [ev], st: marker state }]
let near = null;           // { booth } | { here: entry }
let busy = false;
let dirty = true;

const ui = () => game.ui || fallbackUI;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const progressKey = (b) => `${EV.id}/${(b.def || b).id}`;
const isDone = (b) => !!game.store.get('eventProgress', {})[progressKey(b)];
const imagineOn = () => progress.year() === 1 && !progress.graduated();

// ---------------------------------------------------------------- placement along the mall
// Two rows (zig-zag: booth j is in row j % 2) along the whole mall, on the side facing Totem Park.
function placeBooths(world) {
  const polys = world.data.lines.filter((l) => l.name === EV.mall && l.k === 'pedestrian')
    .map((l) => { const p = []; let len = 0; for (let i = 0; i < l.p.length; i += 2) { p.push([l.p[i], l.p[i + 1]]); if (i) len += Math.hypot(p[i / 2][0] - p[i / 2 - 1][0], p[i / 2][1] - p[i / 2 - 1][1]); } return { p, len }; })
    .sort((a, b) => b.len - a.len);
  if (!polys.length) { console.warn(`[events] no line named '${EV.mall}'`); return []; }
  // The mall is drawn as two parallel edges; the two longest lines. Which side is Totem Park on?
  const totem = world.buildings.filter((b) => b.name?.startsWith(EV.sideOf));
  const tx = totem.reduce((a, b) => a + b.c[0], 0) / (totem.length || 1), ty = totem.reduce((a, b) => a + b.c[1], 0) / (totem.length || 1);
  const first = polys[0].p, m0 = first[Math.floor(first.length / 2)], m1 = first[Math.floor(first.length / 2) + 1] || first[first.length - 1];
  let ax = m1[0] - m0[0], ay = m1[1] - m0[1]; const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al;
  let sign = (-ay) * (tx - m0[0]) + ax * (ty - m0[1]) >= 0 ? 1 : -1;       // normal = sign * (-ay, ax) points at Totem Park
  const lat = (pt) => sign * ((-ay) * (pt[0] - m0[0]) + ax * (pt[1] - m0[1]));
  const cand = polys.filter((q) => q.len > polys[0].len * 0.5).slice(0, 2);
  const spine = cand.sort((a, b) => lat(b.p[Math.floor(b.p.length / 2)]) - lat(a.p[Math.floor(a.p.length / 2)]))[0]; // the edge nearest Totem Park

  const cum = [0];
  for (let i = 1; i < spine.p.length; i++) cum.push(cum[i - 1] + Math.hypot(spine.p[i][0] - spine.p[i - 1][0], spine.p[i][1] - spine.p[i - 1][1]));
  const L = cum[cum.length - 1], n = EV.booths.length, out = [];
  let seg = 0;
  EV.booths.forEach((def, j) => {
    const u = ((j + 0.5) / n) * L;
    while (seg < spine.p.length - 2 && cum[seg + 1] < u) seg++;
    const [x1, y1] = spine.p[seg], [x2, y2] = spine.p[seg + 1], sl = cum[seg + 1] - cum[seg] || 1, t = (u - cum[seg]) / sl;
    const px = x1 + (x2 - x1) * t, py = y1 + (y2 - y1) * t, dx = (x2 - x1) / sl, dy = (y2 - y1) / sl;
    const nx = sign * (-dy), ny = sign * dx;            // unit vector away from the mall, toward Totem Park
    let off = EV.gap + (j % 2 ? EV.rowGap : 0), x, y;
    for (let k = 0; k < 14; k++) {                        // step toward the mall if the spot is inside a building
      x = px + nx * off; y = py + ny * off;
      if (world.buildingAt(x, y) < 0 && world.onLand(x, y)) break;
      off = Math.max(2, off - 1.5);
    }
    out.push({ def, x, y, nx: -nx, ny: -ny });
  });
  return out;
}

// ---------------------------------------------------------------- dialog chain
async function say(booth, text, buttons) {
  return ui().dialog({
    title: `${booth.def.icon} ${booth.def.name}`,
    body: `<p class="ev-say">${esc(text)}</p>`,
    buttons,
    dismissable: true,
  });
}

function record(booth, nodeId, rec, defaultKind) {
  if (!rec) return;
  const { kind = defaultKind, title, ...rest } = rec;
  game.memory?.record({
    kind, id: `${EV.id}/${booth.def.id}/${nodeId}`, title: title || `${EV.title}: ${booth.def.name}`,
    place: EV.place, event: EV.id, booth: booth.def.id, ...rest,
  });
}

async function runMinigame(spec) {
  const mg = game.minigames;
  const ids = mg?.list ? mg.list().map((m) => m.id) : [];
  if (!ids.includes(spec.id)) return spec.skip || spec.won;
  try {
    const r = await mg.start(spec.id, { event: EV.id });
    if (!r || r.quit) return spec.skip || spec.won;
    return r.won ? spec.won : spec.lost || spec.won;
  } catch (err) {
    console.error('[events] minigame failed', err);
    return spec.skip || spec.won;
  }
}

async function talk(boothId) {
  const booth = booths.find((b) => b.def.id === boothId);
  if (!booth || busy) return;
  busy = true;
  try {
    const def = booth.def;
    if (isDone(booth)) { await say(booth, def.after || 'Thanks for stopping by!', [{ label: 'Bye!', value: true, primary: true }]); return; }
    if (EV.intro && !game.store.get('eventProgress', {})[EV.id]) {
      game.store.set('eventProgress', { ...game.store.get('eventProgress', {}), [EV.id]: true });
      const { kind = 'event', ...rest } = EV.intro;
      game.memory?.record({ kind, id: EV.id, title: EV.title, place: EV.place, event: EV.id, ...rest });
    }
    let id = def.start;
    for (let guard = 0; id && guard < 50; guard++) {
      const node = def.nodes[id];
      if (!node) { console.warn(`[events] ${def.id}: missing node '${id}'`); break; }
      record(booth, id, node.record, 'event');
      if (node.complete) progress.complete(node.complete);
      if (node.team) progress.setTeam(node.team);
      const pages = [].concat(node.say || (node.choices?.length ? [''] : []));
      for (let p = 0; p < pages.length; p++) {
        const last = p === pages.length - 1;
        const buttons = last && node.choices?.length
          ? node.choices.map((c, k) => ({ label: c.label, value: k, primary: k === 0 }))
          : [{ label: last && !node.next && !node.minigame ? 'Okay!' : 'Next ›', value: 'next', primary: true }];
        const v = await say(booth, pages[p], buttons);
        if (v == null) return; // walked away mid-chat: nothing more recorded, can come back
        if (last && node.choices?.length) {
          const c = node.choices[v];
          record(booth, `${id}/${c.id || slug(c.label)}`, c.record, 'choice');
          id = c.next;
          if (!id) finish(booth);
          break;
        }
      }
      if (node.choices?.length) continue;
      if (node.goto) {
        const t = booths.find((b) => b.def.id === node.goto);
        if (t) { game.setWaypoint?.(t.x, t.y, `${t.def.icon} ${t.def.name}`); ui().notify?.(`Goal: ${t.def.name}`, { icon: '💗' }); }
      }
      if (node.minigame) { id = await runMinigame(node.minigame); continue; }
      id = node.next;
      if (!id) finish(booth);
    }
  } finally {
    busy = false;
  }
}

function finish(booth) {
  game.store.set('eventProgress', { ...game.store.get('eventProgress', {}), [progressKey(booth)]: true });
}

// ---------------------------------------------------------------- masterlist spots
const evsAt = (year) => {
  const by = new Map();
  for (const ev of EVENTS) if (progress.cost(ev.id, year) != null) {
    const name = buildingFor(ev, year);
    if (!by.has(name)) by.set(name, []);
    by.get(name).push(ev);
  }
  return by;
};

// recompute this year's spots + their marker state (cheap; only when progress / stats / year change)
function refresh() {
  dirty = false;
  const year = progress.year();
  here = [];
  for (const [name, evs] of evsAt(year)) {
    const spot = spots.get(name);
    if (!spot) continue;
    const sts = evs.map((ev) => progress.status(ev.id));
    const open = evs.find((ev, i) => sts[i].available);
    here.push({
      spot, evs,
      st: {
        icon: (open || evs[0]).icon, label: evs.map((e) => e.title).join(' / '),
        locked: !open && !sts.every((s) => s.done), done: sts.every((s) => s.done), near: false,
      },
    });
  }
}

async function chooseEvent(entry) {
  if (entry.evs.length === 1) return entry.evs[0];
  const id = await ui().dialog({
    title: `📍 ${entry.spot.name}`,
    body: '<p class="ev-say">What are you here for?</p>',
    buttons: [...entry.evs.map((ev) => {
      const st = progress.status(ev.id);
      return { label: `${ev.icon} ${ev.title}${st.done ? ' ✓' : st.available ? '' : ' 🔒'} (−${st.cost} sanity)`, value: ev.id, primary: st.available };
    }), { label: 'Never mind', value: null }],
    dismissable: true,
  });
  return id ? EVENT_BY_ID[id] : null;
}

async function useSpot(entry) {
  if (busy) return;
  busy = true;
  try {
    const ev = await chooseEvent(entry);
    if (!ev) return;
    const st = progress.status(ev.id);
    if (!st.available) await explainLocked(ev, st); else await runActivity(ev);
  } catch (err) { console.error('[events] activity failed', err); } finally { busy = false; dirty = true; }
}

// ---------------------------------------------------------------- prompt + key
const prompt = document.createElement('button');
prompt.id = 'ev-prompt';
prompt.type = 'button';
prompt.hidden = true;
const act = (n) => (n.booth ? talk(n.booth.def.id) : useSpot(n.here));
prompt.addEventListener('click', () => near && act(near));

function updatePrompt() {
  const show = near && !busy && !game.inputLocked && !game.mapMode;
  if (!show) { prompt.hidden = true; return; }
  const html = near.booth
    ? `<kbd>F</kbd><span>Talk to ${esc(near.booth.def.icon)} ${esc(near.booth.def.name)}</span>`
    : `<kbd>F</kbd><span>${esc(near.here.st.locked ? '🔒' : near.here.st.done ? '✓' : near.here.st.icon)} ${esc(near.here.st.label)}</span>`;
  if (prompt.innerHTML !== html) prompt.innerHTML = html;
  prompt.hidden = false;
}

addEventListener('keydown', (e) => {
  const ae = document.activeElement;
  if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) return;
  if (e.key.toLowerCase() !== 'f' || !near || busy || game.inputLocked || game.mapMode || e.ctrlKey || e.metaKey) return;
  e.preventDefault(); e.stopImmediatePropagation();
  act(near);
}, true);

// ---------------------------------------------------------------- service
const boothList = () => booths.map((b) => ({ id: b.def.id, name: b.def.name, icon: b.def.icon, x: b.x, y: b.y, done: isDone(b) }));

game.provide('events', {
  event: EV,
  booths: () => (imagineOn() ? boothList() : []),
  talk: (id) => (imagineOn() ? talk(id) : undefined),
  // Additive (phone Events app). -> [{ id, title, icon, place, description, x, y, booths, done, total,
  //   available, isDone, reasons[], sanityCost, years }]  (x/y = building door; Imagine Day: middle booth)
  active: () => {
    const year = progress.year(), out = [];
    if (imagineOn() && booths.length) {
      const bs = boothList(), mid = bs[Math.floor((bs.length - 1) / 2)];
      out.push({
        id: EV.id, title: EV.title, icon: EV.icon, place: EV.place,
        description: EV.description || `Booths all along ${EV.place} — design teams, clubs and free pizza*`,
        x: mid.x, y: mid.y, booths: bs, done: bs.filter((b) => b.done).length, total: bs.length,
        available: true, isDone: false, reasons: [], sanityCost: null, years: [1, 1],
      });
    }
    const list = [];
    for (const ev of EVENTS) {
      const spot = spots.get(buildingFor(ev, year));
      if (!spot) continue;
      const st = progress.status(ev.id), [a, b] = yearRange(ev);
      list.push({
        id: ev.id, title: ev.title, icon: ev.icon, place: buildingFor(ev, year), description: ev.description,
        x: spot.x, y: spot.y, booths: [], done: 0, total: 0,
        available: st.available, isDone: st.done, reasons: st.reasons, sanityCost: st.cost, years: [a, b],
      });
    }
    list.sort((p, q) => (q.available - p.available) || (p.isDone - q.isDone));
    return [...out, ...list];
  },
});

// ---------------------------------------------------------------- boot
(async () => {
  await game.ready;
  const world = game.world;
  booths = placeBooths(world);
  for (const ev of EVENTS) for (const p of ev.places || [{ building: ev.building }]) {
    if (!spots.has(p.building)) { const sp = placeSpot(world, p.building); if (sp) spots.set(p.building, sp); }
  }
  document.body.append(prompt);

  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.has('year')) progress.setYear(+hash.get('year') || 1);
  const want = hash.get('event') || (hash.has('interview') ? 'co-op' : null);
  if (want && EVENT_BY_ID[want]) {
    const sp = spots.get(buildingFor(EVENT_BY_ID[want], progress.year()));
    if (sp) { game.player.x = sp.x; game.player.y = sp.y; }
  } else if (hash.has('imagine-day') && booths.length) {
    const b = booths[0];
    game.player.x = b.x + b.nx * 6; game.player.y = b.y + b.ny * 6;
  }

  const center = booths.length ? {
    x: booths.reduce((a, b) => a + b.x, 0) / booths.length, y: booths.reduce((a, b) => a + b.y, 0) / booths.length,
  } : null;
  game.addOverlay((ctx, info) => {
    if (imagineOn()) drawBooths(ctx, info, { booths, near: near?.booth, center, title: `${EV.icon} ${EV.title}`, isDone });
    for (const h of here) { h.st.near = near?.here === h; drawSpot(ctx, info, h.spot, h.st); }
  });
  game.on('store:change', ({ key }) => { if (key === 'progress' || key === 'stats') dirty = true; });
  game.on('year:change', () => { dirty = true; });
  game.on('memory:stat', () => { dirty = true; });
  game.on('frame', () => {
    if (dirty) refresh();
    near = null;
    let best = TALK_RADIUS;
    if (imagineOn()) {
      for (const b of booths) {
        const d = Math.hypot(b.x - game.player.x, b.y - game.player.y);
        if (d < best) { best = d; near = { booth: b }; }
      }
    }
    if (!near) {
      let bd = SPOT_RADIUS;
      for (const h of here) { const d = wallDistance(h.spot, game.player.x, game.player.y); if (d < bd) { bd = d; near = { here: h }; } }
    }
    updatePrompt();
  });
})().catch((err) => console.error('[events] boot failed', err));
