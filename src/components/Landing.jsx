import { useEffect, useRef } from 'react';
import { ASSETS, EVENT, HASHTAG, HOW_STEPS, STATIONS } from '../lib/brand.js';
import { FORMATS, renderCard } from '../lib/cardRender.js';
import { makeCardData } from '../lib/generate.js';
import { CountUp, Lamp, Marquee, Oscilloscope, Reveal, useInView } from './ui.jsx';
import Icon from './Icon.jsx';

const TICKER = [
  HASHTAG, '247 SEATS', '28–31 OCT 2026', 'GOA · INDIA', 'LESS NOISE. MORE SIGNAL.',
  'NOW ON AIR', 'NO LOGIN', 'BUILD · SHIP · LAUNCH',
];

const SAMPLES = [
  { format: 'card', name: 'Aarav Shetty', stack: 'Full-stack' },
  { format: 'pfp', name: 'Meera Nair', stack: 'AI' },
  { format: 'story', name: 'Kabir Rao', stack: 'Design' },
];

export default function Landing({ assets, onStart }) {
  return (
    <div className="landing">
      <Hero assets={assets} onStart={onStart} />

      <Marquee items={TICKER} className="ticker" speed={42} />

      <Formats assets={assets} onStart={onStart} />
      <HowItWorks />

      <Oscilloscope height={70} className="divider-scope" />

      <FinalCta onStart={onStart} />
      <Footer />
    </div>
  );
}

// =============================================================================
function Hero({ onStart }) {
  return (
    <header className="hero">
      <div className="hero-bg" aria-hidden="true">
        <img className="hero-sun" src={ASSETS.sunrise} alt="" />
        <div className="hero-rings"><i /><i /><i /></div>
        <div className="grain" />
        <div className="scan" />
      </div>

      <nav className="hero-nav">
        <img className="nav-wordmark" src={ASSETS.wordmark} alt="Hacker House Goa" />
        <Lamp label="ON AIR" />
      </nav>

      <div className="hero-inner">
        <img className="hero-badge" src={ASSETS.goaBadge} alt="गोवा" />
        <p className="kicker">Less noise. More signal.</p>
        <h1 className="hero-title">
          <span className="ht-line">The Signal</span>
          <span className="ht-line ht-accent">Tuner</span>
        </h1>
        <p className="hero-sub">
          Drop in any photo. Tune it from <b>NOISE</b> all the way to <b>SIGNAL</b>. Walk away
          with a broadcast-grade <b>HH Goa 2026</b> builder ID — card, avatar frame and story,
          rendered on your device in about ten seconds.
        </p>
        <div className="hero-cta">
          <button type="button" className="cta primary big" onClick={onStart}>
            <Icon name="signal" /> Start tuning
          </button>
          <a className="cta ghost big" href="#formats">See the output</a>
        </div>
        <p className="hero-meta">
          {EVENT.datesShort} 2026 <i /> {EVENT.location.toUpperCase()} <i /> {EVENT.seats} SEATS <i /> NO LOGIN
        </p>
      </div>

      <StationStrip />

      <div className="hero-stats">
        {[
          { to: EVENT.seats, k: 'in-person seats' },
          { to: 4, k: 'days on the sand' },
          { to: 3, k: 'export formats' },
          { to: 0, k: 'logins required' },
        ].map((s, i) => (
          <Reveal className="stat" key={s.k} delay={i * 90}>
            <span className="stat-num"><CountUp to={s.to} /></span>
            <span className="stat-key">{s.k}</span>
          </Reveal>
        ))}
      </div>

      <a className="scroll-cue" href="#formats" aria-label="Scroll to the output formats">
        <span className="cue-line" />
        SCROLL
      </a>
      <img className="hero-trees" src={ASSETS.trees} alt="" aria-hidden="true" />
    </header>
  );
}

// A radio dial that drifts past forever.
function StationStrip() {
  const stations = STATIONS.map((s) => `${s.freq}  ${s.name.toUpperCase()}`);
  return (
    <div className="station-strip" aria-hidden="true">
      <div className="ss-window">
        <Marquee items={stations} speed={26} className="ss-marquee" />
        <div className="ss-ticks">
          {Array.from({ length: 80 }).map((_, i) => (
            <i key={i} className={i % 5 === 0 ? 'maj' : ''} />
          ))}
        </div>
        <span className="ss-needle" />
      </div>
    </div>
  );
}

