// Workspace for the process and rules diagrams: it can be panned, zoomed and centered.
// A canvas is a ".plan[data-toile]" element whose only child holds the steps or cards (.pion).
import { T, LANGUE, $, racine } from './commun.js';
import { PAYS } from './langue.js';
import { ic } from './icones.js';

const MIN = 0.2, MAX = 2, vues = new Map(); let glisse = null, loin = 0, ranger = () => {}, bouger = () => {}, veille = null;
const planDe = () => $('.plan[data-toile]'), borner = (k) => Math.min(Math.max(k, MIN), MAX);
export const echelle = () => vues.get(planDe()?.dataset.toile)?.k || 1;
export const oublierVues = () => vues.clear();
// Smallest scale chosen on opening: a process is shown whole, except on a phone; rule cards hold fields and stay readable.
const lisibleDe = (plan) => ($('.noeud', plan) && plan.clientWidth > 480 ? 0.25 : 0.62);
// The press that has just ended moved the canvas: it is not a click.
export const aGlisse = () => loin > 6;

export const outils = () => `<div class="outils-plan" role="toolbar" aria-label="${T`Affichage du schéma`}">${[['moins', 'moins', T`Dézoomer`], ['', '', T`Revenir à 100 %`], ['plus', 'plus', T`Zoomer`], ['recentrer', 'recentrer', T`Recentrer : tout voir`], ['ranger', 'ranger', T`Remettre en forme`]].map(([g, i, t]) => (g ? `<button type="button" data-plan="${g}" title="${t}" aria-label="${t}">${ic(i)}</button>` : `<button type="button" data-plan="cent" class="taux" title="${t}"></button>`)).join('')}</div>`;

