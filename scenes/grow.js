// What the room earns as focus rounds add up (growth.js keeps the count): the plant on the
// window sill at each of its stages, and the things that turn up to decorate the room. Each is
// drawn standing on `base` (the y of the surface under it) around the x given, with the kit's
// helpers, so the journal can draw the same plant into its own little canvas.

import { px, disc, shadeEllipse, stroke, ctxRef, beat } from './kit.js';

const LEAF = ['#8fd89a', '#5fb06b', '#3f8a4c'];
const STEM = [0, 4, 9, 15, 22, 29, 36]; // how tall the stem is at each stage

/** The sill plant at `stage` (0 a bare pot … 6 in flower), its pot centred on x. */
export function drawPlant(x, base, stage, t = 0) {
  const h = STEM[Math.max(0, Math.min(STEM.length - 1, stage))];
  const top = base - 8;
  // the stem leans a little more the taller it gets, and nods in the draught
  const lean = (k) => Math.round(Math.sin(k / 9) * 1.5 + (k / 36) * Math.sin(t / 2300) * 1.5);
  for (let k = 0; k < h; k++) px(x + lean(k), top - 1 - k, k < h * 0.5 && stage > 3 ? 2 : 1, 1, LEAF[2]);
  // leaves in pairs up the stem, the low ones bigger
  for (let k = 2, i = 0; k < h; k += 4, i++) {
    const side = i % 2 ? 1 : -1;
    const size = Math.min(5, 1.6 + (h - k) / 7);
    const lx = x + lean(k) + side * (size + 0.5);
    shadeEllipse(lx, top - 1 - k - 1, size, Math.max(1.2, size * 0.55), (nx, ny) => {
      const l = -nx * side * 0.3 - ny * 0.8;
      return l > 0.3 ? LEAF[0] : l > -0.3 ? LEAF[1] : LEAF[2];
    });
  }
  if (stage === 1) {
    px(x - 2, top - 5, 2, 2, LEAF[0]);
    px(x + 1, top - 6, 2, 2, LEAF[1]);
  }
  const tipX = x + lean(h);
  const tipY = top - 1 - h;
  if (stage === 5) {
    // buds
    px(tipX, tipY - 1, 2, 2, '#f09ab0');
    px(tipX - 5, tipY + 7, 2, 2, '#f09ab0');
  } else if (stage >= 6) {
    for (const [ox, oy, c] of [[0, -2, '#ff9ab8'], [-6, 6, '#ffd27a'], [6, 10, '#ff9ab8']]) {
      for (const [ax, ay] of [[0, -2], [2, 0], [0, 2], [-2, 0]]) px(tipX + ox + ax, tipY + oy + ay, 2, 2, c);
      px(tipX + ox, tipY + oy, 2, 2, '#fff1c9');
    }
  }
  // the pot goes on last, over the foot of the stem
  px(x - 6, top, 13, 8, '#c9774a');
  px(x - 7, top, 15, 2, '#df8e60');
  px(x - 5, base - 2, 11, 2, '#a85e38');
  px(x - 6, top, 2, 8, '#e09a70');
  if (stage === 0) px(x - 4, top - 1, 9, 1, '#4a3024'); // just soil
}

/** Three paper cranes on threads, hanging from `top` and turning in the air. */
export function drawCranes(x, top, t) {
  [[0, 15, '#ff9ab8'], [11, 25, '#8fd3ff'], [23, 18, '#ffe08a']].forEach(([ox, len, c], i) => {
    const sway = Math.round(Math.sin(t / 1700 + i * 2) * 1.2);
    stroke(x + ox, top, x + ox + sway, top + len, 'rgba(230, 225, 245, 0.55)');
    const cx = x + ox + sway;
    const cy = top + len;
    const flip = Math.sin(t / 2600 + i) > 0 ? 1 : -1;
    px(cx - 1, cy + 1, 3, 2, c); // body
    px(cx - 4, cy, 3, 1, c); // wings, one a touch lighter
    px(cx + 2, cy, 3, 1, '#ffffff');
    px(cx - 3, cy - 1, 2, 1, c);
    px(cx + 2, cy - 1, 2, 1, c);
    px(cx + flip * 3, cy + 2, 1, 1, c); // head one way, tail the other
    px(cx - flip * 3, cy + 1, 2, 1, c);
  });
}

/** The moon lamp's stand, before the light pass… */
export function drawMoonLamp(x, base) {
  px(x - 3, base - 2, 7, 2, '#6a4a34');
  px(x - 2, base - 3, 5, 1, '#8a6444');
  disc(x, base - 8, 5, '#b9b29a'); // unlit, it is just a grey ball
}
/** …and its glow after it, breathing slowly (and with the kick while the radio plays). */
export function glowMoonLamp(x, base, t, k = 1) {
  const a = (0.75 + Math.sin(t / 1900) * 0.12 + beat.kick * 0.2) * k;
  const y = base - 8;
  for (const [r, al] of [[13, 0.05], [9, 0.09]]) px(x - r, y - r, r * 2 + 1, r * 2 + 1, `rgba(255, 236, 180, ${al * a})`);
  shadeEllipse(x, y, 5, 5, (nx, ny) => (nx - ny > 0.7 ? '#fffdf0' : nx - ny < -0.7 ? '#f0dca0' : '#fff3c8'));
  px(x - 2, y - 1, 2, 2, '#ecd9a0'); // craters
  px(x + 1, y + 2, 1, 1, '#ecd9a0');
}

