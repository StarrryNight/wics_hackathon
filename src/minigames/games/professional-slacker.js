// Design Team — Professional Slacker: game while the lead is away, work while watched.
export default {
  id: 'professional-slacker',
  title: 'Professional Slacker',
  icon: '🖥️',
  description: 'Work when the lead watches; play games while their eyes are away.',
  duration: 24,
  howTo: ['Hold W or press Work while the lead is watching', 'Hold G or press Game while the lead looks away', 'Avoid getting caught 3 times'],
  winText: 'Work-life balance, technically achieved.',
  loseText: 'The lead noticed the Victory Royale.',
  rewards: (r) => r.won ? { projects: 1, sanity: 5, extracurriculars: 1 } : { sanity: -8, anxiety: 8 },
  mount(container, api) {
    const { ctx, width: W, height: H } = api;
    let watching = true, switchT = 2.4, gameTime = 0, caught = 0, finished = false, pointerMode = null;

    api.onPointer((type, x, y) => {
      if (type === 'down' && y > 340) pointerMode = x < W / 2 ? 'work' : 'game';
      if (type === 'up' || type === 'pointercancel') pointerMode = null;
    });

    api.onTimeUp(() => api.finish({ won: gameTime >= 10 && caught < 3, score: Math.round(gameTime) }));
    api.loop((dt) => {
      switchT -= dt;
      if (switchT <= 0) { watching = !watching; switchT = 1.8 + Math.random() * 2.2; }
      const working = api.keys.has('w') || api.keys.has(' ') || pointerMode === 'work';
      const gaming = api.keys.has('g') || pointerMode === 'game';

      if (!watching && gaming) gameTime += dt;
      if (watching && gaming) { caught += dt * 0.9; api.shake(3); }
      if (watching && !working) caught += dt * 0.12;

      ctx.fillStyle = '#eef0fa'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff'; ctx.fillRect(55, 55, W - 110, 260);
      ctx.strokeStyle = '#d6d0eb'; ctx.lineWidth = 4; ctx.strokeRect(55, 55, W - 110, 260);
      ctx.fillStyle = '#7b5a6e'; ctx.font = "800 19px 'Nunito', system-ui"; ctx.textAlign = 'center';
      ctx.fillText(watching ? 'TEAM LEAD: WATCHING 👀' : 'TEAM LEAD: LOOKING AWAY', W / 2, 82);

      ctx.fillStyle = watching ? '#ffb3cc' : '#b9d7ff'; ctx.beginPath(); ctx.arc(W / 2, 150, 48, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '58px sans-serif'; ctx.fillText(watching ? '🧑‍💼' : '🧑‍💻', W / 2, 169);

      if (!watching && gaming) { ctx.fillStyle = '#1c1c35'; ctx.fillRect(105, 220, 590, 70); ctx.fillStyle = '#7ed9b0'; ctx.font = "800 22px 'Nunito', system-ui"; ctx.fillText('ELITE VICTORY // playing', W / 2, 263); }
      else { ctx.fillStyle = '#f8f4ff'; ctx.fillRect(105, 220, 590, 70); ctx.fillStyle = '#7b5a6e'; ctx.font = "800 22px 'Nunito', system-ui"; ctx.fillText(watching ? 'pretending to compile…' : 'idle productivity', W / 2, 263); }

      const button = (x, label, active, color) => { ctx.fillStyle = active ? color : '#fff'; ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 130, 350, 260, 82, 18) : ctx.rect(x - 130, 350, 260, 82); ctx.fill(); ctx.stroke(); ctx.fillStyle = active ? '#fff' : '#7b5a6e'; ctx.font = "800 20px 'Nunito', system-ui"; ctx.fillText(label, x, 398); };
      button(260, 'W / WORK', watching && working, '#7ed9b0');
      button(540, 'G / GAME', !watching && gaming, '#8e82d8');
      api.setStatus(`Gaming ${Math.round(gameTime)}s · Caught ${caught.toFixed(1)}/3`);
      api.setScore(Math.round(gameTime));
      if (caught >= 3) { finished = true; api.finish({ won: false, score: Math.round(gameTime) }); }
    });
  },
};
