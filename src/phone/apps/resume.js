// Résumé app — turns the hidden memory (game.memory) into a cute paper résumé, live-updating.
//
// Mapping memory → sections (an entry goes in the section of its first positive résumé stat delta):
//   stats.coop > 0              → Experience        (chip: coop / target)
//   stats.extracurriculars > 0  → Extracurriculars  (chip: extracurriculars / target)
//   stats.projects > 0          → Projects          (chip: projects / target)
//   stats.connections > 0       → Networking        (chip: connections / target)
//   otherwise, with a `resume` line → Skills ("Skills: …"), Interests ("Hobbies: …"), or Highlights
//   Education shows the cumulative GPA stat vs target. Section counts come from game.memory.stats().
// Bullet text = entry.resume, else a generated line from title/outcome/score. Bullets are deduped.
// Debug: #resume-demo seeds sample memory (only if memory is empty), e.g. #resume-demo&phone=resume
import { game } from '../../game/api.js';
import './resume.css';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const clean = (s) => String(s || '').replace(/^\p{Extended_Pictographic}️?\s*/u, '').trim();

const SECTIONS = [
  { key: 'coop', title: 'Experience', icon: '💼' },
  { key: 'extracurriculars', title: 'Extracurriculars', icon: '🎀' },
  { key: 'projects', title: 'Projects', icon: '🛠️' },
  { key: 'connections', title: 'Networking', icon: '🤝' },
];

function line(e) {
  if (e.resume) return e.resume.replace(/^(Skills|Hobbies):\s*/i, '');
  const title = clean(e.title) || 'Something impressive';
  if (e.kind === 'minigame') {
    return e.outcome === 'won'
      ? `Winner, ${title}${e.score != null ? ` (score: ${e.score})` : ''}`
      : `Participant, ${title} — valuable lessons in resilience`;
  }
  return `${title}${e.outcome ? ` — ${e.outcome}` : ''}${e.place ? ` (${e.place})` : ''}`;
}

function build() {
  const buckets = { coop: [], extracurriculars: [], projects: [], connections: [], skills: [], interests: [], other: [] };
  const seen = new Set();
  for (const e of game.memory.all()) {
    const sec = SECTIONS.find((s) => (e.stats?.[s.key] || 0) > 0)?.key
      || (!e.resume ? null : /^skills:/i.test(e.resume) ? 'skills' : /^hobbies:/i.test(e.resume) ? 'interests' : 'other');
    if (!sec) continue;
    const text = line(e);
    const norm = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seen.has(norm)) continue;
    seen.add(norm);
    buckets[sec].push(text);
  }
  return buckets;
}

const fmt = (key, v) => (key === 'gpa' ? Number(v).toFixed(2) : String(Math.round(v * 100) / 100));

function chip(key, st) {
  const target = game.memory.STATS[key].target;
  const v = st[key];
  const done = v >= target;
  return `<span class="rs-chip${done ? ' done' : ''}">${done ? '✓ ' : ''}${fmt(key, v)}/${key === 'gpa' ? target.toFixed(1) : target}</span>`;
}

