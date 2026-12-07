// Recadrage : calculs et composant tactile « fenêtre de cadrage ».
import { h, clamp } from './util.js';

/**
 * Position (en %) d'un contenu de ratio contentAR qui couvre un cadre de ratio frameAR,
 * décalé selon pos {x,y} entre 0 et 1 (même logique que object-position).
 */
export function coverBox(contentAR, frameAR, pos = { x: 0.5, y: 0.5 }) {
  if (contentAR > frameAR) {
    const w = (contentAR / frameAR) * 100;
    return { width: `${w}%`, height: '100%', left: `${-(w - 100) * pos.x}%`, top: '0%' };
  }
  const hh = (frameAR / contentAR) * 100;
  return { width: '100%', height: `${hh}%`, left: '0%', top: `${-(hh - 100) * pos.y}%` };
}
export const objPos = (pos) => `${(pos?.x ?? 0.5) * 100}% ${(pos?.y ?? 0.5) * 100}%`;

/**
 * Affiche tout le contenu (ratio contentAR) avec une fenêtre (ratio windowAR) que l'on fait glisser au doigt.
 * `content` est l'élément qui remplit le cadre (image, ou boîte de post déjà recadrée).
 */
export function cropWindow({ contentAR, windowAR, pos, content, onChange, maxW = 360, maxH = 320 }) {
  let w = maxW, hgt = maxW / contentAR;
  if (hgt > maxH) { hgt = maxH; w = maxH * contentAR; }
  const frame = h('div', { class: 'crop', style: { width: `${Math.round(w)}px`, height: `${Math.round(hgt)}px` } }, content);
  const win = h('div', { class: 'crop-win' });
  frame.append(win);
  const p = { x: pos?.x ?? 0.5, y: pos?.y ?? 0.5 };
  const horizontal = windowAR < contentAR - 0.001;
  const vertical = windowAR > contentAR + 0.001;

  function place() {
    if (horizontal) {
      const ww = (windowAR / contentAR) * 100;
      Object.assign(win.style, { width: `${ww}%`, height: '100%', top: '0', left: `${(100 - ww) * p.x}%` });
    } else if (vertical) {
      const wh = (contentAR / windowAR) * 100;
      Object.assign(win.style, { width: '100%', height: `${wh}%`, left: '0', top: `${(100 - wh) * p.y}%` });
    } else Object.assign(win.style, { width: '100%', height: '100%', left: '0', top: '0' });
  }
  place();

  let start = null;
  frame.addEventListener('pointerdown', (e) => {
    if (!horizontal && !vertical) return;
    frame.setPointerCapture(e.pointerId);
    start = { x: e.clientX, y: e.clientY, px: p.x, py: p.y };
  });
  frame.addEventListener('pointermove', (e) => {
    if (!start) return;
    const r = frame.getBoundingClientRect();
    if (horizontal) {
      const free = r.width * (1 - windowAR / contentAR);
      p.x = clamp(start.px + (e.clientX - start.x) / free, 0, 1);
    } else {
      const free = r.height * (1 - contentAR / windowAR);
      p.y = clamp(start.py + (e.clientY - start.y) / free, 0, 1);
    }
    place();
    onChange?.({ ...p }, false);
  });
  const end = () => { if (!start) return; start = null; onChange?.({ ...p }, true); };
  frame.addEventListener('pointerup', end);
  frame.addEventListener('pointercancel', end);
  frame.movable = horizontal || vertical;
  return frame;
}
