// État de l'app + opérations sur les données (marques, posts, réglages).
import { db } from './db.js';
import { revoke } from './media.js';
import { uid } from './util.js';

export const state = {
  brands: [],
  brandId: null,
  view: 'feed',
  settings: { theme: 'auto', clean: false, lastBackup: null, brandId: null },
};

const subs = new Set();
export const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export const emit = () => subs.forEach((fn) => fn());

export async function load() {
  (await db.all('settings')).forEach((r) => { state.settings[r.key] = r.value; });
  state.brands = (await db.all('brands')).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  state.brandId = state.brands.find((b) => b.id === state.settings.brandId)?.id || state.brands[0]?.id || null;
}

export async function setSetting(key, value) {
  state.settings[key] = value;
  await db.put('settings', { key, value });
}

// ---------- Marques ----------
export const currentBrand = () => state.brands.find((b) => b.id === state.brandId) || null;

export async function selectBrand(id) {
  state.brandId = id;
  await setSetting('brandId', id);
  emit();
}

export function newBrand() {
  return {
    id: uid(),
    name: '',
    handle: '',
    bio: '',
    avatarId: null,
    // Pour le mode présentation (étape 4)
    stats: { posts: '', followers: '', following: '' },
    highlights: [],               // [{ id, title, coverId }]
    // Pour la DA (étape 2)
    charter: { logoId: null, colors: [], fonts: [], keywords: [] },
    // Pour la v2
    captionBank: [],
    hashtagGroups: [],
    order: Date.now(),
    createdAt: Date.now(),
  };
}

export async function saveBrand(b) {
  b.updatedAt = Date.now();
  await db.put('brands', b);
  const i = state.brands.findIndex((x) => x.id === b.id);
  if (i < 0) state.brands.push(b); else state.brands[i] = b;
}

export async function deleteBrand(id) {
  const posts = await db.where('posts', 'brandId', id);
  await db.delMany('posts', posts.map((p) => p.id));
  const refs = await db.where('refs', 'brandId', id);
  // Les références de la marque partent dans la Boîte à trier au lieu d'être perdues
  await db.putMany('refs', refs.map((r) => ({ ...r, brandId: null })));
  await db.del('brands', id);
  state.brands = state.brands.filter((b) => b.id !== id);
  if (state.brandId === id) {
    state.brandId = state.brands[0]?.id || null;
    await setSetting('brandId', state.brandId);
  }
  await gcMedia();
  emit();
}

// ---------- Posts ----------
export function newPost(brandId) {
  return {
    id: uid(),
    brandId,
    platform: 'instagram',          // v2 : 'tiktok', 'story'
    type: 'photo',                  // 'photo' | 'carousel' | 'reel'
    ratio: '4:5',                   // '1:1' | '4:5' | '3:4'
    slides: [],                     // [{ mediaId, pos: { x, y } }]
    videoId: null,
    coverId: null,
    gridPos: { x: 0.5, y: 0.5 },    // cadrage de la vignette 3:4 dans la grille
    caption: '',
    scheduledAt: null,              // 'AAAA-MM-JJTHH:MM'
    status: 'draft',                // 'draft' | 'review' | 'approved' | 'posted'
    imported: false,
    order: 0,
    createdAt: Date.now(),
  };
}

const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
export function splitPosts(all) {
  return {
    planned: all.filter((p) => p.status !== 'posted').sort(byOrder),
    posted: all.filter((p) => p.status === 'posted').sort(byOrder),
  };
}

export async function getPosts(brandId, platform = 'instagram') {
  const all = await db.where('posts', 'brandId', brandId);
  return splitPosts(all.filter((p) => (p.platform || 'instagram') === platform));
}

export async function savePost(p) { p.updatedAt = Date.now(); await db.put('posts', p); }
export async function savePosts(list) { const t = Date.now(); list.forEach((p) => { p.updatedAt = t; }); await db.putMany('posts', list); }
export async function deletePost(id) { await db.del('posts', id); }

export const mediaIdsOf = (p) => [...(p.slides || []).map((s) => s.mediaId), p.videoId, p.coverId].filter(Boolean);
/** Média qui représente le post dans la grille. */
export const gridMediaOf = (p) => (p.type === 'reel' ? (p.coverId || p.videoId) : p.slides?.[0]?.mediaId) || null;

// ---------- Nettoyage des médias orphelins ----------
export async function gcMedia() {
  const used = new Set();
  const add = (id) => id && used.add(id);
  (await db.all('brands')).forEach((b) => {
    add(b.avatarId); add(b.charter?.logoId);
    (b.highlights || []).forEach((x) => add(x.coverId));
  });
  (await db.all('posts')).forEach((p) => mediaIdsOf(p).forEach(add));
  (await db.all('refs')).forEach((r) => add(r.mediaId));
  const dead = (await db.keys('media')).filter((k) => !used.has(k));
  if (dead.length) { await db.delMany('media', dead); dead.forEach(revoke); }
  return dead.length;
}
