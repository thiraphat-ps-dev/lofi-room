import {
  W,
  H,
  ctxRef,
  drawInto,
  rng,
  px,
  disc,
  bands,
  layer,
  shadeEllipse,
  dith,
  poly,
  stroke,
  haloRing,
  makeStars,
  drawStars,
  makeLightmap,
  lightLayer,
  makeShaft,
  makeMotes,
  updateMotes,
  drawMotes,
  glowSprite,
  hash,
  tod,
  sfx,
  phaseMoon,
  beat,
} from './kit.js';
import { hdCat, catMind, stepCat, stirCat, petCat, onCat, drawCatHearts } from './animals.js';
import { drawWeather } from './weather.js';

// Little things that happen now and then (one every 20 to 50 seconds, never the same twice running):
// a page of the open book turns by itself, the long-case clock chimes, a book works loose and
// drops off a shelf, a mouse runs along the skirting, a moth finds the lamp, the ladder rolls
// along its rail, the lamp dips for a moment, the cat wakes.
const EVENTS = ['page', 'chime', 'fall', 'mouse', 'moth', 'ladder', 'flicker', 'cat', 'page', 'mouse'];

function start(s, e) {
  if (e === 'page') turn(s);
  else if (e === 'chime') chime(s);
  else if (e === 'fall' && !s.fall && s.loose.length) {
    const [x, y, c] = s.loose[Math.floor(Math.random() * s.loose.length)];
    s.fall = { x, y, vy: 0, c, f: 0 };
  } else if (e === 'mouse' && !s.mouse) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    s.mouse = { x: dir > 0 ? -8 : W + 8, dir, pause: 0 };
    stirCat(s.cat, 'look');
  } else if (e === 'moth' && s.lampOn && s.T.lit > 0.4) s.moth = 12 * 14;
  else if (e === 'ladder') roll(s);
  else if (e === 'flicker' && s.lampOn) s.flick = 10;
  else if (e === 'cat') stirCat(s.cat, Math.random() < 0.5 ? 'look' : 'yawn');
}

function turn(s) {
  if (s.turn > 0) return;
  s.turn = 8;
  sfx('page');
}
function chime(s) {
  if (s.chime > 0) return;
  s.chime = 12 * 3;
  sfx('chime');
}
function roll(s) {
  const l = s.ladder;
  l.tx = l.lo + Math.random() * (l.hi - l.lo);
  if (Math.abs(l.tx - l.x) > 6) sfx('creak');
}

// ------------------------------------------------------------------ scene: late-night library

// The reading room of an old library after closing. Night is the original: one green-shaded lamp
// on the desk, shelves going up into the dark, the moon in a tall arched window. At dusk the last
// of the sun comes in orange across the floor, at dawn it is grey and still, and by day the
// window throws a long bright shape on the boards with the dust turning in it.
const TIMES = {
  night: {
    sky: ['#060a1e', '#0e1636', '#1c2452', '#2c2e62'], stars: 1, moon: true, lit: 1,
    hills: '#0c1228', tree: '#070a14', ambient: '#4c4664', winLight: '#28345c', shaft: '#222c50', beam: null,
  },
  dusk: {
    sky: ['#2a2456', '#74447a', '#d0606a', '#f8a85c'], stars: 0.2, sun: { y: 0.6, r: 11, color: '#ffb470', halo: 'rgba(255, 160, 90, 0.18)' }, lit: 0.8,
    hills: '#4a3058', tree: '#1c1424', ambient: '#7c626c', winLight: '#7a4a38', shaft: '#8a5030', beam: 'rgba(255, 170, 100, 0.5)', mote: [255, 220, 170],
  },
  dawn: {
    sky: ['#3c4474', '#8c80a0', '#e0b4a8', '#f8dec4'], stars: 0, sun: { y: 0.62, r: 9, color: '#ffe8d0', halo: 'rgba(255, 225, 200, 0.16)' }, lit: 0.3,
    hills: '#7a7898', tree: '#3a3c4c', ambient: '#9890a2', winLight: '#5a5058', shaft: '#5a4c48', beam: 'rgba(255, 235, 220, 0.35)', mote: [255, 245, 235],
  },
  day: {
    sky: ['#4a94e0', '#78b2ea', '#a8cef0', '#d4e6f4'], stars: 0, sun: { y: 0.16, r: 9, color: '#fffbe6', halo: 'rgba(255, 250, 220, 0.2)' }, lit: 0,
    hills: '#6a9a70', tree: '#2e5a38', ambient: '#bcb2a6', winLight: '#6a6654', shaft: '#787050', beam: 'rgba(255, 250, 225, 0.45)', mote: [255, 252, 235],
  },
};
const BOOKS = ['#8a3434', '#2e4c70', '#3c6044', '#9a7430', '#62406a', '#33303e', '#9a5230', '#4a7272', '#b09a64', '#74303e', '#3a4868', '#66663c', '#c8c0a8', '#5a2e24'];
const WOOD = ['#8a5c36', '#6c4426', '#4e2f1a', '#38210f'];
const BRASS = ['#f0d078', '#c09a48', '#8a6a2c'];

