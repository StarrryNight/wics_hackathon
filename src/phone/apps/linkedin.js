// "LinkedOut" — the satirical LinkedIn parody phone app (owned by the LinkedIn agent).
//
// Profile tab: a feel-good profile built from the hidden memory (game.memory) — blob avatar, an
//   auto-generated headline from stats, connections, Experience / Extracurriculars / Projects
//   sections and an activity feed of every entry's `linkedin` one-liner (with fake likes).
// Feed tab: "Scroll the feed" rolls a chance → either a useful recruiter tip (+interviewBonus) or a
//   classmate's humble-brag (+anxiety). Each scroll is recorded to memory as
//   { kind: 'choice', id: 'linkedout-scroll', title, outcome, stats, author, post } (no résumé /
//   linkedin line) and the cooldown is derived from the last such entry's `at` (no extra store key).
// Debug: #linkedin-demo seeds fake memory once; #phone=linkedin opens the app.
import { game } from '../../game/api.js';
import './linkedin.css';

// ── Check-the-feed tuning (all numbers live here) ─────────────────────────────────────────────
const FEED = {
  cooldownSec: 20,     // real seconds between feed scrolls (no spamming)
  tipChance: 0.5,      // chance a scroll shows a useful tip; otherwise it's an anxiety post
  tipBonus: 5,         // interviewBonus +5 pct points per tip (api clamps 0–40)
  anxietyGain: 10,     // anxiety +10 per humble-brag (api clamps 0–100; each point = −0.4% interview chance)
};
const SCROLL_ID = 'linkedout-scroll';

const TIPS = [
  ['Recruiter Rachel 🧑‍💼', 'Hot tip: when they ask your biggest weakness, do NOT say "interviews". Say "I care too much about synergy."'],
  ['Hiring Manager Hiro', 'Candidates who research the company beforehand get hired 3× more. Candidates who research ME get a restraining order.'],
  ['Career Centre UBC 🎓', 'Use the STAR method: Situation, Task, Action, Result. (Not Stress, Tears, Anxiety, Regret.)'],
  ['Senior Dev Dana', 'I have interviewed 400 people. The ones who asked a question at the end? Hired. Ask a question. Any question.'],
  ['Talent Partner Theo ✨', 'Reminder: it\'s okay to say "let me think about that" in an interview. Silence is not a crime. Yet.'],
  ['Ex-Intern Ines', 'What got me my offer: I practiced out loud with my cat. The cat was a tough panel, but fair.'],
];
const BRAGS = [
  ['Kevin (1st year) 🚀', 'Thrilled to announce I\'ll be joining a FAANG company as an intern! Started coding at age 2. #blessed'],
  ['Priya, CEO & Founder', 'Humbled to share my startup just raised $4M. I am 19. Anyway, how is your midterm going?'],
  ['Your lab partner', 'Excited to announce my 3rd internship offer this week! Had to turn down two. Tough times 😔'],
  ['Someone you met once', 'Here\'s what my 6am cold plunge taught me about B2B SaaS 🧊🧵 (1/47)'],
  ['Chad, Thought Leader', 'I rejected a candidate because they didn\'t thank the receptionist, the janitor AND the office plant. Agree? 🌱'],
  ['Your high-school rival', 'Starting my new position as Senior Lead Principal Engineer II (intern) at a unicorn 🦄'],
];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const likesFor = (e) => 3 + (hash(`${e.id}|${e.at}`) % 140);
const ago = (iso) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};

