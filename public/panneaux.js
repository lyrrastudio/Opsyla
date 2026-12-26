// The editor's side panels: each one folds into a rail, and the choice is kept in this browser.
// On a phone the editor becomes a viewer: one view at a time, to read, try and publish an application.
import { T, $, racine } from './commun.js';
import { ic } from './icones.js';

const ETROIT = matchMedia('(max-width: 47.99rem)'), MOYEN = matchMedia('(min-width: 48rem) and (max-width: 63.99rem)');
export const petit = () => ETROIT.matches;
const garde = (() => { try { return JSON.parse(localStorage.getItem('panneaux')) || {}; } catch { return {}; } })();
const larges = { gauche: garde.gauche !== false, droite: garde.droite !== false }, moyens = { gauche: false, droite: true }; // on a medium screen, one at a time
const etat = () => (petit() ? { gauche: true, droite: true } : MOYEN.matches ? moyens : larges);

const NOMS = { gauche: [T`Replier les écrans et les données`, T`Afficher les écrans et les données`], droite: [T`Replier les réglages`, T`Afficher les réglages`] };
export const bords = (lecture) => `<button type="button" class="bord g" data-bord="gauche">${ic('chevron')}</button><button type="button" class="bord d" data-bord="droite">${ic('chevron')}</button>
  <div class="rail g">${[['gauche', 'ecran', T`Écrans et données`], ...(lecture ? [] : [['assistant', 'etincelle', T`Demander une modification`]]), ['app', 'reglages', T`Réglages de l’application`]].map(([k, i, t]) => `<button type="button" class="rond-b" data-rail="${k}" title="${t}" aria-label="${t}">${ic(i)}</button>`).join('')}</div>
  <div class="rail d"><button type="button" class="rond-b" data-rail="droite" title="${T`Réglages`}" aria-label="${T`Réglages`}">${ic('reglages')}</button></div>`;

export function poserPanneaux() {
  const s = $('.s'); if (!s) return; const e = etat();
  for (const k of ['gauche', 'droite']) { s.classList.toggle(`sans-${k}`, !e[k]); const b = $(`.bord[data-bord=${k}]`, s), nom = NOMS[k][e[k] ? 0 : 1]; b.title = nom; b.setAttribute('aria-label', nom); b.setAttribute('aria-expanded', e[k]); }
}
export function basculer(cote, ouvrir = !etat()[cote]) {
  const e = etat(); e[cote] = ouvrir; if (e === moyens && ouvrir) e[cote === 'gauche' ? 'droite' : 'gauche'] = false;
  if (e === larges) try { localStorage.setItem('panneaux', JSON.stringify(larges)); } catch { /* the choice lasts until the page is closed */ }
  poserPanneaux();
}
// The request to the AI: a drawer at the bottom of the left panel, opened when it is needed.
export function ouvrirAssistant(ouvert, viser = true) {
  const z = $('.assistant'); if (!z) return; if (ouvert && !etat().gauche) basculer('gauche', true);
  z.classList.toggle('ouvert', ouvert); $('.assistant-b', z).setAttribute('aria-expanded', ouvert); if (ouvert && viser) $('textarea', z).focus();
}
export function installerPanneaux({ page, change }) {
  racine.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-bord], [data-rail], .assistant-b'); if (!b) return;
    if (b.matches('.assistant-b')) { ouvrirAssistant(!b.closest('.assistant').classList.contains('ouvert')); return; }
    if (b.dataset.bord) { basculer(b.dataset.bord); return; }
    const k = b.dataset.rail; if (k === 'app') page(); else if (k === 'assistant') ouvrirAssistant(true); else { basculer(k, true); $(`.bord[data-bord=${k}]`).focus(); }
  });
  for (const m of [ETROIT, MOYEN]) m.addEventListener('change', () => { poserPanneaux(); change(); });
}

// A small drawing for each block of the palette.
const barre = (x, y, l, h, c = 't', r = 2) => `<rect class="${c}" x="${x}" y="${y}" width="${l}" height="${h}" rx="${r}"/>`;
const DESSINS = {
  titre: barre(8, 12, 40, 8, 'f') + barre(8, 25, 26, 4),
  texte: [9, 16, 23, 30].map((y, i) => barre(8, y, i === 3 ? 28 : 48, 3.5)).join(''),
  formulaire: barre(8, 6, 48, 8, 'c') + barre(8, 17, 48, 8, 'c') + barre(8, 28.5, 20, 7, 'f', 3.5),
  liste: [7, 17, 27].map((y) => barre(8, y, 6, 6, 'f') + barre(18, y + 1.5, 38, 3.5)).join(''),
  chiffre: `<text class="n" x="32" y="25" text-anchor="middle">128</text>${barre(20, 30, 24, 3)}`,
  graphique: barre(10, 22, 8, 12) + barre(22, 14, 8, 20, 'f') + barre(34, 18, 8, 16) + barre(46, 7, 8, 27, 'f'),
  taches: [8, 22].map((y, i) => `<path class="k" d="M9 ${y + 5}l3 3 6-6"/>${barre(24, y + 2.5, i ? 24 : 32, 3.5)}`).join(''),
  bouton: barre(12, 13, 40, 14, 'f', 7) + barre(23, 18.5, 18, 3, 'b'),
};
const cadre = (d) => `<svg viewBox="0 0 64 40" aria-hidden="true">${d}</svg>`;
export const vignetteBloc = (type) => cadre(DESSINS[type] || '');
export const vignetteLigne = (n) => { const l = (48 - (n - 1) * 4) / n; return cadre(Array.from({ length: n }, (_, i) => barre(8 + i * (l + 4), 8, l, 24, 'v', 3)).join('')); };
