import {
  W,
  H,
  ctxRef,
  drawInto,
  look,
  rng,
  px,
  disc,
  bands,
  makeGlow,
  layer,
  shadeEllipse,
  dith,
  poly,
  stroke,
  haloRing,
  makeStars,
  drawStars,
  makeLightmap,
  applyLight,
  lightLayer,
  makeMist,
  makeCloud,
  makeSign,
  glowSprite,
  hash,
  tod,
  sfx,
  phaseMoon,
  beat,
} from './kit.js';
import { hdCat, catMind, stepCat, stirCat, petCat, onCat, drawCatHearts } from './animals.js';

// Little things that happen now and then (one every 20 to 60 seconds, never the same twice running):
// a plane comes in to land, a boat goes down the river (a dinner cruise strung with lights after
// dark), the gecko on the water tank calls, heat lightning flickers in the clouds far off, the
// crowned tower runs its light show, a breeze shakes flowers off the frangipani, the cat wakes.
// The skytrain keeps its own timetable.
const EVENTS = ['plane', 'boat', 'gecko', 'heat', 'show', 'breeze', 'cat', 'gecko', 'boat', 'plane'];

function start(s, e) {
  const T = s.T;
  if (e === 'plane' && !s.plane) {
    s.plane = { x: W + 30, y: H * 0.045, vx: -1.1, vy: 0.04, p: Math.random() * 7 };
    sfx('jet', { dur: (W + 60) / 1.1 / 12, dir: -1 });
  } else if (e === 'boat' && !s.boat) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    s.boat = { x: dir > 0 ? -80 : W + 80, dir, cruise: T.lit > 0.3 };
    sfx('boat');
  } else if (e === 'gecko') call(s);
  else if (e === 'heat' && T.stars) s.heat = 12 * 5;
  else if (e === 'show' && T.lit > 0.3 && s.crown.length) s.show = 12 * 14;
  else if (e === 'breeze') {
    s.breeze = 12 * 5;
    sfx('gust', { vol: 0.5 });
    for (let i = 0; i < 3; i++) drop(s, i * 9);
  } else if (e === 'cat') stirCat(s.cat, Math.random() < 0.5 ? 'look' : 'yawn');
}

/** The tokay gecko calls: a few "tuk-kae"s, its throat going each time. */
function call(s) {
  const g = s.gecko;
  if (g.call >= 0) return;
  g.n = 4 + Math.floor(Math.random() * 4);
  g.call = 0;
  sfx('gecko', { n: g.n });
}

/** A frangipani flower lets go and spins down to the roof. */
function drop(s, delay = 0) {
  if (!s.flowers.length || s.petals.length > 14) return;
  const [x, y] = s.flowers[Math.floor(Math.random() * s.flowers.length)];
  s.petals.push({ x, y, vy: 0.5 + Math.random() * 0.3, p: Math.random() * 7, rest: 0, f: -delay, land: s.floorTop + 6 + Math.random() * (H - s.floorTop - 10) });
}

function runTrain(s) {
  const dir = s.trainDir;
  s.trainDir = -dir;
  s.train = { x: dir > 0 ? -TRAIN_LEN - 4 : W + 4, dir };
  sfx('train');
}

const CAR = 30; // one skytrain car, in pixels
const TRAIN_LEN = CAR * 4 + 6;

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** `hex` as it looks under light of colour `by` (what the light map would do to it). */
const tint = (hex, by) => {
  const a = rgb(hex);
  const b = rgb(by);
  return `rgb(${Math.round((a[0] * b[0]) / 255)}, ${Math.round((a[1] * b[1]) / 255)}, ${Math.round((a[2] * b[2]) / 255)})`;
};
const scale = (hex, k) => `rgb(${rgb(hex).map((v) => Math.round(v * k)).join(', ')})`;

// ------------------------------------------------------------------ scene: Bangkok rooftop

// A flat roof somewhere near the river. Night is the original: towers full of lit windows, red
// lights blinking on their tops, a floodlit prang on the far bank, everything doubled in the water;
// the skytrain crossing below us, festoon bulbs overhead, a glass of Thai tea on the table. Dusk
// has the sun going down behind the skyline as the windows come on; dawn is hazy and pink with the
// city still asleep; by day it is glass, haze and a brown river.
const TIMES = {
  night: {
    sky: ['#060a1c', '#0c1430', '#1a1c44', '#32285a', '#5a3462'],
    stars: 0.5, moon: true, lit: 1, win: 0.4,
    bld: ['#1e2444', '#141a32', '#2c3660'], glass: null, trees: '#0a1218', bank: '#1c1e2c',
    prang: ['#f0e2bc', '#c4b08a', '#8e7e68'], water: ['#0a1028', '#0c1432', '#080c22'],
    road: '#1e202a', pane: '#0a0c14', near: ['#12151f', '#181c28', '#262b3a'], deck: ['#3c4050', '#262a36'],
    wall: ['#b0acb8', '#96929e', '#7c7886'], floor: ['#908c98', '#807c88', '#6a6672'],
    ambient: '#3e4470', top: '#8a8aa0', glow: '#6a3a48', vignette: 0.3, mist: 'rgba(160, 120, 170, 0.2)',
    cloud: null, wire: '#07070c',
  },
  dusk: {
    sky: ['#1a1a48', '#41366c', '#8c4a78', '#d87058', '#f6a860'],
    stars: 0.15, sun: { y: 0.4, r: 13, color: '#ffb070', halo: 'rgba(255, 160, 90, 0.16)' }, lit: 0.85, win: 0.28,
    bld: ['#3e3458', '#2a2440', '#5a4a70'], glass: null, trees: '#1a1622', bank: '#3a2e40',
    prang: ['#f8dcc0', '#d0a898', '#9a7c80'], water: ['#5a3a66', '#3e2c58', '#2a2046'],
    road: '#3a2e3a', pane: '#16121c', near: ['#221c2c', '#2a2234', '#3c3046'], deck: ['#5a4c5a', '#3e3442'],
    wall: ['#a08c90', '#86747c', '#6e5e68'], floor: ['#7a686e', '#6a5a62', '#584a54'],
    ambient: '#9a8094', top: '#6a5a5a', glow: '#4a2a1a', vignette: 0.25, mist: 'rgba(240, 160, 140, 0.22)',
    cloud: ['#ffd0a0', '#e8907a', '#9a5a80'], wire: '#120e16',
  },
  dawn: {
    sky: ['#2a3058', '#5a5a82', '#a08aa0', '#e0ae9c', '#f6d4b4'],
    stars: 0, sun: { y: 0.46, r: 11, color: '#ffe2c4', halo: 'rgba(255, 210, 180, 0.14)' }, lit: 0.18, win: 0.06,
    bld: ['#7a7896', '#5e5c7a', '#9490ac'], glass: '#8a88a6', trees: '#3a3c4c', bank: '#6a6478',
    prang: ['#f6ece4', '#d8c8c8', '#b0a0a8'], water: ['#8a84a0', '#706c8a', '#5a5670'],
    road: '#5e586a', pane: '#383646', near: ['#4a4658', '#545064', '#6a6478'], deck: ['#8a8494', '#6a6476'],
    wall: ['#b8aeb4', '#a0969e', '#8a808a'], floor: ['#948a92', '#847a84', '#746a74'],
    ambient: '#c4b8c8', top: '#4a4a4a', glow: '#000000', vignette: 0.18, mist: 'rgba(235, 215, 225, 0.5)',
    cloud: ['#fff0e4', '#e8c4c0', '#b09ab4'], wire: '#3a3038',
  },
  day: {
    sky: ['#4a8ed8', '#64a0e0', '#86b6e6', '#a8cae8', '#d0dce6'],
    stars: 0, sun: { y: 0.1, r: 10, color: '#fffbe6', halo: 'rgba(255, 250, 220, 0.18)' }, lit: 0, win: 0,
    bld: ['#9aaac4', '#7e90ae', '#c0cce0'], glass: '#b4c6e0', trees: '#3a6a44', bank: '#a09a8c',
    prang: ['#fbf6ec', '#e0d8c8', '#bab0a0'], water: ['#8e8a6c', '#7e7a5e', '#6e6a52'],
    road: '#6a6a70', pane: '#56606e', near: ['#a09486', '#beb29e', '#dcd4c4'], deck: ['#b4b4b8', '#8e8e94'],
    wall: ['#dcd6ca', '#c4beb2', '#aaa498'], floor: ['#b8b0a4', '#a8a094', '#948c82'],
    ambient: '#ffffff', top: '#000000', glow: '#000000', vignette: 0.1, mist: 'rgba(255, 255, 255, 0.22)',
    cloud: ['#ffffff', '#e4ecf4', '#b8c8dc'], wire: '#3a3530',
  },
};
const WIN = ['#ffd890', '#fff2c8', '#bfe0ff', '#ffc070'];

