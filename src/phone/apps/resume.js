// Résumé app — turns the hidden memory (game.memory) into a realistic US-Letter résumé page, live-updating.
//
// Mapping memory → sections (an entry goes in the section of its first positive résumé stat delta):
//   stats.coop > 0              → Experience        
//   stats.extracurriculars > 0  → Leadership & Activities
//   stats.projects > 0          → Projects          
//   stats.connections > 0       → Leadership & Activities (networking bullet)
//   otherwise, with a `resume` line → Skills ("Skills: …"), Interests ("Hobbies: …"), or Highlights
//   Education shows the cumulative GPA. Progress vs targets lives in a strip above the page, not on it. Section counts come from game.memory.stats().
// Bullet text = entry.resume, else a generated line from title/outcome/score. Bullets are deduped.
// Debug: #resume-demo seeds sample memory (only if memory is empty), e.g. #resume-demo&phone=resume
import { game } from '../../game/api.js';
import { openPopup, playerInfo, sectionsOf, activityLine, resumeEntries } from './popup.js';
import './resume.css';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const clean = (s) => String(s || '').replace(/^\p{Extended_Pictographic}️?\s*/u, '').trim();

const fileName = () => `${playerInfo().first}_Resume_FINAL_v7(2).docx`;
const PAGE_W = 816, PAGE_H = 1056; // US Letter @ 96dpi
const YEAR_DATES = ['Fall 2023', 'Fall 2024', 'Fall 2025', 'Fall 2026'];
const DATES = { coop: ['Summer 2026', 'Winter 2026', 'Summer 2025'], extracurriculars: ['2025 – Present', '2024 – Present', '2024 – 2025', '2023 – Present'], projects: ['Fall 2025', 'Spring 2025', 'Winter 2025', 'Fall 2024'] };

const yearlyGpas = () => {
  try { const a = game.progress?.yearlyGpas?.() ?? game.store.get('progress', {})?.yearlyGpas; return Array.isArray(a) ? a : []; } catch { return []; }
};

function line(e) {
  const r = activityLine(e);
  if (r) return r.replace(/^(Skills|Hobbies):\s*/i, '');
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
  const seen = new Set(); // per section + year: the same activity in Year 1 and Year 2 appears twice, never twice in one year
  const add = (sec, e, text) => {
    const norm = `${sec}|${e.year || 0}|${text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`;
    if (seen.has(norm)) return;
    seen.add(norm);
    buckets[sec].push({ text, year: e.year });
  };
  for (const e0 of resumeEntries()) {
    const e = e0.year == null && /^imagine-day/.test(String(e0.id)) ? { ...e0, year: 1 } : e0; // Imagine Day is always Year 1
    if (e.id === 'final-exam' || e.id === 'linkedout-scroll') continue; // GPA lives in Education
    const skill = /^skills:/i.test(e.resume || '') ? 'skills' : /^hobbies:/i.test(e.resume || '') ? 'interests' : null;
    if (skill) { add(skill, e, line(e)); continue; }
    const secs = sectionsOf(e);
    for (const sec of secs) add(sec, e, line(e));
    if (!secs.length && (e.stats?.connections || 0) > 0) buckets.connections.push({ text: '', year: e.year });
    else if (!secs.length && e.resume) add('other', e, line(e));
  }
  return buckets;
}

const fmt = (key, v) => (key === 'gpa' ? Number(v).toFixed(2) : String(Math.round(v * 100) / 100));

// "Role, Org — detail" → entry block (org bold + date right, italic role, detail bullet)
function entry(item, dateList, i, loc) {
  const text = item.text;
  const [headRaw, ...rest] = text.split(' — ');
  const detail = rest.join(' — ');
  const ci = headRaw.indexOf(', ');
  const role = ci > 0 ? headRaw.slice(0, ci) : '';
  const org = ci > 0 ? headRaw.slice(ci + 2) : headRaw;
  const date = item.year >= 1 && item.year <= 4 ? YEAR_DATES[item.year - 1] : dateList[i % dateList.length];
  return `<div class="rd-entry"><div class="rd-row"><b>${esc(org)}</b><span>${esc(loc || date)}</span></div>
    ${role ? `<div class="rd-row"><i>${esc(role)}</i><span>${loc ? esc(date) : ''}</span></div>` : ''}
    ${detail ? `<ul><li>${esc(detail)}</li></ul>` : ''}</div>`;
}

