// Progression service — which year it is, what is done, what is unlocked. Persisted in game.store 'progress'.
//   game.progress (await game.need('progress')):
//     year()  yearlyGpas()  cumulativeGpa()  graduated()  sanity()
//     isDone(id)       finished this year (frequency 'year') / this game (frequency 'game')
//     isCompleted(id)  ever completed (prerequisites; also set by Imagine Day club booths)
//     status(id)       -> { available, done, reasons[], cost }   reasons explain why it is locked
//     complete(id)     mark a prerequisite as completed without consuming the activity (Imagine Day booths)
//     markDone(id)     activity finished successfully (completed + done for the year/game)
//     finishYear(gpa)  Final Exam taken: store the yearly GPA, update cumulative GPA, then start the next year
//                      (year+1, sanity 100, per-year flags reset) or graduate after Year 4
//     teamName() / setTeam(name)  design-team booth the player signed up for on Imagine Day (flavour)
//     setYear(n)       debug: jump to year n (resets per-year flags and sanity)
// Bus events: 'year:change' { year }, 'game:graduate' { stats, yearlyGpas }.
import { game } from '../game/api.js';
import { EVENT_BY_ID, START_SANITY, LAST_YEAR, costOf, yearRange } from './masterlist.js';

const KEY = 'progress';
const fresh = () => ({ year: 1, yearlyGpas: [], doneYear: {}, doneGame: {}, completed: {}, team: null, graduated: false });
const get = () => ({ ...fresh(), ...game.store.get(KEY, {}) });
const put = (p) => game.store.set(KEY, p);
const avg = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 100) / 100 : 0);

export const progress = {
  year: () => get().year,
  yearlyGpas: () => get().yearlyGpas.slice(),
  cumulativeGpa: () => avg(get().yearlyGpas),
  graduated: () => get().graduated,
  sanity: () => game.memory?.stats().sanity ?? START_SANITY,
  teamName: () => get().team,
  setTeam(name) { put({ ...get(), team: name }); },

  isCompleted: (id) => !!get().completed[id],
  isDone(id) {
    const ev = EVENT_BY_ID[id], p = get();
    return !!ev && !!(ev.frequency === 'game' ? p.doneGame[id] : p.doneYear[id]);
  },
  complete(id) { const p = get(); if (!p.completed[id]) put({ ...p, completed: { ...p.completed, [id]: true } }); },
  markDone(id) {
    const ev = EVENT_BY_ID[id], p = get();
    if (!ev) return;
    put({
      ...p, completed: { ...p.completed, [id]: true },
      ...(ev.frequency === 'game' ? { doneGame: { ...p.doneGame, [id]: true } } : { doneYear: { ...p.doneYear, [id]: true } }),
    });
  },

  status(id) {
    const ev = EVENT_BY_ID[id], p = get();
    if (!ev) return { available: false, done: false, reasons: ['Unknown event'], cost: null };
    let cost = costOf(ev, p.year); // demo mode: cheaper sanity, prerequisites ignored
    if (game.demo && cost != null) cost = Math.round(cost * game.demoParams.sanity);
    const done = progress.isDone(id), reasons = [];
    if (p.graduated) reasons.push('You already graduated');
    if (cost == null) {
      const [a, b] = yearRange(ev);
      reasons.push(a === b ? `Only in Year ${a}` : `Only in Years ${a}–${b}`);
    }
    if (!game.demo) for (const r of ev.requires) if (!p.completed[r]) reasons.push(`Complete ${EVENT_BY_ID[r]?.title || r} first`);
    if (done) reasons.push(ev.frequency === 'game' ? 'Already done (once per game)' : 'Already done this year');
    const sanity = progress.sanity();
    if (cost != null && !ev.ignoreSanity && sanity < cost) reasons.push(`Not enough sanity (${Math.round(sanity)}/${cost})`);
    return { available: !reasons.length, done, reasons, cost };
  },

  finishYear(gpa) {
    const p = get();
    const gpas = [...p.yearlyGpas, gpa];
    game.memory?.setStat('gpa', avg(gpas));
    if (p.year >= LAST_YEAR) {
      put({ ...p, yearlyGpas: gpas, graduated: true });
      game.emit('game:graduate', { stats: game.memory.stats(), yearlyGpas: gpas });
      return { graduated: true, year: p.year };
    }
    put({ ...p, year: p.year + 1, yearlyGpas: gpas, doneYear: {} });
    game.memory?.setStat('sanity', START_SANITY);
    game.emit('year:change', { year: p.year + 1 });
    return { graduated: false, year: p.year + 1 };
  },

  setYear(n) {
    const year = Math.max(1, Math.min(LAST_YEAR, n | 0));
    put({ ...get(), year, doneYear: {}, graduated: false });
    game.memory?.setStat('sanity', START_SANITY);
    game.emit('year:change', { year });
  },
};

game.provide('progress', progress);
