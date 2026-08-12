import { useEffect, useRef, useState } from 'react';
import { COLORS } from '../lib/brand.js';

// ---- motion preference ------------------------------------------------------
export function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}

// ---- in-view observer -------------------------------------------------------
export function useInView({ threshold = 0.18, once = true } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') { setInView(true); return; }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) setInView(false);
      },
      { threshold, rootMargin: '0px 0px -8% 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, once]);
  return [ref, inView];
}

// Scroll-reveal wrapper. `delay` staggers siblings; `as` keeps the markup semantic.
export function Reveal({ children, delay = 0, as: Tag = 'div', className = '', variant = 'up', ...rest }) {
  const [ref, inView] = useInView();
  return (
    <Tag
      ref={ref}
      className={`reveal reveal-${variant} ${inView ? 'in' : ''} ${className}`}
      style={{ '--reveal-delay': `${delay}ms` }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

// ---- ON AIR tally lamp ------------------------------------------------------
export function Lamp({ label = 'ON AIR', lit = true, className = '' }) {
  return (
    <span className={`lamp-chip ${lit ? 'lit' : ''} ${className}`}>
      <span className="lamp-dot" />
      {label}
    </span>
  );
}

// ---- seamless marquee -------------------------------------------------------
export function Marquee({ items, speed = 38, reverse = false, className = '' }) {
  const reduced = useReducedMotion();
  const row = (
    <span className="marquee-row" aria-hidden="true">
      {items.map((it, i) => (
        <span className="marquee-item" key={i}>
          {it}
          <i className="marquee-sep" />
        </span>
      ))}
    </span>
  );
  return (
    <div className={`marquee ${reverse ? 'rev' : ''} ${className}`} role="presentation">
      <div
        className="marquee-track"
        style={{ animationDuration: `${speed}s`, animationPlayState: reduced ? 'paused' : 'running' }}
      >
        {row}
        {row}
      </div>
    </div>
  );
}

// ---- count-up ---------------------------------------------------------------
export function CountUp({ to, duration = 1100, suffix = '', className = '' }) {
  const [ref, inView] = useInView({ threshold: 0.5 });
  const reduced = useReducedMotion();
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (reduced) { setVal(to); return; }
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(to * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to, duration, reduced]);
  return (
    <span ref={ref} className={className}>
      {val}
      {suffix}
    </span>
  );
}

// ---- animated oscilloscope trace -------------------------------------------
// Used as a live section divider. Pauses when off-screen and honours
// prefers-reduced-motion by drawing a single static frame.
export function Oscilloscope({ height = 90, amplitude = 0.7, speed = 1, color = COLORS.yellow, className = '' }) {
  const canvasRef = useRef(null);
  const [wrapRef, inView] = useInView({ threshold: 0, once: false });
  const reduced = useReducedMotion();

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    let raf;
    let stop = false;

    const draw = (t) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = cv.clientWidth || 300;
      const h = height;
      if (cv.width !== Math.round(w * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const mid = h / 2;
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'rgba(255,225,0,0)');
      grad.addColorStop(0.2, color);
      grad.addColorStop(0.8, COLORS.magenta);
      grad.addColorStop(1, 'rgba(245,5,126,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.shadowColor = 'rgba(255,225,0,0.4)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      const ph = (t / 1000) * speed;
      for (let x = 0; x <= w; x += 3) {
        const u = x / w;
        const env = Math.sin(Math.PI * u);
        const y =
          mid -
          env *
            (h / 2) *
            amplitude *
            (Math.sin(u * 9 + ph) * 0.6 + Math.sin(u * 21 - ph * 1.7) * 0.28 + Math.sin(u * 3 + ph * 0.4) * 0.35);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    if (reduced || !inView) {
      draw(0);
      return () => {};
    }
    const loop = (now) => {
      if (stop) return;
      draw(now);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
    };
  }, [height, amplitude, speed, color, inView, reduced]);

  return (
    <div ref={wrapRef} className={`scope ${className}`} style={{ height }} aria-hidden="true">
      <canvas ref={canvasRef} style={{ width: '100%', height }} />
    </div>
  );
}

// ---- VU meter ---------------------------------------------------------------
export function VuMeter({ level = 0, bars = 22, label = 'TUNING IN' }) {
  return (
    <div className="vu" role="status" aria-live="polite">
      <p className="vu-label">
        {label}
        <span className="vu-dots"><i /><i /><i /></span>
      </p>
      <div className="vu-bars">
        {Array.from({ length: bars }).map((_, i) => {
          const at = i / bars;
          return <span key={i} className={`vu-bar ${at < level ? 'lit' : ''} ${at > 0.78 ? 'peak' : ''}`} />;
        })}
      </div>
      <div className="vu-scale">
        <span>-20</span><span>-10</span><span>-5</span><span>0</span><span className="peak-txt">+3</span>
      </div>
    </div>
  );
}
