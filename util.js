// Petits outils partagés : création d'éléments, icônes, dates, constantes.

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PROPS = new Set(['value', 'checked', 'disabled', 'muted', 'autoplay', 'loop', 'playsInline', 'multiple', 'selected', 'readOnly']);

/** h('div', { class, style, onClick, ... }, enfants...) */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') {
        for (const [sk, sv] of Object.entries(v)) {
          if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv;
        }
      }
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (PROPS.has(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  appendKids(el, kids);
  return el;
}
function appendKids(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

// ---------- Icônes (traits fins, arrondis) ----------
const P = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  igGrid: '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z"/><circle cx="7.5" cy="11.5" r="1.1"/><circle cx="10" cy="7.4" r="1.1"/><circle cx="14.6" cy="7.4" r="1.1"/>',
  present: '<rect x="3" y="4" width="18" height="12.5" rx="2.5"/><path d="M10.2 7.8l4.3 2.45-4.3 2.45z"/><path d="M8.5 20.5h7M12 16.5v4"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  pencil: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><circle cx="9" cy="10" r="1.8"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4.5 3.5"/>',
  video: '<rect x="3" y="5.5" width="13" height="13" rx="3.5"/><path d="M16 10l5-3v10l-5-3"/>',
  heart: '<path d="M12 20s-7.5-4.6-9-9.3C2 7.4 4.3 4.5 7.4 4.5c2 0 3.4 1.1 4.6 2.7 1.2-1.6 2.6-2.7 4.6-2.7 3.1 0 5.4 2.9 4.4 6.2C19.5 15.4 12 20 12 20z"/>',
  comment: '<path d="M20.6 16.4A8.8 8.8 0 1 0 17.2 20L21 21z"/>',
  send: '<path d="M21.5 3L10.5 13.3M21.5 3l-6.6 18-4.4-7.7L2.5 9.4z"/>',
  bookmark: '<path d="M18.5 21l-6.5-5.6L5.5 21V3.5h13z"/>',
  more: '<circle cx="5.5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18.5" cy="12" r="1.3" fill="currentColor"/>',
  carousel: '<rect x="7.5" y="3" width="13.5" height="13.5" rx="2.6" fill="currentColor" stroke="none"/><path d="M4.2 7.4v10.1A3.3 3.3 0 0 0 7.5 20.8h10.1" stroke-width="2"/>',
  reel: '<rect x="3" y="3" width="18" height="18" rx="5.2"/><path d="M3.4 8.5h17.2M8.4 3.4l2.9 5M14.2 3.4l2.9 5"/><path d="M10.2 11.7v5.6l4.9-2.8z" fill="currentColor"/>',
  reelSolid: '<rect x="3" y="3" width="18" height="18" rx="5.2" fill="currentColor" stroke="none"/><path d="M3.4 8.5h17.2M8.4 3.4l2.9 5M14.2 3.4l2.9 5" stroke="#000" stroke-opacity=".35"/><path d="M10.2 11.7v5.6l4.9-2.8z" fill="#000" fill-opacity=".45" stroke="none"/>',
  tagged: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="12" cy="10" r="3"/><path d="M6.5 19c1.2-2.5 3.2-3.8 5.5-3.8s4.3 1.3 5.5 3.8"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  sort: '<path d="M7 4v16M3.5 16.5L7 20l3.5-3.5M17 20V4M13.5 7.5L17 4l3.5 3.5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.6 6.7C4 8.4 2.5 12 2.5 12S6 18.5 12 18.5c1.8 0 3.3-.5 4.6-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  upload: '<path d="M12 15V3.5M7 8.5l5-5 5 5M4.5 14.5v4a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4"/>',
  download: '<path d="M12 3.5V15M7 10l5 5 5-5M4.5 14.5v4a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4"/>',
  stack: '<path d="M12 3.5l8.5 4.8-8.5 4.8-8.5-4.8z"/><path d="M3.5 12.5l8.5 4.8 8.5-4.8M3.5 16.5l8.5 4.8 8.5-4.8"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  center: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>',
  frame: '<path d="M7 3v14a1 1 0 0 0 1 1h13M3 7h14a1 1 0 0 1 1 1v13"/>',
  inbox: '<path d="M3.5 13.5l2.6-8.2A2 2 0 0 1 8 4h8a2 2 0 0 1 1.9 1.3l2.6 8.2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M3.5 13.5h5l1.2 2.5h4.6l1.2-2.5h5"/>',
};
export function svg(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}
export const icon = (name, cls = '') => h('span', { class: `ic ${cls}`, html: svg(name) });

// ---------- Formats ----------
export const RATIOS = { '1:1': 1, '4:5': 4 / 5, '3:4': 3 / 4 };
export const REEL_AR = 9 / 16;
export const GRID_AR = 3 / 4;
export const postAR = (post) => (post.type === 'reel' ? REEL_AR : RATIOS[post.ratio] || RATIOS['4:5']);
export function closestRatio(ar) {
  if (ar >= 0.92) return '1:1';
  if (ar >= 0.78) return '4:5';
  return '3:4';
}

export const STATUSES = [
  { id: 'draft', label: 'Brouillon', color: 'var(--st-draft)' },
  { id: 'review', label: 'À valider', color: 'var(--st-review)' },
  { id: 'approved', label: 'Validé', color: 'var(--st-approved)' },
  { id: 'posted', label: 'Posté', color: 'var(--st-posted)' },
];
export const statusOf = (id) => STATUSES.find((s) => s.id === id) || STATUSES[0];

// ---------- Dates ----------
const fmtShort = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtTime = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const fmtLong = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });
const fmtFull = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
export const parseLocal = (s) => (s ? new Date(s) : null);
export function fmtSlot(s) {
  const d = parseLocal(s);
  if (!d || isNaN(d)) return '';
  return `${fmtShort.format(d).replace('.', '')} · ${fmtTime.format(d)}`;
}
export function fmtLongDate(s) {
  const d = parseLocal(s);
  if (!d || isNaN(d)) return '';
  return d.getFullYear() === new Date().getFullYear() ? fmtLong.format(d) : fmtFull.format(d);
}
export function fmtDay(ts) { return fmtFull.format(new Date(ts)); }
export function todayStamp() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function fmtBytes(n) {
  if (!n) return '0 Mo';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} Ko`;
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0).replace('.', ',')} Mo`;
  return `${(n / 1024 ** 3).toFixed(2).replace('.', ',')} Go`;
}
export const initials = (name) => (name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const countHashtags = (t) => (String(t || '').match(/#[\p{L}\p{N}_]+/gu) || []).length;
