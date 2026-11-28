# Event scenes (16:9 pixel illustrations)

Shown when the player interacts (F) with a masterlist event: the illustration fills a 16:9 frame,
with a dialogue box over the (visually quiet) bottom ~28% of the frame.

## Scene module contract — `src/scenes/art/<id>.js`
```js
export default {
  id: 'final-exam',
  // Draw one frame at ART resolution w×h = 320×180 (the viewer scales it up with nearest-neighbour).
  // t = seconds since open (for small loops: rain, flicker, blinking). Integer coordinates only.
  draw(ctx, { w, h, t, hero }) { … },
};
```
- Ids: final-exam, personal-project, career-fair, club, design-team, hackathon, co-op.
- Pixel art: whole-pixel `fillRect`s, no anti-aliasing, no text/logos/UI in the art.
- The protagonist = the selected student from `src/scenes/hero.js` (`hero` param: palette + `hairStyle`
  one of long/messy/curly/side/topknot; chibi ~2.5 heads tall, big head, dark 1-px outline). Draw it in a
  separate function (e.g. `drawHero(ctx, x, y, hero, t)`) that supports ALL 5 hair styles, so the scene
  works for whichever character is picked. Test with every character (`#scene=<id>&hero=<charId>`).
- Keep the bottom ~50 px (of 180) calm — the dialogue box sits there.
- Pre-render static parts once to an offscreen canvas; per frame only draw small animated bits.

## Service — `await game.need('scenes')`
- `scenes.has(id)` → boolean
- `scenes.play(id, { title, pages: [string], choices: [{ label, value, primary }] })` → Promise<value|null>
- Debug: `#scene=<id>` (and `#scenes` gallery).
