// Interview event — a co-op interview at the Robert H. Lee Alumni Centre (where the design doc puts
// Career Fair / Co-op). Walk up to the building → "F · Co-op interview" → dialog → the 'interview'
// minigame (src/minigames/games/interview.js): two buzzword questions, then a wheel whose success
// slice is your chance. The roll is luck, not skill: chance = game.interviewChance() (src/game/api.js,
// raised by interviewBonus, lowered by anxiety — both set by the LinkedIn phone app) + answer nudges.
//
// Repeatable. Stats change through the minigame's rewards(result) (one 'minigame' memory entry);
// the event then writes one 'event' memory entry with the résumé / LinkedIn / Instagram write-ups.
// Debug hash: #interview spawns you at the door.
import { game } from '../game/api.js';
import { pill } from './markers.js';

// ═══════════════════════════════ TUNING — all the numbers live here ═══════════════════════════════
export const INTERVIEW = {
  id: 'interview',
  title: 'Co-op Interview',
  icon: '💼',
  place: 'Robert H. Lee Alumni Centre',
  search: 'Robert H. Lee Alumni Centre', // world.search() query for the building
  talkRadius: 6,                         // metres from the building's walls to get the F prompt

  sanityCost: 8,                         // every finished interview costs this much sanity
  onWin: { coop: 1, connections: 2 },    // offer → +1 work experience, +2 professional connections
  onLose: { anxiety: 12 },               // rejection → anxiety up (lowers the next chance by 12×0.4 = 4.8 pts)
  // Partial reset after ANY interview: the LinkedIn prep is "used up", and an offer calms you down.
  afterAny: { interviewBonus: -10 },     // −10 prep points (interviewBonus is clamped 0–40)
  afterWin: { anxiety: -15 },

  // Answer nudges are on each answer in QUESTIONS below (percentage points, shown to the player).
  questionsPerInterview: 2,

  // Breakdown display uses the same numbers as game.interviewChance() (tune them in src/game/api.js).
  get formula() { return game.interviewChance?.params ?? { base: 0.4, anxietyPerPoint: 0.004 }; },
};

// Buzzword questions; each answer nudges the chance by `nudge` percentage points (flavour mostly).
export const QUESTIONS = [
  { q: 'Where do you see yourself in five years?', a: [
    { t: 'Leading cross-functional synergy ✨', nudge: 3 },
    { t: 'Honestly? Still in fourth year.', nudge: 0 },
    { t: 'In your chair. Literally.', nudge: -3 },
  ] },
  { q: "What's your greatest weakness?", a: [
    { t: 'I just care too much 🥺', nudge: 3 },
    { t: 'Mondays.', nudge: 0 },
    { t: 'Overthinking. Also this question.', nudge: -2 },
  ] },
  { q: 'Tell me about a time you showed leadership.', a: [
    { t: 'Group project. I did everything.', nudge: 2 },
    { t: 'I moderate a 40-person Discord.', nudge: 0 },
    { t: 'Can I phone a friend?', nudge: -3 },
  ] },
  { q: 'Why do you want to work here?', a: [
    { t: 'Your mission statement made me cry.', nudge: 3 },
    { t: 'Rent.', nudge: 1 },
    { t: 'Wait, which company is this?', nudge: -4 },
  ] },
  { q: 'Walk me through your résumé.', a: [
    { t: 'Every bullet is a growth journey.', nudge: 2 },
    { t: "It's one page. Mostly margins.", nudge: 0 },
    { t: 'Define "walk".', nudge: -2 },
  ] },
];