/** A goldfish going round its bowl. */
export function drawFishBowl(x, base, t) {
  const cy = base - 8;
  shadeEllipse(x, cy, 9, 8, (nx, ny) => (ny < -0.62 ? null : ny < -0.5 ? 'rgba(215, 235, 255, 0.75)' : nx * nx + ny * ny > 0.74 ? 'rgba(190, 220, 255, 0.8)' : 'rgba(84, 140, 215, 0.62)'));
  px(x - 5, base - 2, 11, 1, '#c9b48a'); // gravel
  px(x - 3, base - 1, 7, 1, '#a8946e');
  px(x - 5, base - 6, 1, 4, '#4fa860'); // a bit of weed
  px(x - 4, base - 8, 1, 3, '#6fbf7a');
  const a = t / 1500;
  const fx = Math.round(x + Math.cos(a) * 4);
  const fy = Math.round(cy + 1 + Math.sin(a * 1.3) * 2);
  const dir = Math.sin(a) < 0 ? 1 : -1;
  px(fx - 1, fy, 3, 2, '#ff9a3c');
  px(fx - dir * 2, fy - (Math.floor(t / 240) % 2), 1, 2, '#ffc27a'); // tail
  px(fx + dir, fy, 1, 1, '#2a1a10');
  const b = (t / 900) % 1;
  px(x + 3, Math.round(base - 4 - b * 7), 1, 1, `rgba(230, 240, 255, ${0.7 * (1 - b)})`);
  px(x - 6, cy - 3, 1, 3, 'rgba(255, 255, 255, 0.55)'); // the glass catching the light
  px(x - 5, cy - 5, 1, 1, 'rgba(255, 255, 255, 0.55)');
}

/** Polaroids pegged to a wire; `pegs` are the [x, y] points on it. */
export function drawPhotos(pegs, t) {
  const pics = [
    ['#f7a45c', '#8a3f78'], // a sunset
    ['#8fd3ff', '#3f8ac0'], // the sea
    ['#e8a05a', '#5a3a2a'], // the cat
    ['#8fd89a', '#3f7a48'], // somewhere green
  ];
  pegs.forEach(([x, y], i) => {
    const tilt = Math.round(Math.sin(t / 2100 + i * 1.7) * 0.8);
    px(x, y, 1, 3, '#d9b46a'); // the peg
    px(x - 4 + tilt, y + 2, 9, 11, '#f2ede2');
    px(x - 3 + tilt, y + 3, 7, 6, pics[i % pics.length][0]);
    px(x - 3 + tilt, y + 6, 7, 3, pics[i % pics.length][1]);
    if (i % pics.length === 0) px(x + tilt, y + 5, 2, 2, '#fff0c0');
    px(x + 4 + tilt, y + 3, 1, 10, 'rgba(0, 0, 0, 0.18)');
  });
}

/** A ball of yarn the cat has been at, a loose end trailing along the desk. */
export function drawYarn(x, base) {
  px(x - 4, base - 1, 9, 1, 'rgba(0, 0, 0, 0.3)');
  shadeEllipse(x, base - 5, 5, 5, (nx, ny) => {
    const band = Math.floor((nx * 3 + ny * 4 + 8) * 1.4) % 2;
    return nx - ny > 0.8 ? '#ff9ab0' : band ? '#e05a78' : '#c9486a';
  });
  for (let k = 0; k < 14; k++) px(x + 5 + k, base - 1 - Math.round(Math.sin(k / 2.2) * 1.2 + 1), 1, 1, '#e05a78');
}

/** A lucky cat, one paw going up and down. */
export function drawNeko(x, base, t) {
  const up = Math.floor(t / 700) % 2;
  px(x - 5, base - 9, 11, 9, '#f4f0e6'); // body
  px(x - 4, base - 16, 9, 8, '#f4f0e6'); // head
  px(x - 4, base - 18, 2, 2, '#f4f0e6'); // ears
  px(x + 3, base - 18, 2, 2, '#f4f0e6');
  px(x - 3, base - 17, 1, 1, '#f09ab0');
  px(x + 3, base - 17, 1, 1, '#f09ab0');
  px(x + 4, base - 9, 1, 9, '#d8d2c2'); // the shaded side
  px(x - 2, base - 13, 1, 1, '#2a1a10'); // eyes, a nose
  px(x + 2, base - 13, 1, 1, '#2a1a10');
  px(x, base - 12, 1, 1, '#f09ab0');
  px(x - 4, base - 9, 9, 1, '#d9342c'); // collar and its bell
  px(x, base - 8, 1, 1, '#ffd27a');
  px(x - 2, base - 6, 5, 4, '#ffd27a'); // the coin it holds
  px(x - 1, base - 5, 3, 2, '#e0a83c');
  // the beckoning paw
  px(x - 7, base - (up ? 17 : 13), 2, up ? 6 : 4, '#f4f0e6');
  px(x - 7, base - (up ? 18 : 14), 3, 2, '#f4f0e6');
}

/** A few twinkles round something that has just arrived or grown; `life` runs down from 36. */
export function drawSparkle(x, y, life) {
  const c = ctxRef;
  c.globalAlpha = Math.min(1, life / 12);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + life / 9;
    const r = 8 + (36 - life) / 3;
    const sx = Math.round(x + Math.cos(a) * r);
    const sy = Math.round(y + Math.sin(a) * r * 0.8);
    px(sx, sy - 1, 1, 3, '#fff6c8');
    px(sx - 1, sy, 3, 1, '#fff6c8');
  }
  c.globalAlpha = 1;
}