function render(container) {
  const st = game.memory.stats();
  const b = build();
  const keys = ['gpa', ...SECTIONS.map((s) => s.key)];
  const pct = Math.round((keys.reduce((a, k) => a + Math.min(1, st[k] / game.memory.STATS[k].target), 0) / keys.length) * 100);
  const empty = !game.memory.all().length;

  const list = (items, none) => (items.length
    ? `<ul>${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`
    : `<p class="rs-none">${none}</p>`);

  const section = (title, icon, chipHtml, body) =>
    `<section class="rs-sec"><h3><span>${icon} ${title}</span>${chipHtml}</h3>${body}</section>`;

  const gpaNote = st.gpa <= 0 ? 'Pending — no grades yet (technically undefeated)' : st.gpa >= 3.8 ? 'Dean’s List energy ✨' : 'Cumulative GPA';
  const none = {
    coop: 'Seeking opportunities (aggressively).',
    extracurriculars: 'Currently a member of the Couch Club.',
    projects: 'Several brilliant ideas, zero commits.',
  };

  container.innerHTML = `
    <div class="rs">
      <div class="rs-goal">
        <div class="rs-goal-top"><b>Résumé goal</b><span>${pct}%</span></div>
        <div class="rs-bar"><i style="width:${pct}%"></i></div>
      </div>
      ${empty ? `<div class="rs-empty"><div class="rs-empty-icon">📄</div><b>Your résumé is… minimalist.</b>
        <p>Recruiters love white space, but maybe not this much. Go to events, join clubs, and shake some hands — this page writes itself ✿</p></div>` : ''}
      <article class="rs-paper">
        <header class="rs-head">
          <h2>You</h2>
          <p>Undergraduate · Vancouver, BC</p>
          <p class="rs-tag">“Passionate, driven, and available for coffee chats.”</p>
        </header>
        ${section('Education', '🎓', chip('gpa', st), `<div class="rs-edu"><b>University of British Columbia</b><span>B.Sc. (Undeclared) · Expected: eventually</span>
          <span>GPA <b>${fmt('gpa', st.gpa)}</b> — ${gpaNote}</span></div>`)}
        ${SECTIONS.slice(0, 3).map((s) => section(s.title, s.icon, chip(s.key, st), list(b[s.key], none[s.key]))).join('')}
        ${section('Networking', '🤝', chip('connections', st), `<p class="rs-conn"><b>${fmt('connections', st.connections)}</b> professional connections</p>${b.connections.length ? list(b.connections, '') : ''}`)}
        ${b.skills.length ? section('Skills', '⭐', '', list(b.skills, '')) : ''}
        ${b.interests.length ? section('Interests', '🌸', '', list(b.interests, '')) : ''}
        ${b.other.length ? section('Highlights', '✨', '', list(b.other, '')) : ''}
        <footer class="rs-foot">Sanity: ${Math.round(st.sanity)}% <small>(optional)</small> · References available upon request</footer>
      </article>
      ${empty ? '' : '<button type="button" class="rs-copy">📋 Copy as text</button>'}
    </div>`;

  container.querySelector('.rs-copy')?.addEventListener('click', (ev) => {
    const btn = ev.currentTarget;
    const txt = container.querySelector('.rs-paper').innerText.replace(/\n{3,}/g, '\n\n');
    navigator.clipboard?.writeText(txt).then(() => { btn.textContent = '✓ Copied!'; }, () => { btn.textContent = 'Copy failed 😵'; });
  });
}

export const resumeApp = {
  id: 'resume',
  name: 'Résumé',
  icon: '📄',
  color: 'linear-gradient(135deg, #fff1b8, #ffd98a)',
  order: 20,
  open(container) {
    const draw = () => { const y = container.parentElement?.scrollTop; render(container); if (y != null) container.parentElement.scrollTop = y; };
    draw();
    const offs = [game.on('memory:record', draw), game.on('store:reset', draw)];
    return () => offs.forEach((off) => off());
  },
};

// ---- debug: #resume-demo seeds sample memory (only when memory is empty) ----
if (typeof location !== 'undefined' && location.hash.includes('resume-demo') && !game.memory.all().length) {
  const demo = [
    { kind: 'event', id: 'imagine-day', title: 'Imagine Day', place: 'Main Mall', outcome: 'attended', stats: { sanity: -2 } },
    { kind: 'choice', id: 'imagine-day/robotics/joined', title: 'Imagine Day: Robotics', place: 'Main Mall', outcome: 'joined robotics club', stats: { extracurriculars: 1, sanity: -5 }, resume: 'Vice-Assistant Logistics Coordinator, Undergraduate Robotics Team' },
    { kind: 'choice', id: 'imagine-day/free-pizza/x', title: 'Imagine Day: Free Pizza*', place: 'Main Mall', outcome: 'signed up', stats: { extracurriculars: 1 }, resume: 'Active member of 14 student mailing lists' },
    { kind: 'choice', id: 'imagine-day/resume-clinic/word', title: 'Imagine Day: Résumé Clinic', outcome: 'added a skill', resume: 'Skills: Proficient in Microsoft Word (both versions)' },
    { kind: 'event', id: 'imagine-day/resume-clinic/done', title: 'Imagine Day: Résumé Clinic', outcome: 'résumé improved', stats: { projects: 1 }, resume: 'Personal project: longitudinal sleep study (n=1)' },
    { kind: 'minigame', id: 'robot-fix', title: 'Robot Fix', outcome: 'won', score: 1200, stats: { gpa: 3.1, projects: 1 } },
    { kind: 'event', id: 'coffee-chat', title: 'Coffee chat with a recruiter', place: 'Nest', outcome: 'got a LinkedIn add', stats: { connections: 4 } },
    { kind: 'event', id: 'coop', title: 'Summer co-op', place: 'Downtown', outcome: 'hired', stats: { coop: 1, sanity: -10 }, resume: 'Software Engineering Intern — attended standups with great enthusiasm' },
  ];
  for (const e of demo) game.memory.record(e);
}
