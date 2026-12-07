// Éditeur de post : type, médias, recadrage, légende, date et statut — avec aperçu Instagram en direct.
import { h, icon, postAR, GRID_AR, REEL_AR, STATUSES, closestRatio, countHashtags } from './util.js';
import { savePost, deletePost, getPosts, emit, mediaIdsOf, currentBrand } from './store.js';
import { openSheet, confirmDialog, toast, pickFiles, pills } from './ui.js';
import { importFiles, getMeta, aspectOf, hydrate, saveBlob, captureFrame, getUrl } from './media.js';
import { renderIgPost } from './ig-preview.js';
import { cropWindow, objPos } from './frame.js';
import { sortable } from './sortable.js';

const TYPES = [
  { id: 'photo', label: 'Photo', icon: 'image' },
  { id: 'carousel', label: 'Carrousel', icon: 'carousel' },
  { id: 'reel', label: 'Reel', icon: 'reel' },
];
const FORMATS = [{ id: '1:1', label: '1:1' }, { id: '4:5', label: '4:5' }, { id: '3:4', label: '3:4' }];
const CENTER = () => ({ x: 0.5, y: 0.5 });

export function openPostEditor(original, { isNew = false } = {}) {
  const brand = currentBrand();
  const d = structuredClone(original);
  const initial = JSON.stringify(d);
  const metas = new Map();
  let sel = 0;
  let previewTimer;

  const previewCol = h('div', { class: 'editor-preview' });
  const formCol = h('div', { class: 'editor-form' });

  const sheet = openSheet({
    title: isNew ? 'Nouveau post' : 'Modifier le post',
    size: 'full',
    body: h('div', { class: 'editor' }, previewCol, formCol),
    footer: [
      !isNew ? h('button', { class: 'btn btn-ghost btn-danger', onClick: remove }, icon('trash'), 'Supprimer') : null,
      h('div', { class: 'spacer' }),
      h('button', { class: 'btn btn-ghost', onClick: () => sheet.requestClose() }, 'Annuler'),
      h('button', { class: 'btn btn-primary', onClick: save }, icon('check'), 'Enregistrer'),
    ],
    onRequestClose: async () => {
      if (JSON.stringify(d) === initial) return true;
      return confirmDialog({ title: 'Abandonner les modifications ?', message: 'Les changements de ce post ne seront pas enregistrés.', confirm: 'Abandonner', danger: true });
    },
  });

  async function ensureMetas() {
    for (const id of mediaIdsOf(d)) if (!metas.has(id)) metas.set(id, await getMeta(id));
  }
  async function refresh() {
    await ensureMetas();
    if (sel >= d.slides.length) sel = Math.max(0, d.slides.length - 1);
    renderForm();
    renderPreview();
  }
  function renderPreview() {
    clearTimeout(previewTimer);
    previewCol.replaceChildren(h('div', { class: 'preview-label' }, 'Aperçu dans le fil'), renderIgPost(d, brand));
  }
  const schedulePreview = () => { clearTimeout(previewTimer); previewTimer = setTimeout(renderPreview, 160); };

  function renderForm() {
    const top = formCol.scrollTop;
    formCol.replaceChildren(...[sectionType(), sectionMedia(), sectionCrop(), sectionCaption(), sectionPlanning()].filter(Boolean));
    hydrate(formCol);
    formCol.scrollTop = top;
  }

  // ---------- Type ----------
  function sectionType() {
    return h('div', { class: 'section' },
      h('div', { class: 'section-title' }, 'Type de post'),
      pills(TYPES, d.type, async (t) => {
        if (t === 'photo' && d.slides.length > 1) {
          const ok = await confirmDialog({
            title: 'Passer en photo unique ?',
            message: `Seule la première image sera gardée (${d.slides.length - 1} image${d.slides.length > 2 ? 's' : ''} retirée${d.slides.length > 2 ? 's' : ''}).`,
            confirm: 'Garder la première',
          });
          if (!ok) return refresh();
          d.slides = d.slides.slice(0, 1);
        }
        d.type = t;
        refresh();
      }));
  }

  // ---------- Médias ----------
  async function addMedia(accept = 'image/*,video/*') {
    const files = await pickFiles({ accept, multiple: true });
    if (!files.length) return;
    const t = toast('Import…', 60000);
    const ms = await importFiles(files, (i, n) => { t.textContent = `Import ${Math.min(i + 1, n)}/${n}…`; });
    t.remove();
    ms.forEach((m) => metas.set(m.id, m));
    const vids = ms.filter((m) => m.kind === 'video');
    const imgs = ms.filter((m) => m.kind === 'image');
    if (vids.length && (d.type === 'reel' || (!d.slides.length && !d.videoId))) {
      d.type = 'reel';
      d.videoId = vids[0].id;
      if (imgs.length && !d.coverId) d.coverId = imgs[0].id;
    } else {
      if (vids.length) toast('Les vidéos vont dans un Reel : choisis le type « Reel »');
      if (imgs.length) {
        const wasEmpty = !d.slides.length;
        d.slides.push(...imgs.map((m) => ({ mediaId: m.id, pos: CENTER() })));
        if (wasEmpty) { d.ratio = closestRatio(aspectOf(imgs[0])); sel = 0; }
        if (d.slides.length > 1 && d.type === 'photo') d.type = 'carousel';
        if (d.slides.length > 20) { d.slides = d.slides.slice(0, 20); toast('20 images maximum dans un carrousel'); }
      }
    }
    refresh();
  }

  async function pickVideo() {
    const [f] = await pickFiles({ accept: 'video/*', multiple: false });
    if (!f) return;
    const t = toast('Import de la vidéo…', 60000);
    const [m] = await importFiles([f]);
    t.remove();
    if (!m) return toast('Vidéo illisible');
    metas.set(m.id, m);
    d.videoId = m.id;
    refresh();
  }
  async function pickCover() {
    const [f] = await pickFiles({ accept: 'image/*', multiple: false });
    if (!f) return;
    const [m] = await importFiles([f]);
    if (!m) return;
    metas.set(m.id, m);
    d.coverId = m.id;
    refresh();
  }

  function sectionMedia() {
    const sec = h('div', { class: 'section' });
    if (d.type === 'reel') {
      const coverId = d.coverId || d.videoId;
      sec.append(
        h('div', { class: 'section-title' }, 'Vidéo et couverture'),
        h('div', { class: 'reel-media' },
          h('div', { class: 'reel-box' }, d.videoId ? h('img', { class: 'fill', 'data-mid': d.videoId }) : null, h('span', { class: 'lbl' }, 'Vidéo')),
          h('div', { class: 'reel-box' }, coverId ? h('img', { class: 'fill', 'data-mid': coverId }) : null, h('span', { class: 'lbl' }, 'Couverture')),
          h('div', { class: 'reel-actions' },
            h('button', { class: 'btn btn-glass btn-sm', onClick: pickVideo }, icon('video'), d.videoId ? 'Remplacer la vidéo' : 'Choisir la vidéo'),
            h('button', { class: 'btn btn-glass btn-sm', onClick: pickCover }, icon('image'), 'Importer une couverture'),
            h('button', { class: 'btn btn-glass btn-sm', disabled: !d.videoId, onClick: pickFrame }, icon('frame'), 'Image de la vidéo'),
            d.coverId ? h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { d.coverId = null; refresh(); } }, 'Retirer la couverture') : null,
            h('div', { class: 'hint' }, 'Sans couverture, la première image de la vidéo est utilisée.'))));
      return sec;
    }

    if (!d.slides.length) {
      sec.append(h('button', { class: 'dropzone', onClick: () => addMedia() },
        icon('upload'), 'Ajouter des photos ou une vidéo',
        h('small', {}, 'Photothèque ou Fichiers · plusieurs images = carrousel · une vidéo = Reel')));
      return sec;
    }

    const grid = h('div', { class: 'slides' },
      d.slides.map((s, i) => h('div', { class: `slide-thumb ${i === sel ? 'sel' : ''}`, dataset: { id: s.mediaId } },
        h('img', { class: 'fill', 'data-mid': s.mediaId, style: { objectPosition: objPos(s.pos) }, draggable: 'false' }),
        d.slides.length > 1 ? h('span', { class: 'num' }, i + 1) : null,
        h('button', { class: 'rm', 'data-nodrag': '', 'aria-label': 'Retirer', onClick: (e) => { e.stopPropagation(); d.slides.splice(i, 1); refresh(); } }, icon('x')))),
      d.slides.length < 20 ? h('button', { class: 'slide-add', 'aria-label': 'Ajouter', onClick: () => addMedia('image/*') }, icon('plus')) : null);
    sortable(grid, {
      item: '.slide-thumb',
      scroller: () => formCol,
      onTap: (el) => { sel = d.slides.findIndex((s) => s.mediaId === el.dataset.id); refresh(); },
      onReorder: (ids) => {
        const cur = d.slides[sel];
        d.slides = ids.map((id) => d.slides.find((s) => s.mediaId === id)).filter(Boolean);
        sel = Math.max(0, d.slides.indexOf(cur));
        refresh();
      },
    });
    sec.append(
      h('div', { class: 'section-title' }, d.type === 'carousel' ? `Images du carrousel (${d.slides.length})` : 'Image', h('span', { class: 'spacer' }),
        pills(FORMATS, d.ratio, (r) => { d.ratio = r; refresh(); })),
      grid,
      d.slides.length > 1 ? h('div', { class: 'hint', style: { marginTop: '10px' } }, 'Appui long puis glisser pour changer l’ordre · touche une image pour la cadrer.') : null,
    );
    return sec;
  }

  // ---------- Recadrage ----------
  function sectionCrop() {
    const pAR = postAR(d);
    const sec = h('div', { class: 'section' });
    const gridHint = (frame) => h('div', { class: 'hint' }, frame.movable ? 'Glisse pour choisir la partie visible dans la grille.' : 'Le post apparaît en entier dans la grille.');

    if (d.type === 'reel') {
      const mid = d.coverId || d.videoId;
      if (!mid) return null;
      const content = h('div', { class: 'postbox-inner' }, h('img', { class: 'fill', 'data-mid': mid }));
      const crop2 = cropWindow({ contentAR: REEL_AR, windowAR: GRID_AR, pos: d.gridPos, content, maxW: 220, maxH: 300, onChange: (p, end) => { d.gridPos = p; if (end) schedulePreview(); } });
      sec.append(
        h('div', { class: 'section-title' }, 'Cadrage dans la grille (3:4)', h('span', { class: 'spacer' }),
          h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { d.gridPos = CENTER(); refresh(); } }, icon('center'), 'Recentrer')),
        h('div', { class: 'crop-col', style: { alignItems: 'flex-start' } }, crop2, gridHint(crop2)));
      return sec;
    }

    if (!d.slides.length) return null;
    const s = d.slides[sel] || d.slides[0];
    const first = d.slides[0];
    const imgAR = aspectOf(metas.get(s.mediaId));

    const crop1 = cropWindow({
      contentAR: imgAR, windowAR: pAR, pos: s.pos, maxW: 300, maxH: 300,
      content: h('img', { class: 'fill', 'data-mid': s.mediaId }),
      onChange: (p, end) => { s.pos = p; if (end) refresh(); },
    });
    const crop2 = cropWindow({
      contentAR: pAR, windowAR: GRID_AR, pos: d.gridPos, maxW: 300, maxH: 300,
      content: h('div', { class: 'postbox-inner' }, h('img', { class: 'fill', 'data-mid': first.mediaId, style: { objectPosition: objPos(first.pos) } })),
      onChange: (p, end) => { d.gridPos = p; if (end) schedulePreview(); },
    });
    sec.append(
      h('div', { class: 'section-title' }, 'Cadrage', h('span', { class: 'spacer' }),
        h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { s.pos = CENTER(); d.gridPos = CENTER(); refresh(); } }, icon('center'), 'Recentrer')),
      h('div', { class: 'crops' },
        h('div', { class: 'crop-col' },
          h('div', { class: 'label' }, d.slides.length > 1 ? `Image ${sel + 1} dans le format ${d.ratio}` : `Format du post (${d.ratio})`),
          crop1,
          h('div', { class: 'hint' }, crop1.movable ? 'Glisse pour cadrer l’image.' : 'L’image a déjà le bon format.')),
        h('div', { class: 'crop-col' },
          h('div', { class: 'label' }, 'Vignette de la grille (3:4)'),
          crop2,
          gridHint(crop2))));
    return sec;
  }

  // ---------- Légende ----------
  function sectionCaption() {
    const ta = h('textarea', { class: 'input', rows: '8', placeholder: 'Écris la légende… #hashtags et @mentions bienvenus', value: d.caption || '' });
    const cnt = h('span', { class: 'counter' });
    const tags = h('span', { class: 'counter' });
    const warn = h('div', { class: 'hint warn' });
    const upd = () => {
      const len = [...(d.caption || '')].length;
      const n = countHashtags(d.caption);
      cnt.textContent = `${len.toLocaleString('fr-FR')} / 2 200`;
      cnt.classList.toggle('over', len > 2200);
      tags.textContent = `# ${n} / 30`;
      tags.classList.toggle('over', n > 30);
      warn.textContent = n > 30
        ? `Instagram n’accepte pas plus de 30 hashtags (${n} actuellement).`
        : len > 2200 ? 'La légende dépasse la limite Instagram de 2 200 caractères.' : '';
    };
    ta.addEventListener('input', () => { d.caption = ta.value; upd(); schedulePreview(); });
    upd();
    return h('div', { class: 'section' },
      h('div', { class: 'section-title' }, 'Légende', h('span', { class: 'spacer' }), tags, cnt),
      ta, warn,
      h('div', { class: 'hint', style: { marginTop: '6px' } }, 'Dans le fil, la légende est coupée vers 125 caractères avec « … plus ».'));
  }

  // ---------- Planification ----------
  function sectionPlanning() {
    const dt = h('input', { type: 'datetime-local', class: 'input', value: d.scheduledAt || '' });
    dt.addEventListener('change', () => { d.scheduledAt = dt.value || null; schedulePreview(); });
    return h('div', { class: 'section' },
      h('div', { class: 'section-title' }, 'Planification'),
      h('div', { class: 'field' },
        h('div', { class: 'label' }, 'Statut'),
        pills(STATUSES.map((s) => ({ id: s.id, label: s.label, color: s.color })), d.status, (v) => { d.status = v; schedulePreview(); })),
      h('div', { class: 'field', style: { marginBottom: 0 } },
        h('div', { class: 'label' }, 'Date et heure de publication', h('span', { class: 'spacer' }),
          d.scheduledAt ? h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { d.scheduledAt = null; refresh(); } }, 'Effacer') : null),
        dt,
        h('div', { class: 'hint' }, 'Si tu déplaces ce post dans la grille, il prendra la date de sa nouvelle place.')));
  }

  // ---------- Couverture depuis la vidéo ----------
  async function pickFrame() {
    const url = await getUrl(d.videoId, 'full');
    const v = h('video', { class: 'frame-video', src: url, muted: true, playsInline: true, playsinline: true, preload: 'auto' });
    v.muted = true;
    const range = h('input', { type: 'range', class: 'range', min: '0', max: '1000', step: '1', value: '0' });
    v.addEventListener('loadedmetadata', () => {
      v.play().then(() => v.pause()).catch(() => {});
      v.currentTime = Math.min(0.05, v.duration || 0);
    }, { once: true });
    range.addEventListener('input', () => { if (v.duration) v.currentTime = (range.value / 1000) * v.duration; });
    const s = openSheet({
      title: 'Couverture du Reel',
      body: h('div', {}, v, range, h('div', { class: 'hint' }, 'Fais glisser le curseur pour choisir l’image.')),
      footer: [
        h('div', { class: 'spacer' }),
        h('button', { class: 'btn btn-ghost', onClick: () => s.close() }, 'Annuler'),
        h('button', {
          class: 'btn btn-primary',
          onClick: async () => {
            v.pause();
            const blob = await captureFrame(v).catch(() => null);
            if (!blob) return toast('Impossible d’extraire cette image');
            const m = await saveBlob(blob, 'image', 'couverture.jpg');
            metas.set(m.id, m);
            d.coverId = m.id;
            s.close();
            refresh();
          },
        }, icon('check'), 'Utiliser cette image'),
      ],
    });
  }

  // ---------- Enregistrer / supprimer ----------
  async function save() {
    if (d.type === 'reel' ? !d.videoId : !d.slides.length) {
      return toast(d.type === 'reel' ? 'Ajoute une vidéo pour ce Reel' : 'Ajoute au moins une image');
    }
    if (d.type === 'reel') d.slides = [];
    else {
      d.videoId = null; d.coverId = null;
      if (d.type === 'carousel' && d.slides.length === 1) d.type = 'photo';
    }
    const wasPosted = original.status === 'posted';
    const isPosted = d.status === 'posted';
    if (isNew || wasPosted !== isPosted) {
      const { planned, posted } = await getPosts(d.brandId);
      const others = (isPosted ? posted : planned).filter((p) => p.id !== d.id).map((p) => p.order ?? 0);
      if (!others.length) d.order = 0;
      else if (isPosted || isNew) d.order = Math.min(...others) - 1;   // en haut de sa section
      else d.order = Math.max(...others) + 1;                          // repasse en planifié : juste au-dessus des posts publiés
    }
    await savePost(d);
    sheet.close();
    toast(isNew ? 'Post ajouté au feed' : 'Post enregistré');
    emit();
  }

  async function remove() {
    const ok = await confirmDialog({ title: 'Supprimer ce post ?', message: 'Il sera retiré du feed. Cette action est définitive.', confirm: 'Supprimer', danger: true });
    if (!ok) return;
    await deletePost(d.id);
    sheet.close();
    toast('Post supprimé');
    emit();
  }

  refresh();
  return sheet;
}
