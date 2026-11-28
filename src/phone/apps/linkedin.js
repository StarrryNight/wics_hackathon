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
import { openPopup } from './popup.js';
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
const BY_ID = [[/^(co-?op|career-fair)/, 'coop'], [/^(personal-project|hackathon)/, 'projects'], [/^(club|design-team|imagine-day)/, 'extracurriculars']];
function sections(entries) {
  const out = { coop: [], extracurriculars: [], projects: [] };
  for (const e of entries) {
    if (e.id === SCROLL_ID || e.id === 'final-exam') continue;
    const byId = e.resume || e.linkedin ? BY_ID.find(([re]) => re.test(String(e.id || '')))?.[1] : null;
    const key = byId || Object.keys(out).find((k) => e.stats?.[k] > 0);
    if (key) out[key].push(e);
  }
  return out;
}
const yearlyGpas = () => {
  try { const a = game.progress?.yearlyGpas?.() ?? game.store.get('progress', {})?.yearlyGpas; return Array.isArray(a) ? a : []; } catch { return []; }
};

// ── NPC noise: fake classmates post flavour (no stat effects). Last 30 kept in store 'linkedout-npc'. ──
const NPC_KEY = 'linkedout-npc', NPC_MAX = 30;
const NPC_NAMES = [['Jordan Lee', 'Aspiring Visionary | Synergy Enthusiast'], ['Sam Patel', 'Intern of Intern Affairs @ Startup'], ['Morgan Chen', 'Growth Mindset Coach (Year 2)'],
  ['Taylor Brooks', 'Thought Leader in Training | UBC \'27'], ['Riley Nguyen', 'Open to Work | Open to Everything'], ['Casey Wong', 'Founder, CEO, Intern (self-appointed)'],
  ['Avery Kim', 'Recruiter @ Big Corp | Hiring (not really)'], ['Jamie Singh', 'Student | Hustler | Napper'], ['Drew Martin', 'Midterm Survivor | Coffee Philosopher']];
const NPC_TEXTS = ['I\'m thrilled to announce I\'ve accepted a position as Intern of Intern Affairs 🚀 #blessed', 'Humbled to have survived midterm season 🙏',
  'Agree? 👇 Sleep is a growth mindset blocker.', '5 lessons my failed group project taught me about leadership 🧵',
  'Just wrapped a 36-hour hackathon. My app does nothing, but the vibes were immaculate 💻 #hackathon', 'Excited to share I\'ve joined my 9th club. Time management is a myth.',
  'Hi {name}, I came across your profile and think you\'d be a great fit for an unpaid opportunity! 🤝', 'Someone viewed your profile. Upgrade to see who (it was your mom).',
  'Co-op update: my coffee run was flawless. Promotion incoming. ☕', 'Networking is just making friends with a purpose. I have 500+ purposes.',
  'Rejected from 47 internships. Here\'s how it made me a better human 🧵', 'Thank you to the vending machine in Koerner for believing in me.',
  'Reminder: your GPA does not define you. (Mine is 4.3, but still.)', 'Pivoting my career to "something with computers". DMs open.'];
