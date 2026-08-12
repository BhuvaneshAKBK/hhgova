import { COLORS, ASSETS, HASHTAG, EVENT } from './brand.js';
import { seededRandom } from './generate.js';

// =============================================================================
// HH Goa 2026 — card renderer
//
// Three outputs from one engine:
//   card  (4:5)  — Builder ID card / broadcast licence, for the tweet body
//   pfp   (1:1)  — circular frame overlay; X crops avatars to a circle, so the
//                  ring is drawn to land exactly on that crop
//   story (9:16) — same badge language, taller band split
//
// Layout is *band based*: each badge format declares vertical bands as fractions
// of the panel height that sum to 1. Every block is fitted into its own band —
// both by width and by height — so nothing can overflow or collide no matter how
// long a name is or how extreme the source photo's aspect ratio.
// =============================================================================

export const FORMATS = {
  card:  { w: 1200, h: 1500, ratio: '4 / 5',  label: 'ID card',   sub: '4:5 · for the post' },
  pfp:   { w: 1080, h: 1080, ratio: '1 / 1',  label: 'PFP frame', sub: '1:1 · for your avatar' },
  story: { w: 1080, h: 1920, ratio: '9 / 16', label: 'Story',     sub: '9:16 · for status' },
};

// Vertical band split per badge format. Each map sums to 1.
// `header` + `brand` are the green top block; everything below sits on cream.
const BANDS = {
  card:  { header: 0.058, brand: 0.111, tuner: 0.065, dial: 0.412, name: 0.111, lcd: 0.162, footer: 0.081 },
  story: { header: 0.046, brand: 0.098, tuner: 0.055, dial: 0.400, name: 0.104, lcd: 0.185, footer: 0.112 },
};

const D2R = Math.PI / 180;
const SG = `'Space Grotesk', Arial, sans-serif`;
const AB = `'Archivo Black', 'Arial Black', sans-serif`;
const MONO = `'DM Mono', 'Courier New', monospace`;

// ---- asset + font preloading -----------------------------------------------
const _cache = {};
function loadAsset(src) {
  if (_cache[src]) return _cache[src];
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  _cache[src] = p;
  return p;
}

// Canvas measures text with whatever font is *ready* — if the webfonts are still
// loading, every fitted block gets sized against a fallback and then reflows.
async function ensureFonts() {
  if (typeof document === 'undefined' || !document.fonts?.load) return;
  try {
    await Promise.all([
      document.fonts.load(`800 100px ${AB}`),
      document.fonts.load(`700 100px ${SG}`),
      document.fonts.load(`800 100px ${SG}`),
      document.fonts.load(`500 100px ${MONO}`),
    ]);
    await document.fonts.ready;
  } catch {
    /* non-fatal — fall back to whatever is loaded */
  }
}

export async function preloadAssets() {
  const [wordmark, badge] = await Promise.all([
    loadAsset(ASSETS.wordmark),
    loadAsset(ASSETS.goaBadge),
    ensureFonts(),
  ]);
  return { wordmark, badge, ready: true };
}