const BLOB = `<svg viewBox="0 0 64 64" class="lo-blob" aria-hidden="true">
  <defs><radialGradient id="loBlobG" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ffe4ee"/><stop offset="1" stop-color="#ff9fc0"/></radialGradient></defs>
  <path d="M32 16 V9" stroke="#5fba73" stroke-width="2.4" stroke-linecap="round"/>
  <ellipse cx="27.5" cy="8.5" rx="5" ry="2.5" fill="#86d58f" transform="rotate(-28 27.5 8.5)"/>
  <ellipse cx="36.5" cy="8.5" rx="5" ry="2.5" fill="#86d58f" transform="rotate(28 36.5 8.5)"/>
  <circle cx="32" cy="38" r="22" fill="url(#loBlobG)" stroke="#fff" stroke-width="2.5"/>
  <ellipse cx="21" cy="44" rx="4" ry="2.4" fill="rgba(255,110,150,.45)"/><ellipse cx="43" cy="44" rx="4" ry="2.4" fill="rgba(255,110,150,.45)"/>
  <ellipse cx="26" cy="38" rx="2.2" ry="3.1" fill="#4a3446"/><ellipse cx="38" cy="38" rx="2.2" ry="3.1" fill="#4a3446"/>
  <circle cx="26.7" cy="36.9" r=".9" fill="#fff"/><circle cx="38.7" cy="36.9" r=".9" fill="#fff"/>
  <path d="M29.8 42.5 Q32 45 34.2 42.5" stroke="#4a3446" stroke-width="1.5" fill="none" stroke-linecap="round"/>
</svg>`;

// satirical headline from whatever the player has achieved so far
function headline(s) {
  const parts = [];
  if (s.coop > 0) parts.push(s.coop >= 2 ? 'Seasoned Co-op Veteran (2 terms)' : 'Former Intern of Something');
  if (s.extracurriculars >= 2) parts.push('Serial Club Joiner'); else if (s.extracurriculars > 0) parts.push('Vice-Assistant of Something');
  if (s.projects > 0) parts.push(`Builder of ${s.projects} Side Project${s.projects > 1 ? 's' : ''}`);
  if (s.gpa >= 3.5) parts.push('Dean\'s List Hopeful');
  if (s.connections >= 10) parts.push('Networking Ninja 🥷');
  if (!parts.length) parts.push('Open to Work 🌱', 'Passionate About Opportunities');
  parts.push('Student @ UBC');
  return parts.slice(0, 3).join(' | ');
}

// "profile strength" — average progress toward the design-doc targets
function strength(s) {
  const keys = Object.entries(game.memory.STATS).filter(([, d]) => d.target);
  const p = keys.reduce((a, [k, d]) => a + Math.min(1, (s[k] || 0) / d.target), 0) / keys.length;
  const label = p >= 0.85 ? 'All-Star ⭐' : p >= 0.5 ? 'Advanced' : p >= 0.2 ? 'Intermediate' : 'Beginner';
  return { pct: Math.round(p * 100), label };
}

// group memory into profile sections by which stat they raised
function sections(entries) {
  const out = { coop: [], extracurriculars: [], projects: [] };
  for (const e of entries) {
    for (const k of Object.keys(out)) if (e.stats?.[k] > 0) out[k].push(e);
  }
  return out;
}

function lastScroll(entries) {
  for (let i = entries.length - 1; i >= 0; i--) if (entries[i].id === SCROLL_ID) return entries[i];
  return null;
}
const cooldownLeft = (entries) => {
  const last = lastScroll(entries);
  return last ? Math.max(0, FEED.cooldownSec - (Date.now() - new Date(last.at).getTime()) / 1000) : 0;
};

function scrollFeed(phone) {
  if (cooldownLeft(game.memory.all()) > 0) return null;
  const good = Math.random() < FEED.tipChance;
  const [author, post] = pick(good ? TIPS : BRAGS);
  const entry = game.memory.record({
    kind: 'choice',
    id: SCROLL_ID,
    title: 'Scrolled the LinkedOut feed',
    outcome: good ? 'found a useful interview tip' : 'saw a classmate\'s internship announcement',
    stats: good ? { interviewBonus: FEED.tipBonus } : { anxiety: FEED.anxietyGain },
    tags: ['linkedout'],
    author, post,
  });
  phone.notify(good ? `Useful tip! +interview prep (${Math.round(game.interviewChance() * 100)}% odds)` : 'Another internship announcement… +anxiety', { icon: good ? '💡' : '😰' });
  return entry;
}

let tab = 'profile';
let fresh = null; // at-timestamp of the post to highlight

