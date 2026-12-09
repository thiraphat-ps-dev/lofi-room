// A small GIF89a writer, for saving a few seconds of a scene (app.js, the camera button).
// No dependencies: a median-cut palette of up to 255 colours plus one transparent index, frames
// stored as the difference from the one before (only the rectangle that changed, unchanged
// pixels inside it transparent), and LZW. Pixel art with a still background packs down well.

/** 6 bits a channel: close enough that the eye cannot tell, few enough to count. */
const key = (r, g, b) => ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);

/**
 * Choose a palette for some RGBA frames (Uint8ClampedArray each).
 * Returns { palette: Uint8Array of r,g,b triples, indexOf(r, g, b) }.
 */
export function quantize(frames, max = 255) {
  const counts = new Map();
  for (const f of frames) for (let i = 0; i < f.length; i += 4) counts.set(key(f[i], f[i + 1], f[i + 2]), (counts.get(key(f[i], f[i + 1], f[i + 2])) || 0) + 1);
  const cols = Array.from(counts, ([k, n]) => ({ r: (k >> 12) & 63, g: (k >> 6) & 63, b: k & 63, n }));

  // median cut: keep splitting the box with the widest spread, at the middle of its pixels
  const span = (box) => {
    let best = { ch: 'r', size: -1 };
    for (const ch of ['r', 'g', 'b']) {
      let lo = 63;
      let hi = 0;
      for (const c of box) {
        if (c[ch] < lo) lo = c[ch];
        if (c[ch] > hi) hi = c[ch];
      }
      if (hi - lo > best.size) best = { ch, size: hi - lo };
    }
    return best;
  };
  let boxes = [cols];
  while (boxes.length < max) {
    let pick = -1;
    let widest = 0;
    let how = null;
    boxes.forEach((box, i) => {
      if (box.length < 2) return;
      const s = span(box);
      const weight = s.size * Math.sqrt(box.reduce((a, c) => a + c.n, 0));
      if (weight > widest) [pick, widest, how] = [i, weight, s];
    });
    if (pick < 0) break;
    const box = boxes[pick].sort((a, b) => a[how.ch] - b[how.ch]);
    const half = box.reduce((a, c) => a + c.n, 0) / 2;
    let acc = 0;
    let cut = 1;
    for (let i = 0; i < box.length - 1; i++) {
      acc += box[i].n;
      cut = i + 1;
      if (acc >= half) break;
    }
    boxes.splice(pick, 1, box.slice(0, cut), box.slice(cut));
  }
  const palette = new Uint8Array(boxes.length * 3);
  const lookup = new Map();
  boxes.forEach((box, i) => {
    const total = box.reduce((a, c) => a + c.n, 0);
    const avg = (ch) => Math.round((box.reduce((a, c) => a + c[ch] * c.n, 0) / total) * (255 / 63));
    palette.set([avg('r'), avg('g'), avg('b')], i * 3);
    for (const c of box) lookup.set((c.r << 12) | (c.g << 6) | c.b, i);
  });
  const indexOf = (r, g, b) => {
    const k = key(r, g, b);
    let i = lookup.get(k);
    if (i === undefined) {
      // a colour no frame we sampled had: the nearest in the palette, remembered
      let best = Infinity;
      for (let p = 0; p < boxes.length; p++) {
        const d = (palette[p * 3] - r) ** 2 + (palette[p * 3 + 1] - g) ** 2 + (palette[p * 3 + 2] - b) ** 2;
        if (d < best) [best, i] = [d, p];
      }
      lookup.set(k, i);
    }
    return i;
  };
  return { palette, indexOf };
}