/** The stepped tower: where its wall starts and ends on row y (cubes cut out of it, spiralling up). */
function jagSpan(x0, w, top, base, y) {
  const k = Math.floor((base - y) / 9);
  let l = x0;
  let r = x0 + w;
  if (k > 2) {
    if (k % 4 === 0) l += 6;
    if (k % 4 === 2) r -= 6;
  }
  if (y < top + 18) {
    if (Math.floor((y - top) / 5) % 2) r -= 5;
    else l += 4;
    if (y < top + 6) r -= 4;
  }
  return [l, r];
}

/** A prang on its terraces, lit from the left: tiers narrowing like a corn cob, a trident on top. */
function prang(T, cx, base, h) {
  const step = Math.max(2, Math.round(h * 0.07));
  let y = base;
  for (let i = 0; i < 3; i++) {
    const w = Math.round(h * (0.95 - i * 0.2));
    y -= step;
    px(cx - w / 2, y, w, step, T.prang[1]);
    px(cx - w / 2, y, w, 1, T.prang[0]);
    px(cx + w / 2 - Math.round(w * 0.2), y + 1, Math.round(w * 0.2), step - 1, T.prang[2]);
  }
  const tiers = 9;
  const tierH = Math.max(2, Math.round((h * 0.62) / tiers));
  for (let i = 0; i < tiers; i++) {
    const w = Math.max(3, Math.round(h * 0.34 * (1 - (i / tiers) ** 1.5 * 0.82)));
    const x0 = Math.round(cx - w / 2);
    y -= tierH;
    for (let k = 0; k < w; k++) {
      const f = k / w;
      px(x0 + k, y, 1, tierH, f < 0.3 ? T.prang[0] : f < 0.65 || dith(x0 + k, y, 0.4) ? T.prang[1] : T.prang[2]);
    }
    px(x0 - 1, y + tierH - 1, w + 2, 1, T.prang[2]); // the cornice under each tier
  }
  disc(cx, y, 1.5, T.prang[0]);
  const spire = Math.round(h * 0.12);
  px(cx, y - spire, 1, spire, T.prang[0]);
  px(cx - 1, y - spire + 1, 3, 1, T.prang[0]);
  return y - spire;
}

const curve = (st, x) => {
  const f = (x - st.x0) / (st.x1 - st.x0);
  return st.y0 + (st.y1 - st.y0) * f + st.sag * 4 * f * (1 - f);
};

function buildMap(s, on) {
  const T = s.T;
  const lit = T.lit;
  const lights = [
    { poly: [[0, 0], [W, 0], [W, s.hz], [0, s.hz]], from: [0, 0], to: [0, s.hz], color: T.top },
    // the glow of the city on the haze above the skyline
    { poly: [[0, s.hz - H * 0.32], [W, s.hz - H * 0.32], [W, s.nearTop], [0, s.nearTop]], from: [0, s.nearTop], to: [0, s.hz - H * 0.32], color: T.glow },
    { x: s.moon.x, y: s.moon.y, r: 60, color: T.sun ? '#000000' : '#6a6a78' },
    { x: s.prangX, y: s.hz - s.prangH * 0.5, r: s.prangH * 1.1 * lit, ry: s.prangH * 1.2 * lit, color: '#a8885a' }, // floodlit
    ...s.roadLamps.map((x) => ({ x, y: s.nearTop + 3, r: 34 * lit, ry: 14 * lit, color: '#5a4426' })),
    { x: s.lantern.x, y: s.lantern.y, r: 46 * lit, ry: 30 * lit, color: '#8a5a2c' },
  ];
  if (on && lit > 0) {
    // the festoon overhead washes the whole roof warm
    lights.push({ poly: [[0, s.py - 24], [W, s.py - 24], [W, H], [0, H]], from: [0, s.py - 24], to: [0, H + 90], color: scale('#946a3c', lit) });
    for (const b of s.bulbs) lights.push({ x: b.x, y: b.y, r: 22 * lit, color: '#3a2814' });
  }
  return makeLightmap(T.ambient, lights.filter((l) => !l.r || l.r > 1), { vignette: T.vignette });
}

const catAt = (s) => [s.catX, s.py - 14];
const onGecko = (s, x, y) => Math.abs(x - s.gecko.x) < 8 && Math.abs(y - s.gecko.y) < 7;
const onGlass = (s, x, y) => Math.abs(x - s.glass.x - 2) < 6 && y > s.glass.y - 14 && y < s.glass.y + 4;
function onLights(s, x, y) {
  for (const st of s.strands) if (x >= st.x0 && x <= st.x1 && Math.abs(y - curve(st, x) - 2) < 6) return true;
  return false;
}