// Memory write-ups (one-liners for the future résumé / LinkedIn / Instagram apps).
export const WRITEUPS = {
  won: {
    outcome: 'offer',
    resume: 'Co-op Student — secured offer after articulating a passion for "synergy" under pressure',
    linkedin: "I'm thrilled to announce I'll be starting a new position as a Co-op Student! Humbled. Grateful. Blessed. #NewBeginnings",
    instagram: 'thrifted blazer, borrowed confidence, real offer 💼✨',
    notify: 'Offer received! +1 work experience, +2 connections',
  },
  lost: {
    outcome: 'rejected',
    resume: 'Interview experience: extensive',
    linkedin: 'Rejection is just redirection. Here are 7 leadership lessons a 20-minute call taught me 🧵',
    instagram: "not crying, the Alumni Centre is just very dusty 🥲",
    notify: '"We\'ve decided to move forward with other candidates." Anxiety +12',
  },
};
// ══════════════════════════════════════════════════════════════════════════════════════════════════

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Sum stat-delta objects ({ a: 1 }, { a: 2, b: 1 } → { a: 3, b: 1 }).
export function sumStats(...objs) {
  const out = {};
  for (const o of objs) for (const [k, v] of Object.entries(o || {})) out[k] = (out[k] || 0) + v;
  return out;
}

// Everything applied for one finished interview (used by the minigame's rewards()).
export function interviewRewards(won) {
  const I = INTERVIEW;
  return sumStats({ sanity: -I.sanityCost }, won ? I.onWin : I.onLose, I.afterAny, won ? I.afterWin : null);
}

// Chance breakdown for display. `nudge` = sum of answer nudges in percentage points.
// -> { base, prep, anxiety, nudge, raw, chance, clamped } as fractions (anxiety is negative)
export function chanceBreakdown(nudge = 0) {
  const s = game.memory?.stats() || { interviewBonus: 0, anxiety: 0 };
  const statChance = game.interviewChance ? game.interviewChance() : INTERVIEW.formula.base; // the real one
  const base = INTERVIEW.formula.base, prep = s.interviewBonus / 100, anxiety = -s.anxiety * INTERVIEW.formula.anxietyPerPoint;
  const n = nudge / 100;
  const chance = clamp(statChance + n, 0.05, 0.95);
  const raw = base + prep + anxiety + n;
  return { base, prep, anxiety, nudge: n, raw, chance, clamped: Math.abs(raw - chance) > 0.001 };
}

const pct = (f, sign) => `${sign && f >= 0 ? '+' : f < 0 ? '−' : ''}${Math.round(Math.abs(f) * 100)}%`;
export const fmtPct = pct;

// ---------------------------------------------------------------- placement
function distToRings(rings, x, y) {
  let best = Infinity;
  for (const r of rings) {
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = r[2 * i], ay = r[2 * i + 1], ex = r[2 * j] - ax, ey = r[2 * j + 1] - ay;
      const t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1);
      best = Math.min(best, Math.hypot(x - ax - t * ex, y - ay - t * ey));
    }
  }
  return best;
}

// -> { def, x, y (door, outside the building), cx, cy (marker), rings } or null
export function placeInterview(world) {
  const hit = world.search(INTERVIEW.search, 5).find((p) => p.kind === 'building');
  const b = hit && world.buildings.find((o) => o.name === hit.name);
  if (!b) { console.warn(`[events] interview: building '${INTERVIEW.search}' not found`); return null; }
  const [cx, cy] = b.c;
  // door = an edge midpoint pushed 4 m outward, the one closest to a pedestrian path / footway
  const walk = world.data.lines.filter((l) => l.k === 'pedestrian' || l.k === 'footway')
    .flatMap((l) => { const p = []; for (let i = 0; i + 1 < l.p.length; i += 2) if (Math.hypot(l.p[i] - cx, l.p[i + 1] - cy) < 120) p.push([l.p[i], l.p[i + 1]]); return p; });
  let door = null;
  for (const r of b.rings) {
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const mx = (r[2 * i] + r[2 * j]) / 2, my = (r[2 * i + 1] + r[2 * j + 1]) / 2;
      const ex = r[2 * j] - r[2 * i], ey = r[2 * j + 1] - r[2 * i + 1], len = Math.hypot(ex, ey) || 1;
      for (const s of [1, -1]) {
        const x = mx + (-ey / len) * 4 * s, y = my + (ex / len) * 4 * s;
        if (world.buildingAt(x, y) >= 0 || !world.onLand(x, y)) continue;
        const d = walk.length ? Math.min(...walk.map(([px, py]) => Math.hypot(px - x, py - y))) : 0;
        if (!door || d < door.d) door = { x, y, d };
      }
    }
  }
  if (!door) door = { x: cx, y: cy + Math.sqrt(b.a) };
  return {
    def: { id: INTERVIEW.id, name: INTERVIEW.title, icon: INTERVIEW.icon, color: '#a98bf0' },
    x: door.x, y: door.y, cx, cy, rings: b.rings,
    dist: (x, y) => distToRings(b.rings, x, y),
  };
}

