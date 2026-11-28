// Screen-space sprites drawn live every frame (CSS px): the player blob, POI badges, wooden
// signs and the waypoint heart. Each takes the 2D context explicitly so it can be reused/replaced.
import { FONT } from './scene.js';
import { drawPlayer as drawPixelPlayer, playerPose, clearPlayerSprites } from '../art/sprites.js';
import { CHARACTERS } from '../art/characters.js';
import { game } from '../game/api.js';

// player looks: registered for the start scene; the sprite follows game.player.character
game.registerCharacters(CHARACTERS);
game.on('character:change', () => clearPlayerSprites());
const currentLook = () => CHARACTERS.find((c) => c.id === game.player?.character) || CHARACTERS[0];

// The player: a pink pixel-art blob with a leaf sprout (src/art/sprites.js playerSprite —
// 4 directions, 2-frame idle with blinks, 4-frame walk). Drawn at a whole-number pixel scale.
// ctx in CSS px; (sx, sy) = the player's ground position on screen; r = body radius in px
export function drawPlayerSprite(ctx, sx, sy, r, player, time) {
  const scale = Math.max(1, Math.round(r / 7.5)); // r≈15 px at zoom 4 → 2 screen px per art px
  drawPixelPlayer(ctx, sx, sy, scale, playerPose(player.angle, player.moving, player.walkT, time, player.sprint), currentLook());
}


// little hand-drawn badge icons (no emoji fonts needed)
export function poiIcon(ctx, kind, x, y) {
  const col = kind === 'library' ? '#9b7be0' : kind === 'bus_station' || kind === 'transit' ? '#5aa6e8' : kind === 'cafe' ? '#c98f5f' : '#f08a5d';
  ctx.fillStyle = '#fff'; ctx.strokeStyle = col; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (kind === 'cafe') { // mug
    ctx.roundRect(x - 6, y - 4, 9, 9, 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 4, y, 3, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 3, y - 6); ctx.quadraticCurveTo(x - 1, y - 8, x - 3, y - 10); ctx.moveTo(x + 0.5, y - 6); ctx.quadraticCurveTo(x + 2.5, y - 8, x + 0.5, y - 10); ctx.stroke();
  } else if (kind === 'library') { // open book
    ctx.moveTo(x, y - 4); ctx.lineTo(x - 7, y - 6); ctx.lineTo(x - 7, y + 5); ctx.lineTo(x, y + 7); ctx.lineTo(x + 7, y + 5); ctx.lineTo(x + 7, y - 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 7); ctx.stroke();
  } else if (kind === 'bus_station' || kind === 'transit') { // bus
    ctx.roundRect(x - 6, y - 7, 12, 12, 3); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 4, y - 5, 8, 4);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x - 3.5, y + 6, 1.8, 0, Math.PI * 2); ctx.arc(x + 3.5, y + 6, 1.8, 0, Math.PI * 2); ctx.fill();
  } else { // bowl + chopsticks
    ctx.arc(x, y - 1, 7, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 1, y - 3); ctx.lineTo(x + 7, y - 9); ctx.moveTo(x + 3.5, y - 2); ctx.lineTo(x + 9, y - 7); ctx.stroke();
  }
}
export function sign(ctx, text, x, y, alpha, small = false) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  // label sizes (CSS px): building signs 18, POI signs 14
  const fs = small ? 14 : 18;
  ctx.font = `800 ${fs}px ${FONT}`;
  const w = ctx.measureText(text).width + fs * 1.6, h = Math.round(fs * 1.75);
  ctx.fillStyle = '#8a5a3c';
  ctx.fillRect(x - 2.5, y + h / 2 - 2, 5, 10);
  ctx.fillStyle = '#c98f5f'; ctx.strokeStyle = '#8a5a3c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x - w / 2 + 5, y - h / 2 + 4, w - 10, 3);
  ctx.fillStyle = '#fff8ea'; ctx.fillText(text, x, y + 1);
  ctx.restore();
}

export function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.45, y - s * 1.05, x, y - s * 0.5);
  ctx.bezierCurveTo(x + s * 0.45, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
  ctx.closePath();
}