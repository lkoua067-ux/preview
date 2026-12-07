// Composants d'interface : feuilles (modales), menus, confirmations, toasts, sélecteur de fichiers.
import { h, icon } from './util.js';

// ---------- Toast ----------
let toastHost;
export function toast(msg, ms = 2400) {
  if (!toastHost) { toastHost = h('div', { class: 'toast-host' }); document.body.append(toastHost); }
  const t = h('div', { class: 'toast' }, msg);
  toastHost.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
  return t;
}

// ---------- Feuille (modale) ----------
const openSheets = [];
export function openSheet({ title, body, footer, size = '', onRequestClose, headExtra }) {
  const closeBtn = h('button', { class: 'btn btn-glass btn-icon btn-sm', 'aria-label': 'Fermer', onClick: () => requestClose() }, icon('x'));
  const sheet = h('div', { class: `sheet ${size}`, role: 'dialog', 'aria-modal': 'true' },
    h('div', { class: 'sheet-head' }, h('div', { class: 'sheet-title' }, title), headExtra, closeBtn),
    h('div', { class: 'sheet-body' }, body),
    footer ? h('div', { class: 'sheet-foot' }, footer) : null,
  );
  const backdrop = h('div', { class: 'sheet-backdrop', onClick: () => requestClose() });
  const wrap = h('div', { class: 'sheet-wrap' }, backdrop, sheet);
  document.body.append(wrap);
  let closed = false;
  const api = {
    el: sheet, wrap,
    body: sheet.querySelector('.sheet-body'),
    setTitle: (t) => { sheet.querySelector('.sheet-title').textContent = t; },
    close() {
      if (closed) return;
      closed = true;
      openSheets.splice(openSheets.indexOf(api), 1);
      wrap.classList.add('closing');
      setTimeout(() => wrap.remove(), 260);
    },
  };
  async function requestClose() {
    if (onRequestClose && (await onRequestClose()) === false) return;
    api.close();
  }
  api.requestClose = requestClose;
  openSheets.push(api);
  return api;
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && openSheets.length) openSheets[openSheets.length - 1].requestClose();
});

// ---------- Confirmation ----------
export function confirmDialog({ title, message, confirm = 'Confirmer', cancel = 'Annuler', danger = false }) {
  return new Promise((resolve) => {
    let result = false;
    const s = openSheet({
      title, size: 'sm',
      body: h('p', { class: 'dialog-msg' }, message),
      footer: [
        h('div', { class: 'spacer' }),
        h('button', { class: 'btn btn-ghost', onClick: () => s.close() }, cancel),
        h('button', { class: `btn ${danger ? 'btn-dark' : 'btn-primary'}`, style: danger ? { background: 'var(--danger)', color: '#fff' } : null, onClick: () => { result = true; s.close(); } }, confirm),
      ],
    });
    const obs = new MutationObserver(() => { if (!s.wrap.isConnected) { obs.disconnect(); resolve(result); } });
    obs.observe(document.body, { childList: true });
  });
}

// ---------- Menu ----------
export function menu(anchor, items) {
  const r = anchor.getBoundingClientRect();
  const wrap = h('div', { class: 'menu-wrap', onClick: (e) => { if (e.target === wrap) close(); } });
  const m = h('div', { class: 'menu' }, items.filter(Boolean).map((it) =>
    h('button', { class: it.danger ? 'danger' : '', onClick: () => { close(); it.onClick?.(); } },
      it.icon ? icon(it.icon) : null,
      h('span', {}, it.label, it.sub ? h('small', {}, it.sub) : null))));
  wrap.append(m);
  document.body.append(wrap);
  const mw = m.offsetWidth, mh = m.offsetHeight;
  const vw = window.innerWidth, vh = window.innerHeight;
  let left = Math.min(Math.max(12, r.left + r.width / 2 - mw / 2), vw - mw - 12);
  let top = r.top - mh - 12;
  let origin = 'bottom center';
  if (top < 12) { top = Math.min(r.bottom + 10, vh - mh - 12); origin = 'top center'; }
  Object.assign(m.style, { left: `${left}px`, top: `${top}px` });
  m.style.setProperty('--origin', origin);
  function close() { wrap.remove(); }
  return close;
}

// ---------- Sélecteur de fichiers (Photos / Fichiers de l'iPad) ----------
export function pickFiles({ accept = 'image/*,video/*', multiple = true } = {}) {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept: accept || null, multiple, class: 'sr' });
    input.addEventListener('change', () => { resolve([...input.files]); input.remove(); }, { once: true });
    input.addEventListener('cancel', () => { resolve([]); input.remove(); }, { once: true });
    document.body.append(input);
    input.click();
  });
}

// ---------- Pilules (choix unique) ----------
export function pills(options, value, onChange) {
  const el = h('div', { class: 'pills', role: 'radiogroup' });
  const render = (v) => {
    el.replaceChildren(...options.map((o) => h('button', {
      class: `pill ${o.id === v ? 'on' : ''}`, role: 'radio', 'aria-checked': String(o.id === v),
      onClick: () => { if (o.id !== v) { render(o.id); onChange(o.id); } },
    }, o.color ? h('span', { class: 'dot', style: { '--c': o.color } }) : null, o.icon ? icon(o.icon) : null, o.label)));
  };
  render(value);
  return el;
}