function render(root, phone) {
  const entries = game.memory.all();
  const s = game.memory.stats();
  const sec = sections(entries);
  const str = strength(s);
  const chance = Math.round(game.interviewChance() * 100);
  const posts = entries.filter((e) => e.linkedin).reverse();
  const scrolls = entries.filter((e) => e.id === SCROLL_ID).reverse();

  const item = (e, icon) => `<li><span class="lo-item-ic">${icon}</span><span><b>${esc(e.resume || e.title || e.outcome)}</b>${
    e.place ? `<small>📍 ${esc(e.place)}</small>` : ''}${e.outcome && e.resume ? `<small>${esc(e.outcome)}</small>` : ''}</span></li>`;
  const section = (title, icon, list, empty) => `<section class="lo-card"><h4>${title}</h4>${
    list.length ? `<ul class="lo-list">${list.map((e) => item(e, icon)).join('')}</ul>` : `<p class="lo-empty">${empty}</p>`}</section>`;

  const badges = [
    s.gpa > 0 && `🎓 GPA ${s.gpa.toFixed(2)}`,
    s.coop > 0 && `💼 ${s.coop} work term${s.coop > 1 ? 's' : ''}`,
    s.extracurriculars > 0 && `🎪 ${s.extracurriculars} club${s.extracurriculars > 1 ? 's' : ''}`,
    s.projects > 0 && `🛠️ ${s.projects} project${s.projects > 1 ? 's' : ''}`,
    s.sanity >= 70 && '🌸 Still sane',
  ].filter(Boolean);

  const profile = `
    <div class="lo-top lo-card">
      <div class="lo-banner"></div>
      <div class="lo-avatar">${BLOB}<span class="lo-otw">#OpenToWork</span></div>
      <h3 class="lo-name">You <small>(they/them) · 1st</small></h3>
      <p class="lo-headline">${esc(headline(s))}</p>
      <p class="lo-meta">University of British Columbia · Vancouver</p>
      <p class="lo-conn"><b>${s.connections}</b> connection${s.connections === 1 ? '' : 's'} <span>· ${3 + (entries.length * 7) % 40} profile views 👀</span></p>
      ${badges.length ? `<div class="lo-badges">${badges.map((b) => `<span>${b}</span>`).join('')}</div>` : ''}
      <div class="lo-strength"><span>Profile strength: <b>${str.label}</b></span><i style="--p:${str.pct}%"></i></div>
    </div>
    ${section('Experience', '💼', sec.coop, 'No work experience yet. Have you tried being born with 3 years of experience?')}
    ${section('Extracurriculars', '🎪', sec.extracurriculars, 'Join a club on Imagine Day to unlock "leadership" ✨')}
    ${section('Projects', '🛠️', sec.projects, 'Your GitHub is a ghost town 👻')}
    <section class="lo-card"><h4>Activity</h4>${posts.length ? posts.map((e) => `
      <article class="lo-post mine"><div class="lo-post-h"><span class="lo-mini">${BLOB}</span><b>You</b><small>${ago(e.at)}</small></div>
        <p>${esc(e.linkedin)}</p><div class="lo-react">👏💡❤️ <span>${likesFor(e)}</span> · ${hash(e.at) % 12} comments</div></article>`).join('')
      : '<p class="lo-empty">You haven\'t posted yet. Go do something, then be humble about it. 🙏</p>'}</section>`;

  const left = cooldownLeft(entries);
  const feed = `
    <div class="lo-scroll-wrap">
      <button type="button" class="lo-scroll"${left > 0 ? ' disabled' : ''}>${left > 0 ? `🧘 Touch grass… ${Math.ceil(left)}s` : '📜 Scroll the feed'}</button>
      <p class="lo-hint">Might be a useful tip. Might ruin your day.</p>
    </div>
    ${scrolls.length ? scrolls.map((e) => {
      const good = e.stats?.interviewBonus > 0;
      return `<article class="lo-post lo-card ${good ? 'good' : 'bad'}${e.at === fresh ? ' fresh' : ''}">
        <div class="lo-post-h"><span class="lo-mini lo-mini-other">${good ? '💡' : '🚀'}</span><b>${esc(e.author || 'Someone')}</b><small>${ago(e.at)}</small></div>
        <p>${esc(e.post || e.outcome)}</p>
        <div class="lo-react">👏💡❤️ <span>${likesFor(e) * 17}</span><em class="lo-fx">${good ? `+${FEED.tipBonus} interview prep` : `+${FEED.anxietyGain} anxiety`}</em></div>
      </article>`;
    }).join('') : '<p class="lo-empty">Your feed is quiet… for now.</p>'}`;

  root.innerHTML = `
    <div class="lo-brand"><span class="lo-logo">Linked<b>Out</b></span><span class="lo-tag">the professional anxiety network</span></div>
    <div class="lo-tabs">
      <button type="button" data-tab="profile" class="${tab === 'profile' ? 'on' : ''}">Profile</button>
      <button type="button" data-tab="feed" class="${tab === 'feed' ? 'on' : ''}">Feed</button>
    </div>
    <div class="lo-body">${tab === 'profile' ? profile : feed}</div>
    <div class="lo-vitals" title="How LinkedOut is affecting you"><span>🎯 Interview odds <b>${chance}%</b></span><span>😰 Anxiety <b>${Math.round(s.anxiety)}</b>/100</span></div>`;

  root.querySelectorAll('.lo-tabs button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(root, phone); }));
  root.querySelector('.lo-scroll')?.addEventListener('click', () => {
    const e = scrollFeed(phone);
    if (e) { fresh = e.at; render(root, phone); }
  });
}

export const linkedinApp = {
  id: 'linkedin',
  name: 'LinkedOut',
  icon: '<span style="font:900 22px/1 var(--font);color:#fff;letter-spacing:-1px">Lo</span>',
  color: 'linear-gradient(135deg, #a9d8f5, #7fb8e8)',
  order: 30,
  open(container, phone) {
    const root = document.createElement('div');
    root.className = 'lo-app';
    container.append(root);
    render(root, phone);
    const off = game.on('memory:record', () => render(root, phone));
    // tick the cooldown label on the feed tab
    const timer = setInterval(() => {
      const btn = root.querySelector('.lo-scroll');
      if (!btn?.disabled) return;
      const left = cooldownLeft(game.memory.all());
      btn.disabled = left > 0;
      btn.textContent = left > 0 ? `🧘 Touch grass… ${Math.ceil(left)}s` : '📜 Scroll the feed';
    }, 1000);
    return () => { off(); clearInterval(timer); fresh = null; };
  },
};

// ── debug: #linkedin-demo seeds a few fake memory entries once ────────────────────────────────
if (typeof location !== 'undefined' && location.hash.includes('linkedin-demo')) {
  game.ready.then(() => {
    if (game.memory.all().some((e) => e.id?.startsWith('linkedin-demo'))) return;
    const R = (e) => game.memory.record({ kind: 'event', ...e, id: `linkedin-demo-${e.id}` });
    R({ id: 'coop', title: 'Co-op info session', place: 'Main Mall', outcome: 'signed up', stats: { connections: 2 },
      linkedin: 'Excited to begin my professional journey by attending a co-op information session 🚀 #grateful' });
    R({ id: 'robotics', kind: 'choice', title: 'Robotics club', place: 'Main Mall', outcome: 'joined robotics club', stats: { extracurriculars: 1, sanity: -5 },
      resume: 'Vice-Assistant Logistics Coordinator, Undergraduate Robotics Team',
      linkedin: 'Thrilled to announce I\'ve joined a world-class engineering design team 🤖 #leadership' });
    R({ id: 'hackathon', title: 'Weekend hackathon', place: 'ICICS', outcome: 'shipped a to-do app', stats: { projects: 1, connections: 3, sanity: -10 },
      resume: 'Built "Done-ish", an AI-powered to-do list (48h hackathon)',
      linkedin: '48 hours, 0 sleep, 1 to-do app powered by AI. Never been prouder 💻☕ #hackathon' });
    R({ id: 'barista', title: 'Part-time barista', place: 'The Nest', outcome: 'got hired', stats: { coop: 1 },
      resume: 'Beverage Solutions Engineer, campus café',
      linkedin: 'Thrilled to share I\'m now delivering caffeine-as-a-service to 300+ daily stakeholders ☕' });
    R({ id: 'midterm', title: 'Midterm', place: 'Buchanan', outcome: 'survived', stats: { gpa: 3.6, sanity: -8 } });
  });
}
