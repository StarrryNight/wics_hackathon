// Events app — lists active campus events; tap one (or a booth) to set the goal waypoint there.
import { game } from '../game/api.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const eventsApp = {
  id: 'events',
  name: 'Events',
  icon: '🎪',
  color: 'linear-gradient(135deg, #ffb3cf, #ff8fb4)',
  order: 10,
  open(container, phone) {
    const svc = game.events;
    const list = svc?.active ? svc.active() : [];
    if (!list.length) { container.innerHTML = '<p class="ph-empty">No events right now 💤</p>'; return; }

    const go = (x, y, name) => {
      game.setWaypoint?.(x, y, name);
      phone.close();
      phone.notify(`Goal: ${name}`, { icon: '💗' });
    };

    const stats = game.memory?.stats?.() || {};
    const year = game.progress?.year?.();
    const head = year ? `Year ${year} · Sanity ${Math.round(stats.sanity ?? 0)}` : 'Happening now ✨';
    // events.active() fields: available / isDone / reasons[] / sanityCost (locked ones are greyed with their requirements)
    container.innerHTML = `<p class="ph-sub">${head}</p>${list.map((ev, i) => `
      <div class="ph-ev" data-i="${i}"${ev.available === false ? ' style="opacity:.6;filter:grayscale(.6)"' : ''}>
        <button type="button" class="ph-ev-main">
          <span class="ph-ev-icon">${esc(ev.icon)}</span>
          <span class="ph-ev-text">
            <b>${esc(ev.title)}</b>
            <small>📍 ${esc(ev.place)}</small>
            ${ev.description ? `<small>${esc(ev.description)}</small>` : ''}
            ${ev.sanityCost != null ? `<small>${ev.isDone ? '✓ Done' : `−${ev.sanityCost} sanity`}</small>` : ''}
            ${ev.available === false && ev.reasons?.length ? `<small>🔒 ${esc(ev.reasons.join(' · '))}</small>` : ''}
            ${ev.total ? `<span class="ph-ev-prog">${ev.done}/${ev.total} booths visited</span>` : ''}
          </span>
          <span class="ph-ev-go">Go ›</span>
        </button>
        ${ev.booths.length ? '<button type="button" class="ph-ev-more">Pick a booth ▾</button>' : ''}
        <div class="ph-booths" hidden>${ev.booths.map((b, k) => `
          <button type="button" class="ph-booth${b.done ? ' done' : ''}" data-k="${k}">
            <span>${esc(b.icon)}</span><span>${esc(b.name)}</span><span>${b.done ? '✓' : '›'}</span>
          </button>`).join('')}</div>
      </div>`).join('')}`;

    container.querySelectorAll('.ph-ev').forEach((card) => {
      const ev = list[+card.dataset.i];
      card.querySelector('.ph-ev-main').addEventListener('click', () => go(ev.x, ev.y, `${ev.icon} ${ev.title}`));
      const more = card.querySelector('.ph-ev-more'), booths = card.querySelector('.ph-booths');
      if (!more) return;
      more.addEventListener('click', () => {
        booths.hidden = !booths.hidden;
        more.textContent = booths.hidden ? 'Pick a booth ▾' : 'Hide booths ▴';
      });
      booths.querySelectorAll('.ph-booth').forEach((b) => b.addEventListener('click', () => {
        const bt = ev.booths[+b.dataset.k];
        go(bt.x, bt.y, `${bt.icon} ${bt.name}`);
      }));
    });
  },
};
