// events module — Imagine Day booths along Main Mall. Content lives in ./imagine-day.js.
// See src/game/api.js for the shared contract.
//
// Walk up to a booth (~8 m) → "Press F to talk" → dialog chain (choices, next steps, optional
// minigame). Every outcome is written to game.memory (hidden). Finished booths are remembered in
// game.store 'eventProgress' ({ 'imagine-day/<booth>': true }).
//
// Service (await game.need('events')):  booths() -> [{ id, name, icon, x, y, done }]   talk(boothId)
//   active() -> [{ id, title, icon, place, description, x, y, booths, done, total }]  (x/y = middle booth)
//   event -> the Imagine Day data object.   Debug hash: #imagine-day spawns you on Main Mall.
//
// Second event: the Co-op Interview at the Robert H. Lee Alumni Centre (./interview.js) — a marker
// over the building, F within a few metres of its walls; also listed by active(). Debug hash: #interview.
import { game } from '../game/api.js';
import { IMAGINE_DAY } from './imagine-day.js';
import { fallbackUI } from './fallback-ui.js';
import { drawBooths } from './markers.js';
import { INTERVIEW, placeInterview, runInterview, drawInterview, chanceBreakdown, fmtPct } from './interview.js';
import './events.css';

const EV = IMAGINE_DAY;
const TALK_RADIUS = 8;     // metres from the booth
const BOOTH_GAP = 11;      // metres between the mall edge and the booth

let booths = [];           // [{ def, x, y, nx, ny }]  (nx, ny) = unit vector pointing at the mall
let near = null;          // a booth, or the interview spot
let interview = null;     // { def, x, y, cx, cy, dist(x, y) } from placeInterview()
let busy = false;

const ui = () => game.ui || fallbackUI;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const progressKey = (b) => `${EV.id}/${(b.def || b).id}`;
const isDone = (b) => !!game.store.get('eventProgress', {})[progressKey(b)];

