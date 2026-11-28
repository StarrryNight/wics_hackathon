// Club — Fishing for Opportunities: timing-based hook casts.
export default {
  id: 'club-fishing',
  title: 'Fishing for Opportunities',
  icon: '🎣',
  description: 'Cast the hook through club offers and avoid the poop.',
  duration: 25,
  howTo: ['The hook swings automatically', 'Press Space or click to cast', 'Catch 6 offers before 3 poop hits'],
  winText: 'Offer landed: membership secured.',
  loseText: 'You caught a suspicious curriculum.',
  rewards: (r) => r.won ? { extracurriculars: 2, connections: 1, sanity: 2 } : { extracurriculars: 1, sanity: -5 },
  mount(container, api) {
    const { ctx, width: W, height: H } = api;
    let hookX = 400, hookY = 100, cast = false, vy = 0, catches = 0, misses = 0, finished = false;
    let items = [];
    const spawn = () => {
      const y = 210 + Math.random() * 220;
      items.push({ x: -30, y, kind: Math.random() < 0.72 ? 'offer' : 'poop', vx: 75 + Math.random() * 90, wobble: Math.random() * 6 });
    };
    for (let i = 0; i < 5; i++) items.push({ x: i * 180 + 100, y: 210 + Math.random() * 220, kind: i === 2 ? 'poop' : 'offer', vx: 70 + i * 10, wobble: i });

    const castHook = () => {
      if (cast || finished) return;
      cast = true; hookY = 100; vy = 420; api.sfx('jump');
    };
    api.onPointer((type) => { if (type === 'down') castHook(); });
    api.onKey((e) => { if (e.key === ' ' || e.key === 'Enter') castHook(); });
    api.onTimeUp(() => api.finish({ won: catches >= 6, score: catches }));

    let spawnT = 0;
    api.loop((dt) => {
      if (!cast) hookX = W / 2 + Math.sin(api.elapsed * 2.2) * 300;
      else { hookY -= vy * dt; vy -= 220 * dt; if (hookY > 430) { cast = false; hookY = 100; } }
      spawnT -= dt;
      if (spawnT <= 0 && items.length < 8) { spawn(); spawnT = 1.4; }

      ctx.fillStyle = '#b9e8f5'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#7fcae2'; ctx.fillRect(0, 160, W, 340);
      ctx.fillStyle = '#69bdd7'; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc(i * 75 + (api.elapsed * 20 % 75), 178, 7, 0, Math.PI * 2); ctx.fill(); }

      ctx.strokeStyle = '#7b5a6e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(hookX, 0); ctx.lineTo(hookX, hookY); ctx.stroke();
      ctx.fillStyle = '#e0588a'; ctx.beginPath(); ctx.arc(hookX, hookY, 8, 0, Math.PI * 2); ctx.fill();

      items = items.filter((item) => {
        item.x += item.vx * dt;
        if (item.x > W + 50) item.x = -50;
        const y = item.y + Math.sin(api.elapsed * 2 + item.wobble) * 8;
        ctx.font = '38px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(item.kind === 'offer' ? '📨' : '💩', item.x, y);
        if (cast && Math.hypot(hookX - item.x, hookY - y) < 34) {
          if (item.kind === 'offer') { catches++; api.setScore(catches); api.sfx('good'); api.flash('#b8ebcf'); }
          else { misses++; api.sfx('bad'); api.shake(8); }
          if (misses >= 3) { finished = true; api.finish({ won: false, score: catches }); }
          if (catches >= 6) { finished = true; api.finish({ won: true, score: catches }); }
          return false;
        }
        return true;
      });
      ctx.fillStyle = '#7b5a6e'; ctx.textAlign = 'center'; ctx.font = "800 18px 'Nunito', system-ui";
      ctx.fillText(cast ? 'Reeling…' : 'Hook ready — click or press Space', W / 2, 44);
      api.setStatus(`Offers ${catches}/6 · Avoided mess ${3 - misses}/3`);
    });
  },
};
