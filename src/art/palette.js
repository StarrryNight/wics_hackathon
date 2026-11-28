// Palette for the pixel-art kit. Base colours are the game's existing pastel palette (copied from
// src/main.js and src/textures.js); this file only DERIVES shading ramps and outlines from them.
//
// API
//   ROOFS, WALLS, WINDOW, TREE, FLOWERS, INK, GROUND, PROPS, PLAYER, WATER   base colours
//   shade(hex, k)     k in [-1, 1]: <0 darker (hue drifts cool/purple), >0 lighter (hue drifts warm)
//   outline(hex)      the "dark-ish outline" for a colour: a deep, slightly plum shade of it, never black
//   ramp(hex)         { hi, light, base, mid, dark, line } — 2–3 tone shading + highlight + outline
//   mix(a, b, t)      linear blend of two hex colours

// ---- base colours (unchanged from the current game) ----
export const ROOFS = [ // [roof, rim]
  ['#f7a8b8', '#e0869c'], ['#bba8f0', '#9a86da'], ['#f6bb8c', '#de9866'], ['#8fd6b5', '#68bb95'],
  ['#f5d46d', '#d9b64a'], ['#97c4f0', '#719fd6'], ['#e8dfd3', '#c9bba8'],
];
export const WALLS = ['#fff5e6', '#f2e2cc', '#e2ccb3']; // lit front, side, shaded side
export const WINDOW = '#8fcff0';
export const TREE = { body: '#7ccf86', dark: '#56b26b', light: '#aee8a8' };
export const FLOWERS = ['#ffffff', '#ff9ec0', '#ffe066', '#c9a8ff'];
export const FLOWER_CENTER = '#ffc94d';
export const INK = '#7b5a6e';
export const OCEAN = '#7fd0f0';
export const GROUND = { // [base, dark, light] as in textures.js
  grass: ['#a3dc86', '#82c46a', '#c2eca4'],
  lawn: ['#9ad87d', '#79bd60', '#bde99e'],
  meadow: ['#b3e092', '#93c973', '#d1f0b4'],
  forest: ['#7cc471', '#62ad5a', '#99d88a'],
  paving: ['#e9dcc6', '#efe2cb', '#f6ecdb', '#f3e8d4'],
  plaza: ['#e4d3bb', '#efe3cf', '#f5ecdc'],
  asphalt: ['#8d93a3', '#80869a', '#a5abb8', '#9aa0af'],
  dirt: ['#e2c595', '#c9a46c', '#ecd3a9', '#d3b27d'],
  sand: ['#f6e2a8', '#e3c37a', '#fff0c4', '#ead08b'],
  pond: ['#7fcfee', '#6fc4ea', '#ffffff'],
  pitch: ['#86cf6e', '#95d97d', '#ffffff'],
  farm: ['#c9df8e', '#b4cf72'],
  rock: ['#d9d2c8', '#bcb2a4', '#e7e1d8', '#c6bdb0'],
};
export const PROPS = {
  wood: '#b8835a', woodDark: '#8c5f3d', metal: '#5d6275', lampLight: '#fff4c2', glow: '#ffe9a8',
  kerb: '#d9d3c8', footEdge: '#d3c2a4', laneYellow: '#ffd659', cliff: '#b48b64', cliffLight: '#d9b48d',
  bush: '#69b766', stream: '#6fc4ea',
};
export const PLAYER = {
  body: '#ff9fc0', bodyLight: '#ffe4ee', feet: '#e8789b', sprout: '#5fba73', leaf: '#86d58f',
  eye: '#4a3446', blush: '#ff7ea6', line: '#c4587e',
};
export const SHADOW = '#3c2850'; // used with alpha for drop shadows (same plum as the game's shadows)

// ---- colour maths ----
function toHsl(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let H = 0, S = 0;
  if (mx !== mn) {
    const d = mx - mn;
    S = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    H = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    H *= 60;
  }
  return [H, S, l];
}
function fromHsl(H, S, L) {
  H = ((H % 360) + 360) % 360; S = Math.max(0, Math.min(1, S)); L = Math.max(0, Math.min(1, L));
  const f = (n) => { const k = (n + H / 30) % 12, a = S * Math.min(L, 1 - L); return L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}
// move hue h toward target by up to amt degrees along the short way round
function drift(h, target, amt) {
  let d = ((target - h + 540) % 360) - 180;
  return h + Math.sign(d) * Math.min(Math.abs(d), amt);
}

const memo = new Map();
export function shade(hex, k) {
  const key = hex + k;
  if (memo.has(key)) return memo.get(key);
  const [h, s, l] = toHsl(hex);
  let out;
  if (k < 0) { // darker: hue toward cool purple, a touch more saturated
    const t = -k;
    out = fromHsl(drift(h, 265, 28 * t), s * (1 + 0.15 * t) + (s < 0.08 ? 0.12 * t : 0), l - 0.36 * t * (0.55 + l * 0.45));
  } else { // lighter: hue toward warm yellow
    out = fromHsl(drift(h, 55, 18 * k), s * (1 - 0.1 * k), l + (1 - l) * 0.55 * k);
  }
  memo.set(key, out);
  return out;
}
export function outline(hex) {
  const key = 'o' + hex;
  if (memo.has(key)) return memo.get(key);
  const [h, s, l] = toHsl(hex);
  const out = fromHsl(drift(h, 300, 30), Math.min(0.55, s * 0.75 + 0.12), Math.max(0.2, Math.min(0.42, l * 0.48)));
  memo.set(key, out);
  return out;
}
export function ramp(hex) {
  return { hi: shade(hex, 0.75), light: shade(hex, 0.4), base: hex, mid: shade(hex, -0.3), dark: shade(hex, -0.6), line: outline(hex) };
}
export function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