// =============================================================================
function Formats({ assets, onStart }) {
  return (
    <section className="section formats" id="formats">
      <SectionHead
        freq="90.1"
        kicker="Now broadcasting"
        title="One identity. Three shapes."
        sub="Your name and stack are hashed into a frequency, a call sign, a station and a builder title — then laid out three ways. Everything below is rendered live by the same engine that makes your card."
      />
      <div className="format-grid">
        {SAMPLES.map((s, i) => (
          <Reveal className="format-card" key={s.format} delay={i * 120}>
            <SampleCard assets={assets} sample={s} />
            <div className="fc-meta">
              <h3>{FORMATS[s.format].label}</h3>
              <p>{FORMATS[s.format].sub}</p>
            </div>
          </Reveal>
        ))}
      </div>
      <div className="format-note">
        <Icon name="info" />
        <p>
          The 1:1 frame is built for X specifically — avatars get cropped to a circle there, so the
          ring is drawn to land exactly on that crop instead of getting sliced off.
        </p>
      </div>
      <button type="button" className="cta primary big center" onClick={onStart}>
        <Icon name="bolt" /> Make mine
      </button>
    </section>
  );
}

// Renders a real card with placeholder data, once it scrolls into view.
function SampleCard({ assets, sample }) {
  const canvasRef = useRef(null);
  const [wrapRef, inView] = useInView({ threshold: 0.1 });

  useEffect(() => {
    if (!inView || !canvasRef.current) return;
    renderCard(
      canvasRef.current,
      {
        format: sample.format,
        assets,
        needleT: 1,
        lampLit: true,
        people: [{ img: null, transform: { scale: 1, dx: 0, dy: 0 }, data: makeCardData(sample) }],
      },
      { width: 520 }
    );
  }, [inView, assets, sample]);

  return (
    <div className="sample-wrap" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className="sample-canvas"
        style={{ aspectRatio: FORMATS[sample.format].ratio }}
        role="img"
        aria-label={`Example ${FORMATS[sample.format].label}`}
      />
    </div>
  );
}

// =============================================================================
function HowItWorks() {
  return (
    <section className="section how" id="how">
      <SectionHead
        freq="94.6"
        kicker="The signal path"
        title="Upload. Tune. Broadcast."
        sub="Three moves, no account, no upload queue. The whole composite happens on a canvas inside your browser."
      />
      <div className="deck" aria-hidden="true">
        <span className="reel" /><span className="tape" /><span className="reel" />
      </div>
      <ol className="steps">
        {HOW_STEPS.map((s, i) => (
          <Reveal as="li" className="step" key={s.title} delay={i * 130}>
            <span className="step-n">{String(i + 1).padStart(2, '0')}</span>
            <div className="step-body">
              <Lamp label={s.lamp} />
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </div>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

// =============================================================================
function FinalCta({ onStart }) {
  return (
    <section className="final">
      <div className="final-bg" aria-hidden="true"><div className="grain" /></div>
      <Reveal className="final-inner">
        <Lamp label="ON AIR" />
        <h2>Ten seconds from photo to post.</h2>
        <p>
          No login, no signup, no queue. Tune your frequency, download the PNG and post it with
          {HASHTAG} — the caption is already written.
        </p>
        <button type="button" className="cta primary big" onClick={onStart}>
          <Icon name="signal" /> Start tuning
        </button>
        <p className="final-meta">{EVENT.dates.toUpperCase()} · {EVENT.location.toUpperCase()}</p>
      </Reveal>
    </section>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="ftr-inner">
        <img className="ftr-studio" src={ASSETS.studio} alt="2:47PM Studio" />
        <p className="ftr-copy">
          Less Noise. More Signal. · {EVENT.dates} · {EVENT.location}<br />
          <span>An unofficial fan-made tool. Brand marks belong to Hacker House Goa.</span>
        </p>
        <div className="ftr-links">
          <a href={EVENT.siteUrl} target="_blank" rel="noopener noreferrer">{EVENT.site}</a>
          <span className="ftr-social">
            <img src={ASSETS.xIcon} alt="X" />
            <img src={ASSETS.telegram} alt="Telegram" />
            <img src={ASSETS.email} alt="Email" />
          </span>
        </div>
      </div>
    </footer>
  );
}

// =============================================================================
function SectionHead({ freq, kicker, title, sub }) {
  return (
    <Reveal className="section-head">
      <span className="sh-freq" aria-hidden="true">{freq}<i>FM</i></span>
      <p className="kicker">{kicker}</p>
      <h2>{title}</h2>
      {sub && <p className="sh-sub">{sub}</p>}
    </Reveal>
  );
}
