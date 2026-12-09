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
  makeSign,
  glowSprite,
  hash,
  tod,
  sfx,
  phaseMoon,
  beat,
} from './kit.js';
import { hdCat, catMind, stepCat, stirCat, petCat, onCat, drawCatHearts } from './animals.js';
import { drawWeather } from './weather.js';

// Little things that go by the window now and then (one every 20 to 50 seconds, never the same
// twice running): a country station with its lamps on, a level crossing with its bells, a train
// the other way, a steel bridge over a river, a tunnel, the horn from the engine far ahead.
const EVENTS = ['station', 'crossing', 'express', 'bridge', 'tunnel', 'horn', 'cat', 'station', 'crossing'];
const STATIONS = ['ดอยหมอก', 'บ้านทุ่งดาว', 'ห้วยน้ำใส', 'ปากคลอง'];
const NEAR = 8; // pixels a step, for things right beside the track

function start(s, e) {
  if (e === 'cat') return stirCat(s.cat, Math.random() < 0.5 ? 'look' : 'yawn');
  if (e === 'horn') return sfx('whistle');
  if (s.pass) return;
  const x = s.win.x + s.win.w + 30;
  if (e === 'station') {
    const name = STATIONS[Math.floor(Math.random() * STATIONS.length)];
    s.pass = { kind: e, x, len: 460, sign: makeSign('สถานี' + name, '#f4f0e4', '#1c2a4a', 9, 5) };
  } else if (e === 'crossing') {
    s.pass = { kind: e, x, len: 90 };
    sfx('crossing');
  } else if (e === 'express') {
    s.pass = { kind: e, x, len: 1500, v: 30 };
    sfx('pass');
  } else if (e === 'bridge') s.pass = { kind: e, x, len: NEAR * 12 * 5 };
  else if (e === 'tunnel') s.pass = { kind: e, x, len: NEAR * 12 * 5 + s.win.w };
}

// ------------------------------------------------------------------ scene: night train

// A second-class sleeper going north through the night, seen from the aisle: the big window
// between two facing seats, a folding table under it, a fan on the ceiling, a cat asleep on
// the seat. Night is the original: paddies and sugar palms under the moon, a village light now
// and then, the telegraph wires rising and falling. Dusk is the last of the sun on the fields,
// dawn is mist over them, and by day it is green all the way to the hills.
const TIMES = {
  night: {
    sky: ['#070b1e', '#0e1634', '#1a2250', '#2a2c62'], stars: 1, moon: true, lit: 1,
    far: '#1a2046', mid: '#121a34', field: ['#0e1a2a', '#0c1626', '#0a1220'], paddy: 'rgba(170, 190, 255, 0.16)',
    near: '#070a14', steel: '#0c0e18', water: ['#101a40', '#0c1434'], plat: ['#4a4a58', '#32323e'],
    ambient: '#39406a', shaft: '#2a3458', glass: 0.1,
  },
  dusk: {
    sky: ['#232050', '#6a4078', '#c85a68', '#f6a25a'], stars: 0.2, sun: { y: 0.52, r: 12, color: '#ffb470', halo: 'rgba(255, 160, 90, 0.16)' }, lit: 0.8,
    far: '#5a3a68', mid: '#3a2a4c', field: ['#4a3a4a', '#3a2e40', '#2c2434'], paddy: 'rgba(255, 190, 140, 0.25)',
    near: '#18121e', steel: '#1c1622', water: ['#8a4a6a', '#4a3060'], plat: ['#6a5a62', '#4a3e48'],
    ambient: '#8a7488', shaft: '#5a3a2a', glass: 0.06,
  },
  dawn: {
    sky: ['#3a4270', '#8a7c9c', '#e0b0a4', '#f8dcc0'], stars: 0, sun: { y: 0.5, r: 10, color: '#ffe6cc', halo: 'rgba(255, 220, 190, 0.16)' }, lit: 0.25, mist: 'rgba(240, 225, 232, 0.5)',
    far: '#8a84a4', mid: '#6a6a88', field: ['#6e7a7a', '#5e6c6a', '#4e5c5a'], paddy: 'rgba(255, 235, 225, 0.3)',
    near: '#2e3440', steel: '#3a3e4c', water: ['#b0a4b8', '#847c9a'], plat: ['#9a949c', '#7a747e'],
    ambient: '#b4aab8', shaft: '#4a4038', glass: 0.03,
  },
  day: {
    sky: ['#4a94e0', '#70aee8', '#a0cbee', '#d0e4f2'], stars: 0, sun: { y: 0.12, r: 9, color: '#fffbe6', halo: 'rgba(255, 250, 220, 0.2)' }, lit: 0,
    far: '#7a9cba', mid: '#4a7c58', field: ['#7ab45a', '#68a24e', '#588e44'], paddy: 'rgba(230, 245, 255, 0.35)',
    near: '#2a5a34', steel: '#4a4e58', water: ['#5a9ac8', '#3e7cb0'], plat: ['#b8b4ac', '#98948c'],
    ambient: '#dcd8d0', shaft: '#3a382c', glass: 0,
  },
};

/** A sugar palm, the tree of the paddy dikes: a thin trunk and a round head of stiff fans. */
function palm(x, base, h, col) {
  px(x, base - h, 1 + (h > 16 ? 1 : 0), h, col);
  const r = Math.max(3, Math.round(h * 0.28));
  for (let a = 0; a < 9; a++) {
    const ang = (a / 9) * Math.PI * 2;
    stroke(x, base - h, x + Math.cos(ang) * r, base - h + Math.sin(ang) * r * 0.8, col);
  }
  disc(x, base - h, r * 0.5, col);
}

