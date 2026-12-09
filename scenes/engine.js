// Full-screen pixel scenes. Each scene draws into a low-resolution canvas (about 360 px tall)
// that CSS scales up with crisp pixels, so the art fills any screen shape.
//
// This module owns the canvas and the animation loop. Each scene lives in its own module and
// draws with the helpers in kit.js; app.js picks one through window.LofiScenes.

import { W, H, setSize, setCtx, drawInto, view, tod, setTod, phaseAt, PHASES } from './kit.js';
import { setPeople, anyPeople, emote, stepPeople, personAt, drawPeople } from './people.js';
import rainyRoom from './room.js';
import seaside from './sea.js';
import cabin from './snow.js';
import neon from './city.js';
import camp from './camp.js';
import market from './market.js';
import cafe from './cafe.js';
import temple from './temple.js';
import rooftop from './rooftop.js';
import train from './train.js';
import library from './library.js';
import { weather, buildWeather, stepWeather, drawWeather, setWeatherMode, kindsFor, weatherSound, skyRects } from './weather.js';
import { startJourney, stepJourney, drawJourney } from './journey.js';
import { buildFestival, stepFestival, drawFestivalFront, holdFestival, festivalNow, toMidnight } from './festival.js';

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STEP = 1000 / 12; // pixel art reads best at a low, steady frame rate
const TARGET_H = 360;

const SCENES = [rainyRoom, seaside, cabin, neon, camp, market, cafe, temple, rooftop, train, library];
let current = null;
let state = null;

let scale = 1;

// A scene that sets `wide` (a width-to-height ratio) is built that wide whatever the screen, drawn
// into a canvas of its own, and the screen shows a window onto it. Left alone, the camera drifts
// slowly from one end to the other and back; dragging moves it by hand. On a phone held upright
// this is also what lets the whole of a scene be seen.
const world = document.createElement('canvas');
const wctx = world.getContext('2d');
let SW = 0; // the screen, in scene pixels
let SH = 0;
const cam = { x: 0, max: 0, dir: 1, touched: -1e9, drag: null };
const PAN = 5; // scene pixels a second at full speed
const REST = 6000; // how long after the pointer was last used before it drifts again
const isWide = () => cam.max > 0 && !journey;
/** The scene's width for this screen. */
function worldWidth() {
  const ratio = current?.wide;
  return ratio ? Math.max(SW, Math.round(SH * ratio)) : SW;
}
/** Put the part of the wide scene the camera is on onto the screen; the fraction of a pixel left over is done by sliding the canvas. */
function present() {
  if (!isWide()) {
    canvas.style.transform = '';
    return;
  }
  const x = Math.max(0, Math.min(cam.max, cam.x));
  const ix = Math.min(Math.floor(x), cam.max - 1);
  ctx.drawImage(world, -ix, 0);
  canvas.style.transform = `translateX(${-Math.round((x - ix) * scale)}px)`;
  if (anyPeople()) drawInto(canvas, () => drawPeople(paintedAt, SW, SH));
  overlayFade();
}
function stepCam(dt) {
  if (!isWide() || cam.drag || still || document.hidden) return;
  if (onFrame) return; // hold still while a GIF is being taken: a pan changes every pixel
  if (performance.now() - cam.touched < REST) return;
  // ease off towards either end, never quite stopping until it gets there
  const edge = Math.min(cam.x, cam.max - cam.x);
  const v = PAN * Math.max(0.12, Math.min(1, edge / 40));
  cam.x += cam.dir * v * dt;
  if (cam.x >= cam.max) (cam.x = cam.max), (cam.dir = -1);
  else if (cam.x <= 0) (cam.x = 0), (cam.dir = 1);
  present();
}

// Time of day: 'auto' follows the viewer's clock, or one of PHASES holds it there. When it
// changes, the scene is rebuilt and the old picture fades out over the new one.
let timeMode = 'auto';
const fade = document.createElement('canvas');
let fadeLeft = 0;
let fadeLen = 30;
const FADE = 30; // frames, about 2.5 s
const hourNow = () => {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60;
};
const wantedPhase = () => (timeMode === 'auto' ? phaseAt(hourNow()) : timeMode);
function syncPhase(crossfade) {
  const p = wantedPhase();
  if (p === tod && state) return;
  if (crossfade && current && state && !still) {
    fade.width = canvas.width;
    fade.height = canvas.height;
    fade.getContext('2d').drawImage(canvas, 0, 0);
    fadeLeft = fadeLen = FADE;
  }
  setTod(p);
  dispatchEvent(new CustomEvent('lofi:phase', { detail: { phase: p } }));
  if (current) {
    state = current.init();
    buildWeather(current, state);
    buildFestival(skyRects());
    paint(performance.now());
  }
}

