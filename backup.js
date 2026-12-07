// Sauvegarde : un seul fichier « .preview » qui contient toutes les données (photos et vidéos comprises).
// Format : en-tête texte + description JSON + fichiers bruts à la suite.
import { db } from './db.js';
import { resetCache } from './media.js';

const MAGIC = 'PREVIEWBK1';          // 10 caractères
const HEADER = MAGIC.length + 12 + 1; // + longueur du JSON sur 12 chiffres + retour à la ligne
const STORES = ['brands', 'posts', 'refs', 'settings'];

export async function buildBackup() {
  const [brands, posts, refs, settings, media] = await Promise.all([...STORES, 'media'].map((s) => db.all(s)));
  const parts = [];
  const entries = [];
  let offset = 0;
  for (const m of media) {
    const e = { id: m.id, kind: m.kind, mime: m.mime, w: m.w, h: m.h, duration: m.duration || 0, name: m.name || '', createdAt: m.createdAt };
    e.b = [offset, m.blob.size]; parts.push(m.blob); offset += m.blob.size;
    if (m.thumb) { e.t = [offset, m.thumb.size]; e.tm = m.thumb.type; parts.push(m.thumb); offset += m.thumb.size; }
    entries.push(e);
  }
  const meta = {
    app: 'preview', format: 1, exportedAt: new Date().toISOString(),
    data: { brands, posts, refs, settings: settings.filter((s) => s.key !== 'lastBackup') },
    media: entries,
  };
  const json = new TextEncoder().encode(JSON.stringify(meta));
  const head = new TextEncoder().encode(`${MAGIC}${String(json.length).padStart(12, '0')}\n`);
  return { blob: new Blob([head, json, ...parts], { type: 'application/octet-stream' }), counts: { brands: brands.length, posts: posts.length, refs: refs.length, media: media.length } };
}

export async function readBackup(file) {
  const head = await file.slice(0, HEADER).text();
  if (!head.startsWith(MAGIC)) throw new Error('Ce fichier n’est pas une sauvegarde Preview.');
  const len = parseInt(head.slice(MAGIC.length, MAGIC.length + 12), 10);
  const meta = JSON.parse(await file.slice(HEADER, HEADER + len).text());
  const base = HEADER + len;
  const end = Math.max(0, ...meta.media.map((m) => Math.max(m.b[0] + m.b[1], m.t ? m.t[0] + m.t[1] : 0)));
  if (base + end > file.size) throw new Error('La sauvegarde est incomplète ou abîmée.');
  return { meta, base };
}

/** Remplace toutes les données de l'app par celles de la sauvegarde. */
export async function restoreBackup(file, onProgress) {
  const { meta, base } = await readBackup(file);
  for (const s of [...STORES, 'media']) await db.clear(s);
  for (const s of STORES) await db.putMany(s, meta.data[s] || []);
  const n = meta.media.length;
  for (let i = 0; i < n; i++) {
    const m = meta.media[i];
    const read = async ([o, sz], type) => new Blob([await file.slice(base + o, base + o + sz).arrayBuffer()], { type });
    const blob = await read(m.b, m.mime);
    const thumb = m.t ? await read(m.t, m.tm || 'image/jpeg') : null;
    await db.put('media', { id: m.id, kind: m.kind, mime: m.mime, blob, thumb, w: m.w, h: m.h, duration: m.duration, name: m.name, createdAt: m.createdAt });
    onProgress?.(i + 1, n);
  }
  resetCache();
  return meta;
}
