// The World In One Day - Saturday, 5 December 2026.
// A dependency-free Node program (stdlib only) that draws a dense
// newspaper front page summarising the day's world news and writes a
// deterministic 1024x1024 PNG to $MAKEFUN_OUTPUT_DIR/entry.png.
// Own PNG encoder (zlib from the Node standard library), own 5x7
// bitmap font, all artwork drawn procedurally. No network, no assets.

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const PAPER = [248, 244, 233];
const INK = [22, 35, 63]; // navy
const RED = [179, 39, 30];
const BLUE = [42, 78, 126];
const GRAY = [90, 90, 82];
const LIGHT = [232, 224, 200];
const MAPBLUE = [220, 232, 240];
const GOLD = [240, 222, 170];
const GREEN = [30, 122, 52];
const AMBER = [138, 90, 0];
const WHITE = [255, 255, 255];
const BLACK = [20, 20, 20];

// ------------------------------------------------------------------- CRC32
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(rgb, w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------- 5x7 bitmap font
// Each glyph: 7 rows of 5 cells, "#" = on. Uppercase, digits, punctuation.
const FONT = {
  "A": [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  "B": ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  "C": [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  "D": ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  "E": ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  "F": ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  "G": [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  "H": ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  "I": ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  "J": ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  "K": ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  "L": ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  "M": ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  "N": ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  "O": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "P": ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  "Q": [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  "R": ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  "S": [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  "T": ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  "U": ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "V": ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  "W": ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  "X": ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  "Y": ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  "Z": ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#..##", "#.#.#", "##..#", "#...#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".##..", ".##..", ".#..."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  "-": [".....", ".....", ".....", ".###.", ".....", ".....", "....."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  ";": [".....", ".##..", ".##..", ".....", ".##..", ".##..", ".#..."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "%": ["##..#", "##.#.", "...#.", "..#..", ".#...", "#.###", "#..##"],
  "$": ["..#..", ".####", "#.#..", ".###.", "..#.#", "####.", "..#.."],
  "(": ["...##", "..#..", ".#...", ".#...", ".#...", "..#..", "...##"],
  ")": ["##...", "..#..", "...#.", "...#.", "...#.", "..#..", "##..."],
  "&": [".##..", "#..#.", "#..#.", ".#...", "#.#.#", "#..#.", ".##.#"],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
  '"': [".#.#.", ".#.#.", ".....", ".....", ".....", ".....", "....."],
  "#": [".#.#.", ".#.#.", "#####", ".#.#.", "#####", ".#.#.", ".#.#."],
  "*": [".....", ".#.#.", "..#..", "#####", "..#..", ".#.#.", "....."],
  "@": [".###.", "#...#", "#.###", "#.#.#", "#.###", "#....", ".###."],
  "_": [".....", ".....", ".....", ".....", ".....", ".....", "#####"],
  "<": ["...#.", "..#..", ".#...", "#....", ".#...", "..#..", "...#."],
  ">": [".#...", "..#..", "...#.", "....#", "...#.", "..#..", ".#..."],
};

// ------------------------------------------------------------------ canvas
class Canvas {
  constructor(w, h, bg) {
    this.w = w; this.h = h;
    this.px = Buffer.alloc(w * h * 3);
    this.fillRect(0, 0, w, h, bg);
  }
  set(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 3;
    this.px[i] = c[0]; this.px[i + 1] = c[1]; this.px[i + 2] = c[2];
  }
  fillRect(x, y, w, h, c) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++)
      for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.set(i, j, c);
  }
  rect(x, y, w, h, c, t = 1) {
    this.fillRect(x, y, w, t, c);
    this.fillRect(x, y + h - t, w, t, c);
    this.fillRect(x, y, t, h, c);
    this.fillRect(x + w - t, y, t, h, c);
  }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy, x = x0, y = y0;
    for (;;) {
      this.set(x, y, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }
  disc(cx, cy, r, c) {
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++)
        if (x * x + y * y <= r * r) this.set(cx + x, cy + y, c);
  }
  ring(cx, cy, r, c, t = 1) {
    for (let a = 0; a < 360; a += 2) {
      const rad = (a * Math.PI) / 180;
      for (let k = 0; k < t; k++)
        this.set(Math.round(cx + (r - k) * Math.cos(rad)), Math.round(cy + (r - k) * Math.sin(rad)), c);
    }
  }
  // filled polygon (convex-ish), scanline
  poly(pts, c) {
    let minY = Infinity, maxY = -Infinity;
    for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
          xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) this.set(x, y, c);
    }
  }
  // -------------------------------------------------------------- text
  charW(scale) { return 6 * scale; }
  textW(s, scale) { return s.length * 6 * scale - scale; }
  drawChar(ch, x, y, scale, c) {
    const g = FONT[ch] || FONT["?"];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === "#") this.fillRect(x + col * scale, y + r * scale, scale, scale, c);
  }
  drawText(s, x, y, scale, c) {
    let cx = x;
    for (const ch of s.toUpperCase()) { this.drawChar(ch, cx, y, scale, c); cx += 6 * scale; }
    return cx;
  }
  drawTextCentered(s, cx, y, scale, c) {
    this.drawText(s, cx - Math.floor(this.textW(s, scale) / 2), y, scale, c);
  }
  wrap(s, maxW, scale) {
    const words = s.toUpperCase().split(" ");
    const lines = [];
    let cur = "";
    for (const w of words) {
      const t = cur ? cur + " " + w : w;
      if (this.textW(t, scale) <= maxW || !cur) cur = t;
      else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  }
  // draw wrapped text, return lines actually drawn (maxLines cap)
  para(s, x, y, maxW, scale, c, maxLines, lh) {
    const lines = this.wrap(s, maxW, scale).slice(0, maxLines);
    lines.forEach((ln, i) => this.drawText(ln, x, y + i * (lh ?? 7 * scale + 3), scale, c));
    return lines.length;
  }
}

// ------------------------------------------------------- flat scene art
// Each story card gets a small flat illustration drawn from primitives.
function scene(cv, kind, x, y, w, h) {
  const R = [255, 90, 40]; // flame orange
  const Y = [240, 200, 60];
  switch (kind) {
    case "tunnel": { // Fujian tunnel fire
      cv.fillRect(x, y, w, h, [40, 44, 54]);
      cv.poly([[x + 8, y + h], [x + 8, y + h * 0.45], [x + w / 2, y + 4], [x + w - 8, y + h * 0.45], [x + w - 8, y + h]], [24, 26, 32]);
      cv.fillRect(x + 8, y + h - 14, w - 16, 14, [70, 70, 78]);
      cv.poly([[x + w * 0.32, y + h - 14], [x + w * 0.42, y + h * 0.45], [x + w * 0.52, y + h - 14]], R);
      cv.poly([[x + w * 0.55, y + h - 14], [x + w * 0.68, y + h * 0.55], [x + w * 0.78, y + h - 14]], [255, 140, 40]);
      cv.disc(x + w * 0.3, y + h * 0.3, 7, [120, 120, 125]);
      cv.disc(x + w * 0.7, y + h * 0.22, 9, [120, 120, 125]);
      cv.disc(x + w * 0.55, y + h * 0.16, 6, [140, 140, 145]);
      break;
    }
    case "mine": { // Reko Diq hostages
      cv.fillRect(x, y, w, h, [214, 196, 160]);
      cv.poly([[x, y + h], [x + w * 0.5, y + 6], [x + w, y + h]], [120, 92, 66]);
      cv.poly([[x + w * 0.32, y + h], [x + w * 0.5, y + h * 0.55], [x + w * 0.68, y + h]], [40, 34, 28]);
      cv.fillRect(x + w * 0.44, y + h * 0.72, w * 0.12, h * 0.28, [20, 18, 16]);
      cv.disc(x + w * 0.18, y + h * 0.2, 10, [250, 220, 90]);
      cv.line(x + w * 0.18, y + h * 0.2, x + w * 0.3, y + h * 0.08, [250, 220, 90]);
      cv.line(x + w * 0.18, y + h * 0.2, x + w * 0.06, y + h * 0.08, [250, 220, 90]);
      break;
    }
    case "jet": { // F-16 down near Hormuz
      cv.fillRect(x, y, w, h, [120, 170, 205]);
      cv.poly([[x + w * 0.15, y + h * 0.45], [x + w * 0.85, y + h * 0.35], [x + w * 0.78, y + h * 0.5], [x + w * 0.3, y + h * 0.62]], [230, 235, 240]);
      cv.poly([[x + w * 0.45, y + h * 0.42], [x + w * 0.62, y + h * 0.18], [x + w * 0.66, y + h * 0.42]], [200, 205, 210]);
      cv.poly([[x + w * 0.2, y + h * 0.5], [x + w * 0.35, y + h * 0.62], [x + w * 0.22, y + h * 0.62]], [200, 205, 210]);
      cv.fillRect(x, y + h * 0.78, w, h * 0.22, [30, 70, 110]);
      cv.fillRect(x + 6, y + h * 0.84, 26, 3, WHITE);
      cv.fillRect(x + w - 40, y + h * 0.9, 26, 3, WHITE);
      cv.disc(x + w * 0.82, y + h * 0.18, 5, R);
      cv.disc(x + w * 0.82, y + h * 0.18, 2, Y);
      break;
    }
    case "missile": { // Saudi response / Houthi missile
      cv.fillRect(x, y, w, h, [30, 34, 48]);
      cv.poly([[x + w * 0.48, y + 8], [x + w * 0.56, y + h * 0.35], [x + w * 0.4, y + h * 0.35]], [230, 235, 240]);
      cv.fillRect(x + w * 0.4, y + h * 0.35, w * 0.16, h * 0.3, [200, 205, 210]);
      cv.poly([[x + w * 0.4, y + h * 0.65], [x + w * 0.48, y + h * 0.95], [x + w * 0.56, y + h * 0.65]], R);
      cv.poly([[x + w * 0.44, y + h * 0.65], [x + w * 0.48, y + h * 0.82], [x + w * 0.52, y + h * 0.65]], Y);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        cv.line(x + w * 0.82, y + h * 0.3, x + w * 0.82 + Math.round(16 * Math.cos(a)), y + h * 0.3 + Math.round(16 * Math.sin(a)), Y);
      }
      cv.disc(x + w * 0.82, y + h * 0.3, 6, R);
      break;
    }
    case "gavel": { // Hasan execution / court
      cv.fillRect(x, y, w, h, [96, 74, 52]);
      cv.fillRect(x + w * 0.1, y + h * 0.72, w * 0.8, h * 0.1, [60, 44, 30]);
      cv.fillRect(x + w * 0.28, y + h * 0.3, w * 0.3, h * 0.16, [40, 28, 18]);
      cv.line(x + w * 0.58, y + h * 0.38, x + w * 0.8, y + h * 0.62, [40, 28, 18]);
      cv.line(x + w * 0.58, y + h * 0.38, x + w * 0.8, y + h * 0.62, [40, 28, 18]);
      cv.poly([[x + w * 0.12, y + h * 0.5], [x + w * 0.3, y + h * 0.42], [x + w * 0.34, y + h * 0.55], [x + w * 0.16, y + h * 0.63]], [150, 130, 90]);
      cv.disc(x + w * 0.72, y + h * 0.18, 8, [240, 220, 180]);
      break;
    }
    case "mall": { // Kyiv mall strike
      cv.fillRect(x, y, w, h, [150, 160, 175]);
      cv.fillRect(x + w * 0.08, y + h * 0.35, w * 0.84, h * 0.65, [90, 100, 120]);
      cv.fillRect(x + w * 0.08, y + h * 0.35, w * 0.84, h * 0.12, [60, 68, 86]);
      for (let i = 0; i < 4; i++)
        cv.fillRect(x + w * (0.14 + i * 0.2), y + h * 0.55, w * 0.12, h * 0.22, i === 1 ? [20, 20, 24] : [180, 200, 220]);
      cv.disc(x + w * 0.3, y + h * 0.22, 8, [110, 110, 112]);
      cv.disc(x + w * 0.5, y + h * 0.14, 11, [125, 125, 128]);
      cv.disc(x + w * 0.68, y + h * 0.24, 7, [110, 110, 112]);
      cv.poly([[x + w * 0.78, y + h * 0.3], [x + w * 0.88, y + h * 0.12], [x + w * 0.92, y + h * 0.3]], R);
      break;
    }
    case "podium": { // Waltz press secretary
      cv.fillRect(x, y, w, h, INK);
      cv.poly([[x + w * 0.3, y + h * 0.45], [x + w * 0.7, y + h * 0.45], [x + w * 0.78, y + h], [x + w * 0.22, y + h]], [60, 78, 110]);
      cv.fillRect(x + w * 0.42, y + h * 0.5, w * 0.16, h * 0.08, RED);
      cv.disc(x + w * 0.5, y + h * 0.28, 9, [240, 210, 170]);
      cv.fillRect(x + w * 0.38, y + h * 0.36, w * 0.24, h * 0.12, [240, 240, 240]);
      cv.line(x + w * 0.44, y + h * 0.45, x + w * 0.4, y + h * 0.3, BLACK);
      cv.line(x + w * 0.56, y + h * 0.45, x + w * 0.6, y + h * 0.3, BLACK);
      cv.disc(x + w * 0.4, y + h * 0.28, 3, BLACK);
      cv.disc(x + w * 0.6, y + h * 0.28, 3, BLACK);
      break;
    }
    case "prison": { // Bolton sentence
      cv.fillRect(x, y, w, h, [200, 200, 195]);
      cv.fillRect(x + w * 0.14, y + h * 0.2, w * 0.34, h * 0.6, WHITE);
      cv.rect(x + w * 0.14, y + h * 0.2, w * 0.34, h * 0.6, INK, 2);
      cv.fillRect(x + w * 0.2, y + h * 0.3, w * 0.22, 3, INK);
      cv.fillRect(x + w * 0.2, y + h * 0.42, w * 0.22, 3, INK);
      cv.fillRect(x + w * 0.2, y + h * 0.54, w * 0.22, 3, INK);
      for (let i = 0; i < 5; i++) cv.fillRect(x + w * (0.58 + i * 0.08), y, 4, h, [60, 60, 64]);
      break;
    }
    case "chart": { // Wall Street slide
      cv.fillRect(x, y, w, h, WHITE);
      const bars = [0.85, 0.72, 0.78, 0.55, 0.6, 0.38, 0.3];
      bars.forEach((b, i) => {
        const bx = x + 8 + i * ((w - 16) / bars.length);
        cv.fillRect(bx, y + h - 12 - b * (h - 24), (w - 16) / bars.length - 5, b * (h - 24), i >= 5 ? RED : INK);
      });
      cv.line(x + 8, y + 10, x + w - 8, y + h - 14, RED);
      cv.poly([[x + w - 22, y + h - 14], [x + w - 8, y + h - 14], [x + w - 8, y + h - 28]], RED);
      break;
    }
    case "asteroid": { // Tianwen-2
      cv.fillRect(x, y, w, h, [12, 14, 28]);
      for (let i = 0; i < 14; i++) {
        const sx = x + ((i * 37) % Math.max(1, w - 4)) + 2;
        const sy = y + ((i * 53) % Math.max(1, h - 4)) + 2;
        cv.disc(sx, sy, 1, WHITE);
      }
      cv.poly([[x + w * 0.2, y + h * 0.55], [x + w * 0.35, y + h * 0.3], [x + w * 0.6, y + h * 0.28], [x + w * 0.78, y + h * 0.5], [x + w * 0.68, y + h * 0.75], [x + w * 0.42, y + h * 0.8], [x + w * 0.22, y + h * 0.72]], [150, 145, 135]);
      cv.disc(x + w * 0.45, y + h * 0.5, 5, [110, 105, 95]);
      cv.fillRect(x + w * 0.72, y + h * 0.12, 14, 8, [200, 205, 210]);
      cv.line(x + w * 0.72, y + h * 0.16, x + w * 0.6, y + h * 0.3, [200, 205, 210]);
      cv.disc(x + w * 0.55, y + h * 0.32, 2, Y);
      break;
    }
    case "globe": { // MI6 / Doha Forum
      cv.fillRect(x, y, w, h, [70, 120, 170]);
      cv.disc(x + w / 2, y + h / 2, Math.min(w, h) * 0.38, [60, 140, 90]);
      cv.ring(x + w / 2, y + h / 2, Math.min(w, h) * 0.38, [220, 235, 245], 2);
      cv.line(x + w / 2 - 30, y + h / 2, x + w / 2 + 30, y + h / 2, [220, 235, 245]);
      cv.line(x + w / 2, y + h / 2 - 30, x + w / 2, y + h / 2 + 30, [220, 235, 245]);
      cv.disc(x + w * 0.62, y + h * 0.38, 4, RED);
      cv.disc(x + w * 0.4, y + h * 0.6, 4, RED);
      cv.disc(x + w * 0.55, y + h * 0.55, 3, Y);
      break;
    }
    case "forum": { // Lagarde / WEF
      cv.fillRect(x, y, w, h, [225, 220, 205]);
      cv.poly([[x + w * 0.15, y + h * 0.3], [x + w * 0.5, y + h * 0.08], [x + w * 0.85, y + h * 0.3]], INK);
      for (let i = 0; i < 4; i++) cv.fillRect(x + w * (0.2 + i * 0.18), y + h * 0.34, w * 0.07, h * 0.5, INK);
      cv.fillRect(x + w * 0.12, y + h * 0.84, w * 0.76, h * 0.06, INK);
      cv.disc(x + w * 0.5, y + h * 0.2, 6, RED);
      break;
    }
    case "music": { // Ralph Siegel
      cv.fillRect(x, y, w, h, INK);
      for (let i = 0; i < 4; i++) cv.fillRect(x + 8, y + h * (0.25 + i * 0.16), w - 16, 2, [120, 140, 175]);
      cv.disc(x + w * 0.3, y + h * 0.62, 7, Y);
      cv.fillRect(x + w * 0.3 + 5, y + h * 0.3, 3, h * 0.32, Y);
      cv.disc(x + w * 0.62, y + h * 0.5, 7, WHITE);
      cv.fillRect(x + w * 0.62 + 5, y + h * 0.18, 3, h * 0.32, WHITE);
      cv.fillRect(x + w * 0.62 + 5, y + h * 0.18, w * 0.14, 3, WHITE);
      break;
    }
  }
}

// ------------------------------------------------------------------- data
// All stories reported on Saturday 5 December 2026 (US Eastern).
// Badge: CONFIRMED = 2+ outlets, OFFICIAL = agency/data, REPORTED = one source.
const STORIES = [
  { n: 1, cat: "CHINA", kind: "tunnel", size: "L",
    head: "FUJIAN TUNNEL FIRE KILLS 26",
    sum: "A truck catches fire in a highway tunnel in Fujian. The blaze spreads to other vehicles; 26 die, mostly from smoke. The driver is arrested.",
    src: "XINHUA / BBC", badge: "CONFIRMED" },
  { n: 2, cat: "PAKISTAN", kind: "mine", size: "L",
    head: "REKO DIQ HOSTAGE CRISIS",
    sum: "Separatists storm the Barrick copper-gold mine in Balochistan and seize 30 people, including two Australians. Troops launch a rescue operation.",
    src: "BBC / REUTERS", badge: "CONFIRMED" },
  { n: 3, cat: "GULF", kind: "jet", size: "L",
    head: "F-16 DOWN NEAR HORMUZ",
    sum: "A US fighter crashes near the Strait of Hormuz; the pilot is rescued. A tanker explodes off Fujairah.",
    src: "REUTERS / AP", badge: "CONFIRMED" },
  { n: 4, cat: "YEMEN", kind: "missile", size: "M",
    head: "SAUDI STRIKES BACK AT HOUTHIS",
    sum: "Riyadh launches a firm military response. A Houthi missile hits Farasan port pier; damage is limited.",
    src: "SPA / REUTERS", badge: "CONFIRMED" },
  { n: 5, cat: "USA", kind: "gavel", size: "M",
    head: "HASAN EXECUTED BY FIRING SQUAD",
    sum: "Fort Hood shooter Nidal Hasan is shot at 1:08 pm ET, the first US military execution since 1961.",
    src: "REUTERS", badge: "OFFICIAL" },
  { n: 6, cat: "UKRAINE", kind: "mall", size: "M",
    head: "KYIV MALL HIT, FOUR DEAD",
    sum: "A missile hits the Oasis mall; four die, 12 hurt. Paris and London denounce a fake transcript.",
    src: "REUTERS", badge: "CONFIRMED" },
  { n: 7, cat: "USA", kind: "podium", size: "M",
    head: "WALTZ TO WHITE HOUSE PODIUM",
    sum: "Trump names UN envoy Mike Waltz press secretary from January 1, the third to hold the job this term.",
    src: "AP / REUTERS", badge: "CONFIRMED" },
  { n: 8, cat: "USA", kind: "prison", size: "M",
    head: "BOLTON GETS SIX MONTHS",
    sum: "Ex-national security adviser John Bolton is jailed for keeping and sharing classified material.",
    src: "REUTERS", badge: "CONFIRMED" },
  { n: 9, cat: "MARKETS", kind: "chart", size: "M",
    head: "WALL ST SLIDES ON AI FEARS",
    sum: "Nasdaq falls 2.37% and the S&P 1.47% as Nvidia dives; November payrolls fell by 6,000 jobs.",
    src: "REUTERS", badge: "CONFIRMED" },
  { n: 10, cat: "SPACE", kind: "asteroid", size: "M",
    head: "CHINA SAMPLES TINY ASTEROID",
    sum: "Tianwen-2 touches Kamo'oalewa, the smallest body ever sampled. Its samples return in 2027.",
    src: "XINHUA", badge: "OFFICIAL" },
  { n: 11, cat: "UK", kind: "globe", size: "M",
    head: "MI6: 600,000 RUSSIANS KILLED",
    sum: "MI6 chief at Doha Forum: total casualties top 1.6 million; Russia took 0.3% of Ukraine this year.",
    src: "BBC / REUTERS", badge: "OFFICIAL" },
  { n: 12, cat: "ECONOMY", kind: "forum", size: "M",
    head: "LAGARDE TO LEAD DAVOS FORUM",
    sum: "The ECB chief is unanimously chosen World Economic Forum president. She leaves Frankfurt in February.",
    src: "REUTERS", badge: "CONFIRMED" },
  { n: 13, cat: "CULTURE", kind: "music", size: "M",
    head: "EUROVISION LEGEND DIES AT 81",
    sum: "Ralph Siegel, composer of 'Ein bisschen Frieden', dies in Munich aged 81. 24 Eurovision entries.",
    src: "DPA", badge: "REPORTED" },
];

const NUMBERS = [
  { v: "26", l: "DEAD IN FUJIAN TUNNEL FIRE", c: INK },
  { v: "30", l: "HOSTAGES AT REKO DIQ MINE", c: INK },
  { v: "600,000+", l: "RUSSIAN WAR DEAD, MI6 SAYS", c: INK },
  { v: "$1.5T", l: "TRUMP DEFENCE BUDGET ASK", c: INK },
  { v: "-2.37%", l: "NASDAQ FALL ON FRIDAY", c: RED },
  { v: "$45,194", l: "BITCOIN, NEAR 3-YEAR LOW", c: INK },
];

const BRIEFS = [
  "TUNISIA: 23 MIGRANTS DROWN OFF THE COAST, INCLUDING FOUR CHILDREN; 15 ARE RESCUED.",
  "GAZA: RAIN FLOODS DISPLACEMENT CAMPS; ABOUT 40,000 SHELTERS DAMAGED SINCE NOVEMBER, THE UN SAYS.",
  "GAZA: AN ISRAELI STRIKE ON A HOSPITAL KILLS SIX, REPORTS SAY.",
  "USA: RARE FAA GROUND STOP AFTER A COPPER-TO-FIBRE UPGRADE GLITCH DISRUPTS FLIGHTS.",
  "CRYPTO: BINANCE DETAILS A $6.3BN HEIST AS BITCOIN SLIDES TOWARD A THREE-YEAR LOW.",
  "HEALTH: GENERIC HIV DRUG LENACAPAVIR REACHES ZAMBIA AT ABOUT $40 A YEAR; UGANDA NEXT.",
  "AI: COGNITION RAISES $3BN+ AT A $78BN VALUATION; ALIBABA OPENS QWEN4 WITH 1M-TOKEN CONTEXT.",
  "MUSIC: YOUTUBE CUTS AI-MUSIC REVENUE TO FAVOUR HUMAN ARTISTS.",
  "USA: TRUMP POSTHUMOUSLY PARDONS JAZZ SINGER BILLIE HOLIDAY OVER A 1947 DRUG CONVICTION.",
  "CUBA: A PLANE DROPS LEAFLETS OVER HAVANA CALLING FOR ELECTIONS; DIAZ-CANEL DENOUNCES IT.",
  "BEIRUT: HEZBOLLAH SUPPORTERS CLASH WITH THE ARMY AS STREET PROTESTS SPREAD EAST.",
  "GAMBIA: VOTERS CHOOSE A PRESIDENT AS BARROW SEEKS A THIRD TERM.",
  "FOOTBALL: GHANA HIT PAPUA NEW GUINEA 7-0 AND SOUTH AFRICA BEAT UZBEKISTAN 3-0 IN WORLD CUP PLAYOFFS.",
  "FOOTBALL: MAN UTD BEAT COVENTRY 3-1, POCHETTINO'S FIRST LEAGUE WIN, AFTER A 95-MINUTE DELAY.",
  "SKIING: AUSTRIA'S HAASER TAKES A FIRST WORLD CUP SUPER-G WIN AT BEAVER CREEK, EDGING ODERMATT.",
  "DOHA FORUM: SYRIA'S AL-SHARAA SAYS 3M HAVE RETURNED HOME AND 2M HOMES ARE PLANNED.",
  "INDIA: FINANCE MINISTER SITHARAMAN IS CONFIDENT OF MEETING THE 4.3% FISCAL DEFICIT TARGET.",
];

// ------------------------------------------------------------------ cards
const BADGE_COLORS = { CONFIRMED: GREEN, OFFICIAL: BLUE, REPORTED: AMBER };

function drawCard(cv, s, x, y, w, h) {
  cv.rect(x, y, w, h, INK, 1);
  cv.fillRect(x + 1, y + 1, w - 2, h - 2, PAPER);
  const illH = s.size === "L" ? 92 : 48;
  scene(cv, s.kind, x + 1, y + 1, w - 2, illH);
  cv.fillRect(x + 1, y + 1 + illH, w - 2, 2, RED);
  const cx = x + 8, cw = w - 16;
  const catY = y + illH + 8;
  // circled number + category
  cv.ring(cx + 6, catY + 4, 6, RED, 2);
  cv.drawText(String(s.n), cx + 4, catY + 1, 1, RED);
  cv.drawText(s.cat, cx + 18, catY + 1, 1, RED);
  // headline (fake-bold, scale 2)
  const headY = catY + 14;
  const headLines = cv.wrap(s.head, cw, 2).slice(0, 3);
  headLines.forEach((ln, i) => {
    cv.drawText(ln, cx, headY + i * 18, 2, INK);
    cv.drawText(ln, cx + 1, headY + i * 18, 2, INK);
  });
  // summary
  const sumY = headY + headLines.length * 18 + 3;
  const sumLines = cv.wrap(s.sum, cw, 1).slice(0, s.size === "L" ? 3 : 4);
  sumLines.forEach((ln, i) => cv.drawText(ln, cx, sumY + i * 10, 1, INK));
  // source + badge at the bottom
  const botY = y + h - 16;
  cv.drawText(s.src, cx, botY + 2, 1, GRAY);
  const bw = cv.textW(s.badge, 1) + 8;
  cv.fillRect(x + w - 8 - bw, botY - 1, bw, 12, BADGE_COLORS[s.badge]);
  cv.drawText(s.badge, x + w - 8 - bw + 4, botY + 2, 1, WHITE);
}

// -------------------------------------------------------------------- map
// Dot-grid world map: 72x31 land cells (5 degrees each), drawn as solid
// slate cells on pale sea, with red numbered pins matching the 13 stories.
// Six 12-cell blocks per row (lon -180..180 in 5-degree steps), joined.
const WORLD = [
  ["............", "....#.......", "..##........", "............", "............", "............"],
  [".#..........", "..###..##...", ".#####......", "....#.......", "..#..#......", "............"],
  ["###..####...", ".##########.", "#####.......", "..##########", "############", "##########.."],
  ["..#######...", ".#########..", ".####.......", ".###########", "############", "##########.."],
  ["..#######...", ".######..###", ".........#..", ".###########", "############", "#########..."],
  ["....#####...", ".###########", "..........##", "############", "############", "##########.."],
  ["............", ".##########.", "...........#", "############", "############", "#########..."],
  ["............", ".##########.", "............", ".###########", "############", "##########.."],
  ["............", ".###########", "..........##", "############", "############", "###########."],
  ["............", ".###########", "..........##", ".###########", "############", "##########.."],
  ["............", ".#########..", "............", "..##########", "############", "#####......."],
  ["............", ".########.#.", "............", ".###########", ".#####...###", "####........"],
  ["............", ".######.....", "........####", "############", "..###....###", "##.........."],
  ["............", "..####......", ".......#####", "############", "...##...####", "..##........"],
  ["............", "...###......", "........####", "##########..", "....#...####", "..#........."],
  ["............", ".....###....", "..#####..###", "#########...", ".......####.", "####........"],
  ["............", "............", "######......", "#######.....", ".......#####", "#######....."],
  ["............", "............", ".######.....", ".#######....", "............", "..######...."],
  ["............", "............", "######......", ".######.....", "............", "............"],
  ["............", "............", "#####.......", "..#####.....", "..........##", "######......"],
  ["............", "............", "#####.......", "..#####.....", "..........##", "######......"],
  ["............", "............", "####........", "..####......", "..........##", "#####......."],
  ["............", "............", ".###........", "...###......", "...........#", "####........"],
  ["............", "............", ".##.........", "...##.......", "............", ".##......##."],
  ["............", "............", ".##.........", "............", "............", "........##.."],
  ["............", "............", ".#..........", "............", "............", ".......#...."],
  ["............", "............", ".##.........", "............", "............", "............"],
  ["............", "............", ".##.........", "............", "............", "............"],
  ["............", "............", "............", "............", "............", "............"],
  ["............", "............", "............", "............", "............", "............"],
  ["............", "............", "............", "............", "............", "............"],
].map((r) => r.join(""));
const PINS = [
  [60, 11], [50, 11], [46, 11], [44, 13], [16, 10], [43, 6], [20, 9],
  [21, 11], [22, 8], [59, 8], [34, 5], [37, 8], [40, 6],
];
function drawMap(cv, x, y, w, h) {
  cv.rect(x, y, w, h, INK, 1);
  cv.fillRect(x + 1, y + 1, w - 2, h - 2, MAPBLUE);
  cv.drawText("THE DAY ON THE MAP", x + 8, y + 6, 1, INK);
  const tag = "PINS 1-13";
  cv.drawText(tag, x + w - 8 - cv.textW(tag, 1), y + 6, 1, RED);
  const ox = x + 6, oy = y + 18, cell = 4;
  const LANDC = [172, 194, 210];
  WORLD.forEach((row, r) => {
    for (let c = 0; c < row.length; c++)
      if (row[c] === "#") cv.fillRect(ox + c * cell, oy + r * cell, cell, cell, LANDC);
  });
  PINS.forEach(([c, r], i) => {
    const cx = ox + c * cell + 2, cy = oy + r * cell + 2;
    cv.disc(cx, cy, 5, RED);
    const label = String(i + 1);
    cv.drawText(label, cx - Math.floor(cv.textW(label, 1) / 2), cy - 3, 1, WHITE);
  });
  const legend = [
    "TEXAS - KYIV - WASHINGTON - NEW YORK - LONDON",
    "DAVOS - MUNICH - HORMUZ - FUJIAN - REKO DIQ",
  ];
  legend.forEach((ln, i) => cv.drawText(ln, x + 8, y + h - 22 + i * 9, 1, INK));
}

// ----------------------------------------------------------------- render
function render() {
  const cv = new Canvas(W, H, PAPER);
  const MX = 24, CW = W - 2 * MX; // content width 976

  // masthead: navy band with gold-cream title, champion style
  cv.fillRect(MX, 10, CW, 96, INK);
  cv.drawText("ALL TIMES US EASTERN", MX + 10, 16, 1, [200, 208, 220]);
  const boast = "30 SOURCED STORIES - 13 MAIN - 17 IN BRIEF";
  cv.drawText(boast, MX + CW - 10 - cv.textW(boast, 1), 16, 1, [200, 208, 220]);
  cv.drawTextCentered("THE WORLD IN ONE DAY", W / 2, 28, 6, GOLD);
  cv.drawTextCentered("SATURDAY, DECEMBER 5, 2026", W / 2, 76, 3, PAPER);
  cv.fillRect(MX, 106, CW, 3, RED);

  // numbers strip
  const stripY = 112, stripH = 46, cellW = CW / NUMBERS.length;
  cv.fillRect(MX, stripY, CW, stripH, [240, 235, 216]);
  cv.fillRect(MX, stripY, CW, 2, INK);
  cv.fillRect(MX, stripY + stripH - 2, CW, 2, INK);
  NUMBERS.forEach((n, i) => {
    const cx = MX + i * cellW;
    if (i > 0) cv.fillRect(cx, stripY + 6, 1, stripH - 12, [190, 182, 160]);
    cv.drawTextCentered(n.v, cx + cellW / 2, stripY + 8, 2, n.c);
    cv.drawTextCentered(n.l, cx + cellW / 2, stripY + 30, 1, GRAY);
  });

  // story grid: 3 large + 5 + 5
  const gap = 12;
  const row1Y = 170, row1H = 222;
  const lw = (CW - 2 * gap) / 3;
  for (let i = 0; i < 3; i++)
    drawCard(cv, STORIES[i], MX + i * (lw + gap), row1Y, lw, row1H);
  const row2Y = 400, rowH = 184;
  const mw = (CW - 4 * gap) / 5;
  for (let i = 0; i < 5; i++)
    drawCard(cv, STORIES[3 + i], MX + i * (mw + gap), row2Y, mw, rowH);
  const row3Y = 592;
  for (let i = 0; i < 5; i++)
    drawCard(cv, STORIES[8 + i], MX + i * (mw + gap), row3Y, mw, rowH);

  // map + briefs
  const mapY = 784, mapH = 172;
  drawMap(cv, MX, mapY, 300, mapH);
  const bx = MX + 312, bw = W - MX - bx;
  cv.drawText("ALSO TODAY - 17 MORE STORIES", bx, mapY + 2, 1, RED);
  cv.fillRect(bx, mapY + 12, bw, 1, RED);
  BRIEFS.forEach((b, i) => {
    cv.drawText(">", bx, mapY + 18 + i * 9, 1, RED);
    cv.drawText(b, bx + 10, mapY + 18 + i * 9, 1, INK);
  });

  // footer
  const footY = 964;
  cv.fillRect(MX, footY, CW, 1, INK);
  const foot = [
    "SOURCES: REUTERS - AP - BBC - XINHUA - LE MONDE - THE NATIONAL - GLOBAL FUND - DPA. ALL STORIES REPORTED ON SATURDAY 5 DECEMBER 2026, US EASTERN TIME.",
    "BADGES: CONFIRMED = 2+ OUTLETS - OFFICIAL = AGENCY OR DATA - REPORTED = SINGLE SOURCE. EXCLUDED AFTER CHECKING:",
    "SAROV BLAST (4 DEC) - ETHIOPIA VOTE (3 DEC) - NOVEMBER JOBS REPORT (RELEASED 4 DEC) - BONDI COMMEMORATION (6 DEC) - MH370 SEARCH (STARTS 6 DEC).",
  ];
  foot.forEach((ln, i) => cv.drawText(ln, MX, footY + 6 + i * 10, 1, GRAY));
  cv.drawTextCentered("AN ENTRY FOR MAKE.FUN BOUNTY NEWS-IMAGE-20261205", W / 2, footY + 38, 1, GRAY);
  return cv;
}

// ------------------------------------------------------- self-check + main
function main() {
  // overflow audit: every wrapped line must fit its box
  const probe = new Canvas(10, 10, PAPER);
  let problems = 0;
  for (const s of STORIES) {
    const cw = (s.size === "L" ? (976 - 24) / 3 : (976 - 48) / 5) - 16;
    const hl = probe.wrap(s.head, cw, 2);
    if (hl.length > 3) { console.error(`HEAD OVERFLOW #${s.n}: ${hl.length} lines`); problems++; }
    const sl = probe.wrap(s.sum, cw, 1);
    if (sl.length > (s.size === "L" ? 3 : 4)) { console.error(`SUMMARY OVERFLOW #${s.n}: ${sl.length} lines`); problems++; }
    for (const ln of [...hl, ...sl])
      if (probe.textW(ln, ln === hl[0] ? 2 : 1) > cw) { console.error(`LINE TOO WIDE #${s.n}`); problems++; }
  }
  for (const b of BRIEFS)
    if (probe.textW(b, 1) > 976 - 24 - (24 + 312) - 10) { console.error(`BRIEF TOO WIDE: ${b.slice(0, 40)}`); problems++; }
  console.log(`stories=${STORIES.length} briefs=${BRIEFS.length} total=${STORIES.length + BRIEFS.length} problems=${problems}`);

  const cv = render();
  const png = encodePNG(cv.px, W, H);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "out";
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "entry.png");
  fs.writeFileSync(outPath, png);
  console.log(`wrote ${outPath} ${png.length} bytes`);
  if (png.length > 1024 * 1024) { console.error("OVER 1 MIB CAP"); process.exit(1); }
  if (problems > 0) process.exit(1);
}

main();
