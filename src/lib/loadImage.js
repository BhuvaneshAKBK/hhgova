// Photo decoding: any file the user picks in, one drawable image out.
//
// Handles the awkward parts of "real photos" from the brief:
//   · HEIC/HEIF from iPhone — tried natively first, then via a lazily loaded
//     converter, so the 1.4 MB libheif wasm is never downloaded unless a HEIC
//     actually needs it (Safari decodes HEIC natively, so it usually doesn't)
//   · EXIF rotation — createImageBitmap is told to honour it
//   · Enormous 48 MP originals — downscaled once, up front, so every later
//     re-render of the card is cheap

const MAX_EDGE = 3200; // plenty for a 1200px card at 2× and keeps memory sane

function isHeic(file) {
  const t = (file.type || '').toLowerCase();
  const n = (file.name || '').toLowerCase();
  return t.includes('heic') || t.includes('heif') || /\.hei[cf]$/.test(n);
}

function loadHTMLImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'sync';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image'));
    img.src = src;
  });
}

// Prefer createImageBitmap: it decodes off the main thread and can apply the
// EXIF orientation for us. Falls back to an <img> for older Safari.
async function decode(blob) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch {
      /* fall through to the <img> path */
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    return await loadHTMLImage(url);
  } finally {
    // The bitmap is fully decoded by the time onload fires, but Safari keeps
    // drawing from the blob, so hold the URL for a beat before releasing it.
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

async function convertHeic(file) {
  const { default: heic2any } = await import('heic2any');
  const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
  return Array.isArray(out) ? out[0] : out;
}

function dims(src) {
  return { w: src.naturalWidth || src.width, h: src.naturalHeight || src.height };
}

function downscale(src, scale) {
  const { w, h } = dims(src);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  src.close?.(); // release the ImageBitmap's memory
  return c;
}

// Returns something drawable by canvas: ImageBitmap, HTMLImageElement or
// HTMLCanvasElement. All three expose width/height, which is all callers use.
export async function fileToImage(file) {
  if (!file) throw new Error('No file');

  let source;
  if (isHeic(file)) {
    try {
      source = await decode(file); // Safari and friends can do this natively
    } catch {
      source = await decode(await convertHeic(file));
    }
  } else {
    source = await decode(file);
  }

  const { w, h } = dims(source);
  if (!w || !h) throw new Error('Empty image');
  const longEdge = Math.max(w, h);
  return longEdge > MAX_EDGE ? downscale(source, MAX_EDGE / longEdge) : source;
}