// ---- primitives -------------------------------------------------------------
function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function imgW(img) { return img.naturalWidth || img.width; }
function imgH(img) { return img.naturalHeight || img.height; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// ---- text: fitting, wrapping, tracking --------------------------------------
function font(weight, size, family) { return `${weight} ${Math.max(1, size)}px ${family}`; }

// Greedy word wrap; a single word longer than the line is broken by character so
// "Venkatasubrahmanyanarayanan" still renders instead of running off the card.
function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  const pushBroken = (word) => {
    let chunk = '';
    for (const ch of word) {
      if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
        lines.push(chunk);
        chunk = ch;
      } else chunk += ch;
    }
    return chunk;
  };
  for (const word of words) {
    const probe = line ? `${line} ${word}` : word;
    if (ctx.measureText(probe).width <= maxWidth) {
      line = probe;
    } else if (!line) {
      line = pushBroken(word);
    } else {
      lines.push(line);
      line = ctx.measureText(word).width > maxWidth ? pushBroken(word) : word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

// Fit text into a box: shrinks until it wraps into <= maxLines AND the stack of
// lines fits maxHeight. This is what keeps a 38-character name from colliding
// with the chip underneath it.
function fitBlock(ctx, text, maxWidth, { size, minSize = 10, maxLines = 2, maxHeight = Infinity, weight = 700, family = SG, leading = 1.06 }) {
  let s = size;
  let lines;
  for (;;) {
    ctx.font = font(weight, s, family);
    lines = wrapText(ctx, text, maxWidth);
    const fits = lines.length <= maxLines && lines.length * s * leading <= maxHeight;
    if (fits || s <= minSize) break;
    s -= Math.max(1, Math.round(s * 0.05));
  }
  ctx.font = font(weight, s, family);
  lines = wrapText(ctx, text, maxWidth).slice(0, maxLines);
  return { lines, size: s, lineHeight: s * leading, height: lines.length * s * leading };
}

function measureTracked(ctx, text, { size, weight = 700, family = SG, tracking = 0 }) {
  ctx.font = font(weight, size, family);
  const chars = [...String(text)];
  return chars.reduce((sum, c) => sum + ctx.measureText(c).width, 0) + tracking * Math.max(0, chars.length - 1);
}

// Single-line fit (no wrapping) — used for LCD rows and chrome labels.
function fitOne(ctx, text, maxWidth, { size, minSize = 7, weight = 700, family = SG, tracking = 0 }) {
  let s = size;
  let tr = tracking;
  while (s > minSize && measureTracked(ctx, text, { size: s, weight, family, tracking: tr }) > maxWidth) {
    s -= Math.max(0.5, s * 0.05);
    tr = tracking * (s / size);
  }
  return { size: s, tracking: tr };
}

// Letter-spaced draw — the tracked small caps this brand leans on.
// ctx.letterSpacing isn't universally supported, so tracking is applied per glyph.
function drawTracked(ctx, text, x, y, { size, weight = 700, family = SG, tracking = 0, color, align = 'left', baseline = 'middle' }) {
  ctx.save();
  ctx.font = font(weight, size, family);
  ctx.fillStyle = color;
  ctx.textBaseline = baseline;
  ctx.textAlign = 'left';
  const chars = [...String(text)];
  const total = measureTracked(ctx, text, { size, weight, family, tracking });
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  for (const ch of chars) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + tracking;
  }
  ctx.restore();
  return total;
}

// Convenience: fit to a width, then draw tracked.
function drawFitted(ctx, text, x, y, maxWidth, opts) {
  const f = fitOne(ctx, text, maxWidth, opts);
  return drawTracked(ctx, text, x, y, { ...opts, size: f.size, tracking: f.tracking });
}

// Text on a circle. `flip` runs the glyphs anticlockwise so bottom-of-circle
// text still reads left to right.
function drawArcText(ctx, text, cx, cy, r, { size, weight = 800, family = SG, color, tracking = 0, center = -Math.PI / 2, flip = false }) {
  ctx.save();
  ctx.font = font(weight, size, family);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = [...String(text)];
  const widths = chars.map((c) => ctx.measureText(c).width + tracking);
  const totalAngle = widths.reduce((a, b) => a + b, 0) / r;
  const dir = flip ? -1 : 1;
  let a = center - dir * (totalAngle / 2);
  for (let i = 0; i < chars.length; i++) {
    const step = widths[i] / r;
    const mid = a + dir * (step / 2);
    ctx.save();
    ctx.translate(cx + r * Math.cos(mid), cy + r * Math.sin(mid));
    ctx.rotate(mid + (flip ? -Math.PI / 2 : Math.PI / 2));
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
    a += dir * step;
  }
  ctx.restore();
  return totalAngle;
}

// ---- surfaces ---------------------------------------------------------------
// Faint vertical hairlines: printed-card texture that reads as a speaker grille.
function drawGrille(ctx, x, y, w, h, color = 'rgba(11,74,37,0.05)') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  const step = Math.max(8, w / 90);
  for (let gx = x + step; gx < x + w; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  ctx.restore();
}

function onAirLamp(ctx, x, y, r, lit, label = 'ON AIR') {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = lit ? '#FF3B30' : '#4A1512';
  if (lit) { ctx.shadowColor = 'rgba(255,59,48,0.9)'; ctx.shadowBlur = r * 2.4; }
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.32, 0, Math.PI * 2);
  ctx.fillStyle = lit ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.1)';
  ctx.fill();
  if (label) {
    drawTracked(ctx, label, x + r * 2, y, {
      size: r * 1.45, weight: 800, tracking: r * 0.22,
      color: lit ? COLORS.yellow : 'rgba(247,245,233,0.3)',
    });
  }
}

function stampBadge(ctx, badge, x, y, size, rot) {
  if (!badge) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot * D2R);
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = size * 0.12;
  ctx.shadowOffsetY = size * 0.03;
  ctx.drawImage(badge, -size / 2, -size / 2, size, size);
  ctx.restore();
}

// Deterministic barcode — a different fingerprint on every builder's licence.
function drawBarcode(ctx, x, y, w, h, seed, color) {
  const rnd = seededRandom(seed);
  ctx.save();
  ctx.fillStyle = color;
  let cx = x;
  while (cx < x + w) {
    const bw = 1 + Math.floor(rnd() * 4);
    if (cx + bw > x + w) break;
    if (rnd() > 0.38) ctx.fillRect(cx, y, bw, h);
    cx += bw + 1 + Math.floor(rnd() * 3);
  }
  ctx.restore();
}

// Per-builder oscilloscope trace: a stable sum of sines seeded from the hash.
function drawWaveform(ctx, x, y, w, h, seed, { level = 1, lineWidth } = {}) {
  const rnd = seededRandom(seed);
  const harmonics = Array.from({ length: 5 }, () => ({
    f: 1 + rnd() * 7,
    a: 0.25 + rnd() * 0.75,
    p: rnd() * Math.PI * 2,
  }));
  const norm = harmonics.reduce((s, hh) => s + hh.a, 0);
  const at = (t) => harmonics.reduce((s, hh) => s + hh.a * Math.sin(t * hh.f * Math.PI * 2 + hh.p), 0) / norm;

  const mid = y + h / 2;
  const amp = (h / 2) * 0.92 * level;
  const N = Math.max(60, Math.round(w / 3));
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const env = Math.sin(Math.PI * t) ** 0.3; // taper the ends into the panel
    pts.push([x + w * t, mid - at(t) * amp * env]);
  }

  ctx.save();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, 'rgba(255,225,0,0.2)');
  grad.addColorStop(0.45, COLORS.yellow);
  grad.addColorStop(1, COLORS.magenta);
  ctx.strokeStyle = grad;
  ctx.lineWidth = lineWidth || Math.max(2.5, h * 0.1);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255,225,0,0.45)';
  ctx.shadowBlur = h * 0.22;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();
  ctx.restore();
}