function appliquer(plan, v) {
  plan.firstElementChild.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.k})`;
  plan.style.backgroundPosition = `${v.x}px ${v.y}px`; plan.style.backgroundSize = `${22 * v.k * (v.k < 0.5 ? 2 : 1)}px ${22 * v.k * (v.k < 0.5 ? 2 : 1)}px`;
  const t = $('.outils-plan .taux'); if (t) t.textContent = new Intl.NumberFormat(PAYS[LANGUE], { style: 'percent' }).format(v.k);
}
// Space taken by the steps, in canvas units rather than screen units.
function etendue(plan) {
  const o = plan.firstElementChild.getBoundingClientRect(), k = vues.get(plan.dataset.toile)?.k || 1, l = [...plan.querySelectorAll('.pion')].map((x) => x.getBoundingClientRect()); if (!l.length) return null;
  const x = (Math.min(...l.map((r) => r.left)) - o.left) / k, y = (Math.min(...l.map((r) => r.top)) - o.top) / k;
  return { x, y, l: (Math.max(...l.map((r) => r.right)) - o.left) / k - x, h: (Math.max(...l.map((r) => r.bottom)) - o.top) / k - y };
}
// "lisible": on opening, everything is shown as long as it stays readable; beyond that, the beginning. The Recentre button shows everything.
export function cadrerPlan(lisible) {
  const plan = planDe(), e = plan && plan.clientWidth && etendue(plan); if (!e) return; const M = 28, L = plan.clientWidth, H = plan.clientHeight;
  const tout = Math.min((L - M * 2) / e.l, (H - M * 2) / e.h, 1), k = borner(lisible ? Math.max(tout, lisibleDe(plan)) : tout), poser = (vu, place, debut) => (vu * k > place - M * 2 + 1 ? M - debut * k : (place - vu * k) / 2 - debut * k);
  const v = { x: poser(e.l, L, e.x), y: poser(e.h, H, e.y), k, libre: false, L, H }; vues.set(plan.dataset.toile, v); appliquer(plan, v);
}
// After each drawing: restore the previous view, or choose one.
export function poserPlan() { const plan = planDe(); if (!plan) return; const v = vues.get(plan.dataset.toile); if (!v) { appliquer(plan, { x: 0, y: 0, k: 1 }); cadrerPlan(true); } else if (!v.libre && plan.clientWidth && (v.L !== plan.clientWidth || v.H !== plan.clientHeight)) cadrerPlan(true); else appliquer(plan, v); veille?.disconnect(); let large = plan.clientWidth, haut = plan.clientHeight; veille = new ResizeObserver(() => { if (plan.clientWidth === large && plan.clientHeight === haut) return; large = plan.clientWidth; haut = plan.clientHeight; if (!vues.get(plan.dataset.toile)?.libre) cadrerPlan(true); }); veille.observe(plan); }
function zoomer(facteur, cx, cy) {
  const plan = planDe(), v = plan && vues.get(plan.dataset.toile); if (!v) return; const r = plan.getBoundingClientRect(), x = (cx ?? r.left + r.width / 2) - r.left, y = (cy ?? r.top + r.height / 2) - r.top, k = borner(v.k * facteur);
  v.x = x - ((x - v.x) * k) / v.k; v.y = y - ((y - v.y) * k) / v.k; v.k = k; v.libre = true; appliquer(plan, v);
}
// Brings a step into the visible part, without moving if it is already there.
export function montrerPion(el) {
  const plan = planDe(), v = plan && vues.get(plan.dataset.toile); if (!v || !el) return; const p = plan.getBoundingClientRect(), r = el.getBoundingClientRect(), M = 20;
  const d = (a, b, c, e) => (a < c + M ? c + M - a : b > e - M ? Math.max(e - M - b, c + M - a) : 0); const dx = d(r.left, r.right, p.left, p.right), dy = d(r.top, r.bottom, p.top, p.bottom); if (!dx && !dy) return; v.x += dx; v.y += dy; v.libre = true; appliquer(plan, v);
}

export function installerPlan(gestes) {
  ({ ranger, bouger } = gestes);
  racine.addEventListener('click', (ev) => {
    const g = ev.target.closest('[data-plan]')?.dataset.plan; if (!g) return;
    if (g === 'plus') zoomer(1.25); else if (g === 'moins') zoomer(0.8); else if (g === 'cent') zoomer(1 / echelle()); else if (g === 'recentrer') cadrerPlan(); else ranger();
  });
  // Two fingers or the wheel pan the canvas; pinching, or Ctrl and the wheel, zooms.
  racine.addEventListener('wheel', (ev) => {
    const plan = ev.target.closest('.plan[data-toile]'), v = plan && vues.get(plan.dataset.toile); if (!v) return; ev.preventDefault(); const u = ev.deltaMode === 1 ? 16 : 1;
    if (ev.ctrlKey || ev.metaKey) zoomer(Math.exp(-ev.deltaY * u * (Math.abs(ev.deltaY) > 40 ? 0.002 : 0.01)), ev.clientX, ev.clientY);
    else { v.x -= (ev.shiftKey && !ev.deltaX ? ev.deltaY : ev.deltaX) * u; v.y -= (ev.shiftKey && !ev.deltaX ? 0 : ev.deltaY) * u; v.libre = true; appliquer(plan, v); }
  }, { passive: false });
  racine.addEventListener('pointerdown', (ev) => {
    const plan = ev.target.closest('.plan[data-toile]'), v = plan && vues.get(plan.dataset.toile); if (!v || ev.button > 1 || (!plan.matches('.fige') && ev.target.closest('.noeud, [data-cordon], input, select, textarea, button, summary, label'))) return; loin = 0;
    const pion = ev.button ? null : ev.target.closest('.pion'), poignee = pion && ev.target.closest('h3'); if (pion && !poignee) return;
    ev.preventDefault(); document.activeElement?.blur?.(); glisse = { v, plan, pion: poignee ? pion : null, x: ev.clientX, y: ev.clientY }; plan.classList.toggle('tenu', !poignee);
  });
  window.addEventListener('pointermove', (ev) => {
    if (!glisse) return; const dx = ev.clientX - glisse.x, dy = ev.clientY - glisse.y; loin += Math.hypot(dx, dy); glisse.x = ev.clientX; glisse.y = ev.clientY;
    if (glisse.pion) { bouger(glisse.pion, dx / glisse.v.k, dy / glisse.v.k); return; } glisse.v.x += dx; glisse.v.y += dy; glisse.v.libre = true; if (glisse.plan.isConnected) appliquer(glisse.plan, glisse.v);
  });
  for (const e of ['pointerup', 'pointercancel']) window.addEventListener(e, () => { if (glisse) { glisse.plan.classList.remove('tenu'); if (glisse.pion) bouger(glisse.pion, 0, 0, true); } glisse = null; });
  // On the keyboard, the browser would scroll the frame: the canvas moves instead.
  racine.addEventListener('focusin', (ev) => { const plan = ev.target.closest('.plan[data-toile]'); if (!plan) return; plan.scrollTo(0, 0); if (ev.target.matches(':focus-visible')) montrerPion(ev.target.closest('.noeud') || ev.target); });
  racine.addEventListener('scroll', (ev) => { if (ev.target.matches?.('.plan[data-toile]')) ev.target.scrollTo(0, 0); }, true);
}
