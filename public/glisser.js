// Déplacer à la souris ou au doigt : les blocs dans l'aperçu, les blocs et les écrans dans la liste de gauche.
// Au clavier, Alt et les flèches font la même chose depuis la liste.
import { $, racine, T } from './commun.js';
import { ic } from './icones.js';

let H = {}, survol = null, geste = null, trait = null;
const zone = (s) => [...racine.querySelectorAll(s)], boite = (el) => el.getBoundingClientRect();
const echapper = (s) => CSS.escape(s);

// La cible la plus proche du pointeur, et le côté où déposer. Deux éléments sur une même rangée se séparent en largeur.
function viser(els, x, y) {
  const l = els.map((el) => ({ el, b: boite(el) })).filter(({ b }) => b.width && b.height); if (!l.length) return null;
  const loin = ({ b }) => Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)), c = l.reduce((a, k) => (loin(k) < loin(a) ? k : a));
  const enLigne = l.some((k) => k !== c && Math.min(k.b.bottom, c.b.bottom) - Math.max(k.b.top, c.b.top) > Math.min(k.b.height, c.b.height) / 2 && (k.b.left >= c.b.right - 2 || k.b.right <= c.b.left + 2));
  return { ...c, enLigne, avant: enLigne ? x < c.b.left + c.b.width / 2 : y < c.b.top + c.b.height / 2 };
}
function tracer(v) {
  if (!trait) { trait = document.createElement('i'); trait.className = 'trait-depot'; document.body.append(trait); }
  trait.hidden = !v; if (!v) return; const { b, enLigne, avant } = v;
  Object.assign(trait.style, enLigne ? { left: `${(avant ? b.left - 6 : b.right + 3)}px`, top: `${b.top}px`, width: '3px', height: `${b.height}px` } : { left: `${b.left}px`, top: `${avant ? b.top - 4 : b.bottom + 1}px`, width: `${b.width}px`, height: '3px' });
}
function placerPoignee() {
  const p = $('.poignee-b'), s = $('.scene'), el = survol && $(`.cadre [data-bloc="${echapper(survol)}"]`); if (!p || !s) return;
  p.hidden = !el || !H.actif(); if (p.hidden) return; const a = boite(s), b = boite(el), c = boite($('.cadre'));
  p.style.left = `${Math.max(b.left - a.left - 38, 4)}px`; p.style.top = `${Math.min(Math.max(b.top, c.top + 4), c.bottom - 40) - a.top}px`;
}
export const poignee = () => `<button type="button" class="poignee-b" tabindex="-1" hidden title="${T`Glisser pour déplacer ce bloc`}" aria-label="${T`Glisser pour déplacer ce bloc`}">${ic('poignee')}</button>`;

export function installerGlisser(h) {
  H = h;
  racine.addEventListener('pointerover', (ev) => { if (geste) return; const b = ev.target.closest?.('.cadre [data-bloc]'); if (b && b.dataset.bloc !== survol) { survol = b.dataset.bloc; placerPoignee(); } else if (b) placerPoignee(); else if (!ev.target.closest?.('.scene') && survol) { survol = null; placerPoignee(); } });
  racine.addEventListener('scroll', () => { if (survol) placerPoignee(); }, true);
  racine.addEventListener('pointerdown', (ev) => {
    if (ev.button) return;
    const p = ev.target.closest('.poignee-b'), b = ev.target.closest('.arbre [data-choix-bloc]'), e = ev.target.closest('.arbre [data-ecran]');
    if (p) { ev.preventDefault(); geste = { quoi: 'bloc', id: survol, cible: () => zone('.cadre [data-bloc]'), cle: 'bloc', bouge: false }; }
    else if (b) geste = { quoi: 'bloc', id: b.dataset.choixBloc, cible: () => zone('.arbre [data-choix-bloc]'), cle: 'choixBloc', bouge: false };
    else if (e) geste = { quoi: 'ecran', id: e.dataset.ecran, cible: () => zone('.arbre [data-ecran]'), cle: 'ecran', bouge: false };
    if (geste) Object.assign(geste, { x: ev.clientX, y: ev.clientY, doigt: ev.pointerType === 'touch' && !p });
  });
  window.addEventListener('pointermove', (ev) => {
    if (!geste) return; if (!geste.bouge && Math.hypot(ev.clientX - geste.x, ev.clientY - geste.y) < 6) return;
    if (geste.doigt) { geste = null; return; } // au doigt, la liste défile ; la poignée de l'aperçu sert à déplacer
    geste.bouge = true; document.body.classList.add('glisse'); getSelection()?.removeAllRanges();
    const v = viser(geste.cible(), ev.clientX, ev.clientY); geste.vers = v && { id: v.el.dataset[geste.cle], avant: v.avant }; tracer(geste.vers && geste.vers.id !== geste.id ? v : null);
    const m = $('.cadre main'), c = m && boite(m); if (geste.cle === 'bloc' && c) { if (ev.clientY > c.bottom - 36) m.scrollTop += 14; else if (ev.clientY < c.top + 36) m.scrollTop -= 14; }
  });
  const finir = (garder) => {
    if (!geste) return; const g = geste; geste = null; document.body.classList.remove('glisse'); tracer(null); if (!g.bouge) return;
    // Le clic qui suit un déplacement ne doit rien ouvrir.
    const muet = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; window.addEventListener('click', muet, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', muet, true), 60);
    if (garder && g.vers && g.vers.id !== g.id) { H.poser(g.quoi, g.id, g.vers.id, g.vers.avant); placerPoignee(); }
  };
  window.addEventListener('pointerup', () => finir(true)); window.addEventListener('pointercancel', () => finir(false));
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && geste) { finir(false); return; }
    const b = ev.altKey && ['ArrowUp', 'ArrowDown'].includes(ev.key) && ev.target.closest?.('.arbre :is([data-choix-bloc], [data-ecran])'); if (!b) return; ev.preventDefault();
    const quoi = b.dataset.choixBloc ? 'bloc' : 'ecran', cle = quoi === 'bloc' ? 'choixBloc' : 'ecran', id = b.dataset[cle], l = zone(quoi === 'bloc' ? '.arbre [data-choix-bloc]' : '.arbre [data-ecran]'), n = l[l.indexOf(b) + (ev.key === 'ArrowUp' ? -1 : 1)];
    if (n) { H.poser(quoi, id, n.dataset[cle], ev.key === 'ArrowUp'); $(quoi === 'bloc' ? `[data-choix-bloc="${echapper(id)}"]` : `.arbre [data-ecran="${echapper(id)}"]`)?.focus(); }
  });
}
export function ranger(liste, id, vers, avant) { const x = liste.find((k) => k.id === id); if (!x || id === vers) return; liste.splice(liste.indexOf(x), 1); liste.splice(liste.findIndex((k) => k.id === vers) + (avant ? 0 : 1), 0, x); }