function pageHtml() {
  const st = game.memory.stats();
  const b = build();
  const me = playerInfo();
  const empty = !game.memory.all().length;
  const sec = (title, body) => `<section class="rd-sec"><h2>${title}</h2>${body}</section>`;
  const head = `<header class="rd-head"><h1>${esc(me.full)}</h1>
    <p>Vancouver, BC &nbsp;|&nbsp; (604) 555-0123 &nbsp;|&nbsp; ${esc(me.email)} &nbsp;|&nbsp; linkedin.com/in/${esc(me.handle.replace(/\./g, '-'))}-ish</p></header>`;
  if (empty) {
    return `${head}<div class="rd-empty"><p><b>This document is currently blank.</b></p>
      <p>Attend events, join clubs and build things — your experience will appear here as you go.</p></div>`;
  }
  const ys = yearlyGpas();
  const cum = st.gpa > 0 ? st.gpa : ys.length ? ys.reduce((a, v) => a + v, 0) / ys.length : 0;
  const gpa = cum > 0 ? `<ul><li>Cumulative GPA: ${fmt('gpa', cum)} / 4.33${cum >= 3.8 ? ' (Dean’s List)' : ''}</li>${ys.length ? `<li>Yearly GPA: ${ys.map((g, i) => `Year ${i + 1}: ${Number(g).toFixed(2)}`).join(' · ')}</li>` : ''}<li>Relevant coursework: Intro to Everything, Procrastination Theory, Office Hours (audit)</li></ul>`
    : `<ul><li>Cumulative GPA: pending (no grades yet)</li></ul>`;
  const out = [sec('Education', `<div class="rd-entry"><div class="rd-row"><b>The University of British Columbia</b><span>Vancouver, BC</span></div>
    <div class="rd-row"><i>Bachelor of Science, Undeclared</i><span>Sep 2023 – May 2027 (expected)</span></div>${gpa}</div>`)];
  if (b.coop.length) out.push(sec('Experience', b.coop.map((t, i) => entry(t, DATES.coop, i, 'Vancouver, BC')).join('')));
  if (b.projects.length) out.push(sec('Projects', b.projects.map((t, i) => entry(t, DATES.projects, i)).join('')));
  const lead = [...b.extracurriculars.map((t, i) => entry(t, DATES.extracurriculars, i))];
  const bullets = b.other.map((x) => x.text);
  if (st.connections > 0) bullets.push(`Built a professional network of ${Math.round(st.connections)} connections`);
  if (bullets.length) lead.push(`<ul>${bullets.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`);
  if (lead.length) out.push(sec('Leadership &amp; Activities', lead.join('')));
  if (b.skills.length || b.interests.length) {
    const j = (a, re) => a.map((t) => t.text.replace(re, '')).join('; ');
    out.push(sec('Skills', `<ul class="rd-plain">${b.skills.length ? `<li><b>Technical:</b> ${esc(j(b.skills, /^skills:\s*/i))}</li>` : ''}${b.interests.length ? `<li><b>Interests:</b> ${esc(j(b.interests, /^hobbies:\s*/i))}</li>` : ''}</ul>`));
  }
  return head + out.join('');
}

// Wraps a page in a box sized to the scaled page; the page itself is laid out at full Letter size.
function pageBox(scale) {
  const wrap = document.createElement('div');
  wrap.className = 'rd-box';
  wrap.innerHTML = `<div class="rd-page">${pageHtml()}</div>`;
  const page = wrap.firstElementChild;
  wrap.style.width = `${PAGE_W * scale}px`;
  page.style.transform = `scale(${scale})`;
  document.body.appendChild(wrap); // measure natural height
  const h = page.offsetHeight;
  wrap.remove();
  wrap.style.height = `${h * scale}px`;
  return wrap;
}

function renderDoc(container, ui) {
  const st = game.memory.stats();
  const empty = !game.memory.all().length;
  const LBL = { gpa: 'GPA', coop: 'Co-op', extracurriculars: 'Clubs', projects: 'Projects', connections: 'Network' };
  const chips = Object.keys(LBL).map((k) => {
    const t = game.memory.STATS[k].target;
    return `<span class="rs-chip${st[k] >= t ? ' done' : ''}">${LBL[k]} ${fmt(k, st[k])}/${fmt(k, t)}</span>`;
  }).join('');
  const w = Math.max(300, (container.clientWidth || 880) - 40);
  const scale = Math.min(1.5, w / PAGE_W) * ui.zoom;
  const y = container.scrollTop;
  container.innerHTML = `<div class="rs"><div class="rs-goal">${chips}</div><div class="rs-view"></div>
    ${empty ? '' : '<button type="button" class="rs-copy">Copy as text</button>'}</div>`;
  container.querySelector('.rs-view').appendChild(pageBox(scale));
  container.scrollTop = y;
  container.querySelector('.rs-copy')?.addEventListener('click', (ev) => {
    const btn = ev.currentTarget;
    const txt = container.querySelector('.rd-page').innerText.replace(/\n{3,}/g, '\n\n');
    navigator.clipboard?.writeText(txt).then(() => { btn.textContent = '✓ Copied!'; }, () => { btn.textContent = 'Copy failed'; });
  });
}

function openResume() {
  return openPopup({
    id: 'resume', title: `📄 ${fileName()}`, className: 'rs-pop',
    mount(body, popup) {
      const ui = { zoom: 1 };
      popup.tools.innerHTML = '<button type="button" class="rs-zo" title="Zoom out">−</button><span class="rs-zv"></span><button type="button" class="rs-zi" title="Zoom in">+</button>';
      const zv = popup.tools.querySelector('.rs-zv');
      const draw = () => { popup.el.querySelector('.ap-title').textContent = `📄 ${fileName()}`; zv.textContent = `${Math.round(ui.zoom * 100)}%`; renderDoc(body, ui); };
      const zoom = (d) => { ui.zoom = Math.min(1.6, Math.max(0.6, Math.round((ui.zoom + d) * 100) / 100)); draw(); };
      popup.tools.querySelector('.rs-zo').addEventListener('click', () => zoom(-0.2));
      popup.tools.querySelector('.rs-zi').addEventListener('click', () => zoom(0.2));
      draw();
      const offs = [game.on('memory:record', draw), game.on('memory:stat', draw), game.on('store:reset', draw), game.on('year:change', draw), game.on('character:change', draw), game.on('game:graduate', draw)];
      addEventListener('resize', draw);
      return () => { offs.forEach((off) => off()); removeEventListener('resize', draw); };
    },
  });
}

export const resumeApp = {
  id: 'resume',
  name: 'Résumé',
  icon: '📄',
  color: 'linear-gradient(135deg, #fff1b8, #ffd98a)',
  order: 20,
  popup: openResume, // the phone opens this large popup instead of rendering inside the phone screen
  open(container, phone) {
    container.innerHTML = '<p class="ph-empty">Opening your résumé…</p>';
    setTimeout(() => { phone?.close?.(); openResume(); }, 0);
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
