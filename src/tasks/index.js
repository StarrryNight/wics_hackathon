// Tasks panel (HUD button 📋 or key T): per school year, the activities that are offered and what they give, next to the
// target résumé goals with live progress. Reads the masterlist (data) + game.memory.stats() + game.progress.
import { game } from '../game/api.js';
import { EVENTS, LAST_YEAR, costOf, rewardText } from '../events/masterlist.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const GOALS = [['gpa', 'GPA'], ['coop', 'Work experience'], ['extracurriculars', 'Extracurriculars'], ['projects', 'Personal projects'], ['connections', 'Connections']];
let panel = null;

// Per-year goals (data). `done()` is evaluated live; add a year here to give it a goal.
const GOAL_TEAM = 'UBC Thunderbots';
const YEAR_GOALS = {
  1: {
    title: 'Year 1 goal: join UBC Thunderbots + earn 2 extracurriculars',
    steps: [
      { text: 'Sign up with UBC Thunderbots at Imagine Day (Main Mall)', done: () => game.progress?.teamName() === GOAL_TEAM },
      { text: 'Complete the Design Team activity at the Engineering Design Centre', done: () => !!game.progress?.isCompleted('design-team') },
      { text: 'Earn 2 extracurriculars', done: () => game.memory.stats().extracurriculars >= 2 },
    ],
  },
};
let goalNotified = false;
const goalDone = (y) => YEAR_GOALS[y]?.steps.every((s) => s.done());
function checkGoal() {
  const y = game.progress?.year();
  if (!goalNotified && y && goalDone(y)) { goalNotified = true; game.ui?.notify(`Year ${y} goal complete! 🎉`, { icon: '🎉' }); }
}

function render() {
  const st = game.memory.stats(), T = game.memory.STATS, pr = game.progress;
  const year = pr ? pr.year() : 1;
  const goals = GOALS.map(([k, label]) => {
    const ok = st[k] >= T[k].target;
    return `<li class="${ok ? 'tk-ok' : ''}"><span>${ok ? '✓' : '○'}</span> ${label}<b>${st[k]} / ${T[k].target}</b></li>`;
  }).join('');
  const years = [];
  for (let y = 1; y <= LAST_YEAR; y++) {
    const items = EVENTS.filter((e) => costOf(e, y) != null).map((e) => {
      const done = y < year ? true : y === year && pr ? pr.isDone(e.id) || (e.frequency === 'game' && pr.isCompleted(e.id)) : false;
      return `<li class="${done ? 'tk-ok' : ''}"><span>${done ? '✓' : '○'}</span> ${e.icon} ${esc(e.title)}<b>${esc(rewardText(e))} · ${costOf(e, y)} sanity</b></li>`;
    }).join('');
    const g = YEAR_GOALS[y];
    const goal = g ? `<p class="tk-goal">${esc(g.title)}</p><ul>${g.steps.map((x) => { const d = x.done(); return `<li class="${d ? 'tk-ok' : ''}"><span>${d ? '✓' : '○'}</span> ${esc(x.text)}</li>`; }).join('')}</ul>` : '';
    years.push(`<section class="tk-year${y === year ? ' tk-now' : ''}"><h3>Year ${y}${y === year ? ' (now)' : ''}</h3>${goal}<ul>${items}</ul></section>`);
  }
  return `<div class="tk"><section><h3>Target résumé</h3><ul>${goals}</ul></section>${years.join('')}</div>`;
}

function toggle() {
  if (panel) { panel.close(); return; }
  const ui = game.ui;
  if (!ui || game.inputLocked) return;
  panel = ui.openPanel({ id: 'tasks', title: '📋 Tasks', content: render(), side: 'right', width: 420, onClose: () => { panel = null; } });
}

await game.ready;
const ui = await game.need('ui');
ui.addHudButton({ id: 'tasks', icon: '📋', label: 'Tasks (T)', onClick: toggle, order: 40 });
const refresh = () => { checkGoal(); panel?.setContent(render()); };
for (const ev of ['year:change', 'store:reset']) game.on(ev, () => { goalNotified = false; });
for (const ev of ['memory:record', 'memory:stat', 'year:change', 'store:reset', 'store:change']) game.on(ev, refresh);
addEventListener('keydown', (e) => {
  if (e.key !== 't' && e.key !== 'T') return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const ae = document.activeElement;
  if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) return;
  if (panel || !game.inputLocked) toggle();
});

const style = document.createElement('style');
style.textContent = `.tk h3 { margin: 12px 0 4px; font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: var(--c-pink-dark); }
.tk ul { list-style: none; margin: 0; padding: 0; } .tk li { display: flex; gap: 6px; padding: 4px 0; border-top: 2px dashed var(--c-pink-line); font-weight: 700; font-size: 13px; }
.tk li b { margin-left: auto; font-weight: 700; color: var(--c-ink-soft); text-align: right; } .tk li.tk-ok { color: #2f9e6b; }
.tk-goal { margin: 4px 0; font-weight: 800; font-size: 13px; }
.tk-year.tk-now { background: var(--c-pink-pale); border-radius: var(--radius-sm); padding: 0 10px 6px; }`;
document.head.append(style);
