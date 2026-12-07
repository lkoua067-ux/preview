// Rendu fidèle au fil Instagram : vignette de grille et post complet.
import { h, icon, esc, postAR, GRID_AR, statusOf, fmtSlot, fmtLongDate, initials } from './util.js';
import { coverBox, objPos } from './frame.js';
import { gridMediaOf } from './store.js';
import { hydrate } from './media.js';

/** Vignette 3:4 de la grille (avec le double recadrage : format du post, puis grille). */
export function renderTile(post, { badges = true } = {}) {
  const mid = gridMediaOf(post);
  const slidePos = post.type === 'reel' ? { x: 0.5, y: 0.5 } : post.slides?.[0]?.pos;
  const box = h('div', { class: 'postbox', style: coverBox(postAR(post), GRID_AR, post.gridPos) },
    mid ? h('img', { class: 'fill', alt: '', 'data-mid': mid, 'data-variant': 'thumb', style: { objectPosition: objPos(slidePos) }, draggable: 'false' }) : null);
  const st = statusOf(post.status);
  return h('div', { class: 'tile', dataset: { id: post.id, section: post.status === 'posted' ? 'posted' : 'planned' } },
    box,
    post.type === 'carousel' ? icon('carousel', 'tile-type') : null,
    post.type === 'reel' ? icon('reelSolid', 'tile-type') : null,
    badges ? h('div', { class: 'badge', style: { '--c': st.color } }, h('i'), st.label) : null,
    badges && post.scheduledAt && post.status !== 'posted' ? h('div', { class: 'tile-date' }, fmtSlot(post.scheduledAt)) : null,
  );
}

/** En-tête de profil Instagram. */
export function renderProfile(brand, postCount) {
  const s = brand.stats || {};
  return h('div', { class: 'ig-profile' },
    h('div', { class: 'ig-top' },
      h('div', { class: 'ig-avatar' }, brand.avatarId ? h('img', { 'data-mid': brand.avatarId, alt: '' }) : initials(brand.name)),
      h('div', { class: 'ig-id' },
        h('div', { class: 'ig-handle' }, brand.handle || 'identifiant'),
        h('div', { class: 'ig-stats' },
          h('div', {}, h('b', {}, s.posts || postCount), 'publications'),
          h('div', {}, h('b', {}, s.followers || '0'), 'abonnés'),
          h('div', {}, h('b', {}, s.following || '0'), 'abonnements')))),
    h('div', { class: 'ig-name' }, brand.name),
    brand.bio ? h('div', { class: 'ig-bio' }, brand.bio) : null,
  );
}
export function renderIgTabs() {
  return h('div', { class: 'ig-tabs' }, h('span', { class: 'on' }, icon('igGrid')), h('span', {}, icon('reel')), h('span', {}, icon('tagged')));
}

// ---------- Légende ----------
const LIMIT = 125;
function linkify(text) {
  return esc(text).replace(/([#@][\p{L}\p{N}_.]+)/gu, '<span class="tag">$1</span>');
}
function captionNode(brand, caption) {
  const el = h('div', { class: 'ig-caption' });
  const text = caption || '';
  const render = (expanded) => {
    let shown = text, cut = false;
    if (!expanded) {
      // Instagram coupe vers ~125 caractères, ou après 2 lignes
      const lines = text.split('\n');
      if (lines.length > 2) { shown = lines.slice(0, 2).join('\n'); cut = true; }
      if (shown.length > LIMIT) {
        shown = shown.slice(0, LIMIT);
        const sp = shown.lastIndexOf(' ');
        if (sp > LIMIT - 30) shown = shown.slice(0, sp);
        cut = true;
      }
    }
    el.innerHTML = `<b>${esc(brand.handle || 'identifiant')}</b> ${linkify(shown)}`;
    if (cut) {
      el.append('… ');
      el.append(h('button', { class: 'ig-more', onClick: () => render(true) }, 'plus'));
    }
  };
  if (text) render(false);
  return text ? el : null;
}

/** Post complet tel qu'il apparaît dans le fil. */
export function renderIgPost(post, brand) {
  const ar = postAR(post);
  let media;
  let dots = null;

  if (post.type === 'reel') {
    // Dans le fil, Instagram affiche les Reels en 4:5
    const v = post.videoId ? h('video', { class: 'fill', 'data-mid': post.videoId, 'data-variant': 'full', muted: true, loop: true, autoplay: true, playsInline: true, playsinline: true, poster: '' }) : null;
    if (v) { v.muted = true; v.setAttribute('muted', ''); }
    media = h('div', { class: 'ig-media', style: { aspectRatio: '4 / 5' } },
      v || (post.coverId ? h('img', { class: 'fill', 'data-mid': post.coverId, 'data-variant': 'full' }) : h('div', { class: 'ig-empty' }, 'Ajoute une vidéo')),
      icon('reelSolid', 'ig-reel-badge'));
  } else if (!post.slides?.length) {
    media = h('div', { class: 'ig-media' }, h('div', { class: 'ig-empty', style: { aspectRatio: String(ar) } }, 'Ajoute une image'));
  } else {
    const n = post.slides.length;
    const count = n > 1 ? h('div', { class: 'ig-count' }, `1/${n}`) : null;
    const track = h('div', { class: 'ig-track' }, post.slides.map((s) =>
      h('div', { class: 'ig-slide', style: { aspectRatio: String(ar) } },
        h('img', { class: 'fill', alt: '', 'data-mid': s.mediaId, 'data-variant': 'full', style: { objectPosition: objPos(s.pos) }, draggable: 'false' }))));
    if (n > 1) {
      dots = h('div', { class: 'ig-dots' }, post.slides.map((_, i) => h('i', { class: i === 0 ? 'on' : '' })));
      track.addEventListener('scroll', () => {
        const i = Math.round(track.scrollLeft / track.clientWidth);
        count.textContent = `${i + 1}/${n}`;
        [...dots.children].forEach((d, j) => d.classList.toggle('on', j === i));
      }, { passive: true });
    }
    media = h('div', { class: 'ig-media' }, track, count);
  }

  const dateLabel = post.scheduledAt ? fmtLongDate(post.scheduledAt) : (post.status === 'posted' ? '' : 'Pas encore planifié');
  const el = h('article', { class: 'ig-post' },
    h('div', { class: 'ig-head' },
      h('div', { class: 'av' }, brand.avatarId ? h('img', { 'data-mid': brand.avatarId, alt: '' }) : null),
      h('b', {}, brand.handle || 'identifiant'),
      icon('more')),
    media,
    h('div', { class: 'ig-actions' }, icon('heart'), icon('comment'), icon('send'), dots, h('span', { class: 'last' }, icon('bookmark'))),
    captionNode(brand, post.caption),
    dateLabel ? h('div', { class: 'ig-date' }, dateLabel) : null,
  );
  hydrate(el);
  return el;
}
