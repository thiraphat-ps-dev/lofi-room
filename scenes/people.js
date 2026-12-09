// The people in a listening-together room who are in this scene (together.js): each a little
// figure in headphones seen from behind, sitting along the bottom of the screen as if beside
// you, nodding with the kick. They can wave, and a heart sent to one floats up from them.
// Drawn in screen pixels, over the scene, so they stay put while a wide scene pans.

import { px, beat } from './kit.js';
import { drawHeart } from './animals.js';

let list = []; // { id, hue, me }
let centre = 0.5; // where along the bottom they gather, as a fraction of the screen's width
const acts = new Map(); // id -> { wave: frames left, hearts: [{ dx, y, life }] }
const act = (id) => acts.get(id) || acts.set(id, { wave: 0, hearts: [] }).get(id);

export function setPeople(people, at = 0.5) {
  list = people.slice(0, 12);
  centre = at;
  for (const id of acts.keys()) if (!list.some((p) => p.id === id)) acts.delete(id);
}
export const anyPeople = () => list.length > 0;

export function emote(id, kind) {
  if (!list.some((p) => p.id === id)) return;
  const a = act(id);
  if (kind === 'wave') a.wave = 30;
  else if (kind === 'heart' && a.hearts.length < 6) a.hearts.push({ dx: (Math.random() - 0.5) * 8, y: 0, life: 34 });
}

export function stepPeople() {
  for (const a of acts.values()) {
    if (a.wave > 0) a.wave--;
    a.hearts = a.hearts.filter((h) => {
      h.y += 0.45;
      return --h.life > 0;
    });
  }
}

/** Where each one sits, across the middle of a screen `w` wide. */
const seats = (w) => {
  const gap = Math.min(30, Math.floor((w - 24) / Math.max(1, list.length)));
  const span = (list.length - 1) * gap;
  const x0 = Math.round(Math.max(12, Math.min(w - 12 - span, w * centre - span / 2)));
  return list.map((p, i) => ({ p, x: x0 + i * gap }));
};

/** The person under (x, y) on a screen w by h, or null. */
export function personAt(x, y, w, h) {
  if (y < h - 28) return null;
  const hit = seats(w).find((s) => Math.abs(x - s.x) <= 10);
  return hit ? hit.p : null;
}

export function drawPeople(t, w, h) {
  for (const { p, x } of seats(w)) {
    const a = acts.get(p.id);
    const nod = beat.kick > 0.5 ? 1 : 0;
    const top = h - 25 + nod;
    const coat = `hsl(${p.hue}, 42%, 30%)`;
    const coatHi = `hsl(${p.hue}, 46%, 40%)`;
    const coatLo = `hsl(${p.hue}, 42%, 20%)`;
    // shoulders and the hood, cut off by the bottom of the screen
    px(x - 9, h - 9, 19, 9, coat);
    px(x - 7, h - 11, 15, 2, coat);
    px(x - 9, h - 9, 2, 9, coatLo);
    px(x - 7, h - 11, 15, 1, coatHi);
    px(x - 3, h - 13 + nod, 7, 3, coatLo);
    // the back of a head, and headphones over it
    px(x - 5, top + 1, 11, 11, '#1c1420');
    px(x - 4, top, 9, 1, '#1c1420');
    px(x - 4, top + 12, 9, 1, '#1c1420');
    px(x - 3, top + 2, 3, 1, '#34283a');
    px(x - 5, top - 1, 11, 1, '#57506a');
    px(x - 6, top, 1, 4, '#57506a');
    px(x + 6, top, 1, 4, '#57506a');
    px(x - 7, top + 4, 2, 6, '#857c9c');
    px(x + 6, top + 4, 2, 6, '#857c9c');
    if (p.me) px(x, top - 5, 1, 2, '#fff1c9'); // this one is you
    if (a?.wave > 0) {
      const sw = Math.floor(a.wave / 4) % 2 ? 2 : -1;
      px(x + 9, h - 20, 3, 12, coat);
      px(x + 9 + sw, h - 24, 4, 4, '#e8b48c');
    }
    for (const ht of a?.hearts || []) drawHeart(Math.round(x + ht.dx), Math.round(top - 8 - ht.y), Math.min(1, ht.life / 12));
  }
}