/** LZW, as GIF wants it: variable-width codes packed low bit first into blocks of up to 255 bytes. */
function lzw(minCode, px, out) {
  const clear = 1 << minCode;
  const eoi = clear + 1;
  let next = eoi + 1;
  let size = minCode + 1;
  let dict = new Map();
  let acc = 0;
  let bits = 0;
  let block = [];
  const flush = () => {
    if (!block.length) return;
    out.push(block.length, ...block);
    block = [];
  };
  const emit = (code) => {
    acc |= code << bits;
    bits += size;
    while (bits >= 8) {
      block.push(acc & 255);
      if (block.length === 255) flush();
      acc >>>= 8;
      bits -= 8;
    }
  };
  out.push(minCode);
  emit(clear);
  let prefix = px[0];
  for (let i = 1; i < px.length; i++) {
    const k = px[i];
    const at = (prefix << 8) | k;
    const have = dict.get(at);
    if (have !== undefined) {
      prefix = have;
      continue;
    }
    emit(prefix);
    if (next === 4096) {
      emit(clear);
      next = eoi + 1;
      size = minCode + 1;
      dict = new Map();
    } else {
      if (next >= 1 << size) size++;
      dict.set(at, next++);
    }
    prefix = k;
  }
  emit(prefix);
  emit(eoi);
  if (bits > 0) block.push(acc & 255);
  flush();
  out.push(0);
}

/**
 * Start a GIF `width` by `height` (before `scale`), looping for ever. add(indices) appends a frame
 * of palette indices (a Uint8Array, width * height); end() returns the file as a Uint8Array.
 * The palette may hold up to 255 colours; index 255 is kept for "same as the frame before".
 */
export function gifWriter({ width, height, palette, delay = 8, scale = 1 }) {
  const out = [];
  const word = (n) => out.push(n & 255, (n >> 8) & 255);
  const W = width * scale;
  const H = height * scale;
  const CLEAR = 255;
  out.push(...[...'GIF89a'].map((c) => c.charCodeAt(0)));
  word(W);
  word(H);
  out.push(0xf7, 0, 0); // a global table of 256 colours
  const table = new Uint8Array(768);
  table.set(palette.subarray(0, 765));
  out.push(...table);
  out.push(0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0); // loop for ever
  let prev = null;
  let chunks = [];
  const spill = () => {
    chunks.push(Uint8Array.from(out));
    out.length = 0;
  };

  return {
    add(frame) {
      // the rectangle that changed since the last frame (all of it, the first time)
      let [x0, y0, x1, y1] = [0, 0, width - 1, height - 1];
      if (prev) {
        [x0, y0, x1, y1] = [width, height, -1, -1];
        for (let y = 0, i = 0; y < height; y++)
          for (let x = 0; x < width; x++, i++)
            if (frame[i] !== prev[i]) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
        if (x1 < 0) [x0, y0, x1, y1] = [0, 0, 0, 0]; // nothing moved: one clear pixel, to hold the time
      }
      const w = x1 - x0 + 1;
      const h = y1 - y0 + 1;
      const px = new Uint8Array(w * scale * h * scale);
      for (let y = 0; y < h; y++) {
        const row = y * scale * w * scale;
        for (let x = 0; x < w; x++) {
          const i = (y0 + y) * width + x0 + x;
          const v = prev && frame[i] === prev[i] ? CLEAR : frame[i];
          for (let s = 0; s < scale; s++) px[row + x * scale + s] = v;
        }
        for (let s = 1; s < scale; s++) px.copyWithin(row + s * w * scale, row, row + w * scale);
      }
      out.push(0x21, 0xf9, 4, 0x05, delay & 255, delay >> 8, CLEAR, 0); // keep what is there; 255 is see-through
      out.push(0x2c);
      word(x0 * scale);
      word(y0 * scale);
      word(w * scale);
      word(h * scale);
      out.push(0);
      lzw(8, px, out);
      spill();
      prev = frame;
    },
    end() {
      out.push(0x3b);
      spill();
      const total = chunks.reduce((n, c) => n + c.length, 0);
      const file = new Uint8Array(total);
      let at = 0;
      for (const c of chunks) {
        file.set(c, at);
        at += c.length;
      }
      chunks = [];
      return file;
    },
  };
}
