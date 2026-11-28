// Co-op Interview data + odds math. The interview is now the minigame step of the masterlist **Co-op**
// event (src/events/masterlist.js, same building as Career Fair); the 'interview' minigame
// (src/minigames/games/interview.js) imports the numbers/questions below. The odds are luck, not skill:
// chance = game.interviewChance() (src/game/api.js, raised by interviewBonus, lowered by anxiety — both
// set by the LinkedIn phone app) + answer nudges. Sanity, work-experience reward and the write-ups now
// come from the masterlist (activities.js applies them once; the minigame runs with noRecord).
import { game } from '../game/api.js';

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
