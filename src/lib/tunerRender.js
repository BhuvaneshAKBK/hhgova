import { COLORS, ASSETS, HASHTAG, EVENT } from './brand.js';

// ---- asset preloading -------------------------------------------------------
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
export async function preloadAssets() {
  const [wordmark, badge] = await Promise.all([loadAsset(ASSETS.wordmark), loadAsset(ASSETS.goaBadge)]);
  return { wordmark, badge };
}

// ---- helpers ----------------------------------------------------------------
const D2R = Math.PI / 180;
const SG = 'Space Grotesk, Arial, sans-serif';
const MONO = 'DM Mono, Courier New, monospace';

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// Shrink font until `text` fits maxWidth; returns the size actually used.
function fitFont(ctx, text, maxWidth, size, { weight = 700, font = SG } = {}) {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px ${font}`;
    if (ctx.measureText(text).width <= maxWidth || s <= 10) break;
    s -= 1;
  } while (s > 10);
  return s;
}

function drawPhoto(ctx, img, cx, cy, r, t) {
  const tr = t || { scale: 1, dx: 0, dy: 0 };
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (img) {
    const base = Math.max((2 * r) / img.naturalWidth, (2 * r) / img.naturalHeight);
    const s = base * (tr.scale || 1);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, cx - dw / 2 + (tr.dx || 0) * r, cy - dh / 2 + (tr.dy || 0) * r, dw, dh);
    ctx.fillStyle = 'rgba(11,104,57,0.12)';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = COLORS.greenDeep;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    drawSignalIcon(ctx, cx, cy, r * 0.55, COLORS.yellow);
  }
  ctx.restore();
}

// A drawn "signal waves" icon (no emoji).
function drawSignalIcon(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  const base = cy + size * 0.55;
  // dot
  ctx.beginPath();
  ctx.arc(cx, base, size * 0.12, 0, Math.PI * 2);
  ctx.fill();
  // three rising arcs
  for (let i = 1; i <= 3; i++) {
    ctx.lineWidth = size * 0.1;
    ctx.beginPath();
    ctx.arc(cx, base, size * 0.32 * i, -135 * D2R, -45 * D2R);
    ctx.stroke();
  }
  ctx.restore();
}

// Clean decorative tick ring framing the photo (symmetric, full circle).
function drawTickRing(ctx, cx, cy, rInner, rOuter, color, accent) {
  const N = 60;
  for (let i = 0; i < N; i++) {
    const a = (360 / N) * i;
    const major = i % 5 === 0;
    const r1 = rInner;
    const r2 = major ? rOuter : rInner + (rOuter - rInner) * 0.5;
    ctx.strokeStyle = color;
    ctx.lineWidth = major ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + r1 * Math.cos(a * D2R), cy + r1 * Math.sin(a * D2R));
    ctx.lineTo(cx + r2 * Math.cos(a * D2R), cy + r2 * Math.sin(a * D2R));
    ctx.stroke();
  }
}

// Horizontal FM-style tuner strip. needleT in [0,1] positions the pointer.
function drawTunerStrip(ctx, x, y, w, needleT, label = true) {
  const baseY = y + 26;
  // baseline
  ctx.strokeStyle = COLORS.greenDeep;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x + w, baseY);
  ctx.stroke();
  // ticks
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const px = x + (w * i) / N;
    const major = i % 5 === 0;
    const h = major ? 16 : 9;
    const frac = i / N;
    ctx.strokeStyle = frac > 0.82 ? COLORS.magenta : COLORS.greenDeep;
    ctx.lineWidth = major ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(px, baseY);
    ctx.lineTo(px, baseY - h);
    ctx.stroke();
  }
  // pointer (needle) sitting on the strip
  const px = x + w * (0.06 + 0.9 * needleT);
  ctx.save();
  ctx.fillStyle = COLORS.magenta;
  ctx.shadowColor = 'rgba(245,5,126,0.55)';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(px, baseY - 30);
  ctx.lineTo(px - 11, baseY - 48);
  ctx.lineTo(px + 11, baseY - 48);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // end labels
  if (label) {
    ctx.fillStyle = COLORS.greenDeep;
    ctx.font = `700 22px ${SG}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('NOISE', x, baseY + 12);
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.magenta;
    ctx.fillText('SIGNAL', x + w, baseY + 12);
  }
  return baseY + 44;
}

function stampBadge(ctx, badge, x, y, size, rot) {
  if (!badge) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot * D2R);
  ctx.shadowColor = 'rgba(0,0,0,0.2)';
  ctx.shadowBlur = 10;
  ctx.drawImage(badge, -size / 2, -size / 2, size, size);
  ctx.restore();
}

