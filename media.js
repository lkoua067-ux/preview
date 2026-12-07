// Gestion des médias : import depuis Photos / Fichiers, miniatures, URL d'affichage.
import { db } from './db.js';
import { uid } from './util.js';

const urls = new Map();   // "id:variant" -> objectURL
const metas = new Map();  // id -> { kind, w, h, duration }

export async function getUrl(id, variant = 'thumb') {
  if (!id) return null;
  const key = `${id}:${variant}`;
  if (urls.has(key)) return urls.get(key);
  const m = await db.get('media', id);
  if (!m) return null;
  const blob = variant === 'thumb' ? (m.thumb || m.blob) : m.blob;
  const u = URL.createObjectURL(blob);
  urls.set(key, u);
  if (!metas.has(id)) metas.set(id, pickMeta(m));
  return u;
}

const pickMeta = (m) => ({ id: m.id, kind: m.kind, w: m.w, h: m.h, duration: m.duration || 0 });

export async function getMeta(id) {
  if (!id) return null;
  if (metas.has(id)) return metas.get(id);
  const m = await db.get('media', id);
  if (!m) return null;
  const meta = pickMeta(m);
  metas.set(id, meta);
  return meta;
}
export const aspectOf = (meta) => (meta && meta.w && meta.h ? meta.w / meta.h : 1);

/** Remplit les éléments [data-mid] (img, video ou fond) avec leur média. */
export function hydrate(root) {
  root.querySelectorAll('[data-mid]').forEach(async (el) => {
    const u = await getUrl(el.dataset.mid, el.dataset.variant || 'thumb');
    if (!u) return;
    if (el.tagName === 'IMG' || el.tagName === 'VIDEO') {
      if (el.getAttribute('src') !== u) el.src = u;
    } else el.style.backgroundImage = `url("${u}")`;
  });
}

export function revoke(id) {
  for (const v of ['thumb', 'full']) {
    const k = `${id}:${v}`;
    if (urls.has(k)) { URL.revokeObjectURL(urls.get(k)); urls.delete(k); }
  }
  metas.delete(id);
}
export function resetCache() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls.clear();
  metas.clear();
}

// ---------- Import ----------
function guessMime(name = '') {
  const ext = name.split('.').pop().toLowerCase();
  return ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', webp: 'image/webp', gif: 'image/gif', mov: 'video/quicktime', mp4: 'video/mp4', m4v: 'video/mp4' })[ext] || '';
}

export async function importFile(file) {
  const type = file.type || guessMime(file.name);
  // On recopie le fichier en mémoire : sur iPad, les fichiers choisis peuvent devenir illisibles plus tard.
  const blob = new Blob([await file.arrayBuffer()], { type });
  const kind = type.startsWith('video') ? 'video' : 'image';
  return saveBlob(blob, kind, file.name);
}

export async function importFiles(files, onProgress) {
  const out = [];
  for (let i = 0; i < files.length; i++) {
    onProgress?.(i, files.length);
    try { out.push(await importFile(files[i])); } catch (e) { console.warn('Import impossible', files[i]?.name, e); }
  }
  onProgress?.(files.length, files.length);
  return out;
}

export async function saveBlob(blob, kind = 'image', name = '') {
  const info = kind === 'video' ? await videoInfo(blob) : await imageInfo(blob);
  const rec = { id: uid(), kind, mime: blob.type, blob, thumb: info.thumb, w: info.w, h: info.h, duration: info.duration || 0, name, createdAt: Date.now() };
  await db.put('media', rec);
  const meta = pickMeta(rec);
  metas.set(rec.id, meta);
  return meta;
}

async function loadImage(blob) {
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  try { await img.decode(); }
  catch { await new Promise((res, rej) => { img.onload = res; img.onerror = rej; }); }
  return { img, url };
}

function drawThumb(source, w, h, max = 900) {
  const s = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * s));
  c.height = Math.max(1, Math.round(h * s));
  c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.86));
}

async function imageInfo(blob) {
  const { img, url } = await loadImage(blob);
  const w = img.naturalWidth, h = img.naturalHeight;
  let thumb = null;
  try { thumb = await drawThumb(img, w, h); } catch (e) { console.warn(e); }
  URL.revokeObjectURL(url);
  return { w, h, thumb };
}

const once = (el, ev, ms) => new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('timeout ' + ev)), ms);
  el.addEventListener(ev, () => { clearTimeout(t); res(); }, { once: true });
});

async function videoInfo(blob) {
  const url = URL.createObjectURL(blob);
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  let w = 1080, h = 1920, duration = 0, thumb = null;
  try {
    await once(v, 'loadedmetadata', 10000);
    w = v.videoWidth || w; h = v.videoHeight || h; duration = v.duration || 0;
    v.currentTime = Math.min(0.15, duration / 2 || 0);
    await once(v, 'seeked', 5000).catch(() => {});
    thumb = await drawThumb(v, w, h);
  } catch (e) { console.warn('Miniature vidéo impossible', e); }
  v.removeAttribute('src'); v.load();
  URL.revokeObjectURL(url);
  return { w, h, duration, thumb };
}

/** Capture l'image affichée par une vidéo (pour la couverture d'un Reel). */
export function captureFrame(video) {
  const c = document.createElement('canvas');
  c.width = video.videoWidth; c.height = video.videoHeight;
  c.getContext('2d').drawImage(video, 0, 0);
  return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.92));
}
