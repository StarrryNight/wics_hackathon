// Personal Project — Vibe Coding: Snake with a Claude icon collecting bugs.
export default {
  id: 'vibe-coding',
  title: 'Vibe Coding',
  icon: '🐍',
  description: 'Grow the Claude snake by collecting bugs, without hitting walls or yourself.',
  duration: 35,
  howTo: ['Move with WASD or arrow keys', 'Collect 🐛 bugs', 'Avoid walls and the growing Claude tail'],
  winText: 'The project technically builds now.',
  loseText: 'Runtime error: vibes not found.',
  rewards: (r) => r.won ? { projects: 1, sanity: 3 } : { projects: 0.25, anxiety: 7, sanity: -4 },
  mount(container, api) {
    const { ctx, width: W, height: H } = api;
    const size = 25, cols = 28, rows = 16, ox = 50, oy = 80;
    let snake = [{ x: 14, y: 8 }, { x: 13, y: 8 }, { x: 12, y: 8 }];
    let dir = { x: 1, y: 0 }, nextDir = { x: 1, y: 0 }, bug = { x: 20, y: 8 }, bugs = 0, moveT = 0, finished = false;

    const placeBug = () => {
      do bug = { x: Math.floor(Math.random() * cols), y: Math.floor(Math.random() * rows) }; while (snake.some((p) => p.x === bug.x && p.y === bug.y));
    };
    api.onKey((e) => {
      const k = e.key.toLowerCase();
      if ((k === 'arrowup' || k === 'w') && dir.y !== 1) nextDir = { x: 0, y: -1 };
      if ((k === 'arrowdown' || k === 's') && dir.y !== -1) nextDir = { x: 0, y: 1 };
      if ((k === 'arrowleft' || k === 'a') && dir.x !== 1) nextDir = { x: -1, y: 0 };
      if ((k === 'arrowright' || k === 'd') && dir.x !== -1) nextDir = { x: 1, y: 0 };
    });
    api.onPointer((type, x, y) => {
      if (type !== 'down') return;
      const h = snake[0]; const sx = ox + h.x * size, sy = oy + h.y * size;
      if (Math.abs(x - sx) > Math.abs(y - sy)) nextDir = { x: x > sx ? 1 : -1, y: 0 }; else nextDir = { x: 0, y: y > sy ? 1 : -1 };
    });
    api.onTimeUp(() => api.finish({ won: bugs >= 8, score: bugs }));

    api.loop((dt) => {
      ctx.fillStyle = '#f4efff'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff'; ctx.fillRect(ox - 8, oy - 8, cols * size + 16, rows * size + 16);
      ctx.strokeStyle = '#d6c6ec'; ctx.lineWidth = 5; ctx.strokeRect(ox - 8, oy - 8, cols * size + 16, rows * size + 16);

      moveT += dt;
      if (moveT >= 0.15) {
        moveT = 0; dir = nextDir;
        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        if (head.x < 0 || head.x >= cols || head.y < 0 || head.y >= rows || snake.some((p) => p.x === head.x && p.y === head.y)) {
          finished = true; api.sfx('bad'); api.finish({ won: false, score: bugs });
        } else {
          snake.unshift(head);
          if (head.x === bug.x && head.y === bug.y) { bugs++; api.setScore(bugs); api.sfx('good'); api.flash('#b8ebcf'); placeBug(); if (bugs >= 12) { finished = true; api.finish({ won: true, score: bugs }); } }
          else snake.pop();
        }
      }

      ctx.fillStyle = '#d0c2ff'; snake.forEach((p, i) => { ctx.fillRect(ox + p.x * size + 2, oy + p.y * size + 2, size - 4, size - 4); if (i === 0) { ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('C', ox + p.x * size + size / 2, oy + p.y * size + 18); } });
      ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🐛', ox + bug.x * size + size / 2, oy + bug.y * size + 20);
      ctx.fillStyle = '#7b5a6e'; ctx.font = "800 18px 'Nunito', system-ui"; ctx.fillText(`Claude icon · bugs fixed ${bugs}/12`, W / 2, 42);
    });
  },
};