let npcUnread = 0;
const npcPosts = () => { try { const a = game.store.get(NPC_KEY, []); return Array.isArray(a) ? a : []; } catch { return []; } };
function addNpcPost() {
  const [name, sub] = pick(NPC_NAMES);
  const p = { at: new Date().toISOString(), name, sub, text: pick(NPC_TEXTS).replace('{name}', 'there'), n: Math.floor(Math.random() * 1e6) };
  game.store.set(NPC_KEY, [p, ...npcPosts()].slice(0, NPC_MAX));
  if (!popupOpen) { npcUnread++; game.ui?.setHudBadge?.('phone', npcUnread); }
  game.emit('linkedout:npc', p);
}
let popupOpen = false;
function startNpcs() {
  const next = () => setTimeout(() => { if (!game.mapMode) addNpcPost(); next(); }, 30000 + Math.random() * 60000);
  next();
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

let tab = 'feed';
let fresh = null; // at-timestamp of the post to highlight

// ── tiny hand-drawn icons (24x24, stroke based) ─────────────────────────────────────────────
const P = {
  home: '<path d="M3 11l9-7.5 9 7.5v9.5h-6v-6H9v6H3z"/>',
  people: '<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.6"/><path d="M17 14.2c2.7.2 4.5 2.2 4.5 5.3"/>',
  plus: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M12 8v8M8 12h8"/>',
  bell: '<path d="M6 17V11a6 6 0 0112 0v6l1.6 2H4.4z"/><path d="M10 21.3a2.2 2.2 0 004 0"/>',
  jobs: '<rect x="3" y="7.5" width="18" height="12.5" rx="2"/><path d="M9 7.5V5.5a1.5 1.5 0 011.5-1.5h3A1.5 1.5 0 0115 5.5v2M3 13h18"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.2"/><path d="M15.2 15.2L21 21"/>',
  msg: '<path d="M4 4.5h16a1 1 0 011 1v10.5a1 1 0 01-1 1h-8l-5 3.6V17H4a1 1 0 01-1-1V5.5a1 1 0 011-1z"/><path d="M7.5 9h9M7.5 12.5h5.5"/>',
  like: '<path d="M7.5 10.5v10H3.5v-10zM7.5 10.5l4-7.2c1.7 0 2.6 1.3 2.2 3l-.6 2.6h5.6a1.8 1.8 0 011.8 2.2l-1.3 6.5a2.6 2.6 0 01-2.5 2H7.5"/>',
  comment: '<path d="M4 4.5h16a1 1 0 011 1v10.5a1 1 0 01-1 1h-8l-5 3.6V17H4a1 1 0 01-1-1V5.5a1 1 0 011-1z"/>',
  repost: '<path d="M4 11V9a3 3 0 013-3h11M15 2.8L18.5 6 15 9.2M20 13v2a3 3 0 01-3 3H6M9 14.8L5.5 18 9 21.2"/>',
  send: '<path d="M21 3L3 10.5l7 3 3 7z"/><path d="M10 13.5L21 3"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 3.2 3 13.8 0 17M12 3.5c-3 3.2-3 13.8 0 17"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  pencil: '<path d="M4 20l1-4.5L16.5 4a1.8 1.8 0 012.5 0l1 1a1.8 1.8 0 010 2.5L8.5 19z"/>',
  photo: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.5 3.5 3 3-2.5 4.5 4"/>',
};
const ic = (n, cls = '') => `<svg class="lo-ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
const LOGO = '<span class="lo-logo" aria-label="LinkedOut">Lo</span>';
const REACT = '<span class="lo-rx"><i style="background:#378fe9"><svg viewBox="0 0 24 24" fill="#fff"><path d="M7 10h3l2.5-6c1.5 0 2.3 1.2 2 2.6L13.8 10H19a1.5 1.5 0 011.5 1.8l-1 5.2a2 2 0 01-2 1.6H7z"/></svg></i><i style="background:#df704d"><svg viewBox="0 0 24 24" fill="#fff"><path d="M12 20.5l-7-7a4.2 4.2 0 016-6l1 1 1-1a4.2 4.2 0 016 6z"/></svg></i><i style="background:#6dae4f"><svg viewBox="0 0 24 24" fill="#fff"><path d="M12 3.5a6 6 0 00-3.4 11v2.6h6.8V14.5A6 6 0 0012 3.5zM9.5 19h5v1.5h-5z"/></svg></i></span>';
const SQ = ['#0a66c2', '#b24020', '#057642', '#7a3e9d', '#c37d16'];
const logoSq = (txt, seed) => `<span class="lo-sq" style="background:${SQ[hash(seed) % SQ.length]}">${esc((txt || '?').trim().charAt(0).toUpperCase())}</span>`;

function render(root, phone) {
  const entries = game.memory.all();
  const s = game.memory.stats();
  const sec = sections(entries);
  const str = strength(s);
  const chance = Math.round(game.interviewChance() * 100);
  const posts = entries.filter((e) => e.linkedin).reverse();
  const scrolls = entries.filter((e) => e.id === SCROLL_ID).reverse();
  const left = cooldownLeft(entries);
  const yg = yearlyGpas();
  const views = 3 + (entries.length * 7) % 40;

  const actions = `<div class="lo-actions"><button type="button">${ic('like')}<span>Like</span></button><button type="button">${ic('comment')}<span>Comment</span></button><button type="button">${ic('repost')}<span>Repost</span></button><button type="button">${ic('send')}<span>Send</span></button></div>`;
  const counts = (n, c) => `<div class="lo-counts">${REACT}<span class="lo-n">${n}</span><span class="lo-sp"></span><span>${c} comments</span></div>`;
  const post = ({ avatar, name, sub, time, text, likes, comments, cls = '', fx = '' }) => `
    <article class="lo-card lo-post ${cls}">
      <header class="lo-post-h">${avatar}<div class="lo-who"><b>${esc(name)}</b><small>${esc(sub)}</small><small>${esc(time)} · ${ic('globe', 'lo-ic-s')}</small></div>${ic('more', 'lo-more')}</header>
      <p class="lo-text">${esc(text)}</p>${fx}${counts(likes, comments)}${actions}
    </article>`;
  const me = `<span class="lo-av lo-av-me">${BLOB}</span>`;
  const myPost = (e) => post({ avatar: me, name: 'You', sub: headline(s), time: ago(e.at), text: e.linkedin, likes: likesFor(e), comments: hash(e.at) % 12 });

  const item = (e, kind) => `<li>${logoSq(e.place || e.resume || e.title, e.id || e.title)}<div><b>${esc(e.resume || e.title || e.outcome)}</b>${
    e.place ? `<span>${esc(e.place)}${kind === 'coop' ? ' · Co-op' : ''}</span>` : ''}${e.outcome && (e.resume || e.id === 'ubc') ? `<small>${esc(e.outcome)}</small>` : ''}</div></li>`;
  const section = (title, list, empty, kind) => `<section class="lo-card lo-sec"><div class="lo-sec-h"><h4>${title}</h4>${ic('plus', 'lo-ic-s')}</div>${
    list.length ? `<ul class="lo-list">${list.map((e) => item(e, kind)).join('')}</ul>` : `<p class="lo-empty">${empty}</p>`}</section>`;
  const skills = [
    ['Networking', Math.max(1, s.connections)], ['Time Management', Math.max(0, Math.round(s.sanity / 12))],
    ['Cramming', 4 + (entries.length % 5)], ['Synergy', 2 + s.extracurriculars], ['Leveraging Paradigms', s.projects],
  ].filter(([, n]) => n > 0).slice(0, 4);

  const profile = `
    <section class="lo-card lo-top">
      <div class="lo-banner"></div>
      <div class="lo-avatar">${BLOB}</div>
      <div class="lo-top-in">
        <h3 class="lo-name">You <small>(they/them)</small></h3>
        <p class="lo-headline">${esc(headline(s))}</p>
        <p class="lo-meta">UBC · Vancouver, British Columbia · <a>Contact info</a></p>
        <p class="lo-conn"><a>${s.connections >= 500 ? '500+' : s.connections} connection${s.connections === 1 ? '' : 's'}</a></p>
        <div class="lo-btns"><button type="button" class="lo-pri">Open to</button><button type="button" class="lo-sec-btn">Add profile section</button><button type="button" class="lo-sec-btn lo-sq-btn">${ic('more')}</button></div>
        <div class="lo-otw"><b>Open to work</b><span>Student, Intern and Co-op roles</span><a>Show details</a></div>
      </div>
    </section>
    <section class="lo-card lo-sec"><div class="lo-sec-h"><h4>Analytics</h4></div><p class="lo-priv">${ic('globe', 'lo-ic-s')} Private to you</p>
      <div class="lo-an"><div>${ic('people')}<b>${views} profile views</b><small>Discover who's viewed your profile.</small></div><div>${ic('search')}<b>${strength(s).pct}% profile strength</b><small>${str.label}</small></div></div></section>
    <section class="lo-card lo-sec"><div class="lo-sec-h"><h4>About</h4>${ic('pencil', 'lo-ic-s')}</div>
      <p class="lo-about">${esc(headline(s))}. Passionate about leveraging opportunities to synergize with stakeholders.${s.gpa > 0 ? ` GPA ${s.gpa.toFixed(2)}.` : ''}</p></section>
    <section class="lo-card lo-sec"><div class="lo-sec-h"><div><h4>Activity</h4><small class="lo-sub">${s.connections} followers</small></div><button type="button" class="lo-pill">Create a post</button></div>
      ${posts.length ? `<div class="lo-act">${posts.slice(0, 4).map((e) => `<div class="lo-act-i"><small>You posted this · ${ago(e.at)}</small><p>${esc(e.linkedin)}</p><small>${likesFor(e)} reactions · ${hash(e.at) % 12} comments</small></div>`).join('')}</div>`
        : '<p class="lo-empty">You haven\'t posted yet. Go do something, then be humble about it.</p>'}</section>
    ${section('Experience', sec.coop, 'No work experience yet. Have you tried being born with 3 years of experience?', 'coop')}
    ${section('Education', [{ id: 'ubc', title: 'University of British Columbia', place: 'Bachelor of Applied Science', outcome: s.gpa > 0 ? `Cumulative GPA ${s.gpa.toFixed(2)}${yg.length ? ' · ' + yg.map((g, i) => `Y${i + 1}: ${Number(g).toFixed(2)}`).join(', ') : ''}` : 'In progress' }], '')}
    ${section('Projects', sec.projects, 'Your GitHub is a ghost town.')}
    ${section('Volunteering and extracurriculars', sec.extracurriculars, 'Join a club on Imagine Day to unlock "leadership".')}
    ${section('Licenses and certifications', [{ id: 'cert', title: 'WHMIS Certification', place: 'UBC Safety and Risk Services', outcome: 'Issued Sep 2026' }], '')}
    <section class="lo-card lo-sec"><div class="lo-sec-h"><h4>Skills</h4>${ic('plus', 'lo-ic-s')}</div>
      <ul class="lo-skills">${skills.map(([k, n]) => `<li><b>${k}</b><span>${ic('people', 'lo-ic-s')} ${n} endorsement${n > 1 ? 's' : ''}</span></li>`).join('') || '<li class="lo-empty">No skills yet.</li>'}</ul></section>`;

  const feed = `
    <section class="lo-card lo-compose"><span class="lo-av lo-av-me">${BLOB}</span><button type="button" class="lo-start">Start a post</button></section>
    <section class="lo-card lo-refresh">
      <button type="button" class="lo-scroll"${left > 0 ? ' disabled' : ''}>${left > 0 ? `Touch grass… ${Math.ceil(left)}s` : 'Scroll the feed'}</button>
      <p class="lo-hint">Might be a useful tip. Might ruin your day.</p>
    </section>
    ${scrolls.map((e) => {
      const good = e.stats?.interviewBonus > 0;
      return post({ avatar: logoSq(e.author || '?', e.author), name: e.author || 'Someone', sub: good ? 'Recruiter · Career tips' : 'Thought Leader | Disrupting Disruption', time: ago(e.at),
        text: e.post || e.outcome, likes: likesFor(e) * 17, comments: hash(e.at) % 90, cls: `${good ? 'good' : 'bad'}${e.at === fresh ? ' fresh' : ''}`,
        fx: `<div class="lo-fx">${good ? `+${FEED.tipBonus} interview prep` : `+${FEED.anxietyGain} anxiety`}</div>` });
    }).join('')}
    ${npcPosts().map((p) => post({ avatar: `<span class="lo-ini" style="background:${SQ[hash(p.name) % SQ.length]}">${esc(p.name[0])}</span>`, name: p.name, sub: p.sub, time: ago(p.at), text: p.text, likes: 5 + hash(p.at + p.name) % 400, comments: hash(p.text) % 40 })).join('')}
    ${posts.map(myPost).join('')}
    ${scrolls.length || posts.length || npcPosts().length ? '' : '<p class="lo-empty lo-c">Your feed is quiet… for now.</p>'}`;

  const stub = (title, body) => `<section class="lo-card lo-sec"><div class="lo-sec-h"><h4>${title}</h4></div>${body}</section>`;
  const pages = {
    profile, feed,
    network: stub('My Network', `<ul class="lo-list"><li><span class="lo-sq" style="background:#0a66c2">${ic('people')}</span><div><b>Connections</b><span>${s.connections}</span></div></li><li><span class="lo-sq" style="background:#057642">${ic('plus')}</span><div><b>Invitations</b><span>${entries.length % 4} pending</span></div></li></ul>`),
    post: stub('Create a post', `<p class="lo-about">What do you want to talk about? Go do something first, then be humble about it.</p>`),
    notifs: stub('Notifications', posts.length ? `<ul class="lo-list">${posts.slice(0, 6).map((e) => `<li>${me}<div><b>${hash(e.at) % 40 + 2} people reacted to your post</b><span>${esc(e.linkedin.slice(0, 60))}…</span><small>${ago(e.at)}</small></div></li>`).join('')}</ul>` : '<p class="lo-empty">Nothing yet.</p>'),
    jobs: stub('Jobs', `<ul class="lo-list"><li>${logoSq('I', 'intern')}<div><b>Software Engineer Intern</b><span>Vancouver, BC · Easy Apply</span><small>Interview odds right now: ${chance}%</small></div></li></ul>`),
  };
  const tabs = [['feed', 'Home', 'home'], ['network', 'My Network', 'people'], ['post', 'Post', 'plus'], ['notifs', 'Notifications', 'bell'], ['jobs', 'Jobs', 'jobs']];

  root.innerHTML = `
    <header class="lo-bar"><button type="button" class="lo-me" data-tab="profile" title="Profile"><span class="lo-av lo-av-s">${BLOB}</span></button>
      <label class="lo-search">${ic('search', 'lo-ic-s')}<input type="text" placeholder="Search" aria-label="Search"></label>${LOGO}<button type="button" class="lo-msg" aria-label="Messaging">${ic('msg')}</button></header>
    <div class="lo-body${tab === 'profile' ? ' lo-prof' : ''}">${pages[tab] || pages.feed}</div>
    <footer class="lo-foot">
      <div class="lo-vitals" title="How LinkedOut is affecting you"><span>Interview odds <b>${chance}%</b></span><span>Anxiety <b>${Math.round(s.anxiety)}</b>/100</span></div>
      <nav class="lo-tabs">${tabs.map(([id, label, i]) => `<button type="button" data-tab="${id}" class="${tab === id ? 'on' : ''}">${ic(i)}<span>${label}</span></button>`).join('')}</nav>
    </footer>`;

  root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(root, phone); root.parentElement?.scrollTo?.(0, 0); }));
  root.querySelectorAll('.lo-actions button').forEach((b) => b.addEventListener('click', () => b.classList.toggle('on')));
  root.querySelector('.lo-scroll')?.addEventListener('click', () => {
    const e = scrollFeed(phone);
    if (e) { fresh = e.at; render(root, phone); }
  });
}

function openLinkedin(phone) {
  popupOpen = true; npcUnread = 0; game.ui?.setHudBadge?.('phone', '');
  const api = phone || { notify: (m, o) => (game.ui?.notify ? game.ui.notify(m, o) : game.toast?.(m)) };
  return openPopup({
    id: 'linkedin', title: 'LinkedOut', className: 'lo-pop',
    mount(body, popup) {
      const root = document.createElement('div');
      root.className = 'lo-app';
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'lo-close'; x.textContent = '✕'; x.title = 'Close (Esc)';
      x.addEventListener('click', popup.close);
      body.append(root, x);
      const draw = () => { const y = body.scrollTop; render(root, api); body.scrollTop = y; };
      draw();
      const offs = ['memory:record', 'memory:stat', 'year:change', 'store:reset', 'linkedout:npc'].map((ev) => game.on(ev, draw));
      const timer = setInterval(() => {
        const btn = root.querySelector('.lo-scroll');
        if (!btn?.disabled) return;
        const left = cooldownLeft(game.memory.all());
        btn.disabled = left > 0;
        btn.textContent = left > 0 ? `Touch grass… ${Math.ceil(left)}s` : 'Scroll the feed';
      }, 1000);
      return () => { offs.forEach((off) => off()); clearInterval(timer); fresh = null; popupOpen = false; };
    },
  });
}

export const linkedinApp = {
  id: 'linkedin',
  name: 'LinkedOut',
  icon: '<span style="font:700 22px/1 -apple-system,\'Segoe UI\',Roboto,Arial,sans-serif;color:#fff;letter-spacing:-1px">Lo</span>',
  color: '#0a66c2',
  order: 30,
  popup: openLinkedin, // large centred popup instead of the phone screen
  open(container, phone) {
    container.innerHTML = '<p class="ph-empty">Opening LinkedOut…</p>';
    setTimeout(() => { phone?.close?.(); openLinkedin(phone); }, 0);
  },
};

game.ready.then(startNpcs).catch(() => {});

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
