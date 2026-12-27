// Studio appearance: set before the first paint, to avoid a white flash. Applications keep their own. Light until someone chooses.
document.documentElement.dataset.theme = (() => { try { const t = localStorage.getItem('apparence'); return ['sombre', 'auto'].includes(t) ? t : 'clair'; } catch { return 'clair'; } })();
// Segmented controls: the lit part slides from the old choice to the new one, even when the control is redrawn meanwhile.
document.addEventListener('click', (ev) => {
  const sel = ['.vues', '.filtres-app', '.formats'].find((x) => ev.target.closest?.(x)); if (!sel || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const pris = () => document.querySelector(`${sel} [aria-pressed="true"]`), a = pris()?.getBoundingClientRect(); if (!a) return;
  setTimeout(() => { const n = pris(), b = n?.getBoundingClientRect(); if (!b?.width || Math.abs(a.left - b.left) < 2 || Math.abs(a.top - b.top) > 4) return;
    n.animate([{ transform: `translateX(${a.left - b.left}px)`, width: `${a.width}px` }, { transform: 'none', width: `${b.width}px` }], { duration: 260, easing: 'cubic-bezier(.3, .9, .3, 1)', pseudoElement: '::before' }); }, 30);
}, true);