// ---- the dial (photo window) -------------------------------------------------
function drawPhotoCircle(ctx, img, cx, cy, r, t, { vignette = true } = {}) {
  const tr = t || { scale: 1, dx: 0, dy: 0 };
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (img) {
    // cover-fit: never letterboxes — portrait, landscape and square all work
    const base = Math.max((2 * r) / imgW(img), (2 * r) / imgH(img));
    const s = base * (tr.scale || 1);
    const dw = imgW(img) * s;
    const dh = imgH(img) * s;
    ctx.drawImage(img, cx - dw / 2 + (tr.dx || 0) * r, cy - dh / 2 + (tr.dy || 0) * r, dw, dh);
    if (vignette) {
      const v = ctx.createRadialGradient(cx, cy, r * 0.62, cx, cy, r);
      v.addColorStop(0, 'rgba(4,23,12,0)');
      v.addColorStop(1, 'rgba(4,23,12,0.34)');
      ctx.fillStyle = v;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  } else {
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, COLORS.green);
    g.addColorStop(1, COLORS.greenNight);
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    drawSignalGlyph(ctx, cx, cy, r * 0.5, 'rgba(255,225,0,0.5)');
  }
  ctx.restore();
}

function drawSignalGlyph(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  const base = cy + size * 0.55;
  ctx.beginPath();
  ctx.arc(cx, base, size * 0.12, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 1; i <= 3; i++) {
    ctx.lineWidth = size * 0.1;
    ctx.beginPath();
    ctx.arc(cx, base, size * 0.32 * i, -135 * D2R, -45 * D2R);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTickRing(ctx, cx, cy, rInner, rOuter, color, { count = 72, majorEvery = 6, from = 0, to = 360, width } = {}) {
  ctx.save();
  ctx.lineCap = 'butt';
  const span = rOuter - rInner;
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) / count) * i;
    const major = i % majorEvery === 0;
    const r2 = major ? rOuter : rInner + span * 0.5;
    ctx.strokeStyle = color;
    ctx.lineWidth = width || (major ? Math.max(2, span * 0.26) : Math.max(1, span * 0.14));
    ctx.beginPath();
    ctx.moveTo(cx + rInner * Math.cos(a * D2R), cy + rInner * Math.sin(a * D2R));
    ctx.lineTo(cx + r2 * Math.cos(a * D2R), cy + r2 * Math.sin(a * D2R));
    ctx.stroke();
  }
  ctx.restore();
}

// Knurled tuning knob — chrome, but it is what makes the card read as a radio
// receiver rather than a badge with a logo pasted on it.
function drawKnob(ctx, cx, cy, r, angleDeg, label) {
  ctx.save();
  ctx.translate(cx, cy);
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#3C3C3C');
  g.addColorStop(1, '#0A0A0A');
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = r * 0.4;
  ctx.shadowOffsetY = r * 0.1;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255,225,0,0.45)';
  ctx.lineWidth = Math.max(1, r * 0.05);
  for (let i = 0; i < 24; i++) {
    const a = (360 / 24) * i * D2R;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
    ctx.lineTo(Math.cos(a) * r * 0.99, Math.sin(a) * r * 0.99);
    ctx.stroke();
  }
  ctx.strokeStyle = COLORS.yellow;
  ctx.lineWidth = Math.max(1.5, r * 0.07);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(angleDeg * D2R);
  ctx.fillStyle = COLORS.magenta;
  roundRect(ctx, -r * 0.07, -r * 0.86, r * 0.14, r * 0.44, r * 0.07);
  ctx.fill();
  ctx.restore();
  if (label) {
    drawTracked(ctx, label, cx, cy + r * 1.62, {
      size: r * 0.4, weight: 800, tracking: r * 0.07, color: 'rgba(11,74,37,0.5)', align: 'center',
    });
  }
}

// The dial face: bezel, tick ring, photo, rim, registration brackets.
function drawDialFace(ctx, img, cx, cy, R, t, { brackets = true } = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  const bez = ctx.createLinearGradient(cx, cy - R, cx, cy + R);
  bez.addColorStop(0, COLORS.green);
  bez.addColorStop(1, COLORS.greenDeep);
  ctx.fillStyle = bez;
  ctx.shadowColor = 'rgba(4,23,12,0.25)';
  ctx.shadowBlur = R * 0.13;
  ctx.shadowOffsetY = R * 0.035;
  ctx.fill();
  ctx.restore();

  drawTickRing(ctx, cx, cy, R * 0.87, R * 0.97, 'rgba(255,225,0,0.85)');

  const pr = R * 0.8;
  drawPhotoCircle(ctx, img, cx, cy, pr, t);

  ctx.lineWidth = R * 0.032;
  ctx.strokeStyle = COLORS.yellow;
  ctx.beginPath();
  ctx.arc(cx, cy, pr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = R * 0.01;
  ctx.strokeStyle = 'rgba(4,23,12,0.5)';
  ctx.beginPath();
  ctx.arc(cx, cy, pr * 0.984, 0, Math.PI * 2);
  ctx.stroke();

  if (brackets) {
    // four viewfinder brackets, kept inside the dial band
    const d = R * 1.02;
    const len = R * 0.17;
    ctx.strokeStyle = COLORS.magenta;
    ctx.lineWidth = Math.max(2, R * 0.032);
    ctx.lineCap = 'round';
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
      const x = cx + sx * d;
      const y = cy + sy * d;
      ctx.beginPath();
      ctx.moveTo(x - sx * len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y - sy * len);
      ctx.stroke();
    });
  }
}

