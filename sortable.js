// Glisser-déposer tactile : appui long (~0,2 s) pour soulever une vignette, puis la déplacer.
// Un simple tap ouvre l'élément ; un glissement rapide fait défiler la page normalement.

let dragging = false;
document.addEventListener('touchmove', (e) => { if (dragging) e.preventDefault(); }, { passive: false });

export function sortable(container, { item, onTap, onReorder, scroller, delay = 220, group = (el) => el.dataset.section || '' }) {
  let st = null;

  container.addEventListener('pointerdown', (e) => {
    const el = e.target.closest(item);
    if (!el || !container.contains(el) || e.button > 0) return;
    if (e.target.closest('[data-nodrag]')) return;
    st = { el, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId, type: e.pointerType, active: false };
    st.timer = setTimeout(start, e.pointerType === 'mouse' ? 400 : delay);
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  });
  container.addEventListener('contextmenu', (e) => { if (e.target.closest(item)) e.preventDefault(); });

  function start() {
    if (!st) return;
    st.active = true;
    dragging = true;
    const el = st.el;
    const r = el.getBoundingClientRect();
    st.ox = st.x - r.left; st.oy = st.y - r.top;
    st.before = order();
    const ghost = el.cloneNode(true);
    ghost.classList.add('drag-ghost');
    Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    document.body.append(ghost);
    st.ghost = ghost;
    el.classList.add('drag-placeholder');
    document.documentElement.classList.add('is-dragging');
    loop();
  }

  function move(e) {
    if (!st || e.pointerId !== st.id) return;
    st.x = e.clientX; st.y = e.clientY;
    if (!st.active) {
      if (Math.hypot(st.x - st.x0, st.y - st.y0) > 9) {
        clearTimeout(st.timer);
        if (st.type === 'mouse') start(); else cleanup();
      }
      return;
    }
    e.preventDefault();
    st.ghost.style.left = `${st.x - st.ox}px`;
    st.ghost.style.top = `${st.y - st.oy}px`;
    hit();
  }

  const items = () => [...container.querySelectorAll(item)];
  const order = () => items().map((x) => x.dataset.id);

  // Position "au repos" des vignettes (sans les animations en cours)
  function homeRect(el) {
    const c = container.getBoundingClientRect();
    return { left: c.left + el.offsetLeft, top: c.top + el.offsetTop, width: el.offsetWidth, height: el.offsetHeight };
  }

  function hit() {
    const g = group(st.el);
    const all = items();
    for (const el of all) {
      if (el === st.el || group(el) !== g) continue;
      const r = homeRect(el);
      if (st.x >= r.left && st.x <= r.left + r.width && st.y >= r.top && st.y <= r.top + r.height) {
        if (st.lastTarget === el && st.lastTime && Date.now() - st.lastTime < 280) return;
        const from = all.indexOf(st.el), to = all.indexOf(el);
        flip(all, () => { el.parentNode.insertBefore(st.el, to > from ? el.nextSibling : el); });
        st.lastTarget = el; st.lastTime = Date.now();
        return;
      }
    }
  }

  function flip(els, mutate) {
    const first = new Map(els.map((e) => [e, e.getBoundingClientRect()]));
    mutate();
    for (const e of els) {
      const a = first.get(e), b = e.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if (!dx && !dy) continue;
      e.style.transition = 'none';
      e.style.transform = `translate(${dx}px, ${dy}px)`;
      e.getBoundingClientRect();
      e.style.transition = 'transform .28s cubic-bezier(.2,.8,.2,1)';
      e.style.transform = '';
    }
  }

  function loop() {
    if (!st || !st.active) return;
    const sc = scroller?.();
    if (sc) {
      const r = sc.getBoundingClientRect();
      const edge = 90;
      let v = 0;
      if (st.y < r.top + edge) v = -Math.ceil((r.top + edge - st.y) / 6);
      else if (st.y > r.bottom - edge) v = Math.ceil((st.y - (r.bottom - edge)) / 6);
      if (v) { sc.scrollTop += v; hit(); }
    }
    requestAnimationFrame(loop);
  }

  function up(e) {
    if (!st || e.pointerId !== st.id) return;
    const s = st;
    if (!s.active) {
      clearTimeout(s.timer);
      cleanup();
      if (Math.hypot(s.x - s.x0, s.y - s.y0) <= 9) onTap?.(s.el);
      return;
    }
    const r = s.el.getBoundingClientRect();
    s.ghost.style.transition = 'left .22s cubic-bezier(.2,.8,.2,1), top .22s cubic-bezier(.2,.8,.2,1), transform .22s';
    Object.assign(s.ghost.style, { left: `${r.left}px`, top: `${r.top}px`, transform: 'scale(1)' });
    setTimeout(() => { s.ghost.remove(); s.el.classList.remove('drag-placeholder'); }, 230);
    const after = order();
    cleanup();
    if (after.join() !== s.before.join()) onReorder?.(after);
  }

  function cancel(e) {
    if (!st || e.pointerId !== st.id) return;
    if (st.active) { st.ghost.remove(); st.el.classList.remove('drag-placeholder'); }
    clearTimeout(st.timer);
    cleanup();
  }

  function cleanup() {
    dragging = false;
    document.documentElement.classList.remove('is-dragging');
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
    st = null;
  }
}