const rooftop = {
  id: 'rooftop',
  wide: 3, // three times as wide as it is tall; the camera pans (engine.js)
  name: 'ดาดฟ้ากรุงเทพ',
  en: 'Bangkok rooftop',
  accent: '#b9a2ff',
  sky: {
    native: 'clear',
    kinds: ['clear', 'rain', 'storm', 'fog'],
    open: (s) => [0, 0, W, Math.max(30, Math.round(s.skyTop - 6))],
    ground: (s) => [0, s.floorTop, W, H - s.floorTop],
    react(s, w) {
      s.wet = w.kind === 'rain' || w.kind === 'storm' ? w.level : 0;
      return [];
    },
    onStrike: (s) => stirCat(s.cat, 'startle'),
  },
  init() {
    const r = rng(151);
    const T = TIMES[tod] || TIMES.night;
    const narrow = W < 420;
    const hz = Math.round(H * 0.55); // the far bank: where the towers stand
    const nearTop = Math.round(H * 0.64); // our bank of the river
    const trackY = Math.round(H * 0.69); // the skytrain's deck
    const py = Math.round(H * 0.77); // the top of our parapet
    const floorTop = py + 12;
    const moon = { x: Math.round(W * (narrow ? 0.8 : 0.86)), y: Math.round(H * 0.1) };

    // ---- the far bank: every building is a part with a shape (so nearer ones hide the lit
    // windows of those behind) and the windows lit in it tonight
    const parts = [];
    const beacons = [];
    const winList = [];
    let skyTop = hz;
    const box = (x, w, h, col, tall) => {
      const top = hz - h;
      skyTop = Math.min(skyTop, top);
      const cap = r() < 0.5 ? [x + 2 + Math.floor(r() * 3), Math.max(3, Math.round(w * 0.4)), 2 + Math.floor(r() * 3)] : null;
      const dens = T.win * (0.5 + r());
      const wins = [];
      for (let wy = top + 3; wy < hz - 4; wy += 3) for (let wx = x + 2; wx < x + w - 2; wx += 3) if (r() < dens) wins.push([wx, wy, Math.floor(r() * WIN.length)]);
      if (tall && r() < 0.7) beacons.push({ x: x + Math.round(w / 2), y: top - (cap ? cap[2] : 0) - 1, p: r() * 7 });
      parts.push({
        wins,
        paint() {
          px(x, top, w, h, col);
          px(x, top, 1, h, T.bld[2]);
          if (cap) px(cap[0], top - cap[2], cap[1], cap[2], col);
          if (T.glass) for (let wy = top + 2; wy < hz - 2; wy += 3) px(x + 2, wy, w - 3, 1, dith(x, wy, 0.5) ? T.glass : col);
        },
      });
    };
    // the back row, taller and hazier, then a nearer row
    for (let x = -4; x < W; ) {
      const w = 12 + Math.floor(r() * 20);
      const h = Math.round(H * (0.1 + r() * r() * 0.2));
      box(x, w, h, T.bld[0], h > H * 0.2);
      x += w + Math.floor(r() * 4) - 1;
    }
    // three towers anyone would know the skyline by
    const jagX = Math.round(W * (narrow ? 0.6 : 0.56));
    const jagW = 24;
    const jagH = Math.round(H * 0.4);
    {
      const x0 = jagX - jagW / 2;
      const top = hz - jagH;
      skyTop = Math.min(skyTop, top);
      const wins = [];
      for (let wy = top + 3; wy < hz - 4; wy += 3)
        for (let wx = x0 + 1; wx < x0 + jagW - 2; wx += 3) {
          const [l, rr] = jagSpan(x0, jagW, top, hz, wy);
          if (wx > l && wx + 2 < rr && r() < T.win * 1.1) wins.push([wx, wy, Math.floor(r() * WIN.length)]);
        }
      beacons.push({ x: x0 + 6, y: top - 1, p: r() * 7 });
      parts.push({
        wins,
        paint() {
          for (let y = top; y < hz; y++) {
            const [l, rr] = jagSpan(x0, jagW, top, hz, y);
            px(l, y, rr - l, 1, T.bld[1]);
            px(l, y, 1, 1, T.bld[2]);
            if (T.glass && (y - top) % 3 === 0) px(l + 2, y, rr - l - 3, 1, T.glass);
          }
        },
      });
    }
    const spireX = Math.round(W * (narrow ? 0.34 : 0.3));
    {
      const w = 16;
      const h = Math.round(H * 0.3);
      const x0 = spireX - w / 2;
      const top = hz - h;
      const mast = Math.round(H * 0.06);
      skyTop = Math.min(skyTop, top - 14 - mast);
      const wins = [];
      for (let wy = top + 3; wy < hz - 4; wy += 3) for (let wx = x0 + 2; wx < x0 + w - 2; wx += 3) if (r() < T.win * 1.2) wins.push([wx, wy, Math.floor(r() * WIN.length)]);
      beacons.push({ x: spireX, y: top - 14 - mast, p: r() * 7 });
      parts.push({
        wins,
        paint() {
          px(x0, top, w, h, T.bld[1]);
          px(x0, top, 1, h, T.bld[2]);
          px(x0 + 3, top - 8, w - 6, 8, T.bld[1]);
          px(x0 + 6, top - 14, w - 12, 6, T.bld[1]);
          px(spireX, top - 14 - mast, 1, mast, T.bld[2]);
          if (T.glass) for (let wy = top + 2; wy < hz - 2; wy += 3) px(x0 + 2, wy, w - 3, 1, T.glass);
        },
      });
    }
    const crown = [];
    if (!narrow) {
      const cx = Math.round(W * 0.74);
      const w = 22;
      const h = Math.round(H * 0.25);
      const x0 = cx - w / 2;
      const top = hz - h;
      skyTop = Math.min(skyTop, top - 10);
      const wins = [];
      for (let wy = top + 3; wy < hz - 4; wy += 3) for (let wx = x0 + 2; wx < x0 + w - 2; wx += 3) if (r() < T.win) wins.push([wx, wy, Math.floor(r() * WIN.length)]);
      for (let a = 0; a <= 12; a++) crown.push([Math.round(cx + Math.cos((a / 12) * Math.PI) * (w * 0.5 - 1)), Math.round(top - 1 - Math.sin((a / 12) * Math.PI) * 9)]);
      parts.push({
        wins,
        paint() {
          px(x0, top, w, h, T.bld[1]);
          px(x0, top, 1, h, T.bld[2]);
          for (const [x, y] of crown) px(x, y, 1, top - y, (x + y) % 3 ? T.bld[1] : T.bld[0]);
          if (T.glass) for (let wy = top + 2; wy < hz - 2; wy += 3) px(x0 + 2, wy, w - 3, 1, T.glass);
        },
      });
    }
    for (let x = -6; x < W; ) {
      const w = 14 + Math.floor(r() * 20);
      box(x, w, Math.round(H * (0.04 + r() * 0.08)), T.bld[1], false);
      x += w + Math.floor(r() * 10);
    }
    // the bank itself: trees, the embankment, and the prang with two small ones beside it
    const prangX = Math.round(W * (narrow ? 0.16 : 0.13));
    const prangH = Math.round(H * 0.17);
    const bankTrees = Array.from({ length: Math.ceil(W / 16) }, () => [r() * W, hz - 3 - r() * 4, 4 + r() * 5]);
    parts.push({
      wins: [],
      paint() {
        for (const [x, y, rad] of bankTrees) disc(x, y, rad, T.trees);
        px(0, hz - 3, W, 3, T.bank);
        prang(T, prangX - Math.round(prangH * 0.5), hz - 2, Math.round(prangH * 0.5));
        prang(T, prangX + Math.round(prangH * 0.5), hz - 2, Math.round(prangH * 0.5));
        prang(T, prangX, hz - 2, prangH);
      },
    });
    const far = layer(() => parts.forEach((p) => p.paint()));
    const win = layer(() => {
      for (const p of parts) {
        ctxRef.globalCompositeOperation = 'destination-out';
        p.paint();
        ctxRef.globalCompositeOperation = 'source-over';
        for (const [x, y, c] of p.wins) px(x, y, 2, 1, WIN[c]);
      }
    });
    // the windows that can still be seen, for turning a few off and on
    {
      const d = win.getContext('2d').getImageData(0, 0, W, hz).data;
      for (const p of parts) for (const [x, y] of p.wins) if (x >= 0 && x < W && d[(y * W + x) * 4 + 3]) winList.push([x, y]);
    }

    const sky = layer(() => {
      bands(0, 0, W, nearTop, T.sky);
      if (T.sun) {
        const sy = Math.round(H * T.sun.y);
        haloRing(moon.x, sy, T.sun.r, T.sun.r * 4, T.sun.halo);
        haloRing(moon.x, sy, T.sun.r, T.sun.r * 2, T.sun.halo);
        disc(moon.x, sy, T.sun.r, T.sun.color);
      } else {
        haloRing(moon.x, moon.y, 9, 28, 'rgba(240, 235, 205, 0.1)');
        shadeEllipse(moon.x, moon.y, 9, 9, (nx, ny) => (nx - ny > 0.9 ? '#fffbe6' : nx - ny < -0.8 ? '#d9d3b8' : '#f4f0dc'));
        disc(moon.x - 3, moon.y - 2, 2, '#dcd6bb');
        phaseMoon(moon.x, moon.y, 9);
      }
      if (T.cloud)
        for (const [fx, fy, w, h] of [[0.12, 0.14, 70, 14], [0.5, 0.07, 54, 11], [0.68, 0.24, 84, 15]])
          ctxRef.drawImage(makeCloud(r, w, h, T.cloud), Math.round(W * fx), Math.round(H * fy));
    });
    // thunderheads far beyond the towers: all but invisible until the heat lightning goes off in them
    const heatLit = layer(() => {
      const pal = ['#f0e8ff', '#b8a4e0', '#7a68b0'];
      for (const [fx, w, h] of [[0.02, 150, 34], [0.44, 110, 26], [0.7, 170, 38]]) ctxRef.drawImage(makeCloud(r, w, h, pal), Math.round(W * fx), hz - Math.round(H * 0.1) - h);
      ctxRef.globalCompositeOperation = 'destination-out';
      ctxRef.drawImage(far, 0, 0);
      ctxRef.globalCompositeOperation = 'source-over';
    });

    const water = layer(() => bands(0, hz, W, nearTop - hz, T.water));

    // ---- our bank: the road by the river, shophouse roofs, and the skytrain's deck across them
    const nearWins = [];
    const signs = [];
    const roadLamps = [];
    for (let x = 20; x < W; x += 84) roadLamps.push(x + Math.round(r() * 20));
    const near = layer(() => {
      px(0, nearTop, W, 6, T.road);
      px(0, nearTop, W, 1, T.near[2]);
      for (let x = 0; x < W; x += 9) px(x, nearTop + 3, 4, 1, T.near[2]); // lane marks
      for (let x = -6; x < W; ) {
        const w = 16 + Math.floor(r() * 22);
        const top = nearTop + 6 + Math.floor(r() * Math.max(2, trackY - nearTop - 9));
        const col = T.near[r() < 0.5 ? 0 : 1];
        px(x, top, w, py + 14 - top, col);
        px(x, top, w, 1, T.near[2]);
        if (r() < 0.45) {
          // a water tank on the roof, or an aerial
          const tx = x + 3 + Math.floor(r() * Math.max(1, w - 10));
          px(tx, top - 5, 5, 5, T.near[2]);
          px(tx + 1, top - 6, 3, 1, T.near[2]);
        } else if (r() < 0.4) px(x + Math.floor(w / 2), top - 6, 1, 6, T.near[2]);
        for (let wy = top + 4; wy < py; wy += 7) for (let wx = x + 3; wx < x + w - 4; wx += 6) if (r() < 0.25 + T.win * 0.5) nearWins.push([wx, wy, r() < T.win * 1.1 ? Math.floor(r() * WIN.length) : -1]);
        x += w;
      }
      for (const [wx, wy, c] of nearWins) px(wx, wy, 3, 3, c < 0 || !T.lit ? T.pane : WIN[c]);
      // shop signs, in Thai
      for (const [text, bg, fg, fx] of [
        ['นวดแผนไทย', '#c83a6a', '#fff0f6', 0.2],
        ['ข้าวต้ม 24 ชม.', '#c8402a', '#fff4d0', 0.58],
      ]) {
        if (narrow && fx > 0.5) continue;
        const img = makeSign(text, bg, fg, 8, 3);
        const sg = { img, x: 42 + 86 * Math.round((W * fx - 42) / 86), y: trackY + 9 }; // just clear of a pillar
        signs.push(sg);
        ctxRef.drawImage(img, sg.x, sg.y);
      }
      // the deck, its rail, and the pillars going down between the roofs
      for (let x = 30; x < W; x += 86) {
        px(x, trackY + 4, 6, py - trackY, T.deck[1]);
        px(x - 3, trackY + 4, 12, 2, T.deck[1]);
      }
      px(0, trackY, W, 4, T.deck[0]);
      px(0, trackY + 3, W, 1, T.deck[1]);
      px(0, trackY - 2, W, 1, T.deck[1]);
      for (let x = 0; x < W; x += 12) px(x, trackY - 2, 1, 2, T.deck[1]);
    });
    const nearWin = layer(() => {
      for (const [wx, wy, c] of nearWins) if (c >= 0) px(wx, wy, 3, 3, WIN[c]);
      for (const sg of signs) ctxRef.drawImage(sg.img, sg.x, sg.y);
      ctxRef.globalCompositeOperation = 'destination-out';
      for (let x = 30; x < W; x += 86) px(x - 3, trackY + 4, 12, py - trackY, '#000');
      px(0, trackY - 2, W, 6, '#000');
      ctxRef.globalCompositeOperation = 'source-over';
    });

    // ---- our own roof: parapet, tiles, a water tank and an air conditioner, a frangipani in a
    // pot, a folding table with a glass of Thai tea and a candle in a jar, a red plastic stool
    const tankX = Math.round(W * (narrow ? 0.04 : 0.05));
    const tankW = narrow ? 24 : 30;
    const tankBase = floorTop + 10;
    const tankTop = tankBase - 54;
    const acX = tankX + tankW + 12;
    const acY = floorTop + 2;
    const hasAc = !narrow;
    const potX = Math.round(W * (narrow ? 0.4 : 0.3));
    const potBase = floorTop + 24;
    const tableX = Math.round(W * (narrow ? 0.8 : 0.72));
    const tableY = floorTop + 20;
    const glass = { x: tableX - 9, y: tableY - 1 };
    const lantern = { x: tableX + 6, y: tableY - 5 };
    const catX = Math.round(W * (narrow ? 0.62 : 0.5));
    const flowers = [];
    const roof = layer(() => {
      // the parapet, stained where the rain runs down it
      px(0, py + 1, W, 11, T.wall[1]);
      for (let x = 0; x < W; x++) {
        const run = Math.round(hash(Math.floor(x / 5) * 3.1) * 9);
        if (hash(Math.floor(x / 5)) < 0.3) for (let k = 0; k < run; k++) if (dith(x, py + 1 + k, 0.5 - k / 20)) px(x, py + 1 + k, 1, 1, T.wall[2]);
      }
      px(0, py - 2, W, 3, T.wall[0]);
      px(0, py + 1, W, 1, T.wall[2]);
      // tiles running away to the skyline
      bands(0, floorTop, W, H - floorTop, T.floor);
      for (let k = 1, y = floorTop; y < H; k++, y = floorTop + Math.round(k * k * 0.9 + k * 3)) px(0, y, W, 1, T.floor[2]);
      const vy = hz - 20;
      for (let i = -60; i <= 60; i++) {
        const x0 = W / 2 + i * 12 + 6;
        const x1 = W / 2 + ((i * 12 + 6) * (H - vy)) / (floorTop - vy);
        if (Math.max(x0, x1) < 0 || Math.min(x0, x1) > W) continue;
        stroke(x0, floorTop, x1, H, T.floor[2]);
      }
      // little pots of chillies and basil along the foot of the wall
      for (const fx of narrow ? [0.3] : [0.2, 0.4, 0.6, 0.9]) {
        const x = Math.round(W * fx);
        px(x - 4, floorTop - 2, 8, 6, '#9a5a3c');
        px(x - 5, floorTop - 3, 10, 2, '#b46e4a');
        for (let k = 0; k < 5; k++) disc(x - 5 + k * 2.5, floorTop - 6 - hash(x + k) * 5, 2.4, k % 2 ? '#2e6a3a' : '#3e8046');
        if (hash(x) < 0.6) for (let k = 0; k < 3; k++) px(x - 4 + k * 3, floorTop - 6 - Math.round(hash(x * (k + 1)) * 4), 1, 2, '#e83a2a');
      }
      // the stainless water tank on its stand
      px(tankX + 2, tankBase - 10, 2, 10, '#5a5e68');
      px(tankX + tankW - 4, tankBase - 10, 2, 10, '#5a5e68');
      px(tankX, tankBase - 11, tankW, 2, '#6a6e78');
      for (let i = 0; i < tankW; i++) {
        const f = i / tankW;
        const c = f < 0.12 ? '#9aa2ae' : f < 0.34 ? '#e8ecf2' : f < 0.62 ? '#b4bcc8' : '#7e8694';
        px(tankX + i, tankTop + 3, 1, tankBase - 11 - tankTop - 3, c);
      }
      for (let y = tankTop + 12; y < tankBase - 14; y += 9) px(tankX, y, tankW, 1, 'rgba(60, 66, 80, 0.45)');
      shadeEllipse(tankX + tankW / 2 - 0.5, tankTop + 3, tankW / 2, 3.5, (nx) => (nx < -0.3 ? '#e8ecf2' : nx < 0.4 ? '#c0c8d2' : '#8e96a4'));
      px(tankX + tankW / 2 - 3, tankTop - 2, 6, 3, '#8e96a4');
      // the air conditioner's outdoor unit, its pipes going over the wall
      if (hasAc) {
        px(acX, acY, 32, 20, '#dedcd2');
        px(acX, acY, 32, 1, '#f2f0e8');
        px(acX + 30, acY + 1, 2, 19, '#b8b6ac');
        px(acX + 2, acY + 20, 3, 2, '#5a5a5a');
        px(acX + 27, acY + 20, 3, 2, '#5a5a5a');
        disc(acX + 11, acY + 10, 8, '#3c4048');
        disc(acX + 11, acY + 10, 7, '#23262c');
        for (let k = 0; k < 4; k++) px(acX + 23, acY + 4 + k * 4, 6, 1, '#a8a69c');
        stroke(acX + 32, acY + 6, acX + 40, acY + 6, '#44464e');
        stroke(acX + 40, acY + 6, acX + 40, py - 1, '#44464e');
      }
      // the frangipani: a terracotta pot, grey forking branches, leaves and flowers at the tips
      poly([[potX - 12, potBase - 17], [potX + 12, potBase - 17], [potX + 9, potBase], [potX - 9, potBase]], (x) => (x < potX - 4 ? '#c47650' : x < potX + 5 ? '#a85e3e' : '#8a4a30'));
      px(potX - 13, potBase - 19, 26, 3, '#c47650');
      const tips = [];
      const branch = (x, y, ang, len, d) => {
        const x1 = x + Math.cos(ang) * len;
        const y1 = y + Math.sin(ang) * len;
        stroke(x, y, x1, y1, d ? '#8c857a' : '#7a746a', d > 1 ? 1 : 2);
        if (d >= 2) return tips.push([x1, y1]);
        branch(x1, y1, ang - 0.5 - r() * 0.3, len * 0.72, d + 1);
        branch(x1, y1, ang + 0.45 + r() * 0.3, len * 0.72, d + 1);
      };
      branch(potX, potBase - 19, -Math.PI / 2 + 0.08, Math.round(H * 0.085), 0);
      for (const [x, y] of tips) {
        for (let a = 0; a < 7; a++) {
          const ang = -Math.PI * (0.1 + (a / 6) * 0.8);
          const len = 9 + r() * 5;
          for (let k = 2; k < len; k++) px(x + Math.cos(ang) * k, y + Math.sin(ang) * k * 0.8, k > 3 && k < len - 2 ? 2 : 1, 1, a % 2 ? '#2a6238' : '#3a7a44');
        }
        for (let n = 0; n < 3; n++) {
          const fx = Math.round(x + (r() - 0.5) * 9);
          const fy = Math.round(y - 2 - r() * 5);
          px(fx - 1, fy, 3, 1, '#fff8ec');
          px(fx, fy - 1, 1, 3, '#fff8ec');
          px(fx, fy, 1, 1, '#f6cc5a');
          flowers.push([fx, fy]);
        }
      }
      // the folding table and what is on it
      px(tableX - 1, tableY, 2, 24, '#6a6e78');
      stroke(tableX - 12, tableY + 26, tableX + 12, tableY + 26, '#5a5e68', 2);
      shadeEllipse(tableX, tableY, 20, 4, (nx, ny) => (ny < -0.4 ? '#e4e8ee' : nx > 0.5 ? '#9aa2ae' : '#c2c8d2'));
      px(tableX - 19, tableY + 2, 38, 1, '#7a8290');
      // Thai iced tea: milk on top, a straw, ice
      px(glass.x, glass.y - 10, 5, 10, '#e8823a');
      px(glass.x, glass.y - 10, 5, 3, '#f4c89a');
      px(glass.x + 1, glass.y - 8, 1, 1, '#fff4e4');
      px(glass.x + 3, glass.y - 6, 1, 1, '#fbd6b0');
      px(glass.x, glass.y - 10, 1, 10, 'rgba(255, 255, 255, 0.35)');
      stroke(glass.x + 3, glass.y - 9, glass.x + 6, glass.y - 15, '#f2f2f2');
      // a plate of mango and sticky rice
      shadeEllipse(tableX + 13, tableY - 1, 6, 2, () => '#f4f0e8');
      px(tableX + 10, tableY - 3, 4, 2, '#f6c23a');
      px(tableX + 14, tableY - 3, 3, 2, '#fbf6ea');
      // the candle jar
      px(lantern.x - 2, lantern.y, 5, 5, 'rgba(210, 225, 235, 0.55)');
      px(lantern.x - 2, lantern.y + 4, 5, 1, '#9aa6b0');
      px(lantern.x, lantern.y + 2, 1, 2, '#f4eedc');
      // a red plastic stool
      const sx = tableX + (narrow ? -30 : 30);
      shadeEllipse(sx, tableY + 9, 8, 2.5, (nx, ny) => (ny < -0.3 ? '#f0685a' : '#d8443a'));
      stroke(sx - 6, tableY + 10, sx - 8, tableY + 25, '#b8342c', 2);
      stroke(sx + 6, tableY + 10, sx + 8, tableY + 25, '#a02a24', 2);
      px(sx - 7, tableY + 18, 14, 1, '#b8342c');
    });

    // the festoon over our heads, nearest of all
    const strands = [{ x0: -6, y0: Math.round(H * 0.02), x1: W + 6, y1: Math.round(H * 0.07), sag: H * 0.1 }];
    if (!narrow) strands.push({ x0: -6, y0: Math.round(H * 0.2), x1: Math.round(W * 0.62), y1: -8, sag: H * 0.07 });
    const bulbs = [];
    strands.forEach((st, i) => {
      for (let x = st.x0 + 14; x < st.x1 - 6; x += narrow ? 14 : 17) bulbs.push({ x, y: Math.round(curve(st, x)) + 2, st: i, p: r() * 7 });
    });

    const s = {
      T,
      narrow,
      hz,
      nearTop,
      trackY,
      py,
      floorTop,
      skyTop,
      moon,
      prangX,
      prangH,
      sky,
      far,
      win,
      winList,
      heatLit,
      water,
      near,
      nearWin,
      roof,
      roadLamps,
      beacons,
      crown,
      strands,
      bulbs,
      flowers,
      glass,
      lantern,
      catX,
      hasAc,
      acX,
      acY,
      fg: document.createElement('canvas'),
      fgOut: document.createElement('canvas'),
      stars: makeStars(r, W * 0.16, hz * 0.6, ['#cfd8ff', '#ffe7b0', '#9fb0e0']),
      mist: makeMist(hz - Math.round(H * 0.14), hz - 6, hz + 6, T.mist, 0.75, W + 60),
      prangGlow: makeGlow(prangX, hz - prangH * 0.5, prangH, prangH * 0.8, 'rgba(255, 200, 120, 0.06)', 4),
      bulbGlow: glowSprite(7, 'rgba(255, 196, 120, 0.9)', 0.55),
      redGlow: glowSprite(4, 'rgba(255, 70, 50, 0.9)', 0.6),
      lampGlow: glowSprite(6, 'rgba(255, 190, 110, 0.9)', 0.3),
      // what a thing drawn after the light pass looks like in this light
      C: {
        train: tint('#e4e6ea', T.ambient),
        trainRoof: tint('#b8bcc4', T.ambient),
        stripe: tint('#2e9a5a', T.ambient),
        under: tint('#2a2c34', T.ambient),
        pane: tint('#506070', T.ambient),
        hull: tint('#ece8de', T.ambient),
        hullDark: tint('#3a5a8a', T.ambient),
        flag: tint('#f08030', T.ambient),
        plane: T.lit > 0.5 ? '#1a1e2a' : '#eef0f4',
        dark: tint(T.bld[1], T.ambient),
        cars: ['#e85a5a', '#f2f2f2', '#f2c14e', '#4a8ae0', '#e86aa8', '#5fb06b'].map((c) => tint(c, T.ambient)),
      },
      lightsOn: true,
      cars: [],
      train: null,
      trainDir: 1,
      trainWait: 12 * 8,
      boat: null,
      plane: null,
      heat: 0,
      show: 0,
      breeze: 0,
      wet: 0,
      petals: [],
      gecko: { x: tankX + Math.round(tankW * 0.62), y: tankTop + 22, ty: tankTop + 22, lo: tankTop + 14, hi: tankBase - 22, call: -1, n: 0, wait: 12 * 20 },
      cat: catMind(),
      ev: { wait: 12 * 6, last: null },
    };
    s.fg.width = s.fgOut.width = W;
    s.fg.height = s.fgOut.height = H;
    s.mapOn = buildMap(s, true);
    s.mapOff = null;
    s.lightmap = s.mapOn;
    for (let i = 0; i < W / 60; i++) s.cars.push({ x: hash(i * 5.3) * W, dir: i % 2 ? 1 : -1, v: 1.2 + hash(i * 2.9), c: i });
    return s;
  },
  update(s) {
    // traffic on the river road
    if (Math.random() < (s.T.lit > 0.5 ? 0.07 : 0.1)) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      s.cars.push({ x: dir > 0 ? -8 : W + 8, dir, v: 1.2 + Math.random(), c: Math.floor(Math.random() * 6) });
    }
    for (const c of s.cars) c.x += c.v * c.dir;
    s.cars = s.cars.filter((c) => c.x > -12 && c.x < W + 12);
    // the skytrain, every half a minute or so, one way and then the other
    if (!s.train && --s.trainWait <= 0) runTrain(s);
    if (s.train) {
      s.train.x += 4.5 * s.train.dir;
      if (s.train.x < -TRAIN_LEN - 8 || s.train.x > W + 8) {
        s.train = null;
        s.trainWait = 12 * (25 + Math.random() * 40);
      }
    }
    if (s.boat) {
      s.boat.x += (s.boat.cruise ? 0.5 : 1.1) * s.boat.dir;
      if (s.boat.x < -90 || s.boat.x > W + 90) s.boat = null;
    }
    if (s.plane) {
      s.plane.x += s.plane.vx;
      s.plane.y += s.plane.vy;
      if (s.plane.x < -30) s.plane = null;
    }
    if (s.heat > 0) s.heat--;
    if (s.show > 0) s.show--;
    if (s.breeze > 0) s.breeze--;
    for (const p of s.petals) {
      if (++p.f < 0) continue;
      if (p.y < p.land) {
        p.y += p.vy;
        p.x += Math.sin(p.f / 4 + p.p) * 0.7 + (s.breeze > 0 ? 0.5 : 0);
      } else p.rest++;
    }
    s.petals = s.petals.filter((p) => p.rest < 12 * 40);
    // the gecko: a few steps up or down the tank now and then, and its call
    const g = s.gecko;
    if (g.call >= 0) {
      if (++g.call > 8 + g.n * 12.6 + 6) g.call = -1;
    } else if (--g.wait <= 0) {
      g.wait = 12 * (15 + Math.random() * 30);
      g.ty = g.lo + Math.random() * (g.hi - g.lo);
    }
    g.y += Math.max(-0.5, Math.min(0.5, g.ty - g.y));
    stepCat(s.cat);
    if (--s.ev.wait <= 0) {
      const pick = EVENTS.filter((e) => e !== s.ev.last);
      const e = pick[Math.floor(Math.random() * pick.length)];
      start(s, e);
      s.ev.last = e;
      s.ev.wait = 12 * (20 + Math.random() * 40);
    }
  },
  sound: () => ({}),
  hot(s, x, y) {
    return onCat(...catAt(s), x, y) || onGecko(s, x, y) || onGlass(s, x, y) || onLights(s, x, y);
  },
  poke(s, x, y) {
    if (onCat(...catAt(s), x, y)) petCat(s.cat, ...catAt(s));
    else if (onGecko(s, x, y)) call(s);
    else if (onGlass(s, x, y)) sfx('clink'); // the ice in the tea
    else if (onLights(s, x, y)) {
      s.lightsOn = !s.lightsOn;
      s.lightmap = s.lightsOn ? s.mapOn : (s.mapOff ||= buildMap(s, false));
      sfx('switch');
    }
  },
  draw(s, t) {
    const T = s.T;
    const C = s.C;
    const { hz, nearTop, trackY } = s;
    const lit = T.lit;
    const { x: vx } = look(t);
    const depth = nearTop - hz;
    const flick = (p) => 0.75 + 0.25 * Math.sin(t / 120 + p * 5) * Math.sin(t / 77 + p);

    ctxRef.drawImage(s.sky, 0, 0);
    if (T.stars) {
      ctxRef.globalAlpha = T.stars;
      drawStars(s.stars, t);
      ctxRef.globalAlpha = 1;
    }
    ctxRef.drawImage(s.far, 0, 0);
    ctxRef.drawImage(s.mist, Math.round(-30 + Math.sin(t / 11000) * 24), 0);

    // the river, with the far bank upside down in it
    ctxRef.drawImage(s.water, 0, 0);
    ctxRef.globalAlpha = 0.3;
    for (let k = 0; k < depth; k++) {
      const sy = hz - 1 - Math.round(k * 1.6);
      if (sy < 0) break;
      ctxRef.drawImage(s.far, 0, sy, W, 1, Math.round(Math.sin(t / 600 + k * 0.7) * (1 + k * 0.06)), hz + k, W, 1);
    }
    ctxRef.globalAlpha = 1;
    for (let i = 0; i < W / 7; i++) {
      const x = Math.round((hash(i * 4.3) * W + t / (50 + hash(i) * 50)) % W);
      px(x, hz + 2 + Math.floor(hash(i * 7.7) * (depth - 3)), 3 + Math.round(hash(i * 2.1) * 5), 1, 'rgba(200, 210, 255, 0.1)');
    }
    ctxRef.drawImage(s.near, 0, 0);

    // ---- light pass: a dark city under its own glow
    applyLight(s.lightmap);

    // heat lightning, silent, inside the clouds beyond the towers
    if (T.stars) {
      const f = s.heat > 0 ? (hash(Math.floor(s.heat / 2) * 9.7) > 0.55 ? 0.35 + hash(s.heat) * 0.5 : 0.08) : 0.05;
      ctxRef.globalAlpha = f;
      ctxRef.drawImage(s.heatLit, 0, 0);
      ctxRef.globalAlpha = 1;
    }
    if (lit > 0) {
      // every lit window, a few of them going dark or coming back as we watch
      ctxRef.drawImage(s.win, 0, 0);
      const n = s.winList.length;
      if (n) for (let i = 0; i < 10; i++) px(...s.winList[Math.floor(hash(Math.floor(t / 2600) * 13.1 + i * 7.3) * n)], 2, 1, C.dark);
      ctxRef.globalAlpha = lit * (1 + 0.4 * beat.kick);
      ctxRef.drawImage(s.prangGlow, 0, 0);
      ctxRef.globalAlpha = 1;
      // and all of it again in the water, pulled into streaks
      ctxRef.globalAlpha = 0.5;
      for (let k = 0; k < depth; k++) {
        const sy = hz - 4 - Math.round(k * 1.6);
        if (sy < 0) break;
        ctxRef.drawImage(s.win, 0, sy, W, 1, Math.round(Math.sin(t / 500 + k * 0.9) * (1 + k * 0.08)), hz + k, W, 2);
      }
      ctxRef.globalAlpha = 1;
      // the crowned tower, gold most nights, every colour when it runs its show
      for (let i = 0; i < s.crown.length; i++) {
        const [x, y] = s.crown[i];
        px(x, y, 1, 2, s.show > 0 ? `hsl(${Math.round(t / 14 + i * 28) % 360}, 95%, 68%)` : '#ffe3a0');
      }
      // red lights on the tall ones, blinking slowly, each in its own time
      for (const b of s.beacons) {
        if (Math.sin(t / 650 + b.p) < 0.35) continue;
        ctxRef.drawImage(s.redGlow, b.x - 4, b.y - 4);
        px(b.x, b.y, 1, 1, '#ff5a40');
        const ry = hz + Math.round((hz - b.y) / 1.6);
        if (ry < nearTop - 2) px(b.x, ry, 1, 2, 'rgba(255, 80, 60, 0.3)');
      }
      ctxRef.globalAlpha = Math.min(1, lit * 1.1);
      ctxRef.drawImage(s.nearWin, 0, 0);
      ctxRef.globalAlpha = 1;
    }

    // a boat on the river: a dinner cruise strung with lights after dark, the express boat by day
    if (s.boat) {
      const { dir, cruise } = s.boat;
      const bx = Math.round(s.boat.x);
      const by = hz + Math.round(depth * 0.6);
      const len = cruise ? 34 : 22;
      poly([[bx - len, by - 4], [bx + len, by - 4], [bx + len + dir * 5, by - 7], [bx + len - 3, by], [bx - len + 3, by]], cruise ? C.hull : C.hullDark);
      px(bx - len + 4, by - 9, len * 2 - 10, 5, C.hull);
      px(bx - len + 2, by - 10, len * 2 - 6, 1, C.trainRoof);
      if (cruise) {
        px(bx - len + 10, by - 14, len * 2 - 24, 4, C.hull);
        for (let x = bx - len + 6; x < bx + len - 6; x += 4) {
          px(x, by - 8, 2, 2, '#ffd890');
          px(x + Math.round(Math.sin(t / 300 + x)), by + 2, 2, 3, 'rgba(255, 200, 120, 0.3)');
        }
        for (let x = bx - len + 3, i = 0; x < bx + len - 2; x += 3, i++) px(x, by - 15 + ((i + Math.floor(t / 500)) % 2), 1, 1, ['#ff7a6a', '#ffe08a', '#8ad8ff', '#a8f08a'][i % 4]);
      } else {
        for (let x = bx - len + 6; x < bx + len - 6; x += 5) px(x, by - 8, 3, 2, C.pane);
        px(bx - dir * (len - 4), by - 16, 1, 7, C.under);
        px(bx - dir * (len - 4) + (dir > 0 ? -5 : 1), by - 16, 5, 3, C.flag);
      }
      for (let k = 1; k < 5; k++) px(bx - dir * (len + k * 6), by - 1 + (k % 2), 4, 1, 'rgba(230, 236, 255, 0.25)'); // its wake
    }
    // traffic: bodies by day, head and tail lights after dark
    for (const c of s.cars) {
      const x = Math.round(c.x);
      const y = nearTop + (c.dir > 0 ? 1 : 3);
      px(x - 3, y, 6, 2, C.cars[c.c % 6]);
      if (lit > 0.2) {
        px(x + c.dir * 3, y + 1, 1, 1, '#fff6d8');
        px(x + (c.dir > 0 ? 4 : -5), y + 1, 2, 1, 'rgba(255, 240, 200, 0.35)');
        px(x - c.dir * 3, y + 1, 1, 1, '#ff4030');
      }
    }
    // the skytrain
    if (s.train) {
      const { dir } = s.train;
      const x0 = Math.round(s.train.x);
      const ty = trackY - 10;
      for (let i = 0; i < 4; i++) {
        const cx = x0 + i * (CAR + 2);
        px(cx, ty, CAR, 8, C.train);
        px(cx + 1, ty - 1, CAR - 2, 1, C.trainRoof);
        px(cx, ty + 6, CAR, 1, C.stripe);
        px(cx + 2, ty + 8, CAR - 4, 1, C.under);
        for (let w = 0; w < 5; w++) px(cx + 3 + w * 5, ty + 2, 4, 3, lit > 0.2 ? '#e8f4ff' : C.pane);
        px(cx + 14, ty + 1, 1, 6, C.trainRoof); // doors
      }
      if (lit > 0.2) {
        const front = dir > 0 ? x0 + TRAIN_LEN : x0 - 1;
        px(front, ty + 4, 1, 2, '#fff6d8');
        px(dir > 0 ? front + 1 : front - 3, ty + 4, 3, 2, 'rgba(255, 246, 216, 0.35)');
        px(dir > 0 ? x0 - 1 : x0 + TRAIN_LEN, ty + 4, 1, 2, '#ff4030');
      }
    }
    // a plane on its way down to the airport
    if (s.plane) {
      const x = Math.round(s.plane.x);
      const y = Math.round(s.plane.y);
      px(x, y, 10, 2, C.plane);
      px(x + 3, y - 1, 4, 4, C.plane);
      px(x + 9, y - 2, 2, 2, C.plane);
      if (Math.sin(t / 380 + s.plane.p) > 0.2) px(x + 5, y + 2, 1, 1, '#ff4030');
      if (Math.floor(t / 90) % 12 === 0) px(x + 10, y - 2, 1, 1, '#ffffff');
      if (lit > 0.3) {
        ctxRef.drawImage(s.bulbGlow, x - 8, y - 6);
        px(x - 1, y, 2, 2, '#fffbe6');
      }
    }

    // ---- our own roof, lit on its own so the city's lights stay behind it
    const g = s.gecko;
    s.fg.getContext('2d').clearRect(0, 0, W, H);
    drawInto(s.fg, () => {
      ctxRef.drawImage(s.roof, 0, 0);
      if (s.hasAc) {
        // the fan going round behind its grille
        const a = t / 110;
        for (let k = 0; k < 3; k++) stroke(s.acX + 11, s.acY + 10, s.acX + 11 + Math.cos(a + k * 2.094) * 6, s.acY + 10 + Math.sin(a + k * 2.094) * 6, '#5a606c');
        for (let k = -6; k <= 6; k += 3) px(s.acX + 4, s.acY + 10 + k, 14, 1, 'rgba(20, 22, 28, 0.55)');
      }
      // the gecko, head up, throat going when it calls
      const gx = g.x;
      const gy = Math.round(g.y);
      px(gx, gy - 4, 2, 7, '#8a9a8a');
      px(gx - 1, gy - 6, 4, 3, '#9aaa98');
      px(gx, gy + 3, 1, 3, '#8a9a8a');
      px(gx + 1, gy + 5, 1, 2, '#8a9a8a');
      const step = Math.abs(g.ty - g.y) > 0.3 && Math.floor(t / 120) % 2 ? 1 : 0;
      px(gx - 2, gy - 3 + step, 2, 1, '#7a8a7a');
      px(gx + 2, gy - 2 - step, 2, 1, '#7a8a7a');
      px(gx - 2, gy + 1 - step, 2, 1, '#7a8a7a');
      px(gx + 2, gy + 2 + step, 2, 1, '#7a8a7a');
      px(gx, gy - 2, 1, 1, '#e8704a');
      px(gx + 1, gy + 1, 1, 1, '#e8704a');
      if (g.call >= 8) {
        const ph = (g.call - 8) % 12.6;
        if (Math.floor((g.call - 8) / 12.6) < g.n && ph < 6) px(gx - 2, gy - 5, 1, 2, '#e8dcb0');
      }
      for (const p of s.petals) {
        if (p.f < 0) continue;
        const x = Math.round(p.x);
        const y = Math.round(Math.min(p.y, p.land));
        const spin = p.y < p.land && Math.floor(p.f / 3) % 2;
        px(x - 1, y, 3, 1, '#fff8ec');
        if (!spin) px(x, y - 1, 1, 3, '#fff8ec');
        px(x, y, 1, 1, '#f6cc5a');
      }
      hdCat(s.catX, s.py - 14, t, undefined, s.cat.pose);
    });
    ctxRef.drawImage(lightLayer(s.fg, s.lightmap, s.fgOut), 0, 0);

    // the candle in its jar
    if (lit > 0) {
      ctxRef.globalAlpha = lit * flick(1.7);
      ctxRef.drawImage(s.lampGlow, s.lantern.x - 6, s.lantern.y - 5);
      ctxRef.globalAlpha = 1;
      px(s.lantern.x, s.lantern.y, 1, 2, Math.sin(t / 90) > 0 ? '#ffe08a' : '#ffb040');
    }

    // the festoon, swaying a little (more in a breeze); click a bulb to switch it off
    const ox = -Math.round(vx * 4);
    const sway = (s.breeze > 0 ? 2.6 : 1) * Math.sin(t / 1700);
    const on = s.lightsOn && lit > 0.05;
    s.strands.forEach((st, i) => {
      for (let x = Math.max(-4, st.x0); x <= Math.min(W + 4, st.x1); x++) {
        const f = (x - st.x0) / (st.x1 - st.x0);
        px(x + ox, Math.round(curve(st, x) + sway * 4 * f * (1 - f) * (i ? -1 : 1)), 1, 1, T.wire);
      }
    });
    for (const b of s.bulbs) {
      const st = s.strands[b.st];
      const f = (b.x - st.x0) / (st.x1 - st.x0);
      const bx = b.x + ox;
      const by = Math.round(curve(st, b.x) + sway * 4 * f * (1 - f) * (b.st ? -1 : 1));
      px(bx, by + 1, 1, 2, T.wire);
      if (on) {
        ctxRef.globalAlpha = Math.min(1, lit * (0.6 + 0.4 * flick(b.p)) * (1 + 0.6 * beat.kick));
        ctxRef.drawImage(s.bulbGlow, bx - 7, by - 3);
        ctxRef.globalAlpha = 1;
        px(bx - 1, by + 3, 3, 3, '#ffcf80');
        px(bx, by + 3, 1, 2, '#fff4d0');
      } else {
        px(bx - 1, by + 3, 3, 3, lit > 0.5 ? '#2c2824' : '#e8e2d4');
        px(bx - 1, by + 3, 1, 1, lit > 0.5 ? '#4a443c' : '#ffffff');
      }
    }
    drawCatHearts(s.cat);
  },
};

export default rooftop;