/** One bay of shelves full of books; pushes a few onto `loose` (books that might fall one day). */
function bay(r, x0, x1, top, bot, loose) {
  px(x0, top, x1 - x0, bot - top, WOOD[3]);
  const rh = 25;
  for (let y = top + 2; y + rh <= bot + 1; y += rh) {
    const base = y + rh - 3;
    let x = x0 + 2;
    while (x < x1 - 4) {
      const roll = r();
      if (roll < 0.05 && x1 - x > 16) {
        // a gap, with something left in it
        const kind = Math.floor(r() * 4);
        if (kind === 0) {
          disc(x + 5, base - 6, 4, '#4a7a8a');
          px(x + 4, base - 2, 3, 2, BRASS[1]);
        } else if (kind === 1) {
          px(x + 3, base - 9, 5, 9, '#d8d0bc'); // a little bust
          disc(x + 5, base - 11, 2.5, '#e8e0cc');
        } else if (kind === 2) {
          px(x + 2, base - 4, 7, 4, '#9a5a3c');
          for (let k = 0; k < 4; k++) disc(x + 2 + k * 2, base - 6 - (k % 2) * 2, 2, '#3e7a48');
        } else {
          // a few lying flat
          for (let k = 0; k < 3; k++) px(x + (k % 2), base - 3 - k * 3, 11 - k, 3, BOOKS[Math.floor(r() * BOOKS.length)]);
        }
        x += 13;
        continue;
      }
      const w = 3 + Math.floor(r() * 4);
      const h = 12 + Math.floor(r() * 9);
      const c = BOOKS[Math.floor(r() * BOOKS.length)];
      if (x + w > x1 - 2) break;
      if (roll > 0.96) {
        // one leaning on its neighbour
        for (let k = 0; k < h; k++) px(x + Math.round((k / h) * 4), base - k - 1, w, 1, c);
        x += w + 4;
        continue;
      }
      px(x, base - h, w, h, c);
      px(x, base - h, 1, h, 'rgba(255, 255, 255, 0.14)');
      px(x + w - 1, base - h, 1, h, 'rgba(0, 0, 0, 0.22)');
      if (w > 3) {
        px(x + 1, base - h + 3, w - 2, 1, r() < 0.4 ? BRASS[0] : 'rgba(255, 255, 255, 0.25)');
        if (r() < 0.5) px(x + 1, base - 4, w - 2, 1, 'rgba(255, 255, 255, 0.2)');
      }
      if (r() < 0.04 && y > top + rh) loose.push([x, base - h, c]);
      x += w;
    }
    px(x0, base, x1 - x0, 3, WOOD[1]);
    px(x0, base, x1 - x0, 1, WOOD[0]);
  }
}

function buildMap(s, on) {
  const T = s.T;
  const { win } = s;
  const lit = T.lit;
  const k = 0.35 + 0.65 * lit;
  const lights = [
    { x: win.x + win.w / 2, y: win.y + win.h * 0.55, r: win.w * 1.3, ry: win.h * 0.9, color: T.winLight },
    // the shape the window throws across the floor
    { poly: [[win.x, win.y + win.h], [win.x + win.w, win.y + win.h], [win.x + win.w - 50, H], [win.x - 130, H]], from: [win.x, win.y + win.h * 0.7], to: [win.x - 110, H + 60], color: T.shaft },
  ];
  if (s.floorLamp && lit > 0.3) lights.push({ x: s.floorLamp.x, y: s.floorLamp.y + 26, r: 90 * lit, ry: 120 * lit, color: '#a87844' });
  if (on) lights.push({ x: s.lamp.x, y: s.deskY - 8, r: 200 * k, ry: 130 * k, color: '#d8a460' }, { x: s.lamp.x, y: s.deskY - 4, r: 50 * k, ry: 26 * k, color: '#6a4a20' });
  return makeLightmap(T.ambient, lights, { vignette: 0.35 });
}

const catAt = (s) => [s.catX, s.deskY - 12];
const onLamp = (s, x, y) => Math.abs(x - s.lamp.x) < 16 && y > s.lamp.y - 6 && y < s.deskY;
const onBook = (s, x, y) => Math.abs(x - s.book.x) < 18 && y > s.deskY - 10 && y < s.deskY + 3;
const onClock = (s, x, y) => s.clock && Math.abs(x - s.clock.x) < 13 && y > s.clock.y - 14 && y < s.floorY;
const onGlobe = (s, x, y) => Math.hypot(x - s.globe.x, y - s.globe.y) < 11;
const onLadder = (s, x, y) => x > s.ladder.x - 6 && x < s.ladder.x + 18 && y > s.ladder.top && y < s.floorY;

