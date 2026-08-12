// GET /c/<id>  (rewritten to /api/view?id=<id>)
// The public share page for a minted card. Its whole job is to make the unfurl
// correct — og:image points at the stored PNG — and to give whoever opens the
// link a way to make their own.
import { list } from '@vercel/blob';

const CAPTION =
  'Tuned all the way to SIGNAL 📻 My HH Goa 2026 frequency is locked in. See you on the sand, 28–31 Oct. #FrameInGoa';

function esc(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function page({ title, desc, image, meta, origin, id }) {
  const shareUrl = `${origin}/c/${id}`;
  const intent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(CAPTION)}&url=${encodeURIComponent(shareUrl)}`;
  const name = meta.name || 'HH Goa 2026 builder';
  const line = [meta.frequency, meta.title || meta.station].filter(Boolean).join('  ·  ');
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/>
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"/>
<link rel="icon" href="/assets/goa_hindi.svg"/>
<meta name="theme-color" content="#0B6839"/>
<meta property="og:type" content="website"/>
<meta property="og:site_name" content="Hacker House Goa 2026"/>
<meta property="og:url" content="${esc(shareUrl)}"/>
<meta property="og:title" content="${esc(title)}"/>
<meta property="og:description" content="${esc(desc)}"/>
<meta property="og:image" content="${esc(image)}"/>
<meta property="og:image:secure_url" content="${esc(image)}"/>
<meta property="og:image:type" content="image/png"/>
<meta property="og:image:width" content="${meta.w || 1200}"/>
<meta property="og:image:height" content="${meta.h || 1500}"/>
<meta property="og:image:alt" content="${esc(name)}'s HH Goa 2026 builder ID card"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${esc(title)}"/>
<meta name="twitter:description" content="${esc(desc)}"/>
<meta name="twitter:image" content="${esc(image)}"/>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=DM+Mono:wght@500&family=Space+Grotesk:wght@400;500;700&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0}
  :root{--green:#0B6839;--deep:#0B4A25;--night:#04170C;--yellow:#FFE100;--magenta:#F5057E;--cream:#F7F5E9}
  body{min-height:100vh;min-height:100dvh;background:var(--green);color:var(--cream);
       font-family:'Space Grotesk',system-ui,sans-serif;display:flex;flex-direction:column;
       align-items:center;justify-content:center;text-align:center;
       padding:max(24px,env(safe-area-inset-top)) 20px max(24px,env(safe-area-inset-bottom));
       background-image:radial-gradient(120% 80% at 50% -10%,rgba(255,225,0,.16),transparent 60%);overflow-x:hidden}
  .stack{width:100%;max-width:460px;display:flex;flex-direction:column;align-items:center;gap:14px}
  .kicker{font-size:11px;letter-spacing:.24em;color:var(--yellow);font-weight:700;display:flex;align-items:center;gap:8px}
  .lamp{width:8px;height:8px;border-radius:50%;background:#FF3B30;box-shadow:0 0 10px #FF3B30;animation:blink 2.4s infinite}
  @keyframes blink{0%,92%{opacity:1}96%{opacity:.35}100%{opacity:1}}
  figure{margin:0;width:100%;animation:rise .7s cubic-bezier(.2,.9,.2,1) both}
  img.card{width:100%;height:auto;border-radius:18px;box-shadow:0 24px 60px rgba(0,0,0,.45);background:#F7F5E9}
  @keyframes rise{from{opacity:0;transform:translateY(18px) scale(.98)}to{opacity:1;transform:none}}
  h1{font-family:'Archivo Black',sans-serif;font-size:clamp(22px,6vw,30px);line-height:1.05;text-transform:uppercase}
  .line{font-family:'DM Mono',monospace;color:var(--yellow);font-size:14px}
  .btns{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:6px;width:100%}
  a.btn,button.btn{appearance:none;border:none;cursor:pointer;font-family:inherit;font-weight:700;font-size:15px;
       padding:13px 20px;border-radius:999px;text-decoration:none;display:inline-flex;align-items:center;gap:8px;
       transition:transform .12s ease,filter .2s ease;min-height:46px}
  a.btn:active,button.btn:active{transform:translateY(1px)}
  .primary{background:var(--yellow);color:var(--deep)}
  .x{background:#000;color:#fff}
  .ghost{background:transparent;color:var(--cream);border:1.5px solid rgba(247,245,233,.35)}
  .foot{margin-top:18px;font-size:12px;color:rgba(247,245,233,.6);line-height:1.6}
  .foot b{color:var(--magenta)}
</style></head>
<body>
  <div class="stack">
    <p class="kicker"><span class="lamp"></span>ON AIR · HH GOA 2026</p>
    <figure><img class="card" src="${esc(image)}" width="${meta.w || 1200}" height="${meta.h || 1500}" alt="${esc(name)}'s HH Goa 2026 builder ID card"/></figure>
    <h1>${esc(name)}</h1>
    ${line ? `<p class="line">${esc(line)}</p>` : ''}
    <div class="btns">
      <a class="btn primary" href="${esc(image)}" download="hhgoa26-${esc(id)}.png">Download</a>
      <a class="btn x" href="${esc(intent)}" target="_blank" rel="noopener">Post on X</a>
      <a class="btn ghost" href="/">Make yours</a>
    </div>
    <p class="foot">Less Noise. More Signal. · 28–31 Oct 2026 · Goa, India<br/>Post yours with <b>#FrameInGoa</b></p>
  </div>
</body></html>`;
}

function notFound(res, origin) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(404).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/><title>Signal lost · HH Goa 2026</title>
<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;
gap:14px;background:#0B6839;color:#F7F5E9;font-family:system-ui,sans-serif;text-align:center;padding:24px}
a{background:#FFE100;color:#0B4A25;font-weight:700;padding:12px 22px;border-radius:999px;text-decoration:none}
p{color:rgba(247,245,233,.75);max-width:32ch;line-height:1.5}</style></head>
<body><h1>Signal lost</h1><p>That card link has expired or never existed. Tune a new one — it takes about ten seconds.</p>
<a href="${origin}/">Open the Signal Tuner</a></body></html>`);
}

export default async function handler(req, res) {
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const origin = `${proto}://${host}`;
  const raw = (req.query?.id || '').toString();
  const id = /^[a-z0-9]{4,16}$/.test(raw) ? raw : null;
  if (!id) return notFound(res, origin);

  try {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    const { blobs } = await list({ prefix: `cards/${id}.`, limit: 5, token });
    const png = blobs.find((b) => b.pathname === `cards/${id}.png`);
    if (!png) return notFound(res, origin);

    let meta = {};
    const json = blobs.find((b) => b.pathname === `cards/${id}.json`);
    if (json) {
      try {
        meta = await fetch(json.url).then((r) => (r.ok ? r.json() : {}));
      } catch {
        meta = {};
      }
    }

    const who = meta.name || 'A builder';
    const title = `${who} · tuned to SIGNAL — HH Goa 2026`;
    const desc = [meta.frequency, meta.station || meta.title]
      .filter(Boolean)
      .join(' · ') || 'Less Noise. More Signal. — Hacker House Goa 2026';

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    // Cards are immutable once minted, so this can be cached hard at the edge.
    res.setHeader('Cache-Control', 'public, max-age=600, s-maxage=31536000, stale-while-revalidate=86400');
    return res.status(200).send(page({ title, desc: `${desc} #FrameInGoa`, image: png.url, meta, origin, id }));
  } catch (e) {
    console.error('view failed', e);
    return notFound(res, origin);
  }
}