// ---- the tuner band ---------------------------------------------------------
// Full FM scale 88–108 with the needle parked on the builder's own frequency.
function drawTunerBand(ctx, x, y, w, h, { t = 1, freqValue = 104.7 }) {
  const lo = 88;
  const hi = 108;
  const target = clamp((freqValue - lo) / (hi - lo), 0, 1);
  const pos = target * clamp(t, 0, 1);
  const scaleY = y + h * 0.68;

  ctx.save();
  ctx.strokeStyle = COLORS.greenDeep;
  ctx.lineWidth = Math.max(2, h * 0.045);
  ctx.beginPath();
  ctx.moveTo(x, scaleY);
  ctx.lineTo(x + w, scaleY);
  ctx.stroke();

  const steps = (hi - lo) * 2; // a tick every 0.5 MHz
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const px = x + w * frac;
    const mhz = lo + i / 2;
    const major = mhz % 2 === 0;
    const th = major ? h * 0.3 : h * 0.15;
    ctx.strokeStyle = frac > 0.84 ? COLORS.magenta : COLORS.greenDeep;
    ctx.lineWidth = major ? Math.max(2, h * 0.04) : Math.max(1, h * 0.022);
    ctx.beginPath();
    ctx.moveTo(px, scaleY);
    ctx.lineTo(px, scaleY - th);
    ctx.stroke();
    if (major && mhz % 4 === 0) {
      drawTracked(ctx, String(mhz), px, scaleY - th - h * 0.17, {
        size: h * 0.2, weight: 700, family: MONO, color: 'rgba(11,74,37,0.55)', align: 'center',
      });
    }
  }
  ctx.restore();

  // needle — never crosses the baseline, so it can't collide with the labels
  const px = x + w * pos;
  ctx.save();
  ctx.strokeStyle = COLORS.magenta;
  ctx.lineWidth = Math.max(2, h * 0.045);
  ctx.shadowColor = 'rgba(245,5,126,0.5)';
  ctx.shadowBlur = h * 0.22;
  ctx.beginPath();
  ctx.moveTo(px, scaleY - h * 0.5);
  ctx.lineTo(px, scaleY - h * 0.02);
  ctx.stroke();
  ctx.fillStyle = COLORS.magenta;
  ctx.beginPath();
  ctx.moveTo(px, scaleY - h * 0.44);
  ctx.lineTo(px - h * 0.13, scaleY - h * 0.66);
  ctx.lineTo(px + h * 0.13, scaleY - h * 0.66);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  drawFitted(ctx, 'NOISE', x, scaleY + h * 0.22, w * 0.3, {
    size: h * 0.18, weight: 800, tracking: h * 0.05, color: 'rgba(11,74,37,0.5)',
  });
  drawFitted(ctx, 'SIGNAL', x + w, scaleY + h * 0.22, w * 0.3, {
    size: h * 0.18, weight: 800, tracking: h * 0.05, color: COLORS.magenta, align: 'right',
  });
}

