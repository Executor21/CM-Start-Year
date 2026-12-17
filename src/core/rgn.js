'use strict';
// The game's .rgn / .mbr pictures (as CM0102Patcher's RGNConverter reads and writes them):
// uint32 width, uint32 height, uint32 size (width*height*2), 36 header bytes, then RGB565 pixels.
// resize: high-quality bicubic (Keys, a = -0.5, widened when shrinking), with an optional crop of the source.

const HEADER = '144C68012000000040000000000000001000000000F80000E00700001F00000000000000';

function read(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const width = v.getUint32(0, true), height = v.getUint32(4, true);
  if (!width || !height || width > 10000 || height > 10000 || 48 + width * height * 2 > buf.length) throw new Error('Not a picture of the game.');
  const rgb = new Uint8Array(width * height * 3);
  let p = 48;
  for (let i = 0; i < width * height; i++, p += 2) {
    const c = v.getUint16(p, true);
    rgb[i * 3] = Math.floor((((c & 0xf800) >> 11) * 255 + 15) / 31);
    rgb[i * 3 + 1] = Math.floor((((c & 0x7e0) >> 5) * 255 + 31) / 63);
    rgb[i * 3 + 2] = Math.floor(((c & 0x1f) * 255 + 15) / 31);
  }
  return { width, height, rgb };
}

function size(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return { width: v.getUint32(0, true), height: v.getUint32(4, true) };
}

function write(img) {
  const { width, height, rgb } = img;
  const out = new Uint8Array(48 + width * height * 2);
  const v = new DataView(out.buffer);
  v.setUint32(0, width, true); v.setUint32(4, height, true); v.setUint32(8, width * height * 2, true);
  for (let i = 0; i < 36; i++) out[12 + i] = parseInt(HEADER.substr(i * 2, 2), 16);
  let p = 48;
  for (let i = 0; i < width * height; i++, p += 2) {
    const r = Math.floor((rgb[i * 3] * 31 + 127) / 255);
    const g = Math.floor((rgb[i * 3 + 1] * 63 + 127) / 255);
    const b = Math.floor((rgb[i * 3 + 2] * 31 + 127) / 255);
    v.setUint16(p, (r << 11) | (g << 5) | b, true);
  }
  return out;
}

function cubic(x) {
  const a = -0.5; x = Math.abs(x);
  if (x < 1) return (a + 2) * x * x * x - (a + 3) * x * x + 1;
  if (x < 2) return a * x * x * x - 5 * a * x * x + 8 * a * x - 4 * a;
  return 0;
}

// weights for one axis: dst size n from source span [start, start+len) of an axis of length full
function weights(n, start, len, full) {
  const scale = len / n;
  const support = Math.max(1, scale);
  const out = [];
  for (let i = 0; i < n; i++) {
    const center = start + (i + 0.5) * scale - 0.5;
    const lo = Math.floor(center - 2 * support) + 1, hi = Math.floor(center + 2 * support);
    const idx = [], w = []; let sum = 0;
    for (let s = lo; s <= hi; s++) {
      const wt = cubic((s - center) / support);
      if (wt === 0) continue;
      let k = s;                                   // mirror at the edges (TileFlipXY)
      while (k < 0 || k >= full) k = k < 0 ? -k - 1 : 2 * full - k - 1;
      idx.push(k); w.push(wt); sum += wt;
    }
    out.push({ idx, w: w.map(x => x / sum) });
  }
  return out;
}

function resize(img, width, height, crop = {}) {
  const { left = 0, top = 0, right = 0, bottom = 0 } = crop;
  const sw = img.width, sh = img.height;
  const cw = sw - left - right, ch = sh - top - bottom;
  if (cw <= 0 || ch <= 0) throw new Error('Crop larger than the picture.');
  const wx = weights(width, left, cw, sw), wy = weights(height, top, ch, sh);
  // horizontal pass
  const tmp = new Float32Array(width * sh * 3);
  for (let y = 0; y < sh; y++) {
    const row = y * sw * 3;
    for (let x = 0; x < width; x++) {
      const { idx, w } = wx[x]; let r = 0, g = 0, b = 0;
      for (let k = 0; k < idx.length; k++) { const p = row + idx[k] * 3; r += img.rgb[p] * w[k]; g += img.rgb[p + 1] * w[k]; b += img.rgb[p + 2] * w[k]; }
      const q = (y * width + x) * 3; tmp[q] = r; tmp[q + 1] = g; tmp[q + 2] = b;
    }
  }
  // vertical pass
  const rgb = new Uint8Array(width * height * 3);
  const clamp = (v) => v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
  for (let y = 0; y < height; y++) {
    const { idx, w } = wy[y];
    for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < idx.length; k++) { const p = (idx[k] * width + x) * 3; r += tmp[p] * w[k]; g += tmp[p + 1] * w[k]; b += tmp[p + 2] * w[k]; }
      const q = (y * width + x) * 3; rgb[q] = clamp(r); rgb[q + 1] = clamp(g); rgb[q + 2] = clamp(b);
    }
  }
  return { width, height, rgb };
}

// RGN2RGN of CM0102Patcher: read, resize (with crop), write.
function convert(buf, width, height, crop) { return write(resize(read(buf), width, height, crop)); }

module.exports = { read, write, size, resize, convert };