// ---------------------------------------------------------------- the event itself
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function runInterview(ui) {
  const I = INTERVIEW, b = chanceBreakdown(0);
  const go = await ui.dialog({
    title: `${I.icon} ${I.title}`,
    body: `<p class="ev-say">A recruiter in a quarter-zip waves you into the ${esc(I.place)}. "We'll keep this casual!" (It will not be casual.)</p>
      <p class="ev-say"><b>Your odds: ${pct(b.chance)}</b> — base ${pct(b.base)} · LinkedIn prep ${pct(b.prep, true)} · anxiety ${pct(b.anxiety, true)}${b.clamped ? ' (capped 5–95%)' : ''}<br>
      Costs ${I.sanityCost} sanity. Your answers nudge the odds a little; the rest is pure luck.</p>`,
    buttons: [{ label: 'Not yet', value: false }, { label: 'Walk in 💼', value: true, primary: true }],
    dismissable: true,
  });
  if (!go) return;
  const mg = game.minigames;
  if (!mg?.start) { console.warn('[events] interview: minigames service missing'); return; }
  let r;
  try { r = await mg.start(I.id, { event: I.id }); } catch (err) { console.error('[events] interview minigame failed', err); return; }
  if (!r || r.quit) return; // walked out mid-interview: nothing happened
  const w = r.won ? WRITEUPS.won : WRITEUPS.lost;
  game.memory?.record({
    kind: 'event', id: I.id, title: I.title, place: I.place, event: I.id, outcome: w.outcome,
    tags: ['interview', r.won ? 'offer' : 'rejection'], chance: r.score,
    resume: w.resume, linkedin: w.linkedin, instagram: w.instagram,
  });
  ui.notify?.(w.notify, { icon: r.won ? '🎉' : '📧' });
}

// ---------------------------------------------------------------- marker over the building
export function drawInterview(ctx, info, spot, near) {
  const { time, W, H, worldToScreen, mapMode } = info;
  const label = `${INTERVIEW.icon} ${INTERVIEW.title}`;
  const [sx, sy] = worldToScreen(spot.cx, spot.cy);
  if (mapMode) { pill(ctx, sx, sy - 18 + Math.sin(time * 2.5) * 2, label, { border: '#a98bf0', size: 12 }); return; }
  if (sx < -120 || sx > W + 120 || sy < -120 || sy > H + 200) return;
  const m = Math.max(7, (worldToScreen(1, 0)[0] - worldToScreen(0, 0)[0]) * 1.6);
  const bob = near ? Math.sin(time * 6) * 4 : Math.sin(time * 2) * 2;
  const r = Math.max(14, 1.1 * m), by = sy - 3 * m + bob;
  ctx.fillStyle = 'rgba(123, 90, 110, 0.18)';
  ctx.beginPath(); ctx.ellipse(sx, sy, r * 0.9, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(sx - r * 0.45, by + r * 0.8); ctx.lineTo(sx, by + r * 1.5); ctx.lineTo(sx + r * 0.45, by + r * 0.8); ctx.closePath();
  ctx.fillStyle = near ? '#ff6f9c' : '#a98bf0'; ctx.fill();
  ctx.beginPath(); ctx.arc(sx, by, r, 0, Math.PI * 2);
  ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = near ? '#ff6f9c' : '#a98bf0'; ctx.stroke();
  ctx.font = `${Math.round(r * 1.1)}px Nunito, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(INTERVIEW.icon, sx, by + 1);
  pill(ctx, sx, by - r - 16, `${INTERVIEW.title} · ${pct(chanceBreakdown(0).chance)}`, { border: near ? '#ff6f9c' : '#a98bf0', size: 13 });
}
