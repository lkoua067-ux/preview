// Fiche marque : créer, modifier, supprimer.
import { h, icon, initials } from './util.js';
import { newBrand, saveBrand, deleteBrand, selectBrand, emit } from './store.js';
import { openSheet, confirmDialog, toast, pickFiles } from './ui.js';
import { importFiles, hydrate } from './media.js';

export function openBrandSheet(brand) {
  const isNew = !brand;
  const b = structuredClone(brand || newBrand());
  b.stats = b.stats || { posts: '', followers: '', following: '' };

  const avatar = h('div', { class: 'avatar-sq' });
  const paintAvatar = () => {
    avatar.replaceChildren(b.avatarId ? h('img', { 'data-mid': b.avatarId, alt: '' }) : initials(b.name || '?'));
    hydrate(avatar);
  };
  paintAvatar();

  const name = h('input', { class: 'input', value: b.name, placeholder: 'Ex. Maison Céleste', autocomplete: 'off' });
  const handle = h('input', { class: 'input', value: b.handle, placeholder: 'maisonceleste', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' });
  const bio = h('textarea', { class: 'input', rows: '4', value: b.bio, placeholder: 'La bio du profil Instagram' });
  const bioCount = h('span', { class: 'counter' });
  const updBio = () => { const n = [...bio.value].length; bioCount.textContent = `${n} / 150`; bioCount.classList.toggle('over', n > 150); };
  bio.addEventListener('input', updBio);
  updBio();
  handle.addEventListener('input', () => { if (handle.value.startsWith('@')) handle.value = handle.value.replace(/^@+/, ''); });
  name.addEventListener('input', () => { if (!b.avatarId) avatar.textContent = initials(name.value || '?'); });

  const stat = (key, label, ph) => h('div', { class: 'field' }, h('div', { class: 'label' }, label),
    h('input', { class: 'input', value: b.stats[key] || '', placeholder: ph, onInput: (e) => { b.stats[key] = e.target.value; } }));

  const body = h('div', {},
    h('div', { class: 'avatar-pick' }, avatar,
      h('div', { class: 'row' },
        h('button', { class: 'btn btn-glass btn-sm', onClick: pickAvatar }, icon('image'), b.avatarId ? 'Changer la photo' : 'Ajouter la photo de profil'),
        b.avatarId ? h('button', { class: 'btn btn-ghost btn-sm', onClick: () => { b.avatarId = null; paintAvatar(); } }, 'Retirer') : null)),
    h('div', { class: 'field' }, h('div', { class: 'label' }, 'Nom de la marque'), name),
    h('div', { class: 'field' }, h('div', { class: 'label' }, 'Identifiant Instagram'), h('div', { class: 'input-prefix' }, h('span', {}, '@'), handle)),
    h('div', { class: 'field' }, h('div', { class: 'label' }, 'Bio', h('span', { class: 'spacer' }), bioCount), bio),
    h('div', { class: 'divider' }),
    h('div', { class: 'label', style: { marginBottom: '10px' } }, 'Compteurs affichés sur le profil (modifiables à la main)'),
    h('div', { class: 'grid-2', style: { gridTemplateColumns: '1fr 1fr 1fr' } },
      stat('posts', 'Publications', 'auto'),
      stat('followers', 'Abonnés', 'ex. 12,4 k'),
      stat('following', 'Abonnements', 'ex. 310')),
    h('div', { class: 'hint' }, 'Laisse « Publications » vide pour compter automatiquement les posts du feed.'),
  );

  async function pickAvatar() {
    const [f] = await pickFiles({ accept: 'image/*', multiple: false });
    if (!f) return;
    const [m] = await importFiles([f]);
    if (!m) return toast('Image illisible');
    b.avatarId = m.id;
    paintAvatar();
  }

  const sheet = openSheet({
    title: isNew ? 'Nouvelle marque' : 'Modifier la marque',
    body,
    footer: [
      !isNew ? h('button', { class: 'btn btn-ghost btn-danger', onClick: remove }, icon('trash'), 'Supprimer') : null,
      h('div', { class: 'spacer' }),
      h('button', { class: 'btn btn-ghost', onClick: () => sheet.close() }, 'Annuler'),
      h('button', { class: 'btn btn-primary', onClick: save }, icon('check'), isNew ? 'Créer la marque' : 'Enregistrer'),
    ],
  });
  if (isNew) setTimeout(() => name.focus(), 350);

  async function save() {
    b.name = name.value.trim();
    if (!b.name) { name.focus(); return toast('Donne un nom à la marque'); }
    b.handle = handle.value.trim().replace(/^@+/, '').replace(/\s+/g, '').toLowerCase();
    b.bio = bio.value;
    await saveBrand(b);
    sheet.close();
    if (isNew) { await selectBrand(b.id); toast(`${b.name} est prête`); }
    else emit();
  }

  async function remove() {
    const ok = await confirmDialog({
      title: `Supprimer ${b.name || 'cette marque'} ?`,
      message: 'Son feed et ses posts seront supprimés définitivement. Ses références de DA iront dans la Boîte à trier.',
      confirm: 'Supprimer', danger: true,
    });
    if (!ok) return;
    sheet.close();
    await deleteBrand(b.id);
    toast('Marque supprimée');
  }
}
