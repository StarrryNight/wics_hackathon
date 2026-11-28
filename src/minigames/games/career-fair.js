// Career Fair — Recruiter Rush: a polished Crossy Road-inspired career fair.
import { game } from '../../game/api.js';
import { CHARACTERS } from '../../art/characters.js';
import { drawPlayer } from '../../art/sprites.js';

const C = {
  ink: '#4e3d55', line: '#6f5b72', cream: '#fff6df', lawn: '#9bd783', lawnDark: '#77b96a',
  asphalt: '#9ba7b5', asphaltDark: '#7f8a99', booth: '#f3b55f', boothDark: '#b96e43',
  white: '#fffdf5', pink: '#f49ab4', blue: '#86bee0', green: '#72c59a', amber: '#ffd86f',
};

function pxRect(ctx, x, y, w, h, fill, stroke = null) {
  ctx.fillStyle = fill;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 3; ctx.strokeRect(Math.round(x) + 1.5, Math.round(y) + 1.5, Math.round(w) - 3, Math.round(h) - 3); }
}

function drawPixelText(ctx, text, x, y, size = 16, align = 'center') {
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${size}px monospace`;
}

export default {
  id: 'career-fair',
  title: 'Career Fair — Recruiter Rush',
  icon: '👔',
  description: 'Cross the applicant traffic and reach a recruiter booth.',
  duration: 30,
  howTo: ['Move with WASD or arrow keys', 'Tap the on-screen arrows on touch devices', 'Avoid applicants and reach one of the booths'],
  winText: 'Recruiter reached — you made an impression!',
  loseText: 'The crowd got the better of your résumé.',
  rewards: (r) => r.won ? { coop: 1, connections: 2, sanity: -3 } : { connections: 1, sanity: -7, anxiety: 4 },
  mount(container, api) {
    const { ctx, width: W, height: H } = api;
    const player = { x: 400, y: 412, r: 13, stepX: 50, stepY: 50, dir: 'up', moving: false, bump: 0 };
    const boothXs = [150, 400, 650];
    const laneY = [112, 162, 212, 262, 312, 362, 412];
    const lanes = laneY.map((y, i) => ({
      y,
      dir: i % 2 ? -1 : 1,
      speed: 72 + i * 13,
      people: Array.from({ length: 4 }, (_, k) => ({
        x: k * 210 + 50 + i * 37,
        phase: k * 1.7 + i,
        shirt: [C.pink, C.blue, C.green, '#c7a8e8', C.amber][(k + i) % 5],
      })),
    }));
    let lives = 3, invincible = 0, finished = false, progress = 0, hitFlash = 0;
    const look = CHARACTERS.find((c) => c.id === game.player?.character) || CHARACTERS[0];

    const move = (dx, dy, dir) => {
      if (finished) return;
      player.dir = dir;
      player.moving = true;
      player.bump = 0.12;
      player.x = Math.max(50, Math.min(W - 50, player.x + dx));
      player.y = Math.max(112, Math.min(412, player.y + dy));
    };

    api.onKey((e) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') move(-player.stepX, 0, 'left');
      if (k === 'arrowright' || k === 'd') move(player.stepX, 0, 'right');
      if (k === 'arrowup' || k === 'w') move(0, -player.stepY, 'up');
      if (k === 'arrowdown' || k === 's') move(0, player.stepY, 'down');
    });

    api.onPointer((type, x, y) => {
      if (type !== 'down') return;
      // Touch directional pad occupies the lower-left/lower-right canvas corners.
      if (y > 420) {
        if (x < 185) move(-player.stepX, 0, 'left');
        else if (x > 615) move(player.stepX, 0, 'right');
        else if (x < 400) move(0, -player.stepY, 'up');
        else move(0, player.stepY, 'down');
      } else if (x < player.x - 35) move(-player.stepX, 0, 'left');
      else if (x > player.x + 35) move(player.stepX, 0, 'right');
      else if (y < player.y) move(0, -player.stepY, 'up');
      else move(0, player.stepY, 'down');
    });

    api.onTimeUp(() => { if (!finished) api.finish({ won: false, score: progress }); });

    api.loop((dt) => {
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = C.cream;
      ctx.fillRect(0, 0, W, H);

      // Top header and three small booth doors.
      pxRect(ctx, 0, 0, W, 58, '#657b78');
      pxRect(ctx, 0, 58, W, 8, '#4d6865');
      drawPixelText(ctx, 'ALUMNI CENTRE CAREER FAIR', W / 2, 29, 19);
      ctx.fillStyle = C.cream;
      ctx.fillText('ALUMNI CENTRE CAREER FAIR', W / 2, 29);

      boothXs.forEach((x, i) => {
        pxRect(ctx, x - 58, 66, 116, 38, C.booth, C.boothDark);
        pxRect(ctx, x - 46, 74, 92, 22, i === 1 ? '#fff0ad' : C.white, C.ink);
        drawPixelText(ctx, `BOOTH ${i + 1}`, x, 85, 12);
        ctx.fillStyle = C.ink;
        ctx.fillText(`BOOTH ${i + 1}`, x, 85);
        ctx.fillStyle = C.lawnDark;
        ctx.fillRect(x - 70, 104, 140, 8);
      });

      // Safe grass sidewalks and moving applicant lanes.
      pxRect(ctx, 0, 408, W, 92, C.lawn, C.lawnDark);
      pxRect(ctx, 0, 390, W, 18, C.lawnDark);

      lanes.forEach((lane, i) => {
        pxRect(ctx, 0, lane.y - 25, W, 50, i % 2 ? C.asphalt : C.asphaltDark);
        ctx.fillStyle = i % 2 ? '#8d99a7' : '#758394';
        for (let x = -30; x < W + 30; x += 80) ctx.fillRect(x + (lane.dir > 0 ? -api.elapsed * 18 : api.elapsed * 18) % 80, lane.y - 3, 42, 5);

        lane.people.forEach((p) => {
          p.x += lane.dir * lane.speed * dt;
          if (p.x > W + 55) p.x = -55;
          if (p.x < -55) p.x = W + 55;

          const bob = api.reduceMotion ? 0 : Math.round(Math.sin(api.elapsed * 7 + p.phase) * 1.5);
          const x = Math.round(p.x), y = lane.y + bob;
          // Applicant shadow.
          ctx.fillStyle = 'rgba(78,61,85,.22)'; ctx.fillRect(x - 17, y + 17, 34, 5);
          // Legs and briefcase, with crisp 2–4 px blocks.
          pxRect(ctx, x - 13, y + 7, 10, 15, '#4b5b72');
          pxRect(ctx, x + 3, y + 7, 10, 15, '#4b5b72');
          pxRect(ctx, x - 18, y - 13, 36, 23, p.shirt, C.ink);
          pxRect(ctx, x - 7, y - 28, 14, 16, '#efbd96', C.ink);
          pxRect(ctx, x - 9, y - 34, 18, 8, '#6d4a3e');
          pxRect(ctx, x - 4, y - 23, 3, 3, C.ink);
          pxRect(ctx, x + 4, y - 23, 3, 3, C.ink);
          pxRect(ctx, x + 17, y - 5, 18, 13, '#fff0c2', C.ink);
          pxRect(ctx, x + 23, y - 1, 7, 3, C.pink);

          if (invincible === 0 && Math.hypot(player.x - x, player.y - y) < player.r + 25) {
            lives--;
            invincible = 1.45;
            hitFlash = 0.35;
            player.x = 400;
            player.y = 412;
            api.sfx('bad'); api.shake(9);
            if (lives <= 0) { finished = true; api.finish({ won: false, score: progress }); }
          }
        });
      });

      invincible = Math.max(0, invincible - dt);
      hitFlash = Math.max(0, hitFlash - dt);
      player.bump = Math.max(0, player.bump - dt);
      player.moving = player.bump > 0;

      progress = Math.max(progress, Math.round((412 - player.y) / 300 * 100));
      progress = Math.min(100, progress);
      api.setScore(progress);

      if (player.y <= 112) {
        const reachedBooth = boothXs.some((x) => Math.abs(player.x - x) <= 58);
        if (reachedBooth) {
          if (!finished) {
            finished = true;
            api.sfx('win'); api.flash(C.green);
            api.finish({ won: true, score: 100 });
          }
        } else {
          player.y = 112;
        }
      }

      // Selected-character pixel sprite.
      ctx.globalAlpha = invincible > 0 && Math.floor(api.elapsed * 12) % 2 ? 0.38 : 1;
      const pose = { dir: player.dir, anim: player.moving ? 'walk' : 'idle', frame: player.moving ? Math.floor(api.elapsed * 10) % 4 : Math.floor(api.elapsed * 1.5) % 2, blink: false };
      drawPlayer(ctx, player.x, player.y + 15, 1.15, pose, look);
      ctx.globalAlpha = 1;

      if (hitFlash > 0) { ctx.fillStyle = `rgba(255,111,156,${Math.min(0.28, hitFlash)})`; ctx.fillRect(0, 58, W, H - 58); }

      // Touch controls appear only as a subtle four-button pad.
      ctx.save(); ctx.globalAlpha = 0.68;
      const buttons = [
        [400, 432, '↑', 'up'], [400, 470, '↓', 'down'], [348, 452, '←', 'left'], [452, 452, '→', 'right'],
      ];
      buttons.forEach(([x, y, label]) => {
        pxRect(ctx, x - 17, y - 17, 34, 34, C.white, C.ink);
        drawPixelText(ctx, label, x, y + 1, 18); ctx.fillStyle = C.ink; ctx.fillText(label, x, y + 1);
      });
      ctx.restore();

      api.setStatus(`Lives ${'♥'.repeat(lives)}${lives < 3 ? '♡'.repeat(3 - lives) : ''}`);
    });
  },
};
