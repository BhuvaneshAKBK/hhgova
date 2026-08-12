import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { COLORS } from '../lib/brand.js';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Circular crop presented as a tuning dial.
//   drag inside the dial      → pan
//   pinch / wheel / knob drag → zoom
//   arrow keys / +- keys      → pan and zoom from the keyboard
// Sizes itself to the container and renders at device pixel ratio, so it stays
// sharp from a 320px phone to a 4K monitor.
export default function DialCrop({ img, transform, onChange, label = 'Photo' }) {
  const holderRef = useRef(null);
  const canvasRef = useRef(null);
  const [size, setSize] = useState(240);
  const [tuning, setTuning] = useState(true);
  const R = size / 2 - Math.max(6, size * 0.03);

  // ---- responsive sizing ----------------------------------------------------
  useLayoutEffect(() => {
    const el = holderRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth || 240;
      setSize(Math.round(clamp(w, 150, 340)));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- painting -------------------------------------------------------------
  const paint = useCallback(
    (resolve = 1) => {
      const cv = canvasRef.current;
      if (!cv) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const px = Math.round(size * dpr);
      if (cv.width !== px) { cv.width = px; cv.height = px; }
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const c = size / 2;

      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, R, 0, Math.PI * 2);
      const g = ctx.createLinearGradient(0, 0, size, size);
      g.addColorStop(0, COLORS.green);
      g.addColorStop(1, COLORS.greenNight);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.clip();

      if (img) {
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        const base = Math.max((2 * R) / iw, (2 * R) / ih); // cover-fit
        const s = base * (transform.scale || 1);
        const dw = iw * s;
        const dh = ih * s;
        ctx.globalAlpha = resolve;
        ctx.drawImage(img, c - dw / 2 + (transform.dx || 0) * R, c - dh / 2 + (transform.dy || 0) * R, dw, dh);
        ctx.globalAlpha = 1;
      }
      if (resolve < 1) drawStatic(ctx, size, 1 - resolve);

      // framing guides — a thirds grid, kept faint so it reads as an aid
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = 'rgba(247,245,233,0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 2; i++) {
        const p = (size / 3) * i;
        ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // tick ring + rim
      ctx.save();
      for (let i = 0; i < 60; i++) {
        const a = (Math.PI * 2 * i) / 60;
        const major = i % 5 === 0;
        const r1 = R + Math.max(2, size * 0.012);
        const r2 = r1 + (major ? Math.max(4, size * 0.022) : Math.max(2, size * 0.012));
        ctx.strokeStyle = major ? 'rgba(255,225,0,0.9)' : 'rgba(255,225,0,0.45)';
        ctx.lineWidth = major ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(c + r1 * Math.cos(a), c + r1 * Math.sin(a));
        ctx.lineTo(c + r2 * Math.cos(a), c + r2 * Math.sin(a));
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = Math.max(2.5, size * 0.016);
      ctx.beginPath();
      ctx.arc(c, c, R, 0, Math.PI * 2);
      ctx.stroke();
    },
    [img, transform, R, size]
  );

  // ---- static burst then resolve to the photo -------------------------------
  useEffect(() => {
    if (!img) return;
    setTuning(true);
    let raf;
    let start;
    const dur = 460;
    const step = (ts) => {
      if (!start) start = ts;
      const p = Math.min(1, (ts - start) / dur);
      paint(p * p);
      if (p < 1) raf = requestAnimationFrame(step);
      else setTuning(false);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // paint is intentionally omitted: the burst should replay only for a new photo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img]);

  useEffect(() => {
    if (!tuning) paint(1);
  }, [paint, tuning]);

  // ---- gestures -------------------------------------------------------------
  const pointers = useRef(new Map());
  const gesture = useRef(null);

  const limitFor = (scale) => Math.max(0, (scale - 1)) * 0.95 + 0.06;

  const apply = (next) => {
    const scale = clamp(next.scale ?? transform.scale ?? 1, MIN_SCALE, MAX_SCALE);
    const lim = limitFor(scale);
    onChange({
      scale,
      dx: clamp(next.dx ?? transform.dx ?? 0, -lim, lim),
      dy: clamp(next.dy ?? transform.dy ?? 0, -lim, lim),
    });
  };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      gesture.current = { kind: 'pan', x: e.clientX, y: e.clientY, dx: transform.dx || 0, dy: transform.dy || 0 };
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { kind: 'pinch', dist: dist(a, b) || 1, scale: transform.scale || 1 };
    }
  };

  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.kind === 'pinch' && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      apply({ scale: g.scale * (dist(a, b) / g.dist) });
    } else if (g.kind === 'pan') {
      apply({ dx: g.dx + (e.clientX - g.x) / R, dy: g.dy + (e.clientY - g.y) / R });
    }
  };

  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    try { e.currentTarget.releasePointerCapture?.(e.pointerId); } catch { /* already released */ }
    if (pointers.current.size === 1) {
      const [only] = [...pointers.current.values()];
      gesture.current = { kind: 'pan', x: only.x, y: only.y, dx: transform.dx || 0, dy: transform.dy || 0 };
    } else if (pointers.current.size === 0) {
      gesture.current = null;
    }
  };

  // Wheel must be a non-passive native listener or preventDefault is ignored.
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const onWheel = (e) => {
      e.preventDefault();
      apply({ scale: (transform.scale || 1) - e.deltaY * 0.0018 });
    };
    cv.addEventListener('wheel', onWheel, { passive: false });
    return () => cv.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transform, R]);

  const onKeyDown = (e) => {
    const step = e.shiftKey ? 0.16 : 0.06;
    const keys = {
      ArrowLeft: () => apply({ dx: (transform.dx || 0) - step }),
      ArrowRight: () => apply({ dx: (transform.dx || 0) + step }),
      ArrowUp: () => apply({ dy: (transform.dy || 0) - step }),
      ArrowDown: () => apply({ dy: (transform.dy || 0) + step }),
      '+': () => apply({ scale: (transform.scale || 1) + 0.15 }),
      '=': () => apply({ scale: (transform.scale || 1) + 0.15 }),
      '-': () => apply({ scale: (transform.scale || 1) - 0.15 }),
    };
    if (keys[e.key]) { e.preventDefault(); keys[e.key](); }
  };

  // ---- knob -----------------------------------------------------------------
  const knobDrag = useRef(null);
  const knobDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    knobDrag.current = { y: e.clientY, x: e.clientX, scale: transform.scale || 1 };
  };
  const knobMove = (e) => {
    if (!knobDrag.current) return;
    const d = (knobDrag.current.y - e.clientY) + (e.clientX - knobDrag.current.x);
    apply({ scale: knobDrag.current.scale + d * 0.012 });
  };
  const knobUp = (e) => {
    knobDrag.current = null;
    try { e.currentTarget.releasePointerCapture?.(e.pointerId); } catch { /* already released */ }
  };

  const zoom = transform.scale || 1;
  const knobAngle = ((zoom - MIN_SCALE) / (MAX_SCALE - MIN_SCALE)) * 270 - 135;
  const zoomed = zoom > 1.001 || Math.abs(transform.dx || 0) > 0.001 || Math.abs(transform.dy || 0) > 0.001;

  return (
    <div className="dialcrop">
      <div className="dial-holder" ref={holderRef}>
        <canvas
          ref={canvasRef}
          className="dial-canvas"
          style={{ width: size, height: size }}
          role="img"
          tabIndex={0}
          aria-label={`${label}: drag to reposition, pinch or use plus and minus to zoom`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        />
        <span className="dial-hint">DRAG TO FRAME</span>
      </div>

      <div className="dial-controls">
        <div
          className="knob"
          style={{ transform: `rotate(${knobAngle}deg)` }}
          onPointerDown={knobDown}
          onPointerMove={knobMove}
          onPointerUp={knobUp}
          onPointerCancel={knobUp}
          title="Drag to zoom"
          aria-hidden="true"
        >
          <span className="knob-ind" />
        </div>
        <label className="zoom-slider">
          <span className="sr-only">Zoom {label}</span>
          <input
            type="range"
            min={MIN_SCALE}
            max={MAX_SCALE}
            step={0.01}
            value={zoom}
            onChange={(e) => apply({ scale: Number(e.target.value) })}
          />
        </label>
        <span className="knob-label">×{zoom.toFixed(1)}</span>
        <button
          type="button"
          className="reset-btn"
          onClick={() => onChange({ scale: 1, dx: 0, dy: 0 })}
          disabled={!zoomed}
        >
          Reset
        </button>
      </div>
    </div>
  );
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Broadcast static: the 0.4s of noise before the photo resolves.
function drawStatic(ctx, size, alpha) {
  const s = Math.max(2, Math.round(size / 3)); // coarse noise, cheap to generate
  const id = ctx.createImageData(s, s);
  for (let i = 0; i < id.data.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    id.data[i] = v;
    id.data[i + 1] = v;
    id.data[i + 2] = v;
    id.data[i + 3] = 235 * alpha;
  }
  const tmp = document.createElement('canvas');
  tmp.width = s;
  tmp.height = s;
  tmp.getContext('2d').putImageData(id, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, 0, 0, size, size);
  ctx.restore();
}
