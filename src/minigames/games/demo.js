// PLACEHOLDER minigame — exists only so the framework can be tested (#minigame=demo).
// Replace/remove once real games are registered. Click/tap the pink bubbles (or press Space
// to pop the oldest one). Pop 8 in 10 seconds to win.
const GOAL = 8;

export default {
  id: 'demo',
  title: 'Bubble Pop (demo)',
  description: 'Placeholder game for testing the minigame framework.',
  icon: '🫧',
  duration: 10,
  howTo: ['Click or tap the pink bubbles', 'Or press Space to pop the oldest one', `Pop ${GOAL} before time runs out`],
  rewards: (r) => (r.won ? { sanity: 1 } : {}),
  mount(container, api) {
    const { ctx, width: W, height: H } = api;
    let bubbles = [], spawn = 0, popped = 0;
    const add = () => bubbles.push({ x: 60 + Math.random() * (W - 120), y: 60 + Math.random() * (H - 120), r: 34, t: 0 });
    const pop = (b) => {
      bubbles = bubbles.filter((o) => o !== b);
      api.setScore(++popped); api.sfx('pop');
      if (popped >= GOAL) api.finish({ won: true, score: popped });
    };
    add(); add();
    api.onPointer((type, x, y) => {
      if (type !== 'down') return;
      const b = bubbles.find((o) => Math.hypot(o.x - x, o.y - y) < o.r + 6);
      if (b) pop(b); else api.sfx('bad');
    });
    api.onKey((e) => { if (e.key === ' ' && bubbles[0]) pop(bubbles[0]); });
    api.onTimeUp(() => api.finish({ won: popped >= GOAL, score: popped }));
    api.loop((dt) => {
      spawn -= dt;
      if (spawn <= 0 && bubbles.length < 4) { add(); spawn = 0.6; }
      ctx.fillStyle = '#e9f8ff'; ctx.fillRect(0, 0, W, H);
      for (const b of bubbles) {
        b.t += dt;
        const r = b.r * Math.min(1, 0.4 + b.t * 3);
        ctx.fillStyle = '#ffb3cc'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath(); ctx.arc(b.x - r * 0.35, b.y - r * 0.35, r * 0.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.font = "800 22px 'Nunito', system-ui, sans-serif"; ctx.textAlign = 'center';
      ctx.fillStyle = '#7b5a6e'; ctx.fillText(`${popped} / ${GOAL}`, W / 2, 34);
    });
    return () => { bubbles = []; };
  },
};