function resize() {
  scale = Math.max(1, Math.round(innerHeight / TARGET_H));
  SW = Math.ceil(innerWidth / scale);
  SH = Math.ceil(innerHeight / scale);
  const ww = journey ? SW : worldWidth();
  const was = cam.max;
  cam.max = ww - SW;
  // a new place opens on its middle; the same place at a new size keeps its spot
  cam.x = cam.max > 0 ? (was > 0 && sized === current ? Math.round((cam.x / was) * cam.max) : Math.round(cam.max / 2)) : 0;
  sized = current;
  setSize(ww, SH);
  // one spare column on a wide scene, for the canvas to slide across by parts of a pixel
  canvas.width = SW + (cam.max > 0 ? 1 : 0);
  canvas.height = SH;
  canvas.style.width = canvas.width * scale + 'px';
  canvas.style.height = SH * scale + 'px';
  ctx.imageSmoothingEnabled = false;
  if (cam.max === 0) canvas.style.transform = '';
  if (cam.max > 0) {
    world.width = ww;
    world.height = SH;
    wctx.imageSmoothingEnabled = false;
  }
  if (current) {
    state = current.init();
    buildWeather(current, state);
    buildFestival(skyRects());
  }
  paint(performance.now());
}

// A ride between two scenes (journey.js), drawn instead of a scene while it lasts.
let journey = null;
let sized = null; // the scene the canvas was last sized for
let paintedAt = 0;
let onFrame = null; // called after each frame is painted, while a GIF is being taken

function paint(t) {
  if (!current || !state) return;
  if (journey) {
    setCtx(ctx);
    drawJourney(journey, t);
    overlayFade();
    return;
  }
  const wide = isWide();
  paintedAt = t;
  setCtx(wide ? wctx : ctx);
  current.draw(state, t);
  if (!current.sky?.inline) drawWeather(t); // an indoor scene draws it behind its window frame
  drawFestivalFront(t);
  if (wide) present(); // which also draws the people in the room, over the part on screen
  else {
    if (anyPeople()) drawPeople(t, SW, SH);
    overlayFade();
  }
}
function overlayFade() {
  if (fadeLeft > 0) {
    ctx.save();
    ctx.globalAlpha = fadeLeft / fadeLen;
    ctx.drawImage(fade, 0, 0);
    ctx.restore();
  }
}
/** Hold what is on screen now, to fade out over whatever comes next. */
function holdFrame(frames) {
  fade.width = canvas.width;
  fade.height = canvas.height;
  fade.getContext('2d').drawImage(canvas, 0, 0);
  fadeLeft = fadeLen = frames;
}

/**
 * Travel to a scene: a short ride by train (or boat, to or from the sea), then the place fades in.
 * Without motion, or to the scene already showing, it is just set(). Asking for the same place
 * again mid-ride gets there at once.
 */
function go(id) {
  const to = SCENES.find((s) => s.id === id) || SCENES[0];
  if (journey && journey.to === to) {
    arrive();
    return to;
  }
  if (still || !current || (to === current && !journey)) return set(id);
  if (journey) journey.to = to;
  else {
    holdFrame(10);
    if (cam.max > 0) {
      // the ride is drawn at the screen's own size
      cam.max = cam.x = 0;
      canvas.style.transform = '';
      setSize(SW, SH);
    }
    journey = startJourney(current, to);
  }
  document.documentElement.style.setProperty('--accent', to.accent);
  return to;
}
function arrive() {
  const to = journey.to;
  holdFrame(FADE);
  journey = null;
  const keep = fadeLeft;
  set(to.id);
  fadeLeft = fadeLen = keep;
}

function set(id) {
  current = SCENES.find((s) => s.id === id) || SCENES[0];
  resize(); // rebuilds the scene's layers at the current size
  document.documentElement.style.setProperty('--accent', current.accent);
  paint(performance.now());
  return current;
}

let acc = 0;
let last = performance.now();
function frame(now) {
  const dt = Math.min(250, now - last);
  acc += dt;
  last = now;
  stepCam(dt / 1000);
  if (acc >= STEP && current) {
    while (acc >= STEP && journey) {
      stepJourney(journey);
      if (fadeLeft > 0) fadeLeft--;
      acc -= STEP;
      if (journey.f >= journey.dur) arrive();
    }
    while (acc >= STEP) {
      view.x += (view.tx - view.x) * 0.08;
      view.y += (view.ty - view.y) * 0.08;
      current.update(state);
      stepWeather(state);
      stepFestival();
      stepPeople();
      if (fadeLeft > 0) fadeLeft--;
      acc -= STEP;
    }
    paint(now);
    if (onFrame) onFrame();
  }
  requestAnimationFrame(frame);
}

