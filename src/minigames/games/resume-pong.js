// Co-op — Résumé Pong: aim résumés toward application bins.
export default {
  id: 'resume-pong',
  title: 'Co-op — Résumé Pong',
  icon: '📄',
  description: 'Aim and throw résumés into company application bins.',
  duration: 28,
  howTo: ['Move the aim with pointer or Left/Right', 'Click, tap, or press Space to throw', 'Make 5 shots before your 12 résumés run out'],
  winText: 'Application received. Co-op hopes rising.',
  loseText: 'Three more rounds of résumé optimization.',
  rewards: (r) => r.won ? { coop: 1, interviewBonus: 8, connections: 1 } : { coop: 0.25, interviewBonus: 2, anxiety: 5 },
  mount(container, api) {
    const { ctx, width: W, height: H } = api;
    const bins = [140, 280, 520, 660].map((x, i) => ({ x, w: 100, y: 85, i }));
    let aim = W / 2, shots = 0, made = 0, ball = null, finished = false;

    const throwResume = () => {
      if (ball || finished || shots >= 12) return;
      shots++; ball = { x: W / 2, y: 430, tx: aim, ty: 110, t: 0, dur: 1.15 };
      api.sfx('pop');
    };
    api.onPointer((type, x) => {
      if (type === 'move') aim = Math.max(100, Math.min(W - 100, x));
      if (type === 'down') throwResume();
    });
    api.onKey((e) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') aim -= 24;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') aim += 24;
      if (e.key === ' ' || e.key === 'Enter') throwResume();
    });
    api.onTimeUp(() => api.finish({ won: made >= 5, score: made }));

    api.loop((dt) => {
      ctx.fillStyle = '#fff7e8'; ctx.fillRect(0, 0, W, H);
      bins.forEach((b, i) => {
        ctx.fillStyle = ['#ffadca', '#7ed9b0', '#9dbef0', '#ffc66e'][i];
        ctx.beginPath(); ctx.moveTo(b.x - b.w / 2, b.y + 10); ctx.lineTo(b.x - b.w / 2 + 18, b.y + 70); ctx.lineTo(b.x + b.w / 2 - 18, b.y + 70); ctx.lineTo(b.x + b.w / 2, b.y + 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#7b5a6e'; ctx.textAlign = 'center'; ctx.font = "800 14px 'Nunito', system-ui"; ctx.fillText(['APPLY','JOBS','LAB','STARTUP'][i], b.x, b.y + 48);
      });

      ctx.strokeStyle = 'rgba(123,90,110,.35)'; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(W / 2, 430); ctx.quadraticCurveTo((W / 2 + aim) / 2, 260, aim, 120); ctx.stroke(); ctx.setLineDash([]);

      if (ball) {
        ball.t += dt;
        const p = Math.min(1, ball.t / ball.dur);
        ball.x = W / 2 + (ball.tx - W / 2) * p;
        ball.y = 430 + (ball.ty - 430) * p - Math.sin(p * Math.PI) * 130;
        ctx.save(); ctx.translate(ball.x, ball.y); ctx.rotate(p * 4); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#e0588a'; ctx.lineWidth = 3; ctx.fillRect(-24, -16, 48, 32); ctx.strokeRect(-24, -16, 48, 32); ctx.fillStyle = '#7b5a6e'; ctx.fillRect(-13, -7, 26, 3); ctx.fillRect(-13, 1, 18, 3); ctx.restore();
        if (p >= 1) {
          const bin = bins.find((b) => Math.abs(ball.tx - b.x) < b.w / 2);
          if (bin) { made++; api.sfx('good'); api.flash('#b8ebcf'); }
          else { api.sfx('bad'); api.shake(5); }
          api.setScore(made); ball = null;
          if (made >= 5) { finished = true; api.finish({ won: true, score: made }); }
          else if (shots >= 12) { finished = true; api.finish({ won: false, score: made }); }
        }
      }
      ctx.fillStyle = '#7b5a6e'; ctx.textAlign = 'center'; ctx.font = "800 18px 'Nunito', system-ui"; ctx.fillText('Aim. Toss. Manifest.', W / 2, 470);
      api.setStatus(`Shots ${shots}/12 · Made ${made}/5`);
    });
  },
};
