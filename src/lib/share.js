import { SHARE_CAPTION } from './brand.js';

export { SHARE_CAPTION };

// ---- X (Twitter) ------------------------------------------------------------
// If a public page URL exists we attach it, so the tweet unfurls with the real
// card. Otherwise it's a text-only intent and the user attaches the download.
export function openXIntent({ url } = {}) {
  const params = new URLSearchParams({ text: SHARE_CAPTION });
  if (url) params.set('url', url);
  window.open(`https://twitter.com/intent/tweet?${params}`, '_blank', 'noopener,noreferrer');
}

// ---- public link ------------------------------------------------------------
// Uploads the PNG and returns { id, pageUrl, imageUrl }. Resolves to null when
// the endpoint is unavailable (e.g. local dev with no blob token) so every
// caller can degrade gracefully instead of throwing.
export async function createPublicLink(blob, meta = {}) {
  try {
    const image = await blobToDataURL(blob);
    const res = await fetch('/api/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image, ...meta }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.pageUrl ? json : null;
  } catch (e) {
    console.warn('public link unavailable', e);
    return null;
  }
}

// ---- native share sheet ------------------------------------------------------
export function canShareFiles() {
  if (typeof navigator === 'undefined' || !navigator.canShare || !navigator.share) return false;
  try {
    const probe = new File([new Blob([1])], 'probe.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function nativeShare({ blob, filename, text, url }) {
  if (typeof navigator === 'undefined' || !navigator.share) return false;
  const payload = { text: text || SHARE_CAPTION };
  if (url) payload.url = url;
  if (blob && canShareFiles()) {
    payload.files = [new File([blob], filename || 'hhgoa26-card.png', { type: 'image/png' })];
  }
  try {
    await navigator.share(payload);
    return true;
  } catch (e) {
    // AbortError just means the user dismissed the sheet — not a failure.
    return e?.name === 'AbortError';
  }
}

// ---- clipboard + download ---------------------------------------------------
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for insecure contexts / older Safari
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function canvasToBlob(canvas, type = 'image/png', quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))), type, quality);
  });
}

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}
