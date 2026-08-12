# hhgova — HH Goa 2026 Signal Tuner

A browser-only **Frame / ID Card generator** for the Hacker House Goa 2026 Open Trial.
Drop in a photo, tune the dial from **NOISE** to **SIGNAL**, and get a branded graphic back in
about ten seconds — no login, no signup, no upload queue.

**Less Noise. More Signal.** · 28–31 Oct 2026 · Goa, India · `#FrameInGoa`

---

## What it makes

One identity, three exports, all from the same canvas engine:

| Format | Size | Built for |
| --- | --- | --- |
| **Builder ID card** | 1200 × 1500 (4:5) | the body of the X post |
| **PFP frame** | 1080 × 1080 (1:1) | an avatar — the ring is positioned to survive X's circular crop |
| **Story** | 1080 × 1920 (9:16) | Instagram / status |

Your name and stack are hashed (FNV-1a) into an FM frequency in the 88.0–107.9 band, a
`VU#-HHG-###` call sign, a station name, a builder title and a licence serial. It is fully
deterministic: the same details always tune to the same card, so you can re-mint it later and get
the identity back.

Solo cards or a **team frame** for up to three builders on one graphic.

## How it works

- **Everything is composited client-side** on a `<canvas>`. Your photo never leaves the device
  unless you explicitly tap *Share to X* or *Public link*.
- **Real photos, not pre-cropped ones.** Portrait, landscape, square and wildly off-centre all
  cover-fit into the dial, with drag-to-pan, pinch/wheel/knob zoom and keyboard nudges.
- **HEIC from iPhone** is decoded natively where the browser can (Safari), and only then falls back
  to a lazily-imported converter — so the 1.35 MB libheif chunk is never downloaded unless a photo
  actually needs it. The main bundle stays ~205 kB (~68 kB gzipped).
- **Band-based layout.** Each format declares vertical bands as fractions of the panel height; every
  block is fitted into its own band by width *and* height, so a 38-character name shrinks and wraps
  instead of colliding with anything.

## Share flow

1. **Download PNG** — a real image file, straight from the canvas.
2. **Share to X** — mints a public link, then opens an intent with the caption and `#FrameInGoa`
   pre-filled so the tweet unfurls with the actual card.
3. **Public link** — `/c/<id>`, a share page whose Open Graph and Twitter tags point at the stored
   PNG. Copy it, send it anywhere; the preview shows the real graphic, not a blank thumbnail.
4. **Share sheet** — the native `navigator.share` file sheet, on devices that support it.

> A submission for this trial is invalid if the X post does not contain `#FrameInGoa`.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # -> dist/
npm run preview    # serve the production build
```

## Deploy (Vercel)

The repo root **is** the app, so no Root Directory override is needed. `vercel.json` handles the SPA
rewrite plus the `/c/:id` → `/api/view` share route.

Public links need Vercel Blob. Add the integration (or set the env var) so both functions can see:

```
BLOB_READ_WRITE_TOKEN=vercel_blob_rw_...
```

Without it, `/api/share` answers `501` and the UI degrades on purpose: Download still works, and
*Share to X* opens a text-only intent and saves the PNG for you to attach. Nothing crashes.

## Layout

```
api/
  share.js        POST — stores cards/<id>.png + cards/<id>.json, returns /c/<id>
  view.js         GET  — renders the OG share page for an id
src/
  lib/
    brand.js      palette, fonts, event facts, asset paths
    cardRender.js the canvas engine: badge + circular-frame layouts, text fitting
    generate.js   deterministic frequency / call sign / title / licence / waveform
    loadImage.js  HEIC, EXIF orientation, downscaling
    share.js      X intent, public link, native share, clipboard, download
  components/
    Landing.jsx   hero, live sample cards, signal path
    Studio.jsx    the console + the deck (preview, generate, export, share)
    DialCrop.jsx  circular crop with pan / pinch / knob / keyboard control
    ui.jsx        reveal, marquee, count-up, oscilloscope, VU meter, lamp
    Icon.jsx      inline SVG icon set
```

## Accessibility & motion

Focus-visible outlines throughout, ≥44px touch targets, `aria` labels on the canvases and dial,
keyboard control for cropping, and a full `prefers-reduced-motion` path that stops every animation.
Fluid `clamp()` type and `dvh`/safe-area handling from 320px phones to ultrawide monitors.

---

An unofficial, fan-made tool built for the `#FrameInGoa` Open Trial task.
Brand marks and illustrations belong to Hacker House Goa / 2:47PM Studio.
