// Point d'entrée : charge les données, dessine la barre latérale, la vue et la barre flottante.
import { h, icon, initials } from './util.js';
import { state, load, subscribe, selectBrand, currentBrand, gcMedia } from './store.js';
import { hydrate } from './media.js';
import { menu, toast } from './ui.js';
import { renderFeed, createPost, importPosted } from './feed.js';
import { openBrandSheet } from './brand-sheet.js';
import { openSettings, applyTheme } from './settings.js';
import { renderPlaceholder } from './placeholder.js';

const VIEWS = [
  { id: 'feed', label: 'Feed', icon: 'grid' },
  { id: 'calendar', label: 'Calendrier', icon: 'calendar' },
  { id: 'da', label: 'DA', icon: 'palette' },
  { id: 'present', label: 'Présentation', icon: 'present' },
];

const root = document.getElementById('app');
const sidebar = h('aside', { class: 'sidebar' });
const main = h('main', { class: 'main' });
const dock = h('nav', { class: 'dock', 'aria-label': 'Navigation' });
root.append(sidebar, main, dock);

function renderSidebar() {
  sidebar.replaceChildren(...[
    h('div', { class: 'logo' }, h('img', { src: 'icons/icon.svg', alt: '' }), h('span', {}, 'Preview')),
    h('div', { class: 'side-label' }, 'Marques'),
    state.brands.map((b) => h('button', {
      class: `brand-item ${b.id === state.brandId ? 'active' : ''}`,
      title: b.name,
      onClick: () => { if (b.id !== state.brandId) selectBrand(b.id); },
    },
      h('span', { class: 'avatar-sq' }, b.avatarId ? h('img', { 'data-mid': b.avatarId, alt: '' }) : initials(b.name)),
      h('span', { class: 'meta' }, h('div', { class: 'nm' }, b.name), h('div', { class: 'hd' }, b.handle ? `@${b.handle}` : '')))),
    h('button', { class: 'brand-item side-add', title: 'Nouvelle marque', onClick: () => openBrandSheet() },
      h('span', { class: 'avatar-sq' }, icon('plus')),
      h('span', { class: 'meta' }, h('div', { class: 'nm' }, 'Nouvelle marque'))),
    h('div', { class: 'side-bottom' },
      h('button', { class: 'side-btn', onClick: openSettings }, icon('sliders'), h('span', { class: 'lbl' }, 'Réglages'))),
  ].flat());
  hydrate(sidebar);
}

function renderDock() {
  const brand = currentBrand();
  const fab = h('button', { class: 'fab', 'aria-label': 'Ajouter', onClick: (e) => onFab(e.currentTarget) }, icon('plus'));
  dock.replaceChildren(...[
    brand ? h('div', { class: 'dock-bar glass' }, VIEWS.map((v) => h('button', {
      class: `dock-btn ${v.id === state.view ? 'on' : ''}`,
      'aria-label': v.label,
      onClick: () => { if (state.view !== v.id) { state.view = v.id; render(); main.scrollTop = 0; } },
    }, icon(v.icon), h('span', { class: 'lbl' }, v.label)))) : null,
    fab,
  ].filter(Boolean));
}

function onFab(anchor) {
  if (!currentBrand()) return openBrandSheet();
  menu(anchor, [
    { icon: 'plus', label: 'Nouveau post', sub: 'Photo, carrousel ou Reel', onClick: () => { goFeed(); createPost(); } },
    { icon: 'stack', label: 'Importer des posts publiés', sub: 'En lot, placés sous les posts planifiés', onClick: () => { goFeed(); importPosted(); } },
    { icon: 'image', label: 'Référence DA', sub: 'Arrive à l’étape 2', onClick: () => toast('Le moodboard arrive à la prochaine étape') },
  ]);
}
function goFeed() { if (state.view !== 'feed') { state.view = 'feed'; render(); } }

function renderWelcome(view) {
  view.replaceChildren(h('div', { class: 'welcome' },
    h('div', { class: 'card glass' },
      h('div', { class: 'eyebrow' }, 'Bienvenue dans Preview'),
      h('h1', { class: 'h1', html: 'Chaque marque mérite son <em>propre</em> <span class="mk">feed</span>.' }),
      h('p', {}, 'Crée ta première marque pour composer sa grille Instagram, planifier ses posts et ranger sa DA.'),
      h('button', { class: 'btn btn-primary', onClick: () => openBrandSheet() }, icon('plus'), 'Créer ma première marque'))));
}

let lastKey = '';
function render() {
  renderSidebar();
  renderDock();
  const key = `${state.brandId}|${state.view}`;
  let scroll = main.scrollTop;
  let view = main.firstElementChild;
  if (!view || key !== lastKey) { view = h('div', { class: 'view' }); main.replaceChildren(view); scroll = 0; }
  lastKey = key;
  const brand = currentBrand();
  if (!brand) renderWelcome(view);
  else if (state.view === 'feed') renderFeed(view).then(() => { main.scrollTop = scroll; });
  else renderPlaceholder(view, state.view);
}

async function init() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW', e));
  }
  navigator.storage?.persist?.().catch(() => {});
  try {
    await load();
  } catch (e) {
    console.error(e);
    root.replaceChildren(h('div', { class: 'placeholder-card glass' }, h('h1', { class: 'h2' }, 'Impossible d’ouvrir les données'), h('p', {}, e.message)));
    return;
  }
  applyTheme();
  subscribe(render);
  render();
  gcMedia().catch(() => {});
}

init();