// ---------------------------------------------------------------- placement along the mall
function placeBooths(world) {
  const segs = [];
  const lines = world.data.lines.filter((l) => l.name === EV.mall);
  const ped = lines.filter((l) => l.k === 'pedestrian');
  for (const l of ped.length ? ped : lines) for (let i = 0; i + 3 < l.p.length; i += 2) segs.push([l.p[i], l.p[i + 1], l.p[i + 2], l.p[i + 3]]);
  if (!segs.length) { console.warn(`[events] no line named '${EV.mall}'`); return []; }

  // principal axis of the mall
  const pts = segs.flatMap((s) => [[s[0], s[1]], [s[2], s[3]]]);
  const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const ux = Math.cos(ang), uy = Math.sin(ang), vx = -uy, vy = ux;

  let s0 = 0;
  const anchor = EV.anchor && (world.places.find((p) => p.name === EV.anchor) || world.search(EV.anchor, 1)[0]);
  if (anchor) s0 = (anchor.x - mx) * ux + (anchor.y - my) * uy;
  else if (EV.anchor) console.warn(`[events] anchor '${EV.anchor}' not found`);

  const [from, to] = EV.stretch || [-100, 100];
  const n = EV.booths.length;
  const out = [];
  EV.booths.forEach((def, i) => {
    const s = s0 + from + ((i + 0.5) / n) * (to - from);
    const px = mx + ux * s, py = my + uy * s;
    // where does the perpendicular through this station cross the mall's lines?
    const hits = [];
    for (const [x1, y1, x2, y2] of segs) {
      const dx = x2 - x1, dy = y2 - y1, den = dx * vy - dy * vx;
      if (Math.abs(den) < 1e-9) continue;
      const u = ((px - x1) * vy - (py - y1) * vx) / den;          // along the segment
      if (u < 0 || u > 1) continue;
      hits.push((x1 + dx * u - px) * vx + (y1 + dy * u - py) * vy); // along the perpendicular
    }
    if (!hits.length) hits.push(0);
    const side = def.side || (i % 2 ? 'right' : 'left');
    const sign = side === 'left' ? -1 : 1;
    const edge = sign < 0 ? Math.min(...hits) : Math.max(...hits);
    let off = edge + sign * (3 + BOOTH_GAP), x, y;
    for (let k = 0; k < 8; k++) { // shuffle toward the mall if the spot is inside a building
      x = px + vx * off; y = py + vy * off;
      if (world.buildingAt(x, y) < 0) break;
      off -= sign * 1;
    }
    out.push({ def, x, y, nx: -sign * vx, ny: -sign * vy });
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

// ---------------------------------------------------------------- prompt + key
const prompt = document.createElement('button');
prompt.id = 'ev-prompt';
prompt.type = 'button';
prompt.hidden = true;
const act = (n) => (n === interview ? doInterview() : talk(n.def.id));
prompt.addEventListener('click', () => near && act(near));

async function doInterview() {
  if (busy) return;
  busy = true;
  try { await runInterview(ui()); } finally { busy = false; }
}

function updatePrompt() {
  const show = near && !busy && !game.inputLocked && !game.mapMode;
  if (!show) { prompt.hidden = true; return; }
  const html = near === interview
    ? `<kbd>F</kbd><span>${esc(INTERVIEW.icon)} ${esc(INTERVIEW.title)}</span>`
    : `<kbd>F</kbd><span>Talk to ${esc(near.def.icon)} ${esc(near.def.name)}</span>`;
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

// ---------------------------------------------------------------- boot
game.provide('events', {
  event: EV,
  booths: () => booths.map((b) => ({ id: b.def.id, name: b.def.name, icon: b.def.icon, x: b.x, y: b.y, done: isDone(b) })),
  talk,
  // Additive (used by the phone's Events app): active events with a navigation target.
  // -> [{ id, title, icon, place, description, x, y, booths: [{ id, name, icon, x, y, done }], done, total }]
  active: () => {
    const out = [];
    if (interview) {
      out.push({
        id: INTERVIEW.id, title: INTERVIEW.title, icon: INTERVIEW.icon, place: INTERVIEW.place,
        description: `Odds right now: ${fmtPct(chanceBreakdown(0).chance)} · costs ${INTERVIEW.sanityCost} sanity`,
        x: interview.x, y: interview.y, booths: [], done: 0, total: 0,
      });
    }
    if (!booths.length) return out;
    const bs = booths.map((b) => ({ id: b.def.id, name: b.def.name, icon: b.def.icon, x: b.x, y: b.y, done: isDone(b) }));
    const mid = bs[Math.floor((bs.length - 1) / 2)];
    return [{
      id: EV.id, title: EV.title, icon: EV.icon, place: EV.place,
      description: EV.description || `Club booths all along ${EV.place}`,
      x: mid.x, y: mid.y, booths: bs, done: bs.filter((b) => b.done).length, total: bs.length,
    }, ...out];
  },
});

(async () => {
  await game.ready;
  booths = placeBooths(game.world);
  interview = placeInterview(game.world);
  document.body.append(prompt);
  if (/imagine-day/.test(location.hash) && booths.length) {
    const b = booths[0];
    game.player.x = b.x + b.nx * 6; game.player.y = b.y + b.ny * 6;
  }
  if (/(^|[#&])interview(&|$)/.test(location.hash) && interview) { game.player.x = interview.x; game.player.y = interview.y; }
  const center = booths.length ? {
    x: booths.reduce((a, b) => a + b.x, 0) / booths.length, y: booths.reduce((a, b) => a + b.y, 0) / booths.length,
  } : null;
  game.addOverlay((ctx, info) => drawBooths(ctx, info, {
    booths, near, center, title: `${EV.icon} ${EV.title}`, isDone,
  }));
  if (interview) game.addOverlay((ctx, info) => drawInterview(ctx, info, interview, near === interview));
  game.on('frame', () => {
    near = null;
    let best = TALK_RADIUS;
    for (const b of booths) {
      const d = Math.hypot(b.x - game.player.x, b.y - game.player.y);
      if (d < best) { best = d; near = b; }
    }
    if (!near && interview && interview.dist(game.player.x, game.player.y) < INTERVIEW.talkRadius) near = interview;
    updatePrompt();
  });
})().catch((err) => console.error('[events] boot failed', err));
