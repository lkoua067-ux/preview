// Réglages : thème, sauvegarde (export / import), stockage.
import { h, icon, fmtBytes, fmtDay, todayStamp } from './util.js';
import { state, setSetting, emit } from './store.js';
import { openSheet, pills, toast, confirmDialog, pickFiles } from './ui.js';
import { buildBackup, readBackup, restoreBackup } from './backup.js';

export const THEMES = [{ id: 'auto', label: 'Auto (iPad)' }, { id: 'light', label: 'Clair' }, { id: 'dark', label: 'Sombre' }];

export function applyTheme() {
  const t = state.settings.theme || 'auto';
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#050505' : '#eef4d6');
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

function backupLabel() {
  const t = state.settings.lastBackup;
  if (!t) return 'Aucune sauvegarde pour l’instant';
  const days = Math.floor((Date.now() - t) / 86400000);
  return `Dernière sauvegarde : ${days === 0 ? 'aujourd’hui' : days === 1 ? 'hier' : `il y a ${days} jours`} (${fmtDay(t)})`;
}

export function openSettings() {
  const storage = h('span', {}, '…');
  navigator.storage?.estimate?.().then((e) => {
    storage.textContent = `${fmtBytes(e.usage)} utilisés sur cet appareil`;
  }).catch(() => { storage.textContent = 'Inconnu'; });
  const persisted = h('span', {}, '');
  navigator.storage?.persisted?.().then((p) => { persisted.textContent = p ? 'Stockage protégé contre le nettoyage automatique.' : 'Pense à exporter régulièrement : le stockage n’est pas garanti.'; });

  const body = h('div', {},
    h('div', { class: 'section' },
      h('div', { class: 'section-title' }, 'Apparence'),
      pills(THEMES, state.settings.theme || 'auto', async (v) => { await setSetting('theme', v); applyTheme(); })),
    h('div', { class: 'section' },
      h('div', { class: 'section-title' }, 'Sauvegarde'),
      h('p', { class: 'muted', style: { margin: '0 0 6px' } }, 'Un seul fichier avec toutes tes marques, posts, photos et vidéos. Range-le dans Fichiers ou iCloud Drive.'),
      h('div', { class: 'hint', style: { marginBottom: '14px' } }, backupLabel()),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn-primary', onClick: () => { s.close(); exportFlow(); } }, icon('download'), 'Exporter mes données'),
        h('button', { class: 'btn btn-glass', onClick: () => { s.close(); importFlow(); } }, icon('upload'), 'Importer une sauvegarde'))),
    h('div', { class: 'section' },
      h('div', { class: 'section-title' }, 'Stockage'),
      h('div', { class: 'setting-row' }, h('div', { class: 'txt' }, h('b', {}, 'Sur cet iPad'), storage)),
      h('div', { class: 'hint' }, persisted)),
    h('div', { class: 'hint', style: { textAlign: 'center', marginTop: '8px' } }, 'Preview · v1 · tout reste sur ton appareil, rien n’est publié'),
  );
  const s = openSheet({ title: 'Réglages', body });
}

export async function exportFlow() {
  const t = toast('Préparation de la sauvegarde…', 120000);
  let res;
  try { res = await buildBackup(); } catch (e) { t.remove(); console.error(e); return toast('La sauvegarde a échoué'); }
  t.remove();
  const name = `preview-sauvegarde-${todayStamp()}.preview`;
  const file = new File([res.blob], name, { type: 'application/octet-stream' });
  const { brands, posts, media } = res.counts;

  // Le partage doit partir d'un tap : on affiche donc un bouton une fois le fichier prêt.
  const s = openSheet({
    title: 'Sauvegarde prête',
    size: 'sm',
    body: h('div', {},
      h('p', { class: 'dialog-msg' }, `${brands} marque${brands > 1 ? 's' : ''}, ${posts} post${posts > 1 ? 's' : ''}, ${media} fichier${media > 1 ? 's' : ''} · ${fmtBytes(res.blob.size)}`),
      h('div', { class: 'hint' }, 'Choisis « Enregistrer dans Fichiers » dans la feuille de partage.')),
    footer: [
      h('div', { class: 'spacer' }),
      h('button', { class: 'btn btn-primary', onClick: async () => {
        try {
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file], title: name });
          } else {
            const a = h('a', { href: URL.createObjectURL(file), download: name });
            document.body.append(a); a.click(); a.remove();
          }
          await setSetting('lastBackup', Date.now());
          s.close();
          toast('Sauvegarde enregistrée');
        } catch (e) {
          if (e.name !== 'AbortError') { console.error(e); toast('Partage impossible'); }
        }
      } }, icon('download'), 'Enregistrer / Partager'),
    ],
  });
}

export async function importFlow() {
  const [file] = await pickFiles({ accept: '', multiple: false });
  if (!file) return;
  let info;
  try { info = await readBackup(file); } catch (e) { return toast(e.message || 'Fichier illisible'); }
  const d = info.meta.data;
  const ok = await confirmDialog({
    title: 'Remplacer toutes les données ?',
    message: `Cette sauvegarde du ${fmtDay(info.meta.exportedAt)} contient ${d.brands.length} marque(s) et ${d.posts.length} post(s). Tout ce qui est actuellement dans l’app sera remplacé.`,
    confirm: 'Remplacer', danger: true,
  });
  if (!ok) return;
  const t = toast('Restauration…', 600000);
  try {
    await restoreBackup(file, (i, n) => { t.textContent = `Restauration ${i}/${n}…`; });
  } catch (e) {
    console.error(e); t.remove();
    return toast('La restauration a échoué');
  }
  t.textContent = 'Sauvegarde restaurée';
  setTimeout(() => location.reload(), 700);
}