function buildMap(s, on) {
  const T = s.T;
  const { win } = s;
  const lit = T.lit;
  const lights = [
    // what comes in through the window falls on the table and the floor
    { x: win.x + win.w / 2, y: s.wy1 + 16, r: win.w * 0.62, ry: H * 0.4, color: T.shaft },
    { x: win.x + win.w / 2, y: win.y + win.h / 2, r: win.w * 0.7, ry: win.h * 0.9, color: T.shaft },
    // the night light in the ceiling
    { x: W / 2, y: 0, r: W * 0.5 * Math.max(0.3, lit), ry: H * 0.3, color: lit > 0.5 ? '#1c2440' : '#30302c' },
  ];
  if (on && lit > 0) lights.push({ x: (s.lamp.x + s.catX) / 2, y: s.lamp.y + 80, r: 80 * lit, ry: 130 * lit, color: '#b88a50' }, { x: s.lamp.x, y: s.lamp.y + 4, r: 26 * lit, color: '#7a5a30' });
  return makeLightmap(T.ambient, lights, { vignette: 0.3 });
}

const catAt = (s) => [s.catX, s.seatTop - 12];
const onLamp = (s, x, y) => Math.abs(x - s.lamp.x) < 9 && Math.abs(y - s.lamp.y) < 9;
const onFan = (s, x, y) => Math.hypot(x - s.fan.x, y - s.fan.y) < 15;
const onMug = (s, x, y) => Math.abs(x - s.mug.x - 3) < 7 && y > s.mug.y - 12 && y < s.mug.y + 3;

