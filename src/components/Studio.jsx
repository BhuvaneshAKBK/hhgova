import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import DialCrop from './DialCrop.jsx';
import Icon from './Icon.jsx';
import { Lamp, VuMeter } from './ui.jsx';
import { ASSETS, EVENT, HASHTAG } from '../lib/brand.js';
import { FORMATS, renderCard } from '../lib/cardRender.js';
import { makeCardData, safeFilename } from '../lib/generate.js';
import { fileToImage } from '../lib/loadImage.js';
import {
  canShareFiles, canvasToBlob, copyText, createPublicLink, downloadBlob, nativeShare, openXIntent,
} from '../lib/share.js';

const MAX_TEAM = 3;
const newPerson = () => ({
  id: Math.random().toString(36).slice(2),
  img: null,
  name: '',
  stack: '',
  transform: { scale: 1, dx: 0, dy: 0 },
});

export default function Studio({ assets, onHome }) {
  const [mode, setMode] = useState('solo');
  const [people, setPeople] = useState([newPerson()]);
  const [teamName, setTeamName] = useState('');
  const [format, setFormat] = useState('card');
  const [stage, setStage] = useState('build'); // build | live
  const [busy, setBusy] = useState(false);
  const [decoding, setDecoding] = useState(false);
  const [vu, setVu] = useState(0);
  const [needleT, setNeedleT] = useState(1);
  const [toast, setToast] = useState(null);
  const [link, setLink] = useState(null);
  const [linking, setLinking] = useState(false);

  const previewRef = useRef(null);
  const exportRef = useRef(null);
  const deckRef = useRef(null);
  const [previewW, setPreviewW] = useState(560);

  const cardData = useMemo(
    () => people.map((p) => makeCardData({ name: p.name, stack: p.stack })),
    [people]
  );

  const spec = useMemo(
    () => ({
      format,
      teamName,
      assets,
      needleT,
      lampLit: needleT > 0.85,
      people: people.map((p, i) => ({ img: p.img, transform: p.transform, data: cardData[i] })),
    }),
    [format, teamName, assets, needleT, people, cardData]
  );

  const hasPhoto = people.some((p) => p.img);
  const primary = cardData[0] || {};
  const label = mode === 'team' ? teamName || 'team' : people[0]?.name || 'builder';

  // ---- responsive preview: render at the size it is actually displayed -------
  useLayoutEffect(() => {
    const el = previewRef.current?.parentElement;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      setPreviewW(Math.round(Math.max(320, Math.min(el.clientWidth * dpr, 1000))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ---- live preview, coalesced into one frame per paint ---------------------
  const frame = useRef(0);
  useEffect(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      if (previewRef.current) renderCard(previewRef.current, spec, { width: previewW });
    });
    return () => cancelAnimationFrame(frame.current);
  }, [spec, previewW]);

  // A minted link belongs to one exact graphic — drop it the moment anything changes.
  useEffect(() => {
    setLink(null);
  }, [format, teamName, people]);

  const say = (msg, kind = 'ok') => {
    setToast({ msg, kind });
    clearTimeout(say.t);
    say.t = setTimeout(() => setToast(null), 4200);
  };

  // ---- people ---------------------------------------------------------------
  const patch = (id, p) => setPeople((ps) => ps.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const loadInto = useCallback(async (id, file) => {
    if (!file) return;
    setDecoding(true);
    try {
      const img = await fileToImage(file);
      setPeople((ps) => ps.map((x) => (x.id === id ? { ...x, img, transform: { scale: 1, dx: 0, dy: 0 } } : x)));
    } catch {
      say('That image could not be read. Try a JPG, PNG or HEIC.', 'err');
    } finally {
      setDecoding(false);
    }
  }, []);

  // Team bulk upload: fill the existing slots, adding more up to three.
  const loadMany = async (fileList) => {
    const files = Array.from(fileList || []).slice(0, MAX_TEAM);
    if (!files.length) return;
    setDecoding(true);
    try {
      const imgs = await Promise.all(files.map((f) => fileToImage(f).catch(() => null)));
      setPeople((ps) => {
        const next = [...ps];
        while (next.length < imgs.length && next.length < MAX_TEAM) next.push(newPerson());
        return next.map((p, i) =>
          imgs[i] ? { ...p, img: imgs[i], transform: { scale: 1, dx: 0, dy: 0 } } : p
        );
      });
      if (imgs.some((i) => !i)) say('Some of those images could not be read.', 'err');
    } finally {
      setDecoding(false);
    }
  };

  const switchMode = (m) => {
    setMode(m);
    setStage('build');
    setPeople((ps) => (m === 'solo' ? [ps[0] || newPerson()] : ps.length >= 2 ? ps : [ps[0] || newPerson(), newPerson()]));
  };

  // Paste a photo straight from the clipboard (solo mode).
  useEffect(() => {
    if (mode !== 'solo') return;
    const onPaste = (e) => {
      const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
      if (file && people[0]) loadInto(people[0].id, file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [mode, people, loadInto]);

  // ---- generate -------------------------------------------------------------
  const tuneIn = async () => {
    if (!hasPhoto) return say('Add a photo first — that is the only required field.', 'err');
    setStage('live');
    setBusy(true);
    setNeedleT(0);
    deckRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await ramp(700, setVu, (p) => Math.min(1, p < 0.8 ? p * 1.15 * Math.abs(Math.sin(p * 10)) + p * 0.4 : 0.85 + p * 0.15));
    await ramp(620, setNeedleT, (p) => 1 - (1 - p) ** 3);
    setNeedleT(1);
    setBusy(false);
  };

  const exportCanvas = useCallback(() => {
    const c = exportRef.current;
    renderCard(c, { ...spec, needleT: 1, lampLit: true }, { width: FORMATS[format].w });
    return c;
  }, [spec, format]);

  const exportBlob = useCallback(async () => canvasToBlob(exportCanvas()), [exportCanvas]);

  const filename = () => safeFilename(mode === 'team' ? `team-${format}` : format, label);

  const download = async () => {
    try {
      downloadBlob(await exportBlob(), filename());
      say('Saved to your downloads.');
    } catch {
      say('Export failed — try again.', 'err');
    }
  };

  const linkMeta = () => ({
    format,
    mode,
    name: mode === 'team' ? teamName || 'Team' : primary.name,
    title: mode === 'team' ? `${people.length} signals · one frequency` : primary.title,
    station: primary.station,
    frequency: primary.frequency,
    callSign: primary.callSign,
    w: FORMATS[format].w,
    h: FORMATS[format].h,
  });

  // Mints (or reuses) the public link. Returns null when the endpoint is absent,
  // e.g. running locally without blob storage configured.
  const mintLink = async () => {
    if (link) return link;
    setLinking(true);
    try {
      const res = await createPublicLink(await exportBlob(), linkMeta());
      if (res) setLink(res);
      return res;
    } finally {
      setLinking(false);
    }
  };

  const shareToX = async () => {
    say('Preparing your signal…');
    const res = await mintLink();
    openXIntent(res ? { url: res.pageUrl } : {});
    say(
      res
        ? `X is open with your card preview attached. Keep ${HASHTAG} in the post!`
        : `X is open with your caption. Attach the downloaded image, then post with ${HASHTAG}.`,
      res ? 'ok' : 'warn'
    );
    if (!res) download();
  };

  const publicLink = async () => {
    const res = await mintLink();
    if (!res) return say('Public links need the deployed version — download works right now.', 'warn');
    const ok = await copyText(res.pageUrl);
    say(ok ? 'Public link copied to your clipboard.' : 'Link ready — copy it from the box below.');
  };

  const sheetShare = async () => {
    try {
      const blob = await exportBlob();
      const ok = await nativeShare({ blob, filename: filename(), url: link?.pageUrl });
      if (!ok) say('Sharing was cancelled.', 'warn');
    } catch {
      say('Your browser blocked the share sheet — use Download instead.', 'err');
    }
  };

  return (
    <div className="studio-page">
      <header className="app-bar">
        <button type="button" className="bar-back" onClick={onHome} aria-label="Back to the landing page">
          <Icon name="arrow" className="flip" /> <img src={ASSETS.wordmark} alt="Hacker House Goa" />
        </button>
        <Lamp label={stage === 'live' ? 'ON AIR' : 'STANDBY'} lit={stage === 'live'} />
      </header>

      <div className="studio-grid">
        {/* ------------------------------------------------ console (inputs) */}
        <section className="console" aria-label="Card controls">
          <div className="console-head">
            <span className="step-dot">01</span>
            <h2>The console</h2>
          </div>

          <div className="seg" role="tablist" aria-label="Card mode">
            {[
              ['solo', 'Solo builder'],
              ['team', 'Team frame'],
            ].map(([k, v]) => (
              <button
                key={k}
                role="tab"
                aria-selected={mode === k}
                className={mode === k ? 'on' : ''}
                onClick={() => switchMode(k)}
                type="button"
              >
                {v}
              </button>
            ))}
          </div>

          {mode === 'team' && (
            <div className="panel team-panel">
              <label className="field">
                <span>Team name</span>
                <input
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. Signal Chasers"
                  maxLength={28}
                  autoComplete="off"
                />
              </label>
              <label className="bulk">
                <Icon name="users" />
                <span>Upload every teammate at once</span>
                <input
                  type="file"
                  accept="image/*,.heic,.heif"
                  multiple
                  onChange={(e) => { loadMany(e.target.files); e.target.value = ''; }}
                />
              </label>
            </div>
          )}

          <div className="people">
            {people.map((p, i) => (
              <PersonCard
                key={p.id}
                person={p}
                index={i}
                mode={mode}
                data={cardData[i]}
                canRemove={mode === 'team' && people.length > 2}
                decoding={decoding}
                onFile={(f) => loadInto(p.id, f)}
                onPatch={(x) => patch(p.id, x)}
                onRemove={() => setPeople((ps) => ps.filter((x) => x.id !== p.id))}
              />
            ))}
          </div>

          {mode === 'team' && people.length < MAX_TEAM && (
            <button type="button" className="add-mate" onClick={() => setPeople((ps) => [...ps, newPerson()])}>
              + Add teammate <small>(up to {MAX_TEAM} — the team is the unit of selection)</small>
            </button>
          )}

          <p className="privacy">
            <Icon name="lock" size={16} />
            Composited on your device. Nothing is uploaded until you tap Share or Public link.
          </p>
        </section>

        {/* ---------------------------------------------------- deck (output) */}
        <section className="deck-col" ref={deckRef} aria-label="Preview and output">
          <div className="console-head">
            <span className="step-dot">02</span>
            <h2>The deck</h2>
          </div>

          <div className="seg formats" role="tablist" aria-label="Output format">
            {Object.entries(FORMATS).map(([k, f]) => (
              <button
                key={k}
                role="tab"
                aria-selected={format === k}
                className={format === k ? 'on' : ''}
                onClick={() => setFormat(k)}
                type="button"
              >
                {f.label}
                <small>{f.ratio.replace(' / ', ':')}</small>
              </button>
            ))}
          </div>

          <div className={`preview ${busy ? 'busy' : ''} ${stage === 'live' ? 'live' : ''}`}>
            <div className="preview-frame">
              <canvas
                ref={previewRef}
                className="preview-canvas"
                style={{ aspectRatio: FORMATS[format].ratio }}
                role="img"
                aria-label={`Live preview of your ${FORMATS[format].label}`}
              />
              {busy && (
                <div className="preview-veil">
                  <VuMeter level={vu} label="TUNING IN" />
                </div>
              )}
            </div>
            {!hasPhoto && (
              <p className="preview-empty">
                <Icon name="photo" /> Add a photo to see it land in the dial
              </p>
            )}
          </div>

          {stage === 'build' ? (
            <>
              <button type="button" className="cta primary big wide" disabled={!hasPhoto || decoding} onClick={tuneIn}>
                <Icon name="bolt" /> {decoding ? 'Reading photo…' : 'Tune in — generate'}
              </button>
              <div className="chips-row">
                <span className="chip freq">{primary.frequency}</span>
                <span className="chip station">{primary.station}</span>
                <span className="chip call">{primary.callSign}</span>
                <span className="chip title">{primary.title}</span>
              </div>
            </>
          ) : (
            <div className="actions">
              <button type="button" className="cta primary" onClick={download}>
                <Icon name="download" /> Download PNG
              </button>
              <button type="button" className="cta x" onClick={shareToX}>
                <Icon name="x" /> Share to X
              </button>
              <button type="button" className="cta ghost" onClick={publicLink} disabled={linking}>
                <Icon name="link" /> {linking ? 'Minting…' : link ? 'Copy public link' : 'Public link'}
              </button>
              {canShareFiles() && (
                <button type="button" className="cta ghost" onClick={sheetShare}>
                  <Icon name="share" /> Share sheet
                </button>
              )}
              <button type="button" className="cta ghost" onClick={() => setStage('build')}>
                <Icon name="edit" /> Keep editing
              </button>
            </div>
          )}

          {link && (
            <div className="link-box">
              <p className="lb-label"><Icon name="link" size={16} /> Your public card link</p>
              <div className="lb-row">
                <input readOnly value={link.pageUrl} onFocus={(e) => e.target.select()} aria-label="Public card link" />
                <button type="button" onClick={() => copyText(link.pageUrl).then((ok) => say(ok ? 'Copied.' : 'Copy failed — select and copy manually.', ok ? 'ok' : 'err'))}>
                  <Icon name="copy" size={16} /> Copy
                </button>
              </div>
              <p className="lb-note">
                Anyone can open it, and the preview unfurls with your real card. <a href={link.pageUrl} target="_blank" rel="noopener noreferrer">Open it →</a>
              </p>
            </div>
          )}

          <p className="deck-foot">
            Caption is pre-filled with <b>{HASHTAG}</b> — the submission is invalid without it.
            <span>{EVENT.dates} · {EVENT.location}</span>
          </p>
        </section>
      </div>

      <canvas ref={exportRef} className="offscreen" aria-hidden="true" />
      {toast && <div className={`toast ${toast.kind}`} role="status">{toast.msg}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
function PersonCard({ person, index, mode, data, canRemove, decoding, onFile, onPatch, onRemove }) {
  const [over, setOver] = useState(false);
  const inputId = `photo-${person.id}`;

  const onDrop = (e) => {
    e.preventDefault();
    setOver(false);
    const file = [...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name));
    if (file) onFile(file);
  };

  return (
    <div className="person">
      <div className="person-head">
        <span>{mode === 'team' ? `Teammate ${index + 1}` : 'Your photo'}</span>
        {canRemove && (
          <button type="button" className="link-btn" onClick={onRemove}>remove</button>
        )}
      </div>

      {person.img ? (
        <>
          <DialCrop
            img={person.img}
            transform={person.transform}
            onChange={(t) => onPatch({ transform: t })}
            label={person.name || `Teammate ${index + 1} photo`}
          />
          <label className="swap" htmlFor={inputId}>
            <Icon name="refresh" size={15} /> Swap photo
            <input id={inputId} type="file" accept="image/*,.heic,.heif" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </>
      ) : (
        <label
          className={`dropzone ${over ? 'over' : ''} ${decoding ? 'loading' : ''}`}
          htmlFor={inputId}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
        >
          <input id={inputId} type="file" accept="image/*,.heic,.heif" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
          <span className="dz-dial" aria-hidden="true"><Icon name="signal" size={34} /></span>
          <b>{decoding ? 'Reading…' : 'Tap to add a photo'}</b>
          <small>JPG · PNG · HEIC — drop, paste or pick. Any crop works.</small>
        </label>
      )}

      <div className="fields">
        <label className="field">
          <span>Name</span>
          <input
            value={person.name}
            onChange={(e) => onPatch({ name: e.target.value })}
            placeholder="Your name"
            maxLength={40}
            autoComplete="name"
          />
        </label>
        <label className="field">
          <span>Stack / role</span>
          <input
            value={person.stack}
            onChange={(e) => onPatch({ stack: e.target.value })}
            placeholder="e.g. Full-stack, Design, AI"
            maxLength={40}
            autoComplete="off"
          />
        </label>
      </div>

      {person.img && (
        <div className="chips-row small">
          <span className="chip freq">{data.frequency}</span>
          <span className="chip call">{data.callSign}</span>
          <span className="chip title">{data.title}</span>
        </div>
      )}
    </div>
  );
}

// Animation driver. setTimeout rather than rAF so the sequence still completes
// if the tab is backgrounded mid-generate (rAF is paused for hidden documents).
function ramp(duration, set, ease = (p) => p) {
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = () => {
      const p = Math.min(1, (performance.now() - start) / duration);
      set(ease(p));
      if (p < 1) setTimeout(tick, 32);
      else resolve();
    };
    tick();
  });
}