function onAirLamp(ctx, x, y, r, lit) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = lit ? '#FF3B30' : '#5A1A16';
  if (lit) { ctx.shadowColor = 'rgba(255,59,48,0.8)'; ctx.shadowBlur = r * 1.8; }
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = lit ? COLORS.greenDeep : 'rgba(11,74,37,0.4)';
  ctx.font = `800 ${r * 1.2}px ${SG}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ON AIR', x + r * 1.7, y + 1);
}

function drawReadout(ctx, x, y, w, h, rows) {
  roundRect(ctx, x, y, w, h, 20);
  ctx.fillStyle = '#06180F';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,225,0,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  roundRect(ctx, x, y, w, h, 20);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,225,0,0.035)';
  for (let yy = y; yy < y + h; yy += 6) ctx.fillRect(x, yy, w, 2);
  ctx.restore();

  const pad = Math.round(h * 0.11);
  const innerW = w - pad * 2;
  let cy = y + pad;
  ctx.textBaseline = 'top';
  for (const row of rows) {
    if (row.rule) {
      ctx.strokeStyle = 'rgba(255,225,0,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + pad, cy + 4);
      ctx.lineTo(x + w - pad, cy + 4);
      ctx.stroke();
      cy += row.gap || 18;
      continue;
    }
    const font = row.font || MONO;
    const weight = row.weight || 700;
    if (row.right) {
      // split line: fit each side to half width
      const half = innerW * 0.62;
      const ls = fitFont(ctx, row.text, half, row.size, { weight, font });
      ctx.fillStyle = row.color;
      ctx.font = `${weight} ${ls}px ${font}`;
      ctx.textAlign = 'left';
      ctx.fillText(row.text, x + pad, cy);
      const rs = fitFont(ctx, row.right, innerW - half - 12, row.rightSize || row.size, { weight, font });
      ctx.fillStyle = row.rightColor || row.color;
      ctx.font = `${weight} ${rs}px ${font}`;
      ctx.textAlign = 'right';
      ctx.fillText(row.right, x + w - pad, cy + (row.size - rs) * 0.6);
    } else {
      const s = fitFont(ctx, row.text, innerW, row.size, { weight, font });
      ctx.fillStyle = row.color;
      ctx.font = `${weight} ${s}px ${font}`;
      ctx.textAlign = 'left';
      ctx.fillText(row.text, x + pad, cy);
    }
    cy += row.size + (row.gap == null ? 16 : row.gap);
  }
}

function drawDialFace(ctx, img, cx, cy, R, t) {
  // outer bezel
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.green;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = COLORS.greenDeep;
  ctx.stroke();
  // tick ring on the face
  drawTickRing(ctx, cx, cy, R * 0.86, R * 0.97, 'rgba(255,225,0,0.85)');
  // photo window
  const pr = R * 0.78;
  drawPhoto(ctx, img, cx, cy, pr, t);
  ctx.lineWidth = R * 0.03;
  ctx.strokeStyle = COLORS.yellow;
  ctx.beginPath();
  ctx.arc(cx, cy, pr, 0, Math.PI * 2);
  ctx.stroke();
}

// -----------------------------------------------------------------------------
export function renderTuner(canvas, spec) {
  const { format = 'card', people = [], assets = {}, teamName } = spec;
  const needleT = spec.needleT == null ? 1 : spec.needleT;
  const lampLit = spec.lampLit == null ? true : spec.lampLit;
  const W = format === 'pfp' ? 1080 : 1200;
  const H = format === 'pfp' ? 1080 : 1500;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.textAlign = 'left';

  // panel
  ctx.fillStyle = COLORS.cream;
  ctx.fillRect(0, 0, W, H);
  const m = W * 0.045;
  roundRect(ctx, m, m, W - 2 * m, H - 2 * m, 40);
  ctx.fillStyle = COLORS.cream;
  ctx.fill();
  ctx.strokeStyle = COLORS.greenDeep;
  ctx.lineWidth = 6;
  ctx.stroke();

  const cxc = W / 2;
  let y = m + (format === 'pfp' ? 40 : 56);

  // header: wordmark
  const wm = assets.wordmark;
  let wmBottom = y;
  if (wm) {
    const tw = W * (format === 'pfp' ? 0.4 : 0.44);
    const th = (wm.naturalHeight / wm.naturalWidth) * tw;
    ctx.drawImage(wm, cxc - tw / 2, y, tw, th);
    wmBottom = y + th;
  } else {
    ctx.fillStyle = COLORS.greenDeep;
    ctx.font = `800 ${W * 0.07}px ${SG}`;
    ctx.textAlign = 'center';
    ctx.fillText('HACKER HOUSE', cxc, y + W * 0.06);
    wmBottom = y + W * 0.09;
  }
  // tagline, clearly BELOW the wordmark
  ctx.fillStyle = COLORS.magenta;
  ctx.font = `700 ${W * 0.024}px ${SG}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('LESS NOISE  ·  MORE SIGNAL', cxc, wmBottom + 16);
  const headerBottom = wmBottom + 16 + W * 0.024 + 20;

  // corner marks
  onAirLamp(ctx, m + 40, m + 40, 12, lampLit);
  stampBadge(ctx, assets.badge, W - m - 30, m + 78, W * 0.13, -8);

  // ---- fit-by-construction vertical budget ---------------------------------
  const footerReserve = H * 0.075;      // space kept for the footer strip
  const availTop = headerBottom + H * 0.01;
  const availBottom = H - m - footerReserve;
  const availH = availBottom - availTop;

  const single = people.length <= 1;

  if (single) {
    const p = people[0] || { data: {} };
    const d = p.data || {};
    const R = Math.min(W * 0.28, availH * 0.24);
    const cy = availTop + R;
    drawDialFace(ctx, p.img, cxc, cy, R, p.transform);

    // horizontal tuner strip under the dial
    const stripY = cy + R * 1.14 + availH * 0.02;
    const stripW = W - 2 * (W * 0.14);
    const afterStrip = drawTunerStrip(ctx, W * 0.14, stripY, stripW, needleT);

    // readout — height fills remaining space, rows sized as fractions of it
    const rx = W * 0.11;
    const rw = W - 2 * rx;
    const ry = afterStrip + availH * 0.03;
    const rh = availBottom - ry;
    drawReadout(ctx, rx, ry, rw, rh, [
      { text: d.frequency || '104.7 FM', size: rh * 0.2, color: COLORS.yellow, gap: rh * 0.03 },
      { text: d.station || 'FULL-STACK FREQUENCY', size: rh * 0.11, color: COLORS.magenta, gap: rh * 0.05 },
      { rule: true, gap: rh * 0.06 },
      { text: (d.name || 'BUILDER').toUpperCase(), size: rh * 0.16, color: COLORS.cream, gap: rh * 0.035 },
      { text: (d.stack || 'HACKER').toUpperCase(), right: d.callSign || 'VU2-HHG-BLD', size: rh * 0.085, rightSize: rh * 0.09, color: 'rgba(247,245,233,0.72)', rightColor: COLORS.yellow },
    ]);
  } else {
    const n = people.length;
    const gap = W * 0.03;
    const rowW = W - 2 * (W * 0.1);
    const labelBand = availH * 0.16; // per-dial name + call sign under each dial
    const R = Math.min((rowW - (n - 1) * gap) / (2 * n), (availH - labelBand) * 0.24);
    const totalW = n * (R * 2) + (n - 1) * gap;
    const startX = (W - totalW) / 2 + R;
    const cy = availTop + R;
    people.forEach((p, i) => {
      const cx = startX + i * (R * 2 + gap);
      drawDialFace(ctx, p.img, cx, cy, R, p.transform);
      ctx.fillStyle = COLORS.greenDeep;
      ctx.font = `800 ${R * 0.19}px ${SG}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText((p.data?.name || '').toUpperCase().slice(0, 14), cx, cy + R * 1.16);
      ctx.fillStyle = COLORS.magenta;
      ctx.font = `700 ${R * 0.15}px ${MONO}`;
      ctx.fillText(p.data?.callSign || '', cx, cy + R * 1.16 + R * 0.24);
    });

    const stripY = cy + R + labelBand + availH * 0.02;
    const stripW = W - 2 * (W * 0.14);
    const afterStrip = drawTunerStrip(ctx, W * 0.14, stripY, stripW, needleT);

    const rx = W * 0.11;
    const rw = W - 2 * rx;
    const ry = afterStrip + availH * 0.03;
    const rh = availBottom - ry;
    drawReadout(ctx, rx, ry, rw, rh, [
      { text: `${n} SIGNALS · ONE FREQUENCY`, size: rh * 0.15, color: COLORS.yellow, gap: rh * 0.05 },
      { rule: true, gap: rh * 0.06 },
      { text: (teamName || 'TEAM').toUpperCase(), size: rh * 0.22, color: COLORS.cream, gap: rh * 0.04 },
      { text: 'ALL NEEDLES LOCKED ON SIGNAL', size: rh * 0.11, color: 'rgba(247,245,233,0.72)' },
    ]);
  }

  // footer
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.greenDeep;
  ctx.font = `800 ${W * 0.032}px ${SG}`;
  ctx.fillText(HASHTAG, cxc, H - m - 52);
  ctx.fillStyle = COLORS.magenta;
  ctx.font = `700 ${W * 0.022}px ${SG}`;
  ctx.fillText(`HH GOA 2026  ·  ${EVENT.dates.toUpperCase()}`, cxc, H - m - 24);
}
