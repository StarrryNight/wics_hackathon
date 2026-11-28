// Event masterlist — the ONE place to tune the year-by-year activities (from the design doc).
// Everything here is data; logic lives in progression.js (state) and activities.js (running one).
//
// Per event
//   id, title, icon, description
//   building      exact building name on the map (world.buildings[].name), OR
//   places        [{ years: [from, to], building }]  when the location depends on the year (dorms)
//   sanity        [Y1, Y2, Y3, Y4] sanity cost; null = not offered that year (this also defines the
//                 available years). Players start every year with START_SANITY (100).
//   frequency     'year' = once per year, 'game' = once per game
//   requires      event ids that must have been COMPLETED (ever — carries over between years)
//   reward        base stat deltas at perf = 1 (see REWARD_RULES). `endsYear` events use `gpa` instead.
//   ignoreSanity  true → available even without enough sanity (Final Exam; see examSanityFactor)
//   endsYear      true → finishing it ends the year (Final Exam): yearly GPA set, year advances.
//   perf          optional (result) => 0..1 override of the default performance mapping
//   extraStats    optional (perf, result) => extra stat deltas (e.g. the interview's anxiety changes)
//   writeups      { good, bad } → memory entry { outcome, resume, linkedin, instagram, notify }
//                 ('{gpa}' in a string is replaced by the yearly GPA).
// Imagine Day (Year-1 intro, Main Mall) is NOT here — see imagine-day.js; its club booth counts as
// "Club completed" (booth flag `club: true`; no event requires it currently).
import { INTERVIEW, sumStats } from './interview.js';

export const START_SANITY = 100;
export const LAST_YEAR = 4;
export const TALK_RADIUS = 6; // metres from the building's walls to get the F prompt

// ─────────────────────────── minigame ids (ONE table) ───────────────────────────
// Real games register under these ids in src/minigames/games/. Until an id is registered, the
// events module runs a labelled placeholder (placeholder-minigame.js) instead.
// Our events launch games with `noRecord` and apply the masterlist rewards themselves, so each game's own
// `rewards()` is ignored when started from an event. The games don't return `perf`, so the fallback applies.
// `resume-pong` exists but is intentionally unused for now (co-op stays on the interview game).
export const MINIGAMES = {
  'final-exam': 'final-exam',
  'personal-project': 'vibe-coding',
  'career-fair': 'career-fair',
  club: 'club-fishing',
  'design-team': 'professional-slacker',
  hackathon: 'vibe-coding',
  'co-op': 'interview', // src/minigames/games/interview.js (chance wheel)
};
// Human names of the games (their `title`s), used to label the placeholder if a game is missing.
export const MINIGAME_NAMES = {
  'final-exam': 'Final Exam — Academic Judgment Day', 'career-fair': 'Career Fair — Recruiter Rush',
  'club-fishing': 'Fishing for Opportunities', 'professional-slacker': 'Professional Slacker',
  'vibe-coding': 'Vibe Coding', interview: 'Co-op Interview',
};

// ─────────────────────────── performance → rewards ───────────────────────────
// Minigames call finish({ won, score, perf }) with perf in 0..1. If a game gives no `perf`:
//   perf = won ? 1 : FALLBACK_LOST_PERF
// Rules (tune here):
//   PASS_PERF    perf >= this counts as a success: the activity is marked done / completed (this is
//                what unlocks prerequisites) and rewards are paid. Below it you only lose the sanity
//                and may try again (while sanity lasts); the Final Exam always ends the year.
//   count stats  (projects, extracurriculars, coop = work experience, connections): round(base × perf)
//   Final Exam   yearly GPA = round(4.0 × perf, 2)
export const PASS_PERF = 0.5;
export const FALLBACK_LOST_PERF = 0.4;
export const GPA_MAX = 4.0;
// Final Exam is ALWAYS allowed (ignores the sanity requirement; sanity just bottoms out at 0). Low sanity hurts the grade:
//   yearly GPA = round(4.0 × perf × examSanityFactor(sanityBefore, cost), 2)   factor = 0.6 + 0.4 × min(1, sanity / cost)
export const examSanityFactor = (sanity, cost) => 0.6 + 0.4 * Math.min(1, Math.max(0, sanity) / (cost || 1));
export const scaleCount = (base, perf) => Math.round(base * perf);

export const STAT_NAMES = { coop: 'work experience', projects: 'project', extracurriculars: 'extracurricular', connections: 'connection' };