const train = {
  id: 'train',
  name: 'รถไฟกลางคืน',
  en: 'Night train',
  accent: '#8fb4ff',
  sky: {
    native: 'clear',
    kinds: ['clear', 'rain', 'storm', 'fog'],
    area: (s) => [[s.win.x, s.win.y, s.win.w, s.win.h]],
    open: (s) => [s.win.x, s.win.y, s.win.w, Math.round(s.win.h * 0.3)],
    inline: true,
    react: () => [],
    onStrike: (s) => stirCat(s.cat, 'startle'),
  },
  init() {
    const r = rng(207);
    const T = TIMES[tod] || TIMES.night;
    const narrow = W < 420;
    const wx = Math.round(W * (narrow ? 0.07 : 0.2));
    const win = { x: wx, y: Math.round(H * 0.15), w: W - wx * 2, h: Math.round(H * 0.46) };
    const wy1 = win.y + win.h;
    const hz = win.y + Math.round(win.h * 0.56); // the horizon outside
    const TW = Math.ceil(W * 1.6); // every strip of country is this wide, and joins up with itself
    const per = (x, n, ph) => Math.sin((x / TW) * Math.PI * 2 * n + ph);
    const strip = (draw) => {
      const g = document.createElement('canvas');
      g.width = TW;
      g.height = H;
      drawInto(g, draw);
      return g;
    };
    // drawn at x and again one width on, so whatever hangs over an edge comes back on the other
    const twice = (x, fn) => {
      fn(x);
      fn(x - TW);
    };

    const sunX = win.x + Math.round(win.w * 0.74);
    const moon = { x: sunX, y: win.y + Math.round(win.h * 0.2) };
    const sky = layer(() => {
      bands(win.x, win.y, win.w, hz - win.y + 2, T.sky);
      if (T.sun) {
        const sy = win.y + Math.round(win.h * T.sun.y);
        haloRing(sunX, sy, T.sun.r, T.sun.r * 4, T.sun.halo);
        haloRing(sunX, sy, T.sun.r, T.sun.r * 2, T.sun.halo);
        disc(sunX, sy, T.sun.r, T.sun.color);
      } else {
        haloRing(moon.x, moon.y, 8, 26, 'rgba(240, 235, 205, 0.1)');
        shadeEllipse(moon.x, moon.y, 8, 8, (nx, ny) => (nx - ny > 0.9 ? '#fffbe6' : nx - ny < -0.8 ? '#d9d3b8' : '#f4f0dc'));
        disc(moon.x - 3, moon.y - 2, 2, '#dcd6bb');
        phaseMoon(moon.x, moon.y, 8);
      }
    });
    // far hills, hardly moving
    const far = strip(() => {
      for (let x = 0; x < TW; x++) {
        const h = Math.round(win.h * (0.17 + 0.07 * per(x, 2, 1) + 0.04 * per(x, 5, 2) + 0.02 * per(x, 11, 4)));
        px(x, hz - h, 1, h + 2, T.far);
        for (let k = 0; k < 6; k++) if (dith(x, hz - k, 0.6 - k * 0.1)) px(x, hz - k, 1, 1, T.sky[T.sky.length - 1]); // haze at their feet
      }
    });
    // nearer hills, with the tree line and a few sugar palms on it
    const mid = strip(() => {
      for (let x = 0; x < TW; x++) {
        const h = Math.round(win.h * (0.06 + 0.035 * per(x, 3, 0.5) + 0.02 * per(x, 7, 3)));
        px(x, hz - h, 1, h + 2, T.mid);
      }
      for (let i = 0; i < TW / 9; i++) twice(r() * TW, (x) => disc(x, hz - 2 - r() * 3, 3 + r() * 4, T.mid));
      for (let i = 0; i < TW / 70; i++) {
        const h = 12 + r() * 12;
        twice(Math.round(r() * TW), (x) => palm(x, hz + 1, Math.round(h), T.mid));
      }
    });
    // the paddies: dikes, standing water that catches the sky, houses on stilts, a lamp on a lane
    const fieldLights = [];
    const field = strip(() => {
      bands(0, hz, TW, wy1 - hz, T.field);
      for (let i = 0; i < TW / 5; i++) {
        const y = hz + 2 + Math.floor(r() * r() * (wy1 - hz - 4));
        twice(Math.round(r() * TW), (x) => px(x, y, 4 + Math.round(((y - hz) / (wy1 - hz)) * 16), 1, T.paddy));
      }
      for (let i = 0; i < TW / 60; i++) {
        const y = hz + 3 + Math.floor(r() * (wy1 - hz) * 0.5);
        const k = (y - hz) / (wy1 - hz);
        const x0 = Math.round(r() * TW);
        if (r() < 0.55) {
          // a house on stilts under its trees
          const w = Math.round(10 + k * 16);
          const h = Math.round(6 + k * 8);
          twice(x0, (x) => {
            disc(x - w * 0.4, y - h, h * 0.9, T.mid);
            disc(x + w * 0.9, y - h * 0.8, h * 0.7, T.mid);
            px(x, y - h, w, Math.round(h * 0.6), T.near);
            poly([[x - 2, y - h], [x + w + 2, y - h], [x + w * 0.5, y - h * 1.7]], T.near);
            px(x + 1, y - h * 0.4, 1, Math.round(h * 0.4), T.near);
            px(x + w - 2, y - h * 0.4, 1, Math.round(h * 0.4), T.near);
          });
          if (r() < 0.75) fieldLights.push({ x: x0 + Math.round(w * 0.3), y: y - Math.round(h * 0.8), w: 2, c: r() < 0.3 ? '#bfe0ff' : '#ffd890' });
        } else {
          const h = Math.round(10 + k * 22);
          twice(x0, (x) => palm(x, y, h, T.near));
          if (r() < 0.5) {
            twice(x0 + 14, (x) => px(x, y - Math.round(h * 0.6), 1, Math.round(h * 0.6), T.near));
            fieldLights.push({ x: x0 + 14, y: y - Math.round(h * 0.6) - 1, w: 1, c: '#ffe2a0', glow: true });
          }
        }
      }
    });
    // right by the line: banana trees, tall grass, a hut now and then
    const NW = TW * 2;
    const near = (() => {
      const g = document.createElement('canvas');
      g.width = NW;
      g.height = H;
      drawInto(g, () => {
        for (let x = 0; x < NW; x++) {
          const h = Math.round(5 + 3 * Math.sin((x / NW) * Math.PI * 2 * 9) + 2 * Math.sin((x / NW) * Math.PI * 2 * 31 + 2) + hash(x * 1.7) * 3);
          px(x, wy1 - h, 1, h, T.near);
        }
        for (let i = 0; i < NW / 120; i++) {
          const x = Math.round(r() * (NW - 80)) + 40;
          const h = Math.round(win.h * (0.22 + r() * 0.3));
          if (r() < 0.6) {
            // a banana tree: fat stem, big drooping leaves
            px(x - 1, wy1 - h, 3, h, T.near);
            for (let a = 0; a < 6; a++) {
              const ang = -Math.PI * (0.05 + (a / 5) * 0.9);
              for (let k = 0; k < h * 0.5; k++) px(x + Math.cos(ang) * k, wy1 - h + Math.sin(ang) * k * 0.6 + (k * k) / (h * 0.9), 3, 2, T.near);
            }
          } else {
            px(x, wy1 - h * 0.6, 2, h * 0.6, T.near);
            for (let k = 0; k < 8; k++) disc(x + (r() - 0.5) * h * 0.55, wy1 - h * (0.55 + r() * 0.45), h * 0.11 + r() * 3, T.near);
          }
        }
      });
      return g;
    })();
    // telegraph poles: one tile, a pole and the wires sagging to the next
    const POLE = 150;
    const poleTop = win.y + Math.round(win.h * 0.2);
    const pole = document.createElement('canvas');
    pole.width = POLE;
    pole.height = H;
    drawInto(pole, () => {
      for (let i = 0; i < 3; i++)
        for (let x = 0; x < POLE; x++) {
          const f = x / POLE;
          px(x, poleTop + 3 + i * 5 + Math.round(18 * 4 * f * (1 - f)), 1, 1, T.steel);
        }
      px(0, poleTop - 2, 3, wy1 - poleTop + 2, T.steel);
      px(-8, poleTop + 2, 20, 2, T.steel);
      px(0, poleTop + 2, 12, 2, T.steel);
      px(0, poleTop + 12, 9, 2, T.steel);
    });

    // ---- the carriage: cream above, green below, aluminium round the window; two seats facing
    // each other, a table between, bags on the rack
    const seatTop = Math.round(H * 0.76);
    const cush = Math.max(win.x + 34, Math.round(W * 0.31)); // how far each seat's cushion comes in
    const tableY = wy1 + 16;
    const tableW = Math.min(Math.round(W * 0.22), W - cush * 2 + 16);
    const tx = Math.round(W / 2);
    const mug = { x: tx - Math.round(tableW * 0.3), y: tableY - 1 };
    const lamp = { x: narrow ? W - 9 : win.x + win.w + 12, y: win.y + Math.round(win.h * 0.16) };
    const fan = { x: Math.round(W * (narrow ? 0.5 : 0.36)), y: Math.round(H * 0.065) };
    const catX = narrow ? Math.round(W * 0.76) : W - cush + 36;
    const WALL = ['#e0d8bc', '#c8c0a4', '#aaa288'];
    const LOW = ['#6e9a8e', '#5c8478', '#486a60'];
    const VINYL = ['#4a7a9c', '#3a6484', '#2c4e6a'];
    const ALU = ['#d4d8dc', '#a8aeb4', '#7c848c'];
    const cabin = layer(() => {
      px(0, 0, W, H, WALL[1]);
      for (let y = 0; y < wy1 + 8; y++) for (let x = 0; x < W; x++) if (dith(x, y, 0.3 - y / (H * 1.5))) px(x, y, 1, 1, WALL[0]);
      // the ceiling's curve, and the rack with what people brought
      bands(0, 0, W, Math.round(H * 0.05), [WALL[0], WALL[1]]);
      const rackY = Math.round(H * 0.105);
      for (let i = 0, x = 6; x < W - 20; i++) {
        const w = 22 + Math.floor(r() * 26);
        const h = 12 + Math.floor(r() * 12);
        const kind = Math.floor(r() * 4);
        if (kind === 0) {
          // a backpack
          px(x, rackY - h, w, h, '#3a5a8a');
          px(x + 2, rackY - h - 2, w - 4, 2, '#3a5a8a');
          px(x + 3, rackY - h + 4, w - 6, 3, '#2a4470');
          px(x + Math.round(w / 2) - 1, rackY - h + 4, 2, h - 4, '#52749e');
        } else if (kind === 1) {
          // a box tied with pink string
          px(x, rackY - h, w, h, '#b08a5a');
          px(x, rackY - h, w, 1, '#c8a472');
          px(x + Math.round(w / 2), rackY - h, 1, h, '#f06a9a');
          px(x, rackY - Math.round(h / 2), w, 1, '#f06a9a');
        } else if (kind === 2) {
          // a striped market bag
          for (let k = 0; k < w; k++) px(x + k, rackY - h + 2, 1, h - 2, ['#e8e4dc', '#d84a4a', '#e8e4dc', '#3a6ac8'][Math.floor(k / 3) % 4]);
          stroke(x + 4, rackY - h + 2, x + w / 2, rackY - h - 3, '#e8e4dc');
          stroke(x + w - 4, rackY - h + 2, x + w / 2, rackY - h - 3, '#e8e4dc');
        } else {
          // a helmet and a rolled mat
          disc(x + 8, rackY - 7, 7, '#d8443a');
          px(x + 1, rackY - 5, 15, 5, '#d8443a');
          px(x + 18, rackY - 8, w - 18, 8, '#5fa06a');
          for (let k = x + 20; k < x + w; k += 4) px(k, rackY - 8, 1, 8, '#4a8656');
        }
        x += w + 4 + Math.floor(r() * 14);
      }
      px(0, rackY, W, 2, ALU[1]);
      px(0, rackY + 2, W, 1, ALU[2]);
      for (let x = 14; x < W; x += 44) {
        stroke(x, rackY + 2, x + 6, rackY + 9, ALU[2]);
        px(x + 6, rackY + 8, 2, 3, ALU[2]);
      }
      // the lower wall, with the strip the heating pipes run behind
      px(0, wy1 + 8, W, H - wy1 - 8, LOW[1]);
      for (let y = wy1 + 8; y < H; y++) for (let x = 0; x < W; x++) if (dith(x, y, (y - wy1 - 8) / (H - wy1) - 0.2)) px(x, y, 1, 1, LOW[2]);
      px(0, wy1 + 8, W, 2, ALU[1]);
      px(0, wy1 + 10, W, 1, LOW[2]);
      // the floor
      const floorY = Math.round(H * 0.93);
      px(0, floorY, W, H - floorY, '#4a4640');
      px(0, floorY, W, 1, '#2e2c28');
      for (let x = 0; x < W; x += 3) for (let y = floorY + 2; y < H; y += 3) if (hash(x * 3.3 + y) < 0.3) px(x, y, 1, 1, '#5a564e');
      // the window: cut through the wall, then its aluminium frame with rounded corners
      ctxRef.clearRect(win.x, win.y, win.w, win.h);
      for (const [cx, cy, sx, sy] of [[win.x, win.y, 1, 1], [win.x + win.w - 1, win.y, -1, 1], [win.x, wy1 - 1, 1, -1], [win.x + win.w - 1, wy1 - 1, -1, -1]])
        for (let i = 0; i < 5; i++) for (let j = 0; j < 5 - i; j++) if (i + j < 3) px(cx + sx * i, cy + sy * j, 1, 1, ALU[1]);
      px(win.x - 4, win.y - 4, win.w + 8, 4, ALU[0]);
      px(win.x - 4, wy1, win.w + 8, 5, ALU[1]);
      px(win.x - 4, wy1 + 4, win.w + 8, 1, ALU[2]);
      px(win.x - 4, win.y - 4, 4, win.h + 8, ALU[0]);
      px(win.x + win.w, win.y - 4, 4, win.h + 8, ALU[2]);
      // the upper sash and its two catches
      const sash = win.y + Math.round(win.h * 0.27);
      px(win.x, sash, win.w, 3, ALU[1]);
      px(win.x, sash + 3, win.w, 1, ALU[2]);
      px(win.x + 10, sash - 3, 6, 3, ALU[2]);
      px(win.x + win.w - 16, sash - 3, 6, 3, ALU[2]);
      if (!narrow) {
        px(win.x + Math.round(win.w / 2) - 1, win.y, 3, win.h, ALU[1]);
        px(win.x + Math.round(win.w / 2) + 2, win.y, 1, win.h, ALU[2]);
      }
      // a curtain rail, the curtains pushed back to each side
      px(win.x - 10, win.y - 8, win.w + 20, 2, ALU[2]);
      // the seat number, and the reading lamp on its bracket
      if (!narrow) {
        px(win.x - 26, win.y + 6, 15, 9, '#f4f0e4');
        px(win.x - 25, win.y + 7, 13, 7, '#1c2a4a');
        px(win.x - 22, win.y + 9, 2, 3, '#f4f0e4');
        px(win.x - 18, win.y + 9, 3, 1, '#f4f0e4');
        px(win.x - 16, win.y + 10, 1, 2, '#f4f0e4');
        px(win.x - 18, win.y + 11, 3, 1, '#f4f0e4');
      }
      px(lamp.x - 4, lamp.y - 5, 8, 4, ALU[1]);
      px(lamp.x - 5, lamp.y - 1, 10, 3, ALU[2]);
      // the seats: tall padded backs with a white cloth over the top, cushions coming in under the window
      for (const side of [0, 1]) {
        const flip = (x, w) => (side ? W - x - w : x);
        const bx = win.x - 28; // the back, edge-on
        const backTop = Math.round(H * 0.36);
        if (bx > 4) {
          px(flip(bx, 16), backTop, 16, seatTop - backTop, VINYL[1]);
          px(flip(bx + (side ? 0 : 13), 3), backTop, 3, seatTop - backTop, VINYL[0]);
          px(flip(bx + (side ? 13 : 0), 3), backTop, 3, seatTop - backTop, VINYL[2]);
          for (let y = backTop + 18; y < seatTop - 6; y += 20) px(flip(bx, 16), y, 16, 1, VINYL[2]);
          px(flip(bx - 1, 18), backTop - 2, 18, 16, '#f2efe6'); // the cloth over the top
          px(flip(bx - 1, 18), backTop + 13, 18, 1, '#c8c4b8');
          px(flip(bx + 6, 4), seatTop - 30, 4, 4, ALU[1]); // the catch that lets it down into a bed
        }
        px(flip(0, cush), seatTop, cush, 11, VINYL[0]);
        px(flip(0, cush), seatTop, cush, 2, '#6a9ab8');
        px(flip(0, cush), seatTop + 9, cush, 2, VINYL[2]);
        px(flip(0, cush - 4), seatTop + 11, cush - 4, H, '#3a3e48');
        px(flip(cush - 8, 4), seatTop + 11, 4, H, '#2a2c34');
      }
      // on the seat opposite the cat: a pillow and a folded blanket
      const lx = narrow ? 4 : win.x - 4;
      shadeEllipse(lx + 14, seatTop - 6, 15, 7, (nx, ny) => (ny < -0.2 ? '#fbf8f0' : nx > 0.5 ? '#c8c4b8' : '#e6e2d6'));
      px(lx + 32, seatTop - 8, 26, 8, '#c85a4a');
      px(lx + 32, seatTop - 8, 26, 2, '#e07a66');
      px(lx + 32, seatTop - 4, 26, 1, '#a04438');
      // somebody's sandals, kicked off under the table
      for (const k of [0, 9]) {
        px(tx - 12 + k, floorY - 3, 7, 3, '#2a6ac8');
        px(tx - 11 + k, floorY - 4, 5, 1, '#f2e6c8');
      }
      // the folding table on its bracket, and on it: an enamel mug, a flask, a bag of oranges, a ticket
      px(tx - Math.round(tableW / 2), tableY, tableW, 3, '#d8c8a0');
      px(tx - Math.round(tableW / 2), tableY, tableW, 1, '#f0e2bc');
      px(tx - Math.round(tableW / 2), tableY + 3, tableW, 1, '#8a7a58');
      stroke(tx - Math.round(tableW / 2) + 4, tableY + 4, tx - Math.round(tableW / 2) + 4, tableY + 16, ALU[2], 2);
      stroke(tx + Math.round(tableW / 2) - 5, tableY + 4, tx + Math.round(tableW / 2) - 5, tableY + 16, ALU[2], 2);
      px(mug.x, mug.y - 7, 7, 7, '#f4f2ec');
      px(mug.x, mug.y - 7, 7, 1, '#3a6ac8');
      px(mug.x + 7, mug.y - 5, 2, 3, '#f4f2ec');
      px(mug.x + 5, mug.y - 6, 1, 6, '#c8c6c0');
      const fx = tx - 4;
      px(fx, tableY - 20, 7, 20, '#c8463c');
      px(fx, tableY - 20, 2, 20, '#e2685c');
      px(fx, tableY - 24, 7, 4, ALU[0]);
      px(fx + 1, tableY - 26, 5, 2, ALU[1]);
      const bx = tx + Math.round(tableW * 0.2);
      for (const [dx, dy] of [[0, 0], [5, 0], [10, 0], [3, -4], [8, -4]]) {
        disc(bx + dx, tableY - 3 + dy, 3, '#f08a2a');
        px(bx + dx - 1, tableY - 5 + dy, 1, 1, '#ffb45a');
      }
      px(bx - 4, tableY - 8, 18, 8, 'rgba(240, 240, 250, 0.2)');
      px(tx - Math.round(tableW * 0.12), tableY - 1, 9, 1, '#f2c8d0'); // the ticket
    });

    const s = {
      T,
      narrow,
      win,
      wy1,
      hz,
      TW,
      NW,
      POLE,
      moon,
      sky,
      far,
      mid,
      field,
      fieldLights,
      near,
      pole,
      cabin,
      seatTop,
      tableY,
      mug,
      lamp,
      fan,
      catX,
      curtain: { top: win.y - 6, h: Math.round(win.h * 0.82) },
      fg: document.createElement('canvas'),
      fgOut: document.createElement('canvas'),
      stars: makeStars(r, win.w * 0.2, hz - win.y - 10, ['#cfd8ff', '#ffe7b0', '#9fb0e0']).map((st) => ({ ...st, x: win.x + (st.x % win.w), y: win.y + st.y })),
      lampGlow: glowSprite(8, 'rgba(255, 200, 120, 0.9)', 0.55),
      farGlow: glowSprite(5, 'rgba(255, 210, 140, 0.9)', 0.5),
      redGlow: glowSprite(6, 'rgba(255, 60, 40, 0.9)', 0.6),
      lampOn: true,
      fanFast: false,
      d: 0, // how far we have come, in near-track pixels
      pass: null,
      inTunnel: 0,
      onBridge: 0,
      jolt: 0,
      cat: catMind(),
      ev: { wait: 12 * 5, last: null },
    };
    s.fg.width = s.fgOut.width = W;
    s.fg.height = s.fgOut.height = H;
    s.mapOn = buildMap(s, true);
    s.mapOff = null;
    s.lightmap = s.mapOn;
    return s;
  },
  update(s) {
    s.d += NEAR;
    const { win } = s;
    if (s.pass) {
      const p = s.pass;
      p.x -= p.v || NEAR;
      const covers = p.x <= win.x && p.x + p.len >= win.x + win.w;
      s.inTunnel = p.kind === 'tunnel' && covers ? 1 : 0;
      s.onBridge = p.kind === 'bridge' && p.x < win.x + win.w * 0.5 && p.x + p.len > win.x + win.w * 0.5 ? 1 : 0;
      if (p.x + p.len < win.x - 40) {
        s.pass = null;
        s.inTunnel = s.onBridge = 0;
      }
    }
    if (s.jolt > 0) s.jolt--;
    else if (Math.random() < 0.02) s.jolt = 3; // over a set of points
    stepCat(s.cat);
    if (--s.ev.wait <= 0) {
      const pick = EVENTS.filter((e) => e !== s.ev.last);
      const e = pick[Math.floor(Math.random() * pick.length)];
      start(s, e);
      s.ev.last = e;
      s.ev.wait = 12 * (20 + Math.random() * 30);
    }
  },
  sound: (s) => ({ hollow: s.onBridge, tunnel: s.inTunnel }),
  hot(s, x, y) {
    return onCat(...catAt(s), x, y) || onLamp(s, x, y) || onFan(s, x, y) || onMug(s, x, y);
  },
  poke(s, x, y) {
    if (onCat(...catAt(s), x, y)) petCat(s.cat, ...catAt(s));
    else if (onLamp(s, x, y)) {
      s.lampOn = !s.lampOn;
      s.lightmap = s.lampOn ? s.mapOn : (s.mapOff ||= buildMap(s, false));
      sfx('switch');
    } else if (onFan(s, x, y)) {
      s.fanFast = !s.fanFast;
      sfx('switch');
    } else if (onMug(s, x, y)) sfx('clink');
  },
  draw(s, t) {
    const T = s.T;
    const { win, wy1, hz, TW } = s;
    const lit = T.lit;
    const c = ctxRef;
    const { x: vx } = look(t);
    const shake = s.jolt > 0 ? (s.jolt % 2 ? 1 : -1) : Math.floor(t / 260) % 9 === 0 ? 1 : 0;
    // a strip of country, scrolled to where we are now and joined end to end
    const roll = (img, w, speed, dy = 0) => {
      const off = Math.round((s.d * speed) / NEAR + vx * 3) % w;
      for (let x = -((off + w) % w); x < win.x + win.w; x += w) if (x + w > win.x) c.drawImage(img, x, dy);
    };

    // ---- outside, through the glass
    c.save();
    c.beginPath();
    c.rect(win.x, win.y, win.w, win.h);
    c.clip();
    c.drawImage(s.sky, 0, 0);
    if (T.stars) {
      c.globalAlpha = T.stars;
      drawStars(s.stars, t);
      c.globalAlpha = 1;
    }
    roll(s.far, TW, 0.12);
    roll(s.mid, TW, 0.5);
    roll(s.field, TW, 1.6, shake);
    // the lights of houses and lanes out in the fields
    if (lit > 0.1) {
      const off = Math.round((s.d * 1.6) / NEAR + vx * 3) % TW;
      for (const l of s.fieldLights) {
        const x = (((l.x - off) % TW) + TW) % TW;
        for (const xx of [x, x - TW]) {
          if (xx < win.x - 6 || xx > win.x + win.w + 6) continue;
          if (l.glow) c.drawImage(s.farGlow, xx - 5, l.y - 5 + shake);
          px(xx, l.y + shake, l.w, l.w, l.c);
        }
      }
    }
    // the moon keeps up with us in the standing water
    if (!T.sun)
      for (let k = 0; k < 7; k++) {
        const y = hz + 3 + k * Math.round((wy1 - hz) / 9);
        if (hash(k * 3.1 + Math.floor(s.d / 24)) < 0.55) px(s.moon.x - 3 + Math.round((hash(k + s.d) - 0.5) * 8), y, 4 + k, 1, 'rgba(240, 236, 210, 0.35)');
      }
    if (T.mist) {
      c.globalAlpha = 1;
      for (let y = hz - 8; y < hz + 14; y++) for (let x = win.x; x < win.x + win.w; x += 1) if (dith(x + Math.round(s.d / 6), y, 0.45 - Math.abs(y - hz - 2) / 30)) px(x, y, 1, 1, T.mist);
    }

    // whatever is going past right now
    const p = s.pass;
    if (p?.kind === 'bridge') {
      // the river under us, wide and slow, before the girders flick by
      const x0 = Math.max(win.x, p.x);
      const x1 = Math.min(win.x + win.w, p.x + p.len);
      if (x1 > x0) {
        bands(x0, hz + 1, x1 - x0, wy1 - hz - 1, T.water);
        for (let i = 0; i < 26; i++) {
          const x = x0 + ((hash(i * 5.1) * (x1 - x0) + s.d * 0.2) % Math.max(1, x1 - x0));
          px(x, hz + 3 + Math.floor(hash(i * 2.3) * (wy1 - hz - 6)), 3 + Math.round(hash(i) * 6), 1, T.paddy);
        }
      }
    }
    if (p?.kind === 'crossing') {
      const x = Math.round(p.x);
      // the road coming down to the line, a pickup waiting with its lights on
      poly([[x + 34, hz + 2], [x + 46, hz + 2], [x + 74, wy1], [x + 6, wy1]], lit > 0.5 ? '#1c1e2a' : '#6a6a70');
      px(x + 34, wy1 - 26, 16, 9, T.near);
      px(x + 37, wy1 - 31, 10, 5, T.near);
      if (lit > 0.2) {
        c.drawImage(s.farGlow, x + 31, wy1 - 25);
        c.drawImage(s.farGlow, x + 43, wy1 - 25);
        px(x + 35, wy1 - 21, 2, 2, '#fff6d8');
        px(x + 47, wy1 - 21, 2, 2, '#fff6d8');
      }
    }
    roll(s.near, s.NW, NEAR, shake);
    if (p?.kind === 'station') {
      const x = Math.round(p.x);
      const top = hz - Math.round(win.h * 0.2);
      // the platform, the canopy on its posts, the station house with its name board
      px(x, wy1 - 12, p.len, 12, T.plat[0]);
      px(x, wy1 - 12, p.len, 2, '#e8c84a');
      px(x, wy1 - 10, p.len, 1, T.plat[1]);
      const hx = x + Math.round(p.len * 0.36);
      const hw = Math.round(p.len * 0.3);
      px(hx, top + 8, hw, wy1 - 12 - top - 8, lit > 0.5 ? '#6a624e' : '#e6dcc0');
      px(hx, wy1 - 30, hw, 18, lit > 0.5 ? '#3e5a52' : '#6a9a8a');
      for (let k = 0; k < 3; k++) {
        const wx = hx + 12 + k * Math.round((hw - 30) / 2);
        px(wx, top + 18, 12, 16, lit > 0.3 ? '#ffd890' : '#4a5a6a');
        px(wx + 5, top + 18, 1, 16, T.plat[1]);
      }
      c.drawImage(p.sign, hx + Math.round((hw - p.sign.width) / 2), top + 9 - p.sign.height + 6);
      px(x + 30, top, p.len - 60, 5, lit > 0.5 ? '#3a2a26' : '#8a4a3a');
      px(x + 26, top + 5, p.len - 52, 2, T.plat[1]);
      for (let k = x + 40; k < x + p.len - 30; k += 56) {
        px(k, top + 5, 3, wy1 - 12 - top - 5, lit > 0.5 ? '#2a2c34' : '#5a6068');
        if (lit > 0.1) {
          c.drawImage(s.lampGlow, k + 20, top + 2);
          px(k + 26, top + 8, 5, 2, '#fff2c8');
        } else px(k + 26, top + 7, 5, 2, '#e8e8e0');
      }
      // a bench, a sleeping dog, and the stationmaster with his lamp held up
      px(x + 80, wy1 - 20, 30, 2, T.plat[1]);
      px(x + 82, wy1 - 18, 2, 6, T.plat[1]);
      px(x + 106, wy1 - 18, 2, 6, T.plat[1]);
      shadeEllipse(x + p.len - 110, wy1 - 14, 8, 3, () => '#b08a5a');
      const mx = x + p.len - 70;
      px(mx, wy1 - 34, 6, 12, '#3a4a6a');
      px(mx + 1, wy1 - 22, 2, 10, '#2a2a34');
      px(mx + 3, wy1 - 22, 2, 10, '#2a2a34');
      px(mx + 1, wy1 - 39, 4, 5, '#d69f74');
      px(mx, wy1 - 41, 6, 2, '#2a3450');
      stroke(mx + 5, wy1 - 32, mx + 11, wy1 - 38, '#3a4a6a', 2);
      c.drawImage(s.farGlow, mx + 7, wy1 - 45);
      px(mx + 11, wy1 - 41, 2, 3, '#7af09a');
    }
    // poles and wires, nearest of all that stays outside
    if (!s.inTunnel) {
      const off = Math.round(s.d * 1.25 + vx * 4) % s.POLE;
      for (let x = win.x - off - s.POLE; x < win.x + win.w; x += s.POLE) c.drawImage(s.pole, x, shake);
    }
    // gravel and grass streaking past under the window
    for (let i = 0; i < 40; i++) {
      const x = win.x + ((((hash(i * 9.7) * win.w * 2 - s.d * 1.5) % (win.w * 2)) + win.w * 2) % (win.w * 2)) - win.w * 0.5;
      px(x, wy1 - 1 - (i % 4), 10 + (i % 3) * 8, 1, i % 3 ? T.near : T.field[0]);
    }
    if (p?.kind === 'crossing') {
      const x = Math.round(p.x);
      // the gate down across the road, and the two red lamps taking turns
      for (let k = 0; k < 8; k++) px(x - 10 + k * 10, wy1 - 20, 10, 3, k % 2 ? '#e8e4dc' : '#d83a2a');
      px(x + 72, wy1 - 46, 3, 46, T.steel);
      px(x + 64, wy1 - 48, 19, 8, T.steel);
      const left = Math.floor(t / 320) % 2;
      c.drawImage(s.redGlow, x + (left ? 61 : 73), wy1 - 50);
      px(x + (left ? 66 : 78), wy1 - 46, 3, 3, '#ff5a40');
      px(x + (left ? 78 : 66), wy1 - 46, 3, 3, '#5a1a14');
    } else if (p?.kind === 'bridge') {
      // steel trusses: chords top and bottom, posts, diagonals leaning one way then the other
      const x0 = Math.round(p.x);
      const top = win.y + Math.round(win.h * 0.1);
      px(x0, top, p.len, 5, T.steel);
      px(x0, wy1 - 9, p.len, 9, T.steel);
      for (let k = 0, x = x0; x < x0 + p.len; x += 64, k++) {
        if (x > win.x + win.w + 70 || x < win.x - 70) continue;
        px(x, top, 5, wy1 - top, T.steel);
        if (x + 64 < x0 + p.len) stroke(k % 2 ? x + 2 : x + 66, top + 2, k % 2 ? x + 66 : x + 2, wy1 - 6, T.steel, 4);
      }
    } else if (p?.kind === 'tunnel') {
      // black rock a hand's breadth away, a lamp on the wall every so often
      const x0 = Math.max(win.x, Math.round(p.x));
      const x1 = Math.min(win.x + win.w, Math.round(p.x + p.len));
      if (x1 > x0) {
        px(x0, win.y, x1 - x0, win.h, '#06070b');
        for (let i = 0; i < 30; i++) {
          const x = p.x + ((hash(i * 3.7) * p.len) % p.len);
          if (x > x0 && x < x1 - 20) px(x, win.y + Math.floor(hash(i * 1.3) * win.h), 20 + (i % 3) * 14, 1, '#12141c');
        }
        for (let x = p.x + 70; x < p.x + p.len - 30; x += 130) {
          if (x < x0 - 30 || x > x1) continue;
          px(x - 14, win.y + win.h * 0.3, 34, 2, 'rgba(255, 170, 80, 0.35)');
          px(x, win.y + win.h * 0.3 - 1, 8, 4, '#ffc878');
        }
        // the stone of the mouth, at each end
        for (const ex of [p.x, p.x + p.len - 10]) if (ex + 10 > win.x && ex < win.x + win.w) px(ex, win.y, 10, win.h, lit > 0.5 ? '#2a2c38' : '#8a8478');
      }
    } else if (p?.kind === 'express') {
      // a train the other way: its roof, its dark side, and every lit window in a blur
      const x0 = Math.round(p.x);
      const top = win.y + Math.round(win.h * 0.22);
      px(x0, top, p.len, wy1 - top, lit > 0.5 ? '#141826' : '#b85a3a');
      px(x0, top, p.len, 3, lit > 0.5 ? '#232a40' : '#8a8a90');
      px(x0, top + Math.round(win.h * 0.42), p.len, 3, '#e8c84a');
      for (let x = x0 + 14; x < x0 + p.len - 20; x += 44) {
        if (x > win.x + win.w + 40 || x < win.x - 60) continue;
        px(x, top + 12, 30, 20, lit > 0.2 ? '#ffe2a0' : '#3a4654');
        px(x + 30, top + 12, 14, 20, lit > 0.2 ? 'rgba(255, 226, 160, 0.3)' : 'rgba(58, 70, 84, 0.3)'); // smeared by its speed
      }
    }
    drawWeather(t);
    // the glass itself: the cabin's lamp in it after dark, a sheen across one corner
    if (T.glass && s.lampOn) {
      c.globalAlpha = Math.min(1, (T.glass + (s.inTunnel ? 0.35 : 0)) * 3);
      c.drawImage(s.lampGlow, win.x + win.w - 34, win.y + Math.round(win.h * 0.3));
      c.globalAlpha = 1;
    }
    for (let k = 0; k < 3; k++) stroke(win.x + 14 + k * 9, win.y + 4, win.x + 4, win.y + 14 + k * 9, `rgba(255, 255, 255, ${0.05 + T.glass * 0.2})`);
    c.restore();

    // ---- the cabin, lit on its own so the country outside keeps its own light
    s.fg.getContext('2d').clearRect(0, 0, W, H);
    drawInto(s.fg, () => {
      ctxRef.drawImage(s.cabin, 0, 0);
      // curtains, swaying with the carriage
      const cu = s.curtain;
      for (const side of [0, 1]) {
        const cw = s.narrow ? 9 : 15;
        const x0 = side ? win.x + win.w - cw + 3 : win.x - 3;
        for (let y = 0; y < cu.h; y++) {
          const sw = Math.round(Math.sin(t / 380 + y / 30) * (y / cu.h) * (s.jolt ? 3 : 1.6));
          const w = cw + Math.round((y / cu.h) * 3);
          for (let k = 0; k < w; k++) px(x0 + (side ? cw - w : 0) + k + sw, cu.top + y, 1, 1, (k + Math.round(y / 40)) % 5 < 2 ? '#c89a52' : (k + Math.round(y / 40)) % 5 === 2 ? '#a87c3e' : '#e0b46a');
        }
        px(x0 - 1, cu.top + Math.round(cu.h * 0.55), cw + 3, 2, '#8a5a3a'); // the tie
      }
      // the fan in its cage, turning its head from side to side
      const f = s.fan;
      const head = Math.round(Math.sin(t / 2600) * 6);
      px(f.x - 2, 0, 4, f.y - 8, '#7c848c');
      disc(f.x + head, f.y, 11, '#3a3e48');
      disc(f.x + head, f.y, 10, '#c4ccd4');
      const a = t / (s.fanFast ? 40 : 90);
      for (let k = 0; k < 3; k++) stroke(f.x + head, f.y, f.x + head + Math.cos(a + k * 2.094) * 9, f.y + Math.sin(a + k * 2.094) * 9, '#8a96a4', 2);
      for (let k = -9; k <= 9; k += 3) px(f.x + head - Math.round(Math.sqrt(100 - k * k)), f.y + k, Math.round(Math.sqrt(100 - k * k)) * 2, 1, 'rgba(40, 46, 56, 0.4)');
      disc(f.x + head, f.y, 2, '#5a6470');
      // steam off the mug, and the tea in it rocking
      for (let k = 0; k < 4; k++) {
        const ph = (t / 1400 + k * 0.25) % 1;
        px(s.mug.x + 2 + Math.round(Math.sin(ph * 6 + k) * 2), s.mug.y - 9 - Math.round(ph * 10), 1, 1, `rgba(255, 255, 255, ${0.5 * (1 - ph)})`);
      }
      hdCat(s.catX, s.seatTop - 12, t, undefined, s.cat.pose);
    });
    c.drawImage(lightLayer(s.fg, s.lightmap, s.fgOut), 0, 0);

    // the reading lamp, warm over the cat's seat; it swells a little with the music
    if (s.lampOn && lit > 0) {
      c.globalAlpha = Math.min(1, lit * (0.8 + 0.4 * beat.kick));
      c.drawImage(s.lampGlow, s.lamp.x - 8, s.lamp.y - 6);
      c.globalAlpha = 1;
      px(s.lamp.x - 4, s.lamp.y + 2, 8, 2, '#fff2c8');
    } else px(s.lamp.x - 4, s.lamp.y + 2, 8, 2, lit > 0.5 ? '#3a3a40' : '#e8e8e0');
    drawCatHearts(s.cat);
  },
};

export default train;