const library = {
  id: 'library',
  wide: 3, // three times as wide as it is tall; the camera pans (engine.js)
  name: 'ห้องสมุดยามดึก',
  en: 'Late-night library',
  accent: '#e6a57a',
  sky: {
    native: 'clear',
    kinds: ['clear', 'rain', 'storm', 'fog'],
    area: (s) => [[s.win.x, s.win.y, s.win.w, s.win.h]],
    open: (s) => [s.win.x, s.win.y, s.win.w, Math.round(s.win.h * 0.5)],
    inline: true,
    react: () => [],
    onStrike: (s) => stirCat(s.cat, 'startle'),
  },
  init() {
    const r = rng(311);
    const T = TIMES[tod] || TIMES.night;
    const narrow = W < 420;
    const floorY = Math.round(H * 0.8);
    const deskY = Math.round(H * 0.86);
    const ww = (narrow ? Math.round(W * 0.48) : Math.min(Math.round(W * 0.23), 150)) | 1;
    const win = { x: Math.round(W * (narrow ? 0.5 : 0.45) - ww / 2), y: Math.round(H * 0.1), w: ww, h: Math.round(H * 0.56) };
    const rad = (ww - 1) / 2;
    const cx = win.x + rad;
    const wy1 = win.y + win.h;
    // how far the arched opening reaches either side of its middle on row y
    const half = (y, grow = 0) => {
      const R = rad + grow;
      const dy = win.y + rad - y;
      return dy > 0 ? Math.sqrt(Math.max(0, R * R - dy * dy)) : R;
    };

    // ---- outside: the library garden, the town beyond it
    const gy = win.y + Math.round(win.h * 0.74);
    const sunX = win.x + Math.round(ww * 0.27);
    const moon = { x: sunX, y: win.y + Math.round(win.h * 0.24) };
    const post = { x: win.x + Math.round(ww * 0.62), y: gy - 26 };
    const out = layer(() => {
      bands(win.x, win.y, ww, gy - win.y + 2, T.sky);
      if (T.sun) {
        const sy = win.y + Math.round(win.h * T.sun.y);
        haloRing(sunX, sy, T.sun.r, T.sun.r * 4, T.sun.halo);
        haloRing(sunX, sy, T.sun.r, T.sun.r * 2, T.sun.halo);
        disc(sunX, sy, T.sun.r, T.sun.color);
      } else {
        haloRing(moon.x, moon.y, 8, 24, 'rgba(240, 235, 205, 0.1)');
        shadeEllipse(moon.x, moon.y, 8, 8, (nx, ny) => (nx - ny > 0.9 ? '#fffbe6' : nx - ny < -0.8 ? '#d9d3b8' : '#f4f0dc'));
        disc(moon.x - 3, moon.y - 2, 2, '#dcd6bb');
        phaseMoon(moon.x, moon.y, 8);
      }
      // roofs and trees of the town, a few windows still lit
      for (let x = win.x; x < win.x + ww; x++) px(x, gy - 8 - Math.round(4 * Math.sin(x / 17) + 3 * Math.sin(x / 7 + 1)), 1, 14, T.hills);
      for (let i = 0; i < 7; i++) {
        const x = win.x + Math.round(r() * ww);
        const h = 8 + Math.round(r() * 10);
        px(x, gy - 6 - h, 9, h, T.hills);
        poly([[x - 2, gy - 6 - h], [x + 11, gy - 6 - h], [x + 4.5, gy - 11 - h]], T.hills);
        if (T.lit > 0.3 && r() < 0.7) px(x + 3, gy - 4 - h + 3, 2, 2, '#ffd890');
      }
      // the garden: lawn, a hedge, a lamp on its post
      px(win.x, gy, ww, wy1 - gy, T.tree);
      for (let x = win.x; x < win.x + ww; x += 2) disc(x, gy + 1 + hash(x) * 2, 3 + hash(x * 3) * 3, T.tree);
      px(post.x, post.y, 2, gy - post.y + 4, T.tree);
      px(post.x - 2, post.y - 4, 6, 4, T.tree);
      // a big old tree to one side, a branch of it across the top of the window
      const tx = win.x + ww - 8;
      px(tx, win.y + win.h * 0.3, 7, win.h * 0.7, T.tree);
      stroke(tx + 2, win.y + win.h * 0.42, win.x + ww * 0.42, win.y + win.h * 0.2, T.tree, 3);
      stroke(win.x + ww * 0.6, win.y + win.h * 0.29, win.x + ww * 0.5, win.y + win.h * 0.38, T.tree, 2);
      for (let i = 0; i < 22; i++) disc(win.x + ww * (0.4 + r() * 0.62), win.y + win.h * (0.08 + r() * 0.3), 4 + r() * 6, T.tree);
    });
    const leaves = Array.from({ length: 9 }, () => ({ x: win.x + ww * (0.36 + r() * 0.5), y: win.y + win.h * (0.16 + r() * 0.24), s: 3 + r() * 3, p: r() * 7 }));

    // ---- the room
    const lx1 = win.x - (narrow ? 8 : 46); // where the shelves on the left stop
    const rx0 = win.x + ww + (narrow ? 8 : 22); // and where those on the right start
    const shelfTop = Math.round(H * 0.05);
    const shelfBot = Math.round(H * 0.68);
    const clock = narrow ? null : { x: win.x - 23, y: Math.round(H * 0.34) };
    const dx0 = Math.round(W * (narrow ? 0.04 : 0.36));
    const dx1 = Math.round(W * (narrow ? 0.98 : 0.95));
    const span = dx1 - dx0;
    const book = { x: dx0 + Math.round(span * 0.2) };
    const lamp = { x: dx0 + Math.round(span * 0.46), y: deskY - 27 };
    const catX = dx0 + Math.round(span * 0.7);
    const globe = { x: dx1 - 12, y: deskY - 15 };
    const chairX = Math.round(W * 0.14);
    const floorLamp = narrow ? null : { x: chairX + 36, y: Math.round(H * 0.42) };
    const loose = [];
    const room = layer(() => {
      // wallpaper, striped, and dark panelling below it
      px(0, 0, W, floorY, '#46514e');
      for (let x = 0; x < W; x += 8) px(x, 0, 3, floorY, '#3e4946');
      for (let x = 4; x < W; x += 16) for (let y = 6; y < floorY; y += 12) px(x + 1, y, 1, 2, '#5a6660');
      px(0, shelfBot, W, floorY - shelfBot, WOOD[2]);
      // shelves either side of the window, up to the cornice; cupboards under them
      for (const [x0, x1] of [[0, lx1], [rx0, W]]) {
        if (x1 - x0 < 14) continue;
        const n = Math.max(1, Math.round((x1 - x0) / 96));
        const bw = (x1 - x0) / n;
        for (let i = 0; i < n; i++) bay(r, Math.round(x0 + i * bw) + 3, Math.round(x0 + (i + 1) * bw) - 1, shelfTop, shelfBot, loose);
        for (let i = 0; i <= n; i++) {
          const ux = Math.round(Math.min(x1 - 4, x0 + i * bw));
          px(ux, shelfTop, 4, shelfBot - shelfTop, WOOD[1]);
          px(ux, shelfTop, 1, shelfBot - shelfTop, WOOD[0]);
        }
        px(x0, shelfBot, x1 - x0, floorY - shelfBot, WOOD[1]);
        px(x0, shelfBot, x1 - x0, 3, WOOD[0]);
        for (let i = 0; i < n * 2; i++) {
          const dx = Math.round(x0 + (i * bw) / 2) + 4;
          const dw = Math.round(bw / 2) - 6;
          px(dx, shelfBot + 7, dw, floorY - shelfBot - 12, WOOD[2]);
          px(dx + 2, shelfBot + 9, dw - 4, floorY - shelfBot - 16, WOOD[1]);
          px(dx + (i % 2 ? 3 : dw - 5), shelfBot + Math.round((floorY - shelfBot) / 2), 2, 3, BRASS[1]);
        }
      }
      px(0, 0, W, shelfTop, WOOD[2]);
      px(0, shelfTop - 2, W, 2, WOOD[0]);
      px(0, floorY - 3, W, 3, WOOD[3]);
      // the floor: long boards, and a worn red rug
      bands(0, floorY, W, H - floorY, ['#7a5434', '#684628', '#563a20']);
      for (let k = 1, y = floorY; y < H; k++, y = floorY + k * k + k * 3) px(0, y, W, 1, '#4a301a');
      for (let i = 0; i < W / 30; i++) px(Math.round(hash(i * 7.1) * W), floorY + 1 + Math.round(hash(i * 3.3) * (H - floorY)), 1, 5, '#4a301a');
      const rugY = floorY + Math.round((H - floorY) * 0.22);
      const rug = [Math.round(W * 0.02), rugY, Math.round(W * (narrow ? 0.96 : 0.62)), H - rugY];
      px(...rug, '#7e3030');
      for (let x = rug[0]; x < rug[0] + rug[2]; x++) for (let y = rug[1]; y < H; y++) if (dith(x, y, 0.25) && (x + y) % 9 < 3) px(x, y, 1, 1, '#9a4a3a');
      px(rug[0], rug[1], rug[2], 2, '#d8b46a');
      px(rug[0] + 3, rug[1] + 5, rug[2] - 6, 1, '#d8b46a');
      px(rug[0], rug[1], 2, rug[3], '#d8b46a');
      px(rug[0] + rug[2] - 2, rug[1], 2, rug[3], '#d8b46a');
      for (let x = rug[0] + 12; x < rug[0] + rug[2] - 10; x += 22) {
        px(x, rug[1] + 10, 6, 6, '#2e4a6a');
        px(x + 2, rug[1] + 12, 2, 2, '#d8b46a');
      }

      // the window: its wooden arch, the opening cut through, glazing bars, the sill
      for (let y = win.y - 5; y < wy1; y++) {
        const h = half(y, 5);
        px(Math.round(cx - h), y, Math.round(h * 2) + 1, 1, y < win.y + rad && dith(Math.round(cx - h), y, 0.3) ? WOOD[0] : WOOD[1]);
      }
      for (let y = win.y; y < wy1; y++) {
        const h = Math.floor(half(y));
        ctxRef.clearRect(cx - h, y, h * 2 + 1, 1);
      }
      px(Math.round(cx) - 1, win.y, 3, win.h, WOOD[2]);
      for (let y = win.y + Math.round(rad); y < wy1 - 10; y += Math.round((win.h - rad) / 3)) px(win.x, y, ww, 3, WOOD[2]);
      for (const a of [-0.9, -0.45, 0.45, 0.9]) stroke(cx, win.y + rad, cx + Math.sin(a) * rad, win.y + rad - Math.cos(a) * rad, WOOD[2], 2); // the fan of the arch
      px(win.x - 10, wy1, ww + 20, 5, WOOD[0]);
      px(win.x - 10, wy1 + 5, ww + 20, 2, WOOD[2]);
      // a fern on the sill
      const fx = win.x + Math.round(ww * 0.2);
      px(fx - 4, wy1 - 6, 9, 6, '#9a5a3c');
      px(fx - 5, wy1 - 7, 11, 2, '#b46e4a');
      for (let a = 0; a < 8; a++) {
        const ang = -Math.PI * (0.08 + (a / 7) * 0.84);
        for (let k = 0; k < 12; k++) px(fx + Math.cos(ang) * k, wy1 - 8 + Math.sin(ang) * k * 0.9 + (k * k) / 26, 2, 1, a % 2 ? '#3e7a48' : '#2e6238');
      }
      // heavy curtains drawn back
      for (const side of [0, 1]) {
        const cw = narrow ? 10 : 15;
        const x0 = side ? win.x + ww + 3 : win.x - cw - 3;
        for (let y = win.y - 8; y < wy1 + 10; y++) {
          const k = (y - win.y) / win.h;
          const w = cw - (k > 0.55 && k < 0.7 ? 4 : 0);
          for (let i = 0; i < w; i++) px(x0 + (side ? 0 : cw - w) + i, y, 1, 1, i % 5 < 2 ? '#7a2a34' : i % 5 === 2 ? '#5a1c26' : '#933a44');
        }
        px(x0 - 1, win.y + Math.round(win.h * 0.6), cw + 2, 2, BRASS[1]);
      }
      px(win.x - 22, win.y - 10, ww + 44, 2, BRASS[1]);

      // the long-case clock (its hands and pendulum are drawn live)
      if (clock) {
        const { x, y } = clock;
        px(x - 9, y + 16, 18, floorY - y - 28, WOOD[1]);
        px(x - 9, y + 16, 2, floorY - y - 28, WOOD[0]);
        px(x - 5, y + 24, 10, floorY - y - 46, '#1c1410'); // the glass in the door
        px(x - 12, floorY - 13, 24, 13, WOOD[1]);
        px(x - 12, floorY - 13, 24, 2, WOOD[0]);
        px(x - 12, y - 13, 24, 30, WOOD[1]);
        px(x - 12, y - 13, 24, 2, WOOD[0]);
        poly([[x - 13, y - 13], [x + 13, y - 13], [x, y - 22]], WOOD[1]);
        disc(x, y, 9, BRASS[1]);
        disc(x, y, 8, '#f2e8cc');
        for (let a = 0; a < 12; a++) px(x + Math.round(Math.sin((a / 12) * 6.283) * 7), y - Math.round(Math.cos((a / 12) * 6.283) * 7), 1, 1, '#5a4a30');
      }
      // a wing chair with a blanket over its arm, and a standard lamp behind it
      if (!narrow) {
        const x = chairX;
        const base = floorY + 16;
        px(x - 16, base - 4, 3, 5, WOOD[3]);
        px(x + 13, base - 4, 3, 5, WOOD[3]);
        shadeEllipse(x, base - 62, 17, 10, (nx, ny) => (ny > 0.2 ? null : nx < -0.3 ? '#9a3e38' : '#7e2e2c'));
        px(x - 17, base - 62, 34, 40, '#7e2e2c');
        px(x - 17, base - 62, 4, 40, '#9a3e38');
        px(x - 21, base - 52, 5, 30, '#6a2424'); // the wings
        px(x + 16, base - 52, 5, 30, '#5a1e20');
        for (const [bx, by] of [[-8, -50], [8, -50], [0, -40], [-8, -30], [8, -30]]) px(x + bx, base + by, 2, 2, '#5a1e20');
        px(x - 22, base - 24, 44, 9, '#8e3632');
        px(x - 22, base - 24, 44, 2, '#a84a42');
        px(x - 24, base - 32, 7, 28, '#7e2e2c');
        px(x + 17, base - 32, 7, 28, '#6a2424');
        px(x - 24, base - 32, 7, 2, '#a84a42');
        px(x - 20, base - 15, 40, 11, '#6a2424');
        px(x + 16, base - 34, 9, 22, '#c8a04a'); // the blanket
        for (let k = 0; k < 22; k += 4) px(x + 16, base - 34 + k, 9, 1, '#a07c30');
        px(x - 9, base - 28, 13, 4, '#2e4c70'); // a book left on the seat
        px(x - 9, base - 25, 13, 1, '#e8e0c8');
        const fl = floorLamp;
        px(fl.x, fl.y + 12, 2, floorY + 6 - fl.y - 12, BRASS[2]);
        shadeEllipse(fl.x + 1, floorY + 7, 8, 2, () => BRASS[2]);
        poly([[fl.x - 6, fl.y], [fl.x + 8, fl.y], [fl.x + 12, fl.y + 13], [fl.x - 10, fl.y + 13]], '#e8d2a0');
      }

      // the desk across the front, with brass-handled drawers
      px(dx0, deskY, span, 4, WOOD[0]);
      px(dx0, deskY, span, 1, '#a8744a');
      px(dx0 + 3, deskY + 4, span - 6, H - deskY, WOOD[1]);
      px(dx0 + 3, deskY + 4, span - 6, 2, WOOD[3]);
      for (let i = 0, n = Math.max(2, Math.round(span / 90)); i < n; i++) {
        const x = dx0 + 8 + Math.round((i * (span - 16)) / n);
        const w = Math.round((span - 16) / n) - 6;
        px(x, deskY + 10, w, H, WOOD[2]);
        px(x + 2, deskY + 12, w - 4, H, WOOD[1]);
        px(x + Math.round(w / 2) - 4, deskY + 17, 8, 2, BRASS[1]);
      }
      // on it: the open book (its turning page is drawn live), spectacles, tea, an inkwell and pen
      const b = book.x;
      poly([[b - 17, deskY - 3], [b, deskY - 5], [b, deskY], [b - 18, deskY]], '#efe6cc');
      poly([[b, deskY - 5], [b + 17, deskY - 3], [b + 18, deskY], [b, deskY]], '#e2d8ba');
      px(b - 18, deskY - 1, 37, 1, '#6a2a2a');
      for (let k = 0; k < 2; k++) {
        px(b - 14, deskY - 3 + k, 11, 1, 'rgba(60, 50, 40, 0.35)');
        px(b + 3, deskY - 3 + k, 11, 1, 'rgba(60, 50, 40, 0.35)');
      }
      const tx = b + 30;
      px(tx, deskY - 6, 7, 5, '#f4f0e6');
      px(tx + 7, deskY - 5, 2, 3, '#f4f0e6');
      px(tx - 2, deskY - 1, 11, 1, '#f4f0e6');
      px(tx + 1, deskY - 6, 5, 1, '#9a5a2a');
      const ix = lamp.x + 22;
      px(ix, deskY - 6, 6, 6, '#1c2030');
      px(ix + 1, deskY - 8, 4, 2, BRASS[1]);
      stroke(ix + 3, deskY - 8, ix + 11, deskY - 22, '#e8e0cc');
      px(ix + 10, deskY - 24, 3, 4, '#e8e0cc');
      // the lamp: brass foot and stem (the shade is drawn live)
      shadeEllipse(lamp.x, deskY - 1, 9, 2, (nx) => (nx < -0.2 ? BRASS[0] : BRASS[1]));
      px(lamp.x - 1, lamp.y + 8, 2, 18, BRASS[1]);
      px(lamp.x - 1, lamp.y + 8, 1, 18, BRASS[0]);
      // the globe's stand
      px(globe.x - 1, globe.y + 9, 2, 5, BRASS[1]);
      shadeEllipse(globe.x, deskY - 1, 6, 1.5, () => BRASS[1]);
    });

    const beamPts = [[win.x + 2, wy1 - 8], [win.x + ww - 2, wy1 - 8], [win.x + ww - 50, H], [win.x - 126, H]];
    const s = {
      T,
      narrow,
      win,
      wy1,
      gy,
      moon,
      post,
      out,
      leaves,
      room,
      floorY,
      deskY,
      book,
      lamp,
      catX,
      globe: { ...globe, spin: 0, a: 0 },
      clock,
      floorLamp,
      loose,
      ladder: { x: rx0 + Math.round((W - rx0) * 0.5), tx: rx0 + Math.round((W - rx0) * 0.5), lo: rx0 + 8, hi: Math.max(rx0 + 8, W - 24), top: shelfTop + 12 },
      fg: document.createElement('canvas'),
      fgOut: document.createElement('canvas'),
      stars: makeStars(r, ww * 0.25, gy - win.y - 12, ['#cfd8ff', '#ffe7b0', '#9fb0e0']).map((st) => ({ ...st, x: win.x + (st.x % ww), y: win.y + st.y })),
      beam: T.beam ? makeShaft(beamPts, [win.x + ww / 2, wy1], [win.x - 60, H + 40], T.beam, 0.32) : null,
      motes: makeMotes(r, beamPts, 22),
      lampGlow: glowSprite(13, 'rgba(255, 214, 140, 0.9)', 0.5),
      postGlow: glowSprite(6, 'rgba(255, 214, 150, 0.9)', 0.6),
      lampOn: true,
      turn: 0,
      chime: 0,
      flick: 0,
      moth: 0,
      mouse: null,
      fall: null,
      fallen: [],
      cat: catMind(),
      ev: { wait: 12 * 6, last: null },
    };
    s.fg.width = s.fgOut.width = W;
    s.fg.height = s.fgOut.height = H;
    s.mapOn = buildMap(s, true);
    s.mapOff = null;
    s.lightmap = s.mapOn;
    return s;
  },
  update(s) {
    if (s.turn > 0) s.turn--;
    if (s.chime > 0) s.chime--;
    if (s.flick > 0) s.flick--;
    if (s.moth > 0) s.moth--;
    if (s.beam) updateMotes(s.motes);
    const l = s.ladder;
    l.x += Math.max(-1.5, Math.min(1.5, l.tx - l.x));
    const g = s.globe;
    if (g.spin > 0) {
      g.a += g.spin * 0.25;
      g.spin *= 0.94;
      if (g.spin < 0.05) g.spin = 0;
    }
    if (s.fall) {
      const f = s.fall;
      f.f++;
      f.vy += 0.9;
      f.y += f.vy;
      if (f.y >= s.floorY + 3) {
        s.fallen.push({ x: f.x, c: f.c });
        if (s.fallen.length > 4) s.fallen.shift();
        s.fall = null;
        sfx('thud');
        stirCat(s.cat, 'startle');
      }
    }
    if (s.mouse) {
      const m = s.mouse;
      if (m.pause > 0) m.pause--;
      else {
        m.x += 3.2 * m.dir;
        if (Math.random() < 0.02) m.pause = 8; // stops to sniff
      }
      if (m.x < -12 || m.x > W + 12) s.mouse = null;
    }
    stepCat(s.cat);
    if (--s.ev.wait <= 0) {
      const pick = EVENTS.filter((e) => e !== s.ev.last);
      const e = pick[Math.floor(Math.random() * pick.length)];
      start(s, e);
      s.ev.last = e;
      s.ev.wait = 12 * (20 + Math.random() * 30);
    }
  },
  sound: () => ({}),
  hot(s, x, y) {
    return onCat(...catAt(s), x, y) || onLamp(s, x, y) || onBook(s, x, y) || onGlobe(s, x, y) || onClock(s, x, y) || onLadder(s, x, y);
  },
  poke(s, x, y) {
    if (onCat(...catAt(s), x, y)) petCat(s.cat, ...catAt(s));
    else if (onGlobe(s, x, y)) s.globe.spin = 3;
    else if (onLamp(s, x, y)) {
      s.lampOn = !s.lampOn;
      s.lightmap = s.lampOn ? s.mapOn : (s.mapOff ||= buildMap(s, false));
      sfx('switch');
    } else if (onBook(s, x, y)) turn(s);
    else if (onClock(s, x, y)) chime(s);
    else if (onLadder(s, x, y)) roll(s);
  },
  draw(s, t) {
    const T = s.T;
    const { win, wy1, deskY, floorY } = s;
    const lit = T.lit;
    const c = ctxRef;

    // ---- outside, through the glass
    c.drawImage(s.out, 0, 0);
    if (T.stars) {
      c.globalAlpha = T.stars;
      drawStars(s.stars, t);
      c.globalAlpha = 1;
    }
    for (const lf of s.leaves) disc(lf.x + Math.sin(t / 1500 + lf.p) * 1.6, lf.y + Math.cos(t / 1900 + lf.p) * 0.8, lf.s, T.tree);
    if (lit > 0.2) {
      c.globalAlpha = lit;
      c.drawImage(s.postGlow, s.post.x - 5, s.post.y - 8);
      c.globalAlpha = 1;
      px(s.post.x - 1, s.post.y - 3, 4, 3, '#ffe6a8');
    }
    drawWeather(t);

    // ---- the room, lit on its own
    s.fg.getContext('2d').clearRect(0, 0, W, H);
    drawInto(s.fg, () => {
      ctxRef.drawImage(s.room, 0, 0);
      // the clock: the hour it really is, and the pendulum
      if (s.clock) {
        const { x, y } = s.clock;
        const now = new Date();
        const m = (now.getMinutes() / 60) * 6.283;
        const h = (((now.getHours() % 12) + now.getMinutes() / 60) / 12) * 6.283;
        stroke(x, y, x + Math.sin(h) * 4, y - Math.cos(h) * 4, '#2a2018', 2);
        stroke(x, y, x + Math.sin(m) * 6.5, y - Math.cos(m) * 6.5, '#2a2018');
        const sw = Math.sin((t / 1000) * Math.PI) * (s.chime > 0 ? 5 : 4);
        const len = Math.min(46, floorY - y - 50);
        stroke(x, y + 24, x + sw, y + 24 + len, BRASS[2]);
        disc(x + sw, y + 24 + len, 3, BRASS[0]);
      }
      // the ladder on its rail
      const l = s.ladder;
      const lx = Math.round(l.x);
      px(lx - 4, l.top - 2, 12, 2, BRASS[1]);
      stroke(lx, l.top, lx + 3, floorY + 3, '#9a7446', 2);
      stroke(lx + 9, l.top, lx + 13, floorY + 3, '#7e5c34', 2);
      for (let y = l.top + 9; y < floorY; y += 11) {
        const k = (y - l.top) / (floorY - l.top);
        px(lx + Math.round(k * 3) + 1, y, 10, 2, '#b08a56');
      }
      // books that have come off the shelves, and one on its way down
      for (const f of s.fallen) {
        px(f.x - 2, floorY + 2, 12, 4, f.c);
        px(f.x - 2, floorY + 5, 12, 1, '#e8e0c8');
      }
      if (s.fall) {
        const f = s.fall;
        const tip = Math.min(1, f.f / 5);
        for (let k = 0; k < 14; k++) px(f.x + Math.round(k * tip * 0.6), f.y + Math.round(k * (1 - tip * 0.6)), 4 + Math.round(tip * 2), 1, f.c);
      }
      if (s.mouse) {
        const m = s.mouse;
        const x = Math.round(m.x);
        const hop = m.pause ? 0 : Math.floor(t / 90) % 2;
        px(x - 3, floorY + 1 - hop, 6, 3, '#8a8078');
        px(x + m.dir * 3 - (m.dir < 0 ? 1 : 0), floorY + 2 - hop, 2, 2, '#9a9088');
        px(x + m.dir * 2, floorY - hop, 1, 1, '#c8a8a0');
        stroke(x - m.dir * 3, floorY + 3 - hop, x - m.dir * 8, floorY + 2, '#b89a94');
      }
      // the page going over
      if (s.turn > 0) {
        const k = 1 - s.turn / 8; // 0 on the right, 1 down on the left
        const b = s.book.x;
        const ang = Math.PI * k;
        poly([[b, deskY - 1], [b, deskY - 5], [b + Math.cos(ang) * 17, deskY - 4 - Math.sin(ang) * 11], [b + Math.cos(ang) * 17, deskY - Math.sin(ang) * 9]], '#fbf4dc');
      }
      // spectacles by the book
      const gx = s.book.x - 34;
      if (gx > 2) {
        px(gx, deskY - 2, 4, 1, BRASS[1]);
        px(gx + 6, deskY - 2, 4, 1, BRASS[1]);
        px(gx + 4, deskY - 3, 2, 1, BRASS[1]);
      }
      // steam off the tea
      for (let k = 0; k < 3; k++) {
        const ph = (t / 1600 + k * 0.33) % 1;
        px(s.book.x + 33 + Math.round(Math.sin(ph * 6 + k) * 2), deskY - 8 - Math.round(ph * 10), 1, 1, `rgba(255, 255, 255, ${0.45 * (1 - ph)})`);
      }
      // the globe, seas and land going round when it is spun
      const g = s.globe;
      shadeEllipse(g.x, g.y, 9, 9, (nx, ny) => {
        const lon = Math.asin(Math.max(-1, Math.min(1, nx / Math.sqrt(Math.max(0.05, 1 - ny * ny))))) + g.a;
        const land = Math.sin(lon * 2.1 + ny * 3) + Math.sin(lon * 3.7 - ny * 5 + 1) * 0.6 > 0.45;
        const shade = nx + ny > 0.7;
        return land ? (shade ? '#6a7a3e' : '#8aa052') : shade ? '#2e5a80' : '#4a82ac';
      });
      stroke(g.x - 7, g.y - 8, g.x + 7, g.y + 8, BRASS[1]);
      hdCat(s.catX, deskY - 12, t, undefined, s.cat.pose);
      // the lamp's green glass shade, dark when it is off
      const { x, y } = s.lamp;
      shadeEllipse(x, y + 8, 15, 8, (nx, ny) => (ny > 0 ? null : nx < -0.4 ? '#5aa07a' : nx < 0.3 ? '#3a7e5c' : '#2a6048'));
      px(x - 15, y + 8, 31, 1, BRASS[1]);
      px(x - 1, y - 1, 3, 2, BRASS[1]);
    });
    c.drawImage(lightLayer(s.fg, s.lightmap, s.fgOut), 0, 0);

    // sun or moon through the window, with the dust in it
    if (s.beam) {
      c.drawImage(s.beam, 0, 0);
      drawMotes(s.motes, t, `rgba(${T.mote.join(', ')}, 0.7)`);
    }
    // the lamp lit: the glass glowing green from inside, the light under it, a moth if one has come
    if (s.lampOn) {
      const { x, y } = s.lamp;
      const dip = s.flick > 0 && s.flick % 3 ? 0.35 : 1;
      const k = (0.45 + 0.55 * lit) * dip;
      shadeEllipse(x, y + 8, 14, 7, (nx, ny) => (ny > -0.05 ? null : dith(Math.round(x + nx * 14), Math.round(y + 8 + ny * 7), k * (1 - Math.abs(nx) * 0.5)) ? '#8af0b0' : null));
      c.globalAlpha = Math.min(1, k * (0.85 + 0.4 * beat.kick));
      c.drawImage(s.lampGlow, x - 13, y + 1);
      c.globalAlpha = 1;
      px(x - 11, y + 9, 23, 1, `rgba(255, 244, 208, ${0.9 * dip})`);
      if (s.moth > 0) {
        const a = t / 210;
        const mx = Math.round(x + Math.cos(a) * 14 + Math.sin(a * 2.7) * 3);
        const my = Math.round(y + 12 + Math.sin(a * 1.3) * 6);
        px(mx, my, 1, 1, '#f4ecd8');
        px(mx + (Math.floor(t / 60) % 2 ? -1 : 1), my - 1, 1, 1, '#d8d0bc');
      }
    }
    if (s.floorLamp && lit > 0.3) {
      const fl = s.floorLamp;
      c.globalAlpha = lit * 0.9;
      c.drawImage(s.lampGlow, fl.x - 12, fl.y - 6);
      c.globalAlpha = 1;
      poly([[fl.x - 6, fl.y], [fl.x + 8, fl.y], [fl.x + 12, fl.y + 13], [fl.x - 10, fl.y + 13]], (px0, py0) => (dith(px0, py0, 0.75) ? '#ffe9b8' : '#f2cf8a'));
    }
    drawCatHearts(s.cat);
  },
};

export default library;