// ---- the LCD readout --------------------------------------------------------
// hero: { label, value, right: { label, value } }   grid: [{label, value}, ...]
function drawLcd(ctx, x, y, w, h, { hero, grid = [], seed = 1, wave = true }) {
  const r = Math.min(w, h) * 0.1;
  roundRect(ctx, x, y, w, h, r);
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#08210F');
  g.addColorStop(1, COLORS.lcd);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,225,0,0.03)';
  for (let yy = y; yy < y + h; yy += Math.max(4, h * 0.04)) ctx.fillRect(x, yy, w, Math.max(1, h * 0.011));
  const glow = ctx.createRadialGradient(x + w * 0.3, y, 0, x + w * 0.3, y, w * 0.9);
  glow.addColorStop(0, 'rgba(255,225,0,0.1)');
  glow.addColorStop(1, 'rgba(255,225,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, w, h);

  const pad = w * 0.05;
  const iw = w - pad * 2;
  const waveH = wave ? h * 0.17 : 0;
  const body = h - pad * 0.5 - waveH;
  const heroH = body * (grid.length ? 0.45 : 0.9);

  // hero row: big frequency left, station right
  if (hero) {
    const hy = y + pad * 0.5;
    drawTracked(ctx, hero.label, x + pad, hy + heroH * 0.2, {
      size: heroH * 0.17, weight: 700, tracking: heroH * 0.04, color: 'rgba(247,245,233,0.4)',
    });
    const hv = fitOne(ctx, hero.value, iw * 0.52, { size: heroH * 0.56, weight: 500, family: MONO });
    ctx.save();
    ctx.shadowColor = 'rgba(255,225,0,0.55)';
    ctx.shadowBlur = heroH * 0.3;
    drawTracked(ctx, hero.value, x + pad, hy + heroH * 0.62, {
      size: hv.size, weight: 500, family: MONO, color: COLORS.yellow,
    });
    ctx.restore();
    if (hero.right) {
      drawTracked(ctx, hero.right.label, x + w - pad, hy + heroH * 0.2, {
        size: heroH * 0.17, weight: 700, tracking: heroH * 0.04, color: 'rgba(247,245,233,0.4)', align: 'right',
      });
      drawFitted(ctx, hero.right.value, x + w - pad, hy + heroH * 0.62, iw * 0.44, {
        size: heroH * 0.3, weight: 800, color: COLORS.magenta, align: 'right',
      });
    }
    // hairline rule
    ctx.strokeStyle = 'rgba(255,225,0,0.16)';
    ctx.lineWidth = Math.max(1, h * 0.008);
    ctx.beginPath();
    ctx.moveTo(x + pad, hy + heroH * 0.92);
    ctx.lineTo(x + w - pad, hy + heroH * 0.92);
    ctx.stroke();
  }

  // grid rows, two per line
  if (grid.length) {
    const gTop = y + pad * 0.5 + heroH * 1.02;
    const gH = body - heroH * 1.02;
    const rows = Math.ceil(grid.length / 2);
    const rowH = gH / rows;
    const colW = (iw - pad * 0.5) / 2;
    grid.forEach((row, i) => {
      const col = i % 2;
      const ri = Math.floor(i / 2);
      // col 0 flushes left, col 1 flushes right — matches the hero row above
      const align = col === 1 ? 'right' : 'left';
      const rx = col === 1 ? x + w - pad : x + pad;
      const ry = gTop + ri * rowH;
      drawTracked(ctx, row.label, rx, ry + rowH * 0.24, {
        size: rowH * 0.19, weight: 700, tracking: rowH * 0.04, color: 'rgba(247,245,233,0.4)', align,
      });
      drawFitted(ctx, row.value, rx, ry + rowH * 0.62, colW, {
        size: rowH * 0.3, weight: row.weight || 500, family: row.family || MONO, color: row.color || COLORS.cream, align,
      });
    });
  }

  if (wave) drawWaveform(ctx, x + pad, y + h - pad * 0.4 - waveH, iw, waveH, seed, { level: 1 });
  ctx.restore();

  roundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = 'rgba(255,225,0,0.26)';
  ctx.lineWidth = Math.max(1.5, h * 0.012);
  ctx.stroke();
}

