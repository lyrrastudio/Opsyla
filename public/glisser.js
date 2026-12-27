// Moving with a mouse or a finger: blocks in the preview, blocks and screens in the list on the left.
// A block or a row of the palette is dragged into the preview: a copy follows the pointer and the landing place lights up.
// In the preview, drop above, below or beside another element to make columns.
// On the keyboard, Alt and the arrows do the same from the list.
import { $, racine, T } from './commun.js';
import { ic } from './icones.js';

let H = {}, survol = null, geste = null, trait = null, fantome = null;
const zone = (s) => [...racine.querySelectorAll(s)], boite = (el) => el.getBoundingClientRect();
const echapper = (s) => CSS.escape(s);

// The target closest to the pointer, and the side to drop on. Two elements on the same row are split by width.
function viser(els, x, y) {
  const l = els.map((el) => ({ el, b: boite(el) })).filter(({ b }) => b.width && b.height); if (!l.length) return null;
  const loin = ({ b }) => Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)), c = l.reduce((a, k) => (loin(k) < loin(a) ? k : a));
  const enLigne = l.some((k) => k !== c && Math.min(k.b.bottom, c.b.bottom) - Math.max(k.b.top, c.b.top) > Math.min(k.b.height, c.b.height) / 2 && (k.b.left >= c.b.right - 2 || k.b.right <= c.b.left + 2));
  return { ...c, enLigne, avant: enLigne ? x < c.b.left + c.b.width / 2 : y < c.b.top + c.b.height / 2 };
}
// In the preview: at the left or right edge of an element, go beside it; above or below, take a whole row.
function viserApercu(els, x, y) {
  const v = viser(els, x, y); if (!v) return null; const { el, b } = v;
  if (el.closest('.a-tete')) return { ...v, cote: v.avant ? 'avant' : 'apres' };
  if (el.classList.contains('t-vide')) return { ...v, cote: 'dedans' };
  const dehors = y < b.top || y > b.bottom, fx = (x - b.left) / b.width, fy = (y - b.top) / b.height, bord = v.enLigne ? .5 : .24;
  const cote = $('.cadre').offsetWidth >= 480 && !dehors && !(v.enLigne && (fy < .14 || fy > .86)) && (fx < bord || fx > 1 - bord) ? (fx < .5 ? 'gauche' : 'droite') : (fy < .5 ? 'haut' : 'bas');
  // Those the template already shows on the same row, without the person having asked for it.
  const avec = el.closest('.a-rangee') ? [] : els.filter((k) => k !== el && !k.closest('.a-rangee') && Math.abs(boite(k).top - b.top) < 3);
  const rangee = el.closest('.a-rangee'); return { el, avec, cote, avant: ['haut', 'gauche'].includes(cote), enLigne: ['gauche', 'droite'].includes(cote), b: rangee && ['haut', 'bas'].includes(cote) ? boite(rangee) : b };
}
// A new block lands inside the preview only. A row of slots goes above or below, never beside. An empty screen takes it whole.
function viserNeuf(els, x, y) {
  const c = $('.cadre'), m = c && $('main', c), b = m && boite(m); if (!b?.width || x < b.left || x > b.right || y < b.top || y > b.bottom) return null;
  if (!els.length) return { el: m, b, cote: 'dedans', vide: true };
  const v = viserApercu(els, x, y); if (!v || !geste.neuf.n || ['avant', 'apres', 'haut', 'bas'].includes(v.cote)) return v;
  const avant = y < v.b.top + v.b.height / 2, r = v.el.closest('.a-rangee'); return { ...v, avant, enLigne: false, cote: avant ? 'haut' : 'bas', b: r ? boite(r) : v.b };
}
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// What follows the pointer: the palette card itself, or the name of what is being moved.
function lever(ev) {
  const s = geste.source, b = boite(s), carte = !!geste.neuf; fantome = document.createElement('div'); fantome.className = `fantome${carte ? ' carte' : ''}`; fantome.setAttribute('aria-hidden', 'true');
  if (carte) { const p = document.createElement('div'); p.className = 'palette'; const k = s.cloneNode(true); k.tabIndex = -1; p.append(k); fantome.append(p); fantome.style.width = `${b.width}px`; }
  else { fantome.innerHTML = ic('poignee'); const n = document.createElement('span'); n.textContent = geste.nom; fantome.append(n); }
  geste.prise = carte ? [geste.x - b.left, geste.y - b.top] : [-14, -10]; geste.depart = b; document.body.append(fantome); for (const e of geste.leve) e.classList.add('leve'); suivre(ev);
}
const lieu = (x, y) => `translate(${x}px, ${y}px)`;
function suivre(ev) { if (fantome) fantome.style.transform = lieu(ev.clientX - geste.prise[0], ev.clientY - geste.prise[1]); }
// Dropped: the copy fades. Released elsewhere: a new block goes back to its place in the palette.
function lacher(g, pose) {
  for (const e of document.querySelectorAll('.leve')) e.classList.remove('leve'); const e = fantome; fantome = null; if (!e) return; if (calme()) { e.remove(); return; }
  const a = e.animate(pose || !g.neuf ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: e.style.transform }, { transform: lieu(g.depart.left, g.depart.top) }], { duration: pose || !g.neuf ? 120 : 260, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'forwards' }); a.onfinish = a.oncancel = () => e.remove();
}
function arriver() {
  const el = $('.cadre [data-choisi]'); if (!el) return; el.scrollIntoView({ block: 'nearest' });
  if (!calme()) el.animate([{ opacity: .2, scale: .94 }, { opacity: 1, scale: 1.012, offset: .7 }, { opacity: 1, scale: 1 }], { duration: 380, easing: 'cubic-bezier(.2, .8, .2, 1)' });
}
function tracer(v) {
  if (!trait) { trait = document.createElement('i'); trait.className = 'trait-depot'; document.body.append(trait); }
  trait.hidden = !v; $('.cadre')?.classList.toggle('accueille', !!v && !!geste?.apercu); if (!v) return; const { b, enLigne, avant } = v; trait.classList.toggle('dedans', v.cote === 'dedans'); trait.classList.toggle('large', !!geste?.apercu);
  // In the preview, the landing place is a band as thick as a finger, kept inside the visible part of the screen.
  if (geste?.apercu && v.cote !== 'dedans') {
    const m = boite($('.cadre main')), E = 26, borne = (n, a, z) => Math.min(Math.max(n, a), Math.max(a, z)), haut = Math.max(b.top, m.top), bas = Math.min(b.bottom, m.bottom);
    Object.assign(trait.style, enLigne ? { left: `${borne((avant ? b.left : b.right) - E / 2, m.left, m.right - E)}px`, top: `${haut}px`, width: `${E}px`, height: `${Math.max(bas - haut, E)}px` } : { left: `${b.left}px`, top: `${borne((avant ? b.top : b.bottom) - E / 2, m.top, m.bottom - E)}px`, width: `${b.width}px`, height: `${E}px` }); return;
  }
  if (v.cote === 'dedans') { Object.assign(trait.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` }); return; }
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
  // Capture phase: afterwards the preview keeps the click to itself.
  racine.addEventListener('pointerdown', (ev) => {
    if (ev.button) return;
    const p = ev.target.closest('.poignee-b'), b = ev.target.closest('.arbre [data-choix-bloc]'), e = ev.target.closest('.arbre [data-ecran]');
    if (p) { ev.preventDefault(); geste = { quoi: 'bloc', id: survol, cible: () => zone('.cadre [data-bloc]'), cle: 'bloc', apercu: true, bouge: false }; }
    else if (b) geste = { quoi: 'bloc', id: b.dataset.choixBloc, cible: () => zone('.arbre [data-choix-bloc]'), cle: 'choixBloc', bouge: false };
    else if (e) geste = { quoi: 'ecran', id: e.dataset.ecran, cible: () => zone('.arbre [data-ecran]'), cle: 'ecran', bouge: false };
    else if (H.modifie() && ev.target.closest('.cadre main [data-bloc]')) {
      const c = ev.target.closest('form [data-el*="."]'), k = ev.target.closest('[data-bloc]');
      geste = c ? { quoi: 'champ', id: c.dataset.el, cible: () => zone(`.cadre [data-bloc="${echapper(k.dataset.bloc)}"] form [data-el*="."]`), cle: 'el', apercu: true, bouge: false } : { quoi: 'bloc', id: k.dataset.bloc, cible: () => zone('.cadre [data-bloc]'), cle: 'bloc', apercu: true, bouge: false };
    }
    const j = !p && !b && !e && !geste && H.modifiable() && ev.target.closest('.droite .palette [data-geste]');
    if (j) geste = { quoi: 'neuf', neuf: j.dataset.geste === 'plus-ligne' ? { n: Number(j.dataset.n) } : { type: j.dataset.type }, cible: () => zone('.cadre main [data-bloc]'), cle: 'bloc', apercu: true, bouge: false };
    if (geste) {
      const dans = geste.quoi === 'bloc' ? zone(`.cadre [data-bloc="${echapper(geste.id)}"], .arbre [data-choix-bloc="${echapper(geste.id)}"]`) : [j || e || ev.target.closest('[data-el]')].filter(Boolean), nomme = b || e || (geste.quoi === 'bloc' ? $(`.arbre [data-choix-bloc="${echapper(geste.id)}"]`) : $('label', dans[0]) || dans[0]);
      Object.assign(geste, { leve: dans, source: j || p || b || e || dans[0], nom: (nomme?.innerText || '').trim().split('\n')[0].slice(0, 60) });
    }
    if (geste) Object.assign(geste, { x: ev.clientX, y: ev.clientY, doigt: ev.pointerType === 'touch' && !p });
  }, true);
  window.addEventListener('pointermove', (ev) => {
    if (!geste) return; if (!geste.bouge && Math.hypot(ev.clientX - geste.x, ev.clientY - geste.y) < 6) return;
    if (geste.doigt) { geste = null; return; } // with a finger, the list scrolls; the handle in the preview is what moves things
    if (!geste.bouge) { geste.bouge = true; document.body.classList.add('glisse'); lever(ev); } suivre(ev); getSelection()?.removeAllRanges();
    const v = (geste.neuf ? viserNeuf : geste.apercu ? viserApercu : viser)(geste.cible(), ev.clientX, ev.clientY); geste.vers = v && { id: v.vide ? null : v.el.dataset[geste.cle], cote: v.cote || (v.avant ? 'avant' : 'apres'), avec: (v.avec || []).map((k) => k.dataset[geste.cle]) }; tracer(geste.vers && geste.vers.id !== geste.id ? v : null);
    const m = $('.cadre main'), c = m && boite(m); if (geste.apercu && c && (!geste.neuf || (ev.clientX > c.left && ev.clientX < c.right && ev.clientY > c.top && ev.clientY < c.bottom))) { if (ev.clientY > c.bottom - 36) m.scrollTop += 14; else if (ev.clientY < c.top + 36) m.scrollTop -= 14; }
  });
  const finir = (garder) => {
    if (!geste) return; const g = geste; geste = null; document.body.classList.remove('glisse'); tracer(null); if (!g.bouge) return; const pose = garder && g.vers && g.vers.id !== g.id; lacher(g, pose);
    // The click that follows a move must not open anything.
    const muet = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; window.addEventListener('click', muet, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', muet, true), 60);
    if (pose) { H.poser(g.quoi, g.neuf || g.id, g.vers.id, g.vers.cote, g.vers.avec); if (g.apercu) arriver(); placerPoignee(); }
  };
  window.addEventListener('pointerup', () => finir(true)); window.addEventListener('pointercancel', () => finir(false));
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && geste) { finir(false); return; }
    const cote = ev.altKey && ['ArrowLeft', 'ArrowRight'].includes(ev.key) && ev.target.closest?.('.arbre [data-choix-bloc]'); if (cote) { ev.preventDefault(); H.cote(cote.dataset.choixBloc, ev.key === 'ArrowRight'); $(`[data-choix-bloc="${echapper(cote.dataset.choixBloc)}"]`)?.focus(); return; }
    const b = ev.altKey && ['ArrowUp', 'ArrowDown'].includes(ev.key) && ev.target.closest?.('.arbre :is([data-choix-bloc], [data-ecran])'); if (!b) return; ev.preventDefault();
    const quoi = b.dataset.choixBloc ? 'bloc' : 'ecran', cle = quoi === 'bloc' ? 'choixBloc' : 'ecran', id = b.dataset[cle], l = zone(quoi === 'bloc' ? '.arbre [data-choix-bloc]' : '.arbre [data-ecran]'), n = l[l.indexOf(b) + (ev.key === 'ArrowUp' ? -1 : 1)];
    if (n) { H.poser(quoi, id, n.dataset[cle], ev.key === 'ArrowUp' ? 'avant' : 'apres'); $(quoi === 'bloc' ? `[data-choix-bloc="${echapper(id)}"]` : `.arbre [data-ecran="${echapper(id)}"]`)?.focus(); }
  });
}
export function ranger(liste, id, vers, avant) { const x = liste.find((k) => k.id === id); if (!x || id === vers) return; liste.splice(liste.indexOf(x), 1); liste.splice(liste.findIndex((k) => k.id === vers) + (avant ? 0 : 1), 0, x); }
