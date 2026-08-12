// POST /api/share
// Stores a generated card and returns a short public link (/c/<id>) whose Open
// Graph tags point at the real graphic — so an X or WhatsApp unfurl shows the
// actual card instead of a blank thumbnail.
//
// Two blobs are written per card under a shared, deterministic id:
//   cards/<id>.png   the graphic
//   cards/<id>.json  the metadata the share page renders
// Needs BLOB_READ_WRITE_TOKEN (Vercel Blob). Without it we answer 501 and the
// client silently falls back to download + text-only intent.
import { put } from '@vercel/blob';

export const config = { api: { bodyParser: { sizeLimit: '10mb' } } };

const ID_ALPHABET = 'abcdefghijkmnopqrstuvwxyz23456789'; // no look-alikes

function makeId(len = 9) {
  let out = '';
  for (let i = 0; i < len; i++) out += ID_ALPHABET[Math.floor(Math.random() * ID_ALPHABET.length)];
  return out;
}

function str(v, max) {
  return typeof v === 'string' ? v.slice(0, max) : '';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) return res.status(501).json({ error: 'Blob storage not configured' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { image } = body;
    if (typeof image !== 'string' || !image.startsWith('data:image/png;base64,')) {
      return res.status(400).json({ error: 'Expected a PNG data URL' });
    }
    const base64 = image.slice(image.indexOf(',') + 1);
    const buf = Buffer.from(base64, 'base64');
    if (!buf.length || buf.length > 9_000_000) {
      return res.status(413).json({ error: 'Image too large' });
    }

    const id = makeId();
    const meta = {
      id,
      name: str(body.name, 60),
      title: str(body.title, 60),
      station: str(body.station, 60),
      frequency: str(body.frequency, 20),
      callSign: str(body.callSign, 24),
      format: ['card', 'pfp', 'story'].includes(body.format) ? body.format : 'card',
      mode: body.mode === 'team' ? 'team' : 'solo',
      w: Number(body.w) || 1200,
      h: Number(body.h) || 1500,
      createdAt: new Date().toISOString(),
    };

    const [png] = await Promise.all([
      put(`cards/${id}.png`, buf, {
        access: 'public',
        contentType: 'image/png',
        addRandomSuffix: false,
        cacheControlMaxAge: 31536000,
        token,
      }),
      put(`cards/${id}.json`, JSON.stringify(meta), {
        access: 'public',
        contentType: 'application/json',
        addRandomSuffix: false,
        cacheControlMaxAge: 31536000,
        token,
      }),
    ]);

    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    return res.status(200).json({
      id,
      pageUrl: `${proto}://${host}/c/${id}`,
      imageUrl: png.url,
    });
  } catch (e) {
    console.error('share failed', e);
    return res.status(500).json({ error: 'Upload failed' });
  }
}
