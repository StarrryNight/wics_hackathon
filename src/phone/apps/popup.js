// Shared large centred popup for phone apps (Résumé, LinkedOut). Dimmed backdrop, close button, Esc / backdrop click closes,
// game input locked while open and keys never reach the world.
//   openPopup({ id, title, className, toolbar?, mount(body, popup) -> cleanup }) -> { close(), el, body, bar }
import { game } from '../../game/api.js';
import './popup.css';

const open = new Map();
export function openPopup({ id, title, className = '', mount }) {
  open.get(id)?.close();
  const el = document.createElement('div');
  el.className = `ap-pop ${className}`;
  el.innerHTML = `<div class="ap-panel" role="dialog" aria-label="${title}">
    <div class="ap-bar"><span class="ap-title"></span><span class="ap-tools"></span><button type="button" class="ap-x" title="Close (Esc)" aria-label="Close">✕</button></div>
    <div class="ap-body"></div></div>`;
  el.querySelector('.ap-title').textContent = title;
  const body = el.querySelector('.ap-body'), bar = el.querySelector('.ap-bar'), tools = el.querySelector('.ap-tools');
  let cleanup = null, closed = false;
  const popup = { el, body, bar, tools, close };
  function close() {
    if (closed) return;
    closed = true;
    removeEventListener('keydown', onKey, true);
    removeEventListener('keyup', onKey, true);
    try { cleanup?.(); } catch (err) { console.error('[popup] cleanup failed', err); }
    el.remove();
    open.delete(id);
    game.unlockInput(`${id}-popup`);
  }
  function onKey(ev) {
    const typing = /^(INPUT|TEXTAREA)$/.test(ev.target?.tagName || '');
    if (ev.type === 'keydown' && ev.key === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); close(); return; }
    if (!typing) ev.stopImmediatePropagation(); // keep WASD / arrows / space away from the world
    else ev.stopPropagation();
  }
  el.addEventListener('mousedown', (ev) => { if (ev.target === el) close(); });
  el.querySelector('.ap-x').addEventListener('click', close);
  addEventListener('keydown', onKey, true);
  addEventListener('keyup', onKey, true);
  game.lockInput(`${id}-popup`);
  document.body.appendChild(el);
  open.set(id, popup);
  try { cleanup = mount(body, popup); } catch (err) { console.error(`[popup] ${id} failed`, err); body.textContent = 'This app crashed 😵'; }
  return popup;
}

// ---- shared by Résumé + LinkedOut ----------------------------------------------------------------------------
// Who is the player? Reads the chosen character (store 'character' / game.characters()); "Student" when none picked.
const SURNAMES = { maya: 'Chen', jamie: 'Okafor', jules: 'Moreau', owen: 'Reyes', nina: 'Ivanova' }; // fake, display only
export function playerInfo() {
  let id = null;
  try { id = game.store.get('character', null); } catch { /* ignore */ }
  const c = id ? (game.characters?.() || []).find((x) => x.id === id) : null;
  if (!c) return { id: null, first: 'Student', full: 'Student', handle: 'student', email: 'student@example.com', archetype: '', palette: null };
  const first = c.name || id, last = SURNAMES[id] || '';
  const handle = `${first}.${last}`.replace(/\.$/, '').toLowerCase().replace(/[^a-z.]/g, '');
  return { id, first, full: `${first} ${last}`.trim(), handle, email: `${handle}@example.com`, archetype: c.archetype || '', palette: c.palette || null };
}

// Which résumé / LinkedOut sections a memory entry belongs to (array of 'coop' | 'projects' | 'extracurriculars').
// Event ids decide the main section; any other positive stat delta adds its section (design team -> Leadership AND Projects).
// Imagine Day booth chatter (connections / sanity only) is not résumé material; only club / team sign-ups and rewarded booths are.
const BASE = [[/^(co-?op|career-fair)$/, 'coop'], [/^(personal-project|hackathon)$/, 'projects'], [/^(club|design-team)$/, 'extracurriculars']];
const SEC_STATS = ['coop', 'projects', 'extracurriculars'];
export function sectionsOf(e) {
  const id = String(e.id || '');
  if (id === 'final-exam' || id === 'linkedout-scroll') return [];
  const out = new Set();
  const base = BASE.find(([re]) => re.test(id))?.[1];
  if (base) out.add(base);
  for (const k of SEC_STATS) if ((e.stats?.[k] || 0) > 0) out.add(k);
  if (!out.size && /^imagine-day\//.test(id) && (/\/yes$/.test(id) || (e.resume && !/^(skills|hobbies):/i.test(e.resume)))) out.add('extracurriculars');
  return [...out];
}

// One-line write-up for an entry: entry.resume, with the chosen club / Imagine Day sign-up named explicitly.
export function activityLine(e) {
  const stripped = (s) => String(s || '').replace(/^\p{Extended_Pictographic}️?\s*/u, '').trim();
  if (e.club && (e.stats?.extracurriculars || 0) > 0) return `Member, ${e.club} — organised events for 40+ attendees`;
  if (/^imagine-day\/[^/]+\/yes$/.test(String(e.id || '')) && !e.resume) return `Member, ${stripped(e.title).replace(/^Imagine Day:\s*/, '')} — signed up at Imagine Day`;
  return e.resume || '';
}

// Memory entries minus failed attempts that were later redone successfully in the same year (retry the Personal Project,
// the failed first try would otherwise sit above the shipped one).
export function resumeEntries() {
  const all = game.memory.all();
  const won = (e) => SEC_STATS.some((k) => (e.stats?.[k] || 0) > 0);
  const ok = new Set(all.filter((e) => BASE.some(([re]) => re.test(String(e.id))) && won(e)).map((e) => `${e.id}|${e.year}`));
  return all.filter((e) => !(BASE.some(([re]) => re.test(String(e.id))) && !won(e) && ok.has(`${e.id}|${e.year}`)));
}