// =============================================================================
// Badge layout (card / story)
// =============================================================================
function renderBadge(ctx, W, H, spec) {
  const { format, people, assets = {}, teamName, lampLit = true } = spec;
  const t = spec.needleT == null ? 1 : spec.needleT;
  const bands = BANDS[format] || BANDS.card;

  const P = W * 0.042;
  const PW = W - P * 2;
  const PH = H - P * 2;
  const RP = W * 0.055;
  const bandH = (k) => bands[k] * PH;

  // ---- board
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, COLORS.greenDeep);
  bg.addColorStop(1, COLORS.greenNight);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  roundRect(ctx, P, P, PW, PH, RP);
  ctx.fillStyle = COLORS.cream;
  ctx.fill();
  ctx.clip();

  // ---- green top block (header + brand). The official wordmark is yellow, so
  // it has to sit on green — on cream it would be unreadable.
  const topH = bandH('header') + bandH('brand');
  const tg = ctx.createLinearGradient(P, P, P + PW, P + topH);
  tg.addColorStop(0, COLORS.green);
  tg.addColorStop(1, COLORS.greenDeep);
  ctx.fillStyle = tg;
  ctx.fillRect(P, P, PW, topH);
  drawGrille(ctx, P, P, PW, topH, 'rgba(255,225,0,0.05)');
  // cream body texture
  drawGrille(ctx, P, P + topH, PW, PH - topH);
  // boundary: yellow rule + magenta hairline
  ctx.fillStyle = COLORS.yellow;
  ctx.fillRect(P, P + topH - W * 0.005, PW, W * 0.005);
  ctx.fillStyle = 'rgba(245,5,126,0.85)';
  ctx.fillRect(P, P + topH + W * 0.006, PW, W * 0.0016);

  let y = P;

  // ---- HEADER ROW
  const hh = bandH('header');
  onAirLamp(ctx, P + PW * 0.055, y + hh * 0.52, hh * 0.16, lampLit);
  const serial = people.length > 1 ? `TEAM · ${people.length} SIGNALS` : `LIC ${people[0]?.data?.licence || 'HHG-26-0000'}`;
  drawFitted(ctx, serial, P + PW * 0.945, y + hh * 0.52, PW * 0.42, {
    size: hh * 0.25, weight: 700, family: MONO, tracking: hh * 0.035, color: COLORS.yellow, align: 'right',
  });
  y += hh;

  // ---- BRAND
  const bh = bandH('brand');
  const wm = assets.wordmark;
  const wmMaxW = PW * 0.5;
  const wmMaxH = bh * 0.56;
  let wmBottom = y + bh * 0.14;
  if (wm) {
    let tw = wmMaxW;
    let th = (imgH(wm) / imgW(wm)) * tw;
    if (th > wmMaxH) { th = wmMaxH; tw = (imgW(wm) / imgH(wm)) * th; }
    ctx.drawImage(wm, W / 2 - tw / 2, y + bh * 0.1, tw, th);
    wmBottom = y + bh * 0.1 + th;
  } else {
    drawFitted(ctx, 'HACKER HOUSE', W / 2, y + bh * 0.36, wmMaxW, {
      size: bh * 0.4, weight: 800, family: AB, color: COLORS.yellow, align: 'center',
    });
    wmBottom = y + bh * 0.56;
  }
  drawFitted(ctx, 'LESS NOISE  ·  MORE SIGNAL', W / 2, Math.min(wmBottom + bh * 0.19, y + bh * 0.86), PW * 0.56, {
    size: bh * 0.155, weight: 800, tracking: bh * 0.05, color: COLORS.magenta, align: 'center',
  });
  // गोवा seal, in the clear space to the right of the wordmark
  stampBadge(ctx, assets.badge, P + PW * 0.9, y + bh * 0.44, PW * 0.15, -9);
  y += bh;

  // ---- TUNER
  const th2 = bandH('tuner');
  const primary = people[0]?.data || {};
  drawTunerBand(ctx, P + PW * 0.09, y + th2 * 0.08, PW * 0.82, th2 * 0.92, {
    t,
    freqValue: primary.frequencyValue || 104.7,
  });
  y += th2;

  // ---- DIAL(S)
  const dh = bandH('dial');
  const n = people.length;
  if (n <= 1) {
    const R = Math.min(dh * 0.47, PW * 0.31);
    const cy = y + dh / 2;
    drawDialFace(ctx, people[0]?.img, W / 2, cy, R, people[0]?.transform);
    const kr = Math.min(R * 0.27, Math.max(0, PW / 2 - R * 1.34) * 0.42);
    if (kr > W * 0.02) {
      drawKnob(ctx, W / 2 - R * 1.32 - kr, cy - R * 0.08, kr, -38 + 76 * t, 'TUNE');
      drawKnob(ctx, W / 2 + R * 1.32 + kr, cy - R * 0.08, kr, -20 + 128 * (t * 0.6 + 0.2), 'GAIN');
    }
  } else {
    // Team frame: one dial per builder, name + call sign under each
    const gap = PW * 0.04;
    const maxR = (PW * 0.92 - gap * (n - 1)) / (2 * n);
    const R = Math.min(maxR, dh * 0.34);
    const cy = y + dh * 0.4;
    const totalW = n * R * 2 + (n - 1) * gap;
    const startX = W / 2 - totalW / 2 + R;
    people.forEach((p, i) => {
      const cx = startX + i * (R * 2 + gap);
      drawDialFace(ctx, p.img, cx, cy, R, p.transform, { brackets: false });
      const d = p.data || {};
      drawFitted(ctx, (d.name || '').toUpperCase(), cx, cy + R + dh * 0.1, R * 2.2, {
        size: R * 0.25, weight: 800, color: COLORS.greenDeep, align: 'center',
      });
      drawFitted(ctx, d.callSign || '', cx, cy + R + dh * 0.175, R * 2.2, {
        size: R * 0.19, weight: 500, family: MONO, color: COLORS.magenta, align: 'center',
      });
    });
  }
  y += dh;

  // ---- NAME + CHIP
  const nh = bandH('name');
  const chipH = nh * 0.26;
  const headline = n > 1 ? (teamName || 'TEAM').toUpperCase() : (primary.name || 'BUILDER').toUpperCase();
  const nameBox = fitBlock(ctx, headline, PW * 0.86, {
    size: nh * 0.5, minSize: nh * 0.14, maxLines: 2, maxHeight: nh - chipH - nh * 0.16,
    weight: 800, family: AB, leading: 1.02,
  });
  const nameTop = y + nh * 0.02;
  ctx.save();
  ctx.font = font(800, nameBox.size, AB);
  ctx.fillStyle = COLORS.greenDeep;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  nameBox.lines.forEach((line, i) => ctx.fillText(line, W / 2, nameTop + i * nameBox.lineHeight));
  ctx.restore();

  const chipText = n > 1 ? `${n} SIGNALS · ONE FREQUENCY` : primary.title || 'SIGNAL SEEKER';
  const chipY = clamp(nameTop + nameBox.height + nh * 0.06, y, y + nh - chipH);
  const cf = fitOne(ctx, chipText, PW * 0.72, { size: chipH * 0.44, weight: 800, tracking: chipH * 0.08 });
  const chipW = Math.min(PW * 0.86, measureTracked(ctx, chipText, { size: cf.size, weight: 800, tracking: cf.tracking }) + chipH * 1.4);
  roundRect(ctx, W / 2 - chipW / 2, chipY, chipW, chipH, chipH / 2);
  ctx.fillStyle = COLORS.magenta;
  ctx.fill();
  drawTracked(ctx, chipText, W / 2, chipY + chipH / 2, {
    size: cf.size, weight: 800, tracking: cf.tracking, color: COLORS.cream, align: 'center',
  });
  y += nh;

  // ---- LCD
  const lh = bandH('lcd');
  const lcd = n > 1
    ? {
        hero: { label: 'TEAM FREQUENCY', value: primary.frequency || '104.7 FM', right: { label: 'STATUS', value: 'ALL NEEDLES LOCKED' } },
        grid: [
          { label: 'BUILDERS', value: `${n} / 3` },
          { label: 'BAND', value: `FM · ${EVENT.datesShort}` },
        ],
      }
    : {
        hero: { label: 'FREQUENCY', value: primary.frequency || '104.7 FM', right: { label: 'STATION', value: primary.station || 'BUILDER BANDWIDTH' } },
        grid: [
          { label: 'CALL SIGN', value: primary.callSign || 'VU2-HHG-BLD' },
          { label: 'STACK / ROLE', value: (primary.stack || 'HACKER').toUpperCase(), family: SG, weight: 700 },
        ],
      };
  drawLcd(ctx, P + PW * 0.07, y, PW * 0.86, lh * 0.96, { ...lcd, seed: primary.seed || 7, wave: true });
  y += lh;

  // ---- FOOTER
  const fh = bandH('footer');
  const barH = fh * 0.3;
  drawFitted(ctx, HASHTAG, W / 2, y + fh * 0.26, PW * 0.66, {
    size: fh * 0.4, weight: 800, family: AB, color: COLORS.greenDeep, align: 'center',
  });
  drawFitted(ctx, `HH GOA ${EVENT.edition}  ·  ${EVENT.dates.toUpperCase()}  ·  ${EVENT.location.toUpperCase()}`, W / 2, y + fh * 0.55, PW * 0.82, {
    size: fh * 0.145, weight: 800, tracking: fh * 0.035, color: COLORS.magenta, align: 'center',
  });

  // bottom chrome bar, mirroring the header
  const barY = P + PH - barH;
  ctx.fillStyle = COLORS.greenDeep;
  ctx.fillRect(P, barY, PW, barH);
  drawBarcode(ctx, P + PW * 0.05, barY + barH * 0.3, PW * 0.2, barH * 0.4, (primary.seed || 7) + 99, 'rgba(255,225,0,0.8)');
  drawFitted(ctx, EVENT.site.toUpperCase(), W / 2 + PW * 0.06, barY + barH / 2, PW * 0.32, {
    size: barH * 0.32, weight: 800, tracking: barH * 0.09, color: 'rgba(247,245,233,0.7)', align: 'center',
  });
  drawFitted(ctx, EVENT.studio, P + PW * 0.95, barY + barH / 2, PW * 0.2, {
    size: barH * 0.28, weight: 700, tracking: barH * 0.06, color: 'rgba(255,225,0,0.65)', align: 'right',
  });

  ctx.restore(); // panel clip

  // panel border, drawn after the clip so it stays crisp
  roundRect(ctx, P, P, PW, PH, RP);
  ctx.strokeStyle = COLORS.greenDeep;
  ctx.lineWidth = W * 0.006;
  ctx.stroke();
  roundRect(ctx, P + W * 0.013, P + W * 0.013, PW - W * 0.026, PH - W * 0.026, RP * 0.7);
  ctx.strokeStyle = 'rgba(11,74,37,0.16)';
  ctx.lineWidth = Math.max(1, W * 0.0015);
  ctx.stroke();
}