addEventListener('resize', resize);
// the clock moves on: check now and then (and on coming back to the tab) whether the phase has
setInterval(() => syncPhase(true), 30000);
document.addEventListener('visibilitychange', () => !document.hidden && syncPhase(false));
// signs are drawn with the page font, so redraw once it has loaded
document.fonts?.ready.then(() => current && resize());
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return; // a finger on a phone would jolt the scene
  view.tx = (e.clientX / innerWidth) * 2 - 1;
  view.ty = (e.clientY / innerHeight) * 2 - 1;
});
// A scene can answer the pointer: hot(state, x, y) says whether something there can be poked
// (the cursor turns into a hand), poke(state, x, y) is a click or tap on it. Clicks on the
// panels never get here: the HUD only takes the pointer over its panels.
const at = (e) => [Math.floor(e.clientX / scale + (isWide() ? cam.x : 0)), Math.floor(e.clientY / scale)];
const touch = () => (cam.touched = performance.now());
addEventListener('pointermove', touch);
addEventListener('pointerdown', touch);
addEventListener('keydown', touch);
canvas.style.touchAction = 'none'; // a finger drags the camera, not the page
// On a wide scene the pointer might be starting a drag, so the poke waits for it to lift without
// having gone anywhere; elsewhere it lands at once, as it always has.
// someone from the listening-together room, sitting along the bottom of the screen
const who = (e) => (anyPeople() && !journey ? personAt(Math.floor(e.clientX / scale), Math.floor(e.clientY / scale), SW, SH) : null);
const tap = (e) => {
  const p = who(e);
  if (p) dispatchEvent(new CustomEvent('lofi:person', { detail: { id: p.id, me: !!p.me } }));
  else if (current?.poke && state) current.poke(state, ...at(e));
};
canvas.addEventListener('pointerdown', (e) => {
  if (!isWide()) {
    tap(e);
    return;
  }
  cam.drag = { id: e.pointerId, x0: e.clientX, cam0: cam.x, moved: false };
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  const d = cam.drag;
  if (d && d.id === e.pointerId) {
    const dx = e.clientX - d.x0;
    if (!d.moved && Math.abs(dx) < 5) return;
    d.moved = true;
    const x = Math.max(0, Math.min(cam.max, d.cam0 - dx / scale));
    if (x !== cam.x) cam.dir = x > cam.x ? 1 : -1; // and it carries on the way it was pushed
    cam.x = x;
    canvas.style.cursor = 'grabbing';
    present();
    return;
  }
  canvas.style.cursor = who(e) || (current?.hot && state && current.hot(state, ...at(e))) ? 'pointer' : '';
});
const drop = (e) => {
  const d = cam.drag;
  if (!d || d.id !== e.pointerId) return;
  cam.drag = null;
  canvas.style.cursor = '';
  if (!d.moved && e.type === 'pointerup' && isWide()) tap(e);
};
canvas.addEventListener('pointerup', drop);
canvas.addEventListener('pointercancel', drop);
// arrow keys nudge the camera too (not while typing in a field)
addEventListener('keydown', (e) => {
  if (!isWide() || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  cam.dir = e.key === 'ArrowRight' ? 1 : -1;
  cam.x = Math.max(0, Math.min(cam.max, cam.x + cam.dir * 24));
  present();
});
// peek() is for poking at a scene from the console: LofiScenes.peek().state.car = { f: 0, dur: 40, dir: 1 }
// time(mode) sets 'auto' or a fixed phase; phase() is the one showing now.
function time(mode) {
  timeMode = mode === 'auto' || PHASES.includes(mode) ? mode : 'auto';
  syncPhase(true);
  return tod;
}
// weather(mode) holds 'auto' or a kind; weatherNow() is what is showing and what could be.
function weatherNow() {
  return { mode: weather.mode, kind: weather.next || weather.kind, kinds: kindsFor(current) };
}
function setWeather(mode) {
  setWeatherMode(mode);
  if (still && current) {
    // no animation: jump straight to it
    buildWeather(current, state, true);
    paint(performance.now());
  }
  dispatchEvent(new CustomEvent('lofi:weather', { detail: weatherNow() }));
  return weatherNow();
}
window.LofiScenes = {
  list: SCENES.map(({ id, name, en, accent }) => ({ id, name, en, accent })),
  set,
  go,
  time,
  phase: () => tod,
  phases: PHASES,
  weather: setWeather,
  // festival(id) shows one on any day ('newyear', 'christmas', 'loykrathong', 'cny', 'songkran'), festival(null) goes back to the calendar
  festival: (id) => {
    const f = holdFestival(id);
    dispatchEvent(new CustomEvent('lofi:festival', { detail: { id: f } }));
    return f;
  },
  festivalNow,
  toMidnight,
  weatherNow,
  weatherSound,
  peek: () => ({ scene: current, state, weather, cam }),
  /** The picture on screen now, as its pixels: { width, height, data } in scene pixels (for saving it). */
  grab() {
    if (still) paint(performance.now());
    return ctx.getImageData(0, 0, SW, SH);
  },
  /** Call fn after every frame painted (twelve a second), until watch(null). Nothing moves with reduced motion on. */
  watch(fn) {
    onFrame = fn;
  },
  still,
  // the people listening together who are in this scene: [{ id, hue, me }], gathered round `at`
  // (a fraction of the screen's width, 0.5 by default); emote(id, 'wave' | 'heart')
  people: (list, at) => {
    setPeople(list, at);
    if (still) paint(performance.now());
  },
  emote,
};
// ?festival=newyear (or christmas, loykrathong, cny, songkran) shows one on any day
const preview = new URLSearchParams(location.search).get('festival');
if (preview) holdFestival(preview);
setTod(wantedPhase());
resize();
if (!still) requestAnimationFrame(frame);