// Clubs offered by the Club activity (the player picks one; generic names, no claims about real clubs).
export const CLUB_CHOICES = [
  ['Astronomy Club', '🔭'], ['Dance Club', '💃'], ['Campus Magazine', '📰'], ['Board Game Club', '🎲'], ['Film Society', '🎬'],
  ['Debate Club', '🎤'], ['Hiking Club', '🥾'], ['Chess Club', '♟️'], ['Volunteer Club', '🤝'],
];

export const EVENTS = [
  {
    id: 'final-exam', title: 'Final Exam', icon: '📝', building: 'Irving K. Barber Learning Centre',
    description: 'Your yearly GPA is decided here — and taking it ends the year.',
    sanity: [25, 30, 35, 40], frequency: 'year', requires: [], endsYear: true, ignoreSanity: true, reward: { gpa: GPA_MAX },
    writeups: {
      good: { outcome: 'wrote the final exam', notify: 'Final exam done — yearly GPA {gpa}',
        resume: 'Academic standing: yearly GPA {gpa}', linkedin: 'Another year, another set of exams conquered. Grateful for the grind 📚 #GPA{gpa}',
        instagram: 'library at 3am and I have never felt more alive (I am not alive) 📝' },
      bad: { outcome: 'wrote the final exam', notify: 'Final exam done — yearly GPA {gpa}',
        resume: 'Academic standing: yearly GPA {gpa}', linkedin: 'Grades are just numbers. Here is what failing taught me about resilience 🧵',
        instagram: 'fell asleep on page 2 of the exam. the exam did not mind 😴' },
    },
  },
  {
    id: 'personal-project', title: 'Personal Project', icon: '🛠️',
    places: [
      { years: [1, 1], building: 'Totem Park 1' },
      { years: [2, 4], building: 'Marine Drive Residence - 4' },
    ],
    description: 'Build something in your dorm at 2am. +1 project.',
    sanity: [15, 20, 20, 25], frequency: 'year', requires: [], reward: { projects: 1 },
    writeups: {
      good: { outcome: 'shipped a personal project', notify: 'Project shipped! +1 project',
        resume: 'Personal Project — designed, built and deployed an app nobody asked for',
        linkedin: 'Excited to share my latest side project! 7 users (6 are me) 🚀 #BuildInPublic', instagram: 'dorm desk, 4 monitors, 0 hours of sleep 💻' },
      bad: { outcome: 'abandoned a personal project', notify: 'The project is "on hold". No reward.',
        resume: 'Personal Project (in progress since 2023)', linkedin: 'Sometimes the real project is the friends we pivoted along the way.',
        instagram: 'my github has 14 repos and 14 READMEs that say "TODO" 🫠' },
    },
  },
  {
    id: 'career-fair', title: 'Career Fair', icon: '🎟️', building: 'Robert H. Lee Alumni Centre',
    description: 'Hand out résumés to recruiters who only want your swag. +1 work experience.',
    sanity: [null, 10, 10, 10], frequency: 'year', requires: [], reward: { coop: 1 },
    writeups: {
      good: { outcome: 'landed a career fair lead', notify: 'A recruiter remembered you! +1 work experience',
        resume: 'Career Fair — secured a placement through targeted networking', linkedin: 'Great conversations at the Career Fair today! Open to opportunities 🤝',
        instagram: 'free tote bag count: 6 🎒' },
      bad: { outcome: 'career fair: swag only', notify: 'Mostly pens. No reward.',
        resume: 'Career Fair — attended', linkedin: 'Met so many inspiring people (and their QR codes) 🙃', instagram: 'gained: 4 pens, 0 offers ✏️' },
    },
  },
  {
    id: 'club', title: 'Club', icon: '🎭', building: 'AMS Nest (Student Union Building)',
    description: 'Join a club and pretend to be passionate. +1 extracurricular.',
    sanity: [10, 10, 10, 10], frequency: 'year', requires: [], reward: { extracurriculars: 1 },
    writeups: {
      good: { outcome: 'joined a club', notify: 'Club joined! +1 extracurricular',
        resume: 'Extracurricular — active club member; organised events for 40+ attendees', linkedin: 'Proud to join a community of passionate, driven students! 🌟',
        instagram: 'club night at the Nest 🎉' },
      bad: { outcome: 'got lost in the club fair', notify: 'You signed up for 31 mailing lists and no club. No reward.',
        resume: 'Extracurricular — mailing list subscriber', linkedin: 'Networking is about showing up. I showed up. Then left.', instagram: 'the Nest is a maze and I am a mouse 🐭' },
    },
  },
  {
    id: 'design-team', title: 'Design Team', icon: '⚙️', building: 'Wayne & William White Engineering Design Centre',
    description: 'A serious engineering team. +2 extracurriculars, +1 project.',
    sanity: [30, 30, null, null], frequency: 'game', requires: [], reward: { extracurriculars: 2, projects: 1 },
    writeups: {
      good: { outcome: 'joined a design team', notify: 'Design team joined! +2 extracurriculars, +1 project',
        resume: 'Design Team — contributed to a competition-grade engineering project', linkedin: 'Thrilled to join a world-class design team! Hard hats on 🏗️',
        instagram: 'EDC after dark, hot glue and hope ⚙️' },
      bad: { outcome: 'failed the design team tryout', notify: 'The tryout did not go to plan. No reward.',
        resume: 'Design Team — tryout attended', linkedin: 'Grateful for the design team feedback. So much feedback.', instagram: 'my CAD file crashed. so did I 🫠' },
    },
  },
  {
    id: 'hackathon', title: 'Hackathon', icon: '💻', building: 'Institute For Computing, Information And Cognitive Systems / Computer Science',
    description: '36 hours, free pizza, one demo. +2 projects.',
    sanity: [null, 30, 30, 30], frequency: 'game', requires: ['personal-project'], reward: { projects: 2 },
    writeups: {
      good: { outcome: 'won a hackathon spot', notify: 'Demo complete! +2 projects',
        resume: 'Hackathon — built a full-stack prototype in 36 hours', linkedin: 'Just wrapped an incredible hackathon weekend! Sleep is a construct 🚀 #Hackathon',
        instagram: 'energy drinks: 5. working features: 1 ⚡' },
      bad: { outcome: 'demo crashed at the hackathon', notify: 'The demo crashed live. No reward.',
        resume: 'Hackathon — participant', linkedin: 'The best demos are the ones that fail live. Here is what I learned 🧵', instagram: 'it worked on my laptop 🥲' },
    },
  },
  {
    id: 'co-op', title: 'Co-op', icon: '💼', building: 'Robert H. Lee Alumni Centre',
    description: 'The big interview: buzzwords, then pure luck. +3 work experience.',
    sanity: [null, 35, 35, 35], frequency: 'year', requires: ['career-fair', 'personal-project'], reward: { coop: 3 },
    minigameOptions: { event: INTERVIEW.id },
    perf: (r) => (r.won ? 1 : 0), // the interview is a luck wheel: offer or nothing
    // interview side effects (anxiety / LinkedIn-prep bonus) from interview.js; sanity & coop are handled by the event
    extraStats: (perf) => sumStats(INTERVIEW.afterAny, perf > 0 ? INTERVIEW.afterWin : INTERVIEW.onLose),
    writeups: {
      good: { outcome: 'offer', notify: 'Offer received! +3 work experience',
        resume: 'Co-op Student — secured offer after articulating a passion for "synergy" under pressure',
        linkedin: "I'm thrilled to announce I'll be starting a new position as a Co-op Student! Humbled. Grateful. Blessed. #NewBeginnings",
        instagram: 'thrifted blazer, borrowed confidence, real offer 💼✨' },
      bad: { outcome: 'rejected', notify: '"We\'ve decided to move forward with other candidates." Anxiety up.',
        resume: 'Interview experience: extensive', linkedin: 'Rejection is just redirection. Here are 7 leadership lessons a 20-minute call taught me 🧵',
        instagram: 'not crying, the Alumni Centre is just very dusty 🥲' },
    },
  },
];

export const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

// ─────────────────────────── helpers ───────────────────────────
export const costOf = (ev, year) => ev.sanity[year - 1] ?? null;
export const offeredIn = (ev, year) => costOf(ev, year) != null;
export const yearRange = (ev) => {
  const ys = ev.sanity.map((c, i) => (c != null ? i + 1 : 0)).filter(Boolean);
  return [ys[0], ys[ys.length - 1]];
};
export const buildingFor = (ev, year) => {
  if (ev.building) return ev.building;
  const p = ev.places.find((q) => year >= q.years[0] && year <= q.years[1]) || ev.places[0];
  return p.building;
};
export const minigameOf = (ev) => MINIGAMES[ev.id];
export const rewardText = (ev) => (ev.endsYear ? 'Yearly GPA (0–4.0)' : Object.entries(ev.reward).map(([k, v]) => {
  const n = STAT_NAMES[k] || k;
  return `+${v} ${n}${v > 1 && k !== 'coop' ? 's' : ''}`;
}).join(', '));
