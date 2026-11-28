// Running one masterlist activity: intro (scene or dialog) → sanity check → minigame → rewards → progression.
// ALL stat changes of an activity are applied here, in ONE game.memory.record() call (the minigame runs with
// noRecord so the framework does not record its own rewards a second time).
import { game } from '../game/api.js';
import { fallbackUI } from './fallback-ui.js';
import { progress } from './progression.js';
import { placeholderMinigame } from './placeholder-minigame.js';
import { chanceBreakdown, fmtPct } from './interview.js';
import {
  MINIGAMES, MINIGAME_NAMES, PASS_PERF, FALLBACK_LOST_PERF, GPA_MAX, scaleCount,
  buildingFor, rewardText, CLUB_CHOICES, examSanityFactor,
} from './masterlist.js';

const ui = () => game.ui || fallbackUI;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fill = (s, vars) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

// The scenes service (src/scenes) may not exist yet: wait ~1 s once, then only use it if it appeared.
let scenesGaveUp = false;
async function getScenes() {
  if (game.scenes) return game.scenes;
  if (scenesGaveUp) return null;
  const s = await Promise.race([game.need('scenes'), new Promise((r) => setTimeout(() => r(null), 1000))]);
  if (!s) scenesGaveUp = true;
  return s;
}

// Show `pages` with `choices`; scene illustration if the scene id exists, else a plain dialog. -> value | null
async function show(ev, pages, choices) {
  const scenes = await getScenes();
  if (scenes?.has?.(ev.id)) return scenes.play(ev.id, { title: ev.title, pages, choices });
  return ui().dialog({
    title: `${ev.icon} ${ev.title}`,
    body: pages.map((p) => `<p class="ev-say">${esc(p)}</p>`).join(''),
    buttons: choices, dismissable: true,
  });
}

// Used by index.js: why can't I do this? (a dialog; no stat changes)
export async function explainLocked(ev, st) {
  await show(ev, [ev.description, ...st.reasons.map((r) => `🔒 ${r}`)], [{ label: 'OK', value: true, primary: true }]);
}

async function launchMinigame(ev) {
  const mg = await game.need('minigames');
  const id = MINIGAMES[ev.id];
  if (id && mg.list().some((m) => m.id === id)) return mg.start(id, { event: ev.id, ...ev.minigameOptions, noRecord: true });
  const name = MINIGAME_NAMES[id] || id || ev.title;
  placeholderMinigame.title = `${name} (placeholder)`;
  mg.register(placeholderMinigame);
  return mg.start(placeholderMinigame.id, { event: ev.id, noRecord: true, label: name });
}

// perf 0..1: the game's own `perf`, else an event override, else won ? 1 : FALLBACK_LOST_PERF
const perfOf = (ev, r) => (ev.perf ? ev.perf(r) : r.perf != null ? r.perf : r.won ? 1 : FALLBACK_LOST_PERF);

export async function runActivity(ev) {
  const st = progress.status(ev.id);
  if (!st.available) return explainLocked(ev, st);
  const year = progress.year(), cost = st.cost, mgName = MINIGAME_NAMES[MINIGAMES[ev.id]] || MINIGAMES[ev.id];
  const pages = [ev.description, `Reward: ${rewardText(ev)}. Costs ${cost} sanity (you have ${Math.round(progress.sanity())}). Minigame: ${mgName}.`];
  if (ev.id === 'co-op') { const b = chanceBreakdown(0); pages.push(`Your odds right now: ${fmtPct(b.chance)} (LinkedIn prep and anxiety matter).`); }
  if (ev.id === 'design-team' && progress.teamName()) pages.push(`You already signed up for ${progress.teamName()} on Imagine Day.`);
  if (ev.ignoreSanity && progress.sanity() < cost) pages.push("You're running on fumes — this will hurt your grade.");
  if (ev.endsYear) pages.push(year >= 4 ? 'This is your last year: this exam is graduation.' : 'Heads up: taking the Final Exam ends the year.');
  const go = await show(ev, pages, [{ label: 'Not now', value: false }, { label: 'Start ▶', value: true, primary: true }]);
  if (!go) return;

  let club = null;
  if (ev.id === 'club') { // pick which club to join (list dialog after the scene)
    club = await ui().dialog({
      title: `${ev.icon} Which club?`,
      body: '<p class="ev-say">The Nest is full of tables. Pick one:</p>',
      buttons: [...CLUB_CHOICES.map(([name, icon]) => ({ label: `${icon} ${name}`, value: name })), { label: 'Not now', value: null }],
      dismissable: true,
    });
    if (!club) return;
  }
  let r;
  try { r = await launchMinigame(ev); } catch (err) { console.error('[events] minigame failed', err); return; }
  if (!r || r.quit) return; // left mid-game: nothing happens, no sanity lost

  const sanityBefore = progress.sanity();
  const perf = Math.max(0, Math.min(1, perfOf(ev, r)));
  const pass = ev.endsYear || perf >= PASS_PERF;
  const stats = { sanity: -cost };
  let gpa = null;
  if (ev.endsYear) gpa = Math.round(GPA_MAX * perf * examSanityFactor(sanityBefore, cost) * 100) / 100; // see masterlist.js
  else if (pass) for (const [k, base] of Object.entries(ev.reward)) stats[k] = (stats[k] || 0) + scaleCount(base, perf);
  if (ev.extraStats) for (const [k, v] of Object.entries(ev.extraStats(perf, r))) stats[k] = (stats[k] || 0) + v;

  const good = ev.endsYear ? perf >= 0.5 : pass;
  const w = ev.writeups[good ? 'good' : 'bad'];
  const team = ev.id === 'design-team' && good ? progress.teamName() : null;
  const vars = { gpa: gpa != null ? gpa.toFixed(2) : '' };
  game.memory?.record({
    kind: 'event', id: ev.id, title: ev.title, place: buildingFor(ev, year), event: ev.id, year,
    outcome: team ? `${w.outcome} (${team})` : club && good ? `joined ${club}` : w.outcome, club: club || undefined, perf: Math.round(perf * 100) / 100, stats,
    resume: team ? fill(w.resume, vars).replace('Design Team', team) : club && good ? `Extracurricular — ${club} member; organised events for 40+ attendees` : fill(w.resume, vars),
    linkedin: club && good ? `Proud to join ${club}, a community of passionate, driven students! 🌟` : fill(w.linkedin, vars),
    instagram: club && good ? `${club} night at the Nest 🎉` : fill(w.instagram, vars),
  });
  if (pass) progress.markDone(ev.id);
  ui().notify?.(fill(w.notify, vars), { icon: ev.icon });
  if (ev.endsYear) await endYear(ev, gpa);
}

async function endYear(ev, gpa) {
  const year = progress.year();
  const res = progress.finishYear(gpa);
  const cum = progress.cumulativeGpa();
  const summary = `Year ${year} GPA: ${gpa.toFixed(2)} · cumulative GPA: ${cum.toFixed(2)}`;
  if (res.graduated) {
    await ui().dialog({
      title: '🎓 You graduated!',
      body: `<p class="ev-say">You graduated! Final résumé screen coming soon.</p><p class="ev-say">${esc(summary)}</p>`,
      buttons: [{ label: 'Wow', value: true, primary: true }], dismissable: true,
    });
    return;
  }
  await ui().dialog({
    title: `📅 Year ${res.year}`,
    body: `<p class="ev-say">${esc(summary)}</p><p class="ev-say">A new year begins. Sanity restored to ${progress.maxSanity()}.</p>`,
    buttons: [{ label: `Start Year ${res.year}`, value: true, primary: true }], dismissable: true,
  });
}
