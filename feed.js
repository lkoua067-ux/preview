// Vue « Feed » : profil + grille Instagram de la marque, réorganisable au doigt.
import { h, icon, esc, STATUSES, closestRatio } from './util.js';
import { state, currentBrand, getPosts, savePosts, newPost, setSetting, emit } from './store.js';
import { renderTile, renderProfile, renderIgTabs } from './ig-preview.js';
import { hydrate, importFiles, aspectOf } from './media.js';
import { sortable } from './sortable.js';
import { toast, pickFiles } from './ui.js';
import { openPostEditor } from './post-editor.js';
import { openBrandSheet } from './brand-sheet.js';

let renderToken = 0;

export async function renderFeed(view) {
  const token = ++renderToken;
  const brand = currentBrand();
  const { planned, posted } = await getPosts(brand.id);
  if (token !== renderToken) return;
  const all = [...planned, ...posted];
  const clean = !!state.settings.clean;

  const counts = Object.fromEntries(STATUSES.map((s) => [s.id, all.filter((p) => p.status === s.id).length]));
  const summary = h('div', { class: 'status-summary' },
    STATUSES.filter((s) => counts[s.id]).map((s) => h('span', { class: 'chip', style: { '--c': s.color } }, h('span', { class: 'dot' }), `${counts[s.id]} ${s.label.toLowerCase()}`)));

  const head = h('header', { class: 'page-head' },
    h('div', {},
      h('div', { class: 'eyebrow' }, `@${brand.handle || 'identifiant'} · Instagram`),
      h('h1', { class: 'h1', html: `Le feed de <em class="mk">${esc(brand.name)}</em>` })),
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-glass btn-sm', onClick: () => toggleClean() }, icon(clean ? 'eye' : 'eyeOff'), clean ? 'Afficher les statuts' : 'Vue épurée'),
      h('button', { class: 'btn btn-glass btn-sm', onClick: () => sortByDate(planned) }, icon('sort'), 'Trier par date'),
      h('button', { class: 'btn btn-glass btn-sm', onClick: () => openBrandSheet(brand) }, icon('pencil'), 'Profil')),
  );

  let gridArea;
  if (!all.length) {
    gridArea = h('div', { class: 'feed-empty' },
      h('div', { class: 'h2', html: 'Un feed, <em>une histoire</em>.' }),
      h('p', {}, 'Ajoute tes prochains posts, ou importe les derniers posts déjà publiés pour voir la continuité.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn-primary', onClick: () => createPost() }, icon('plus'), 'Nouveau post'),
        h('button', { class: 'btn btn-glass', onClick: () => importPosted() }, icon('stack'), 'Importer des posts publiés')));
  } else {
    gridArea = h('div', { class: 'grid' }, all.map((p) => renderTile(p, { badges: !clean })));
    sortable(gridArea, {
      item: '.tile',
      scroller: () => document.querySelector('.main'),
      onTap: (el) => { const p = all.find((x) => x.id === el.dataset.id); if (p) openPostEditor(p); },
      onReorder: (ids) => reorder(ids, all, planned),
    });
  }

  const phone = h('section', { class: `ig-surface ${clean ? 'clean' : ''}` }, renderProfile(brand, all.length), renderIgTabs(), gridArea);
  view.replaceChildren(head, h('div', { class: 'feed-layout' }, h('div', {}, all.length ? summary : null, phone)));
  hydrate(view);
}

async function toggleClean() {
  await setSetting('clean', !state.settings.clean);
  emit();
}

/** Les dates restent attachées aux emplacements : le post déplacé prend la date de sa nouvelle place. */
async function reorder(ids, all, plannedBefore) {
  const byId = new Map(all.map((p) => [p.id, p]));
  const slotDates = plannedBefore.map((p) => p.scheduledAt);
  const ordered = ids.map((id) => byId.get(id)).filter(Boolean);
  let changedDates = false;
  ordered.filter((p) => p.status !== 'posted').forEach((p, i) => {
    if (p.scheduledAt !== slotDates[i]) { p.scheduledAt = slotDates[i] ?? null; changedDates = true; }
  });
  ordered.forEach((p, i) => { p.order = i; });
  await savePosts(ordered);
  if (changedDates) toast('Ordre mis à jour · les dates restent sur leurs emplacements');
  emit();
}

/** Remet les posts planifiés dans l'ordre chronologique (le plus lointain en haut à gauche). */
async function sortByDate(planned) {
  if (planned.length < 2) return toast('Rien à trier pour l’instant');
  const dated = planned.filter((p) => p.scheduledAt).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt));
  const undated = planned.filter((p) => !p.scheduledAt);
  const list = [...undated, ...dated];
  list.forEach((p, i) => { p.order = i - list.length - 1000; });
  await savePosts(list);
  toast('Posts planifiés triés par date');
  emit();
}

export function createPost() {
  const brand = currentBrand();
  if (!brand) return;
  openPostEditor(newPost(brand.id), { isNew: true });
}

/** Import en lot des derniers posts déjà publiés (statut « Posté », sans date). */
export async function importPosted() {
  const brand = currentBrand();
  const files = await pickFiles({ accept: 'image/*', multiple: true });
  if (!files.length) return;
  const t = toast(`Import de ${files.length} image${files.length > 1 ? 's' : ''}…`, 60000);
  const metas = await importFiles(files, (i, n) => { t.textContent = `Import ${Math.min(i + 1, n)}/${n}…`; });
  t.remove();
  const { posted } = await getPosts(brand.id);
  const top = posted.length ? Math.min(...posted.map((p) => p.order ?? 0)) : 100000;
  const list = metas.map((m, i) => {
    const p = newPost(brand.id);
    Object.assign(p, {
      type: 'photo', ratio: closestRatio(aspectOf(m)), status: 'posted', imported: true,
      slides: [{ mediaId: m.id, pos: { x: 0.5, y: 0.5 } }],
      order: top - metas.length + i,
    });
    return p;
  });
  await savePosts(list);
  toast(`${list.length} post${list.length > 1 ? 's' : ''} publié${list.length > 1 ? 's' : ''} ajouté${list.length > 1 ? 's' : ''} sous tes posts planifiés`);
  emit();
}