// =============================================================================
// PFP frame (1:1) — a real overlay. The photo stays full-bleed; branding lives
// in a two-lane ring positioned to survive X's circular avatar crop.
// =============================================================================
function renderFrame(ctx, W, H, spec) {
  const { people, assets = {} } = spec;
  const t = spec.needleT == null ? 1 : spec.needleT;
  const p = people[0] || {};
  const d = p.data || {};

  const cx = W / 2;
  const cy = H / 2;
  const RO = W / 2;              // outer edge of the avatar circle
  const ringW = W * 0.105;
  const RI = RO - ringW;         // photo edge
  const laneSplit = RO - ringW * 0.34;   // outer dial lane / inner type lane
  const typeR = RI + (laneSplit - RI) * 0.52;

  // ---- photo, full-bleed square (cover-fit) so nothing is letterboxed
  if (p.img) {
    const img = p.img;
    const tr = p.transform || { scale: 1, dx: 0, dy: 0 };
    const base = Math.max(W / imgW(img), H / imgH(img));
    const s = base * (tr.scale || 1);
    const dw = imgW(img) * s;
    const dh = imgH(img) * s;
    ctx.drawImage(img, cx - dw / 2 + (tr.dx || 0) * (W / 2), cy - dh / 2 + (tr.dy || 0) * (W / 2), dw, dh);
  } else {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, COLORS.green);
    g.addColorStop(1, COLORS.greenNight);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    drawSignalGlyph(ctx, cx, cy - H * 0.05, W * 0.16, 'rgba(255,225,0,0.45)');
  }

  // ---- ring + corners: fill everything outside RI in one pass
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.arc(cx, cy, RI, 0, Math.PI * 2, true); // reverse winding punches the hole
  const rg = ctx.createLinearGradient(0, 0, W, H);
  rg.addColorStop(0, COLORS.green);
  rg.addColorStop(0.5, COLORS.greenDeep);
  rg.addColorStop(1, COLORS.greenNight);
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.restore();

  // lane divider + rims
  ctx.strokeStyle = 'rgba(255,225,0,0.28)';
  ctx.lineWidth = W * 0.0025;
  ctx.beginPath();
  ctx.arc(cx, cy, laneSplit, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = W * 0.012;
  ctx.strokeStyle = COLORS.yellow;
  ctx.beginPath();
  ctx.arc(cx, cy, RI + ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.stroke();

  // ---- outer lane: continuous dial scale, no type to collide with
  drawTickRing(ctx, cx, cy, laneSplit + ringW * 0.06, RO - ringW * 0.07, 'rgba(255,225,0,0.75)', {
    count: 120, majorEvery: 10,
  });

  // needle rides the outer lane, pointing inward at top-dead-centre
  const sweep = (-180 + 90 * clamp(t, 0, 1)) * D2R;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sweep + Math.PI / 2);
  ctx.fillStyle = COLORS.magenta;
  ctx.shadowColor = 'rgba(245,5,126,0.8)';
  ctx.shadowBlur = W * 0.022;
  ctx.beginPath();
  ctx.moveTo(0, -laneSplit - ringW * 0.03);
  ctx.lineTo(-ringW * 0.18, -RO + ringW * 0.17);
  ctx.lineTo(ringW * 0.18, -RO + ringW * 0.17);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // ---- inner lane: arc typography.
  // Top and bottom arcs, with the two side gaps used for the call sign (right)
  // and the गोवा seal (left) — nothing overlaps anything.
  drawArcText(ctx, 'HACKER HOUSE GOA 2026', cx, cy, typeR, {
    size: ringW * 0.28, weight: 800, family: SG, color: COLORS.cream, tracking: ringW * 0.05,
    center: -Math.PI / 2,
  });
  drawArcText(ctx, 'LESS NOISE  ·  MORE SIGNAL', cx, cy, typeR, {
    size: ringW * 0.26, weight: 800, family: SG, color: COLORS.yellow, tracking: ringW * 0.04,
    center: Math.PI / 2, flip: true,
  });
  drawArcText(ctx, d.callSign || 'VU2-HHG-BLD', cx, cy, typeR, {
    size: ringW * 0.21, weight: 500, family: MONO, color: 'rgba(247,245,233,0.7)', tracking: ringW * 0.01,
    center: 0,
  });

  // ---- lower third inside the circle: frequency, name, title.
  // The bar's width is limited by the chord at its *lowest* edge, so the bottom
  // corners can never poke out of the avatar crop.
  const barH = W * 0.168;
  const barBottom = cy + RI * 0.72;
  const barY = barBottom - barH;
  const halfChord = Math.sqrt(Math.max(1, RI * RI - (barBottom - cy) ** 2));
  const barW = Math.min(halfChord * 1.88, W * 0.78);
  const barX = cx - barW / 2;

  ctx.save();
  roundRect(ctx, barX, barY, barW, barH, barH * 0.24);
  const bgb = ctx.createLinearGradient(barX, barY, barX, barY + barH);
  bgb.addColorStop(0, 'rgba(4,23,12,0.62)');
  bgb.addColorStop(1, 'rgba(4,23,12,0.86)');
  ctx.fillStyle = bgb;
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = W * 0.035;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, barX, barY, barW, barH, barH * 0.24);
  ctx.strokeStyle = 'rgba(255,225,0,0.38)';
  ctx.lineWidth = W * 0.0028;
  ctx.stroke();

  // frequency pill
  const freq = d.frequency || '104.7 FM';
  const pillH = barH * 0.4;
  const ff = fitOne(ctx, freq, barW * 0.44, { size: pillH * 0.6, weight: 500, family: MONO, tracking: pillH * 0.04 });
  const pillW = Math.min(barW * 0.56, measureTracked(ctx, freq, { size: ff.size, weight: 500, family: MONO, tracking: ff.tracking }) + pillH * 1.1);
  roundRect(ctx, cx - pillW / 2, barY + barH * 0.1, pillW, pillH, pillH / 2);
  ctx.fillStyle = COLORS.yellow;
  ctx.fill();
  drawTracked(ctx, freq, cx, barY + barH * 0.1 + pillH / 2, {
    size: ff.size, weight: 500, family: MONO, tracking: ff.tracking, color: COLORS.greenDeep, align: 'center',
  });

  drawFitted(ctx, (d.name || 'BUILDER').toUpperCase(), cx, barY + barH * 0.66, barW * 0.9, {
    size: barH * 0.28, weight: 800, family: AB, color: COLORS.cream, align: 'center',
  });
  drawFitted(ctx, `${d.title || 'SIGNAL SEEKER'}  ·  ${HASHTAG}`, cx, barY + barH * 0.87, barW * 0.9, {
    size: barH * 0.135, weight: 800, tracking: barH * 0.018, color: COLORS.yellow, align: 'center',
  });

  // गोवा seal straddling the ring in the left-hand gap, opposite the call sign
  stampBadge(ctx, assets.badge, cx - RI, cy, W * 0.165, -12);
}

// =============================================================================
export function renderCard(canvas, spec, { width } = {}) {
  const fmt = FORMATS[spec.format] || FORMATS.card;
  const W = Math.max(120, Math.round(width || fmt.w));
  const H = Math.round(W * (fmt.h / fmt.w));
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const people = (spec.people && spec.people.length ? spec.people : [{}]).slice(0, 3);
  const s = { ...spec, people, format: FORMATS[spec.format] ? spec.format : 'card' };

  if (s.format === 'pfp') renderFrame(ctx, W, H, s);
  else renderBadge(ctx, W, H, s);

  return canvas;
}
