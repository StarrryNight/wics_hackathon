// Pixel-art phone icon for the HUD button (16x16 grid, crisp at 20-24px). Colours follow the :root palette.
const r = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const INK = '#7b5a6e', BODY = '#ff8fb4', SCREEN = '#fff0f5', HEART = '#e0588a';

export const PHONE_ICON = `<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true">${[
  r(4, 1, 8, 1, INK), r(4, 14, 8, 1, INK), r(3, 2, 1, 12, INK), r(12, 2, 1, 12, INK),
  r(4, 2, 8, 12, BODY),
  r(5, 3, 6, 8, SCREEN),
  r(5, 5, 2, 1, HEART), r(9, 5, 2, 1, HEART), r(5, 6, 6, 1, HEART), r(6, 7, 4, 1, HEART), r(7, 8, 2, 1, HEART),
  r(7, 12, 2, 1, SCREEN),
].join('')}</svg>`;
