// DEMO MODE (docs/DEMO.md). The flag lives in src/game/api.js (game.demo, '#demo' hash, game.setDemo, 'demo:change');
// other features read it where they speed things up. This file only owns the HUD bar and the demo hotkeys:
//   Ctrl+Shift+D toggle   G jump to the current goal/waypoint   N next year (Year 4 -> graduation)
import './index.css';
import { game } from '../game/api.js';

await game.ready;

const bar = document.createElement('div');
bar.id = 'demo-bar';
bar.innerHTML = '<b>DEMO MODE</b><span><kbd>G</kbd> jump to goal</span><span><kbd>N</kbd> next year</span><span><kbd>Ctrl+Shift+D</kbd> off</span>';
document.body.append(bar);
const sync = () => { bar.hidden = !game.demo; };
sync();
game.on('demo:change', sync);

let goal = null;
game.on('waypoint:set', (w) => { goal = w; });
game.on('waypoint:reached', () => { goal = null; });

function jumpToGoal() {
  if (!goal) { game.toast('No goal set: press / and search for one'); return; }
  const { world, player, cam } = game;
  let spot = null;
  // nearest walkable ground outside any building: rings of growing radius around the goal
  for (let r = 0; r <= 80 && !spot; r += 2) {
    const n = r ? Math.max(8, Math.round(r * 1.5)) : 1;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, x = goal.x + Math.cos(a) * r, y = goal.y + Math.sin(a) * r;
      if (world.onLand(x, y) && world.buildingAt(x, y) < 0) { spot = { x, y }; break; }
    }
  }
  if (!spot) { game.toast("Couldn't find ground near the goal"); return; }
  player.x = cam.x = spot.x; player.y = cam.y = spot.y;
  game.toast(`Jumped to ${goal.name || 'the goal'}`);
}

async function nextYear() {
  const p = await game.need('progress');
  if (p.graduated()) { game.toast('Already graduated'); return; }
  const year = p.year();
  const r = p.finishYear(Math.min(4, Math.round((3.2 + year * 0.2) * 100) / 100)); // sanity reset / graduation handled there
  game.toast(r.graduated ? 'Graduated!' : `Year ${r.year}`);
}

addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.shiftKey && e.code === 'KeyD') { e.preventDefault(); game.setDemo(); game.toast(game.demo ? 'Demo mode on' : 'Demo mode off'); return; }
  if (!game.demo || e.ctrlKey || e.metaKey || e.altKey) return;
  const ae = document.activeElement;
  if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) return;
  if (game.inputLocked) return;
  if (e.code === 'KeyG') jumpToGoal();
  else if (e.code === 'KeyN') nextYear();
});
