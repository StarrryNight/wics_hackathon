// Ending screen shown on 'game:graduate': ONE ending picked from the final stats (rules in ENDINGS, first match wins).
// Debug: #ending=<id> previews an ending with the current stats.
import './index.css';
import { game } from '../game/api.js';

const frac = (s, k) => Math.min(1, Math.max(0, s[k] / game.memory.STATS[k].target)); // progress toward a résumé target
const score = (s) => ['gpa', 'coop', 'extracurriculars', 'projects', 'connections'].reduce((a, k) => a + frac(s, k), 0) / 5;
export const ENDINGS = [ // order matters: first match wins
  { id: 'overachiever', title: 'The Overachiever', text: 'Every résumé goal met. Sleep was not on the résumé.', when: (s) => score(s) >= 1 && s.sanity < 50 },
  { id: 'linkedin-final-boss', title: 'The LinkedIn Final Boss', text: 'An incredible résumé and a questionable social life.', when: (s) => score(s) >= 0.8 && s.sanity < 50 },
  { id: 'academic-weapon', title: 'The Academic Weapon', text: 'Perfect grades. Extracurriculars? Never heard of her.', when: (s) => s.gpa >= 3.8 && s.extracurriculars < 1 },
  { id: 'chronically-employed', title: 'The Chronically Employed', text: 'So many co-ops. The transcript is... a story.', when: (s) => s.coop >= 2 && s.gpa < 2.8 },
  { id: 'founder', title: 'The Founder', text: 'No offers, many side projects. Time to raise a seed round.', when: (s) => s.coop < 1 && s.projects >= 2 },
  { id: 'enlightened', title: 'The Enlightened One', text: 'An average résumé and excellent sanity. Truly the winner.', when: (s) => s.sanity >= 70 && score(s) >= 0.3 },
  { id: 'npc', title: 'The NPC', text: 'Four years, almost nothing to show. Vibes were immaculate.', when: (s) => score(s) < 0.3 },
];
const FALLBACK = ENDINGS.find((e) => e.id === 'enlightened');
export const pickEnding = (stats) => ENDINGS.find((e) => e.when(stats)) || FALLBACK;

const ROWS = [['gpa', 'GPA'], ['coop', 'Work experience'], ['extracurriculars', 'Extracurriculars'], ['projects', 'Personal projects'], ['connections', 'Connections']];
let overlay = null;
function show(ending) {
  if (overlay) return;
  const st = game.memory.stats(), T = game.memory.STATS;
  const rows = ROWS.map(([k, label]) => `<tr><td>${label}</td><td>${T[k].target}</td><td class="${st[k] >= T[k].target ? 'met' : 'miss'}">${st[k]}</td></tr>`).join('')
    + `<tr><td>Sanity</td><td>-</td><td>${Math.round(st.sanity)}</td></tr>`;
  overlay = document.createElement('div');
  overlay.className = 'end-overlay';
  overlay.innerHTML = `<div class="end-card"><small>YOUR ENDING</small><h1>${ending.title}</h1><p>${ending.text}</p>
    <table><tr><th></th><th>TARGET</th><th>YOU</th></tr>${rows}</table>
    <div class="end-btns"><button class="end-btn primary" data-a="resume" type="button">View final résumé</button><button class="end-btn" data-a="again" type="button">Play again</button></div></div>`;
  document.body.append(overlay);
  game.lockInput('ending');
  overlay.addEventListener('keydown', (e) => e.stopPropagation(), true);
  overlay.querySelector('[data-a=resume]').onclick = () => game.phone?.open('resume');
  overlay.querySelector('[data-a=again]').onclick = () => { game.store.reset(); location.href = location.pathname + location.search; location.reload(); };
}

await game.ready;
game.on('game:graduate', ({ stats } = {}) => show(pickEnding(stats || game.memory.stats())));
const dbg = /(^#|&)ending=([\w-]+)/.exec(location.hash);
if (dbg) show(ENDINGS.find((e) => e.id === dbg[2]) || pickEnding(game.memory.stats()));
