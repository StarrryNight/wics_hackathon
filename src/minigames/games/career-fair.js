// Career Fair — Recruiter Rush: a Crossy Road-inspired lane dodger.
export default {
  id: 'career-fair',
  title: 'Career Fair — Recruiter Rush',
  icon: '👔',
  description: 'Cross applicant traffic and reach a recruiter booth.',
  duration: 32,
  howTo: ['Move with WASD or arrow keys', 'Avoid crowds in the horizontal lanes', 'Reach the recruiter booths at the top'],
  winText: 'Recruiter acquired. Networking complete!',
  loseText: 'Lost in the résumé sea.',
  rewards: (r) => r.won ? { connections: 2, sanity: -3 } : { connections: 1, sanity: -7, anxiety: 4 },
  mount(container, api) {
    const { ctx, width: W, height: H } = api;
    const player = { x: W / 2, y: H - 42, r: 16 };
    const boothX = [145, 400, 655];
    const lanes = [95, 170, 245, 320, 395].map((y, i) => ({ y, dir: i % 2 ? -1 : 1, speed: 80 + i * 12, people: [] }));
    lanes.forEach((lane, li) => {
      for (let i = 0; i < 5; i++) lane.people.push({ x: i * 180 + li * 35, r: 24 });
    });
    let lives = 3, invincible = 0, finished = false, progress = 0;

    const move = (dx, dy) => {
      if (finished) return;
      player.x = Math.max(22, Math.min(W - 22, player.x + dx));
      player.y = Math.max(62, Math.min(H - 22, player.y + dy));
    };
    api.onKey((e) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') move(-26, 0);
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') move(26, 0);
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') move(0, -28);
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') move(0, 28);
    });
    api.onPointer((type, x) => { if (type === 'down') move(x < player.x ? -34 : 34, 0); });
    api.onTimeUp(() => api.finish({ won: false, score: Math.round(progress) }));

    api.loop((dt) => {
      ctx.fillStyle = '#eaf8d8'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 55, W, 8);
      boothX.forEach((x) => { ctx.fillStyle = '#ffb3cc'; ctx.fillRect(x - 55, 48, 110, 45); ctx.fillStyle = '#7b5a6e'; ctx.font = "800 14px 'Nunito', system-ui"; ctx.textAlign = 'center'; ctx.fillText('RECRUITER', x, 75); });

      lanes.forEach((lane, li) => {
        ctx.fillStyle = li % 2 ? '#d7edf7' : '#cfe6f2'; ctx.fillRect(0, lane.y - 32, W, 64);
        lane.people.forEach((p) => {
          p.x += lane.dir * lane.speed * dt;
          if (p.x > W + 50) p.x = -50;
          if (p.x < -50) p.x = W + 50;
          ctx.fillStyle = li % 2 ? '#7b5a6e' : '#5f83a5'; ctx.beginPath(); ctx.arc(p.x, lane.y, p.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x - 7, lane.y - 8, 4, 0, Math.PI * 2); ctx.arc(p.x + 7, lane.y - 8, 4, 0, Math.PI * 2); ctx.fill();
        });
      });

      invincible = Math.max(0, invincible - dt);
      if (invincible === 0) {
        for (const lane of lanes) for (const p of lane.people) {
          if (Math.hypot(player.x - p.x, player.y - lane.y) < player.r + p.r - 8) {
            lives--; invincible = 1.4; api.sfx('bad'); api.shake(8);
            player.x = W / 2; player.y = H - 42;
            if (lives <= 0) { finished = true; api.finish({ won: false, score: progress }); }
            break;
          }
        }
      }
      progress = Math.max(progress, Math.round((1 - Math.max(0, player.y - 55) / (H - 55)) * 100));
      api.setScore(progress);
      if (player.y < 88) {
        finished = true; api.sfx('win'); api.finish({ won: true, score: 100 });
      }

      ctx.globalAlpha = invincible > 0 ? 0.45 + 0.35 * Math.sin(api.elapsed * 16) : 1;
      ctx.fillStyle = '#ff6f9c'; ctx.beginPath(); ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('👤', player.x, player.y + 7); ctx.globalAlpha = 1;
      api.setStatus(`Lives ${'♥'.repeat(lives)}`);
    });
  },
};
