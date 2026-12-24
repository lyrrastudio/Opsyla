// Demandes faites à l'IA : elles avancent dans le serveur, et ce coin d'écran les suit sur toutes les pages du studio.
import { esc } from './rendu.js';
import { T, api, dire } from './commun.js';
import { ic } from './icones.js';
import { montrerProposition } from './proposition.js';

const zone = document.getElementById('travaux'), ACTIFS = ['en_cours', 'pret'];
let liste = [], minuterie, hote = {}, occupe = false, titre = '';
const actif = (t) => ACTIFS.includes(t.etat);
export const travailDe = (app) => liste.find((t) => actif(t) && t.genre === 'modifier' && t.app === app);
export const creations = () => liste.filter((t) => actif(t) && t.genre === 'creer');

const duree = (t) => { const s = t.recu ? t.secondes + Math.round((Date.now() - t.recu) / 1000) : t.secondes; return s < 60 ? T`${s} s` : T`${Math.floor(s / 60)} min ${s % 60} s`; };
function carte(t) {
  const nom = esc(t.nom), ouverte = hote.ouverte?.() === t.app;
  // Une modification prête est une proposition : rien ne change tant que la personne ne l'a pas acceptée.
  if (t.etat === 'pret') return `<li class="travail pret" data-t="${t.id}"><span class="pastille">${ic('etincelle')}</span><div><strong>${T`L’IA a une proposition pour « ${nom} »`}</strong><p>${esc(t.resume)}</p><div class="suites-t"><button type="button" class="b fort" data-w="voir">${T`Voir les changements`}</button><button type="button" class="b nu" data-w="refuser">${T`Refuser`}</button></div></div></li>`;
  if (actif(t)) return `<li class="travail actif" data-t="${t.id}"><span class="rond" aria-hidden="true"></span><div><strong>${t.genre === 'creer' ? T`L’IA crée votre application` : T`L’IA modifie « ${nom} »`}</strong><p>${esc(t.demande)}</p><small>${duree(t)}</small></div></li>`;
  const fermer = `<button type="button" class="ferme" data-w="fermer" title="${T`Fermer`}" aria-label="${T`Fermer`}">${ic('fermer')}</button>`;
  if (t.etat === 'erreur') return `<li class="travail rate" data-t="${t.id}"><span class="pastille">${ic('attention')}</span><div><strong>${t.genre === 'creer' ? T`L’application n’a pas été créée` : T`« ${nom} » n’a pas été modifiée`}</strong><p>${esc(t.erreur)}</p><div class="suites-t"><button type="button" class="b" data-w="relancer">${T`Réessayer`}</button></div></div>${fermer}</li>`;
  return `<li class="travail pret" data-t="${t.id}"><span class="pastille">${ic('taches')}</span><div><strong>${t.genre === 'creer' ? T`« ${nom} » est prête` : T`« ${nom} » a été modifiée`}</strong><p>${esc(t.resume)}</p>${t.garde ? `<p>${T`Vos propres changements, faits entre-temps, ont été gardés.`}</p>` : ''}
    ${ouverte ? (t.genre === 'modifier' ? `<small>${T`Le bouton Annuler revient en arrière.`}</small>` : '') : `<div class="suites-t"><a class="b" href="#${esc(t.app)}" data-w="ouvrir">${T`Ouvrir`}</a>${t.genre === 'modifier' ? `<button type="button" class="b nu" data-w="annuler">${T`Annuler la modification`}</button>` : ''}</div>`}</div>${fermer}</li>`;
}
let dessine = '';
export function montrerTravaux() {
  // Le temps qui passe ne redessine que lui-même : le clavier garde sa place et rien n'est relu à voix haute.
  const h = liste.map(carte).join(''), stable = h.replace(/<small>[^<]*<\/small><\/div><\/li>/g, ''); if (stable === dessine) { for (const t of liste.filter(actif)) { const s = zone.querySelector(`[data-t="${t.id}"] small`); if (s) s.textContent = duree(t); } return; }
  dessine = stable; const la = document.activeElement?.closest?.('[data-t]')?.dataset.t; zone.innerHTML = h ? `<ul>${h}</ul>` : ''; if (la) zone.querySelector(`[data-t="${la}"] :is(a, button)`)?.focus();
}
function signaler() { if (document.hidden && !titre) { titre = document.title; document.title = T`L’IA a terminé`; } }
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (titre) { document.title = titre; titre = ''; } if (liste.some(actif)) relever(); });

async function relever() {
  clearTimeout(minuterie); if (occupe) return; occupe = true;
  try {
    const avant = new Map(liste.map((t) => [t.id, t.etat])), r = await api('ia/travaux'); liste = r.travaux.map((t) => ({ ...t, recu: actif(t) ? Date.now() : 0 }));
    for (const t of liste) {
      if (t.etat === 'pret' && avant.get(t.id) === 'en_cours') signaler();
      if (!actif(t) && avant.has(t.id) && ACTIFS.includes(avant.get(t.id))) { signaler(); hote.fini?.(t); if (t.etat === 'fini' && t.genre === 'modifier' && hote.ouverte?.() === t.app) setTimeout(() => fermer(t.id), 14000); }
    }
  } catch (e) { if (e.code === 401) liste = []; } finally { occupe = false; }
  montrerTravaux(); hote.change?.(); if (liste.some(actif)) minuterie = setTimeout(relever, liste.some((t) => t.etat === 'en_cours') ? 1500 : 15000);
}
const fermer = (id) => { if (!liste.some((t) => t.id === id)) return; liste = liste.filter((t) => t.id !== id); montrerTravaux(); api(`ia/travaux/${id}/fermer`, {}).catch(() => {}); };
async function refuser(t) { await api(`ia/travaux/${t.id}/refuser`, {}); liste = liste.filter((x) => x !== t); montrerTravaux(); hote.change?.(); dire(T`Proposition refusée. « ${t.nom} » n’a pas changé.`); }
export async function demander(corps) { const t = await api('ia/travaux', corps); liste.push({ ...t, recu: Date.now() }); montrerTravaux(); hote.change?.(); clearTimeout(minuterie); minuterie = setTimeout(relever, 1500); }
export function suivre(h) { hote = h; relever(); }

zone.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-w]'), id = b?.closest('[data-t]').dataset.t, t = liste.find((x) => x.id === id); if (!t) return;
  if (b.dataset.w === 'fermer' || b.dataset.w === 'ouvrir') { fermer(id); return; }
  if (b.dataset.w === 'voir') {
    b.disabled = true;
    try {
      const x = await montrerProposition(t); if (x === 'refuser') await refuser(t);
      if (x === 'appliquer') { let y = null; for (let i = 0; i < 30 && !y; i++) { y = await hote.appliquer(t); if (!y) await new Promise((s) => setTimeout(s, 300)); } if (!y) throw new Error(T`Enregistrez d’abord vos changements en cours, puis acceptez la proposition.`); Object.assign(t, y.travail, { recu: 0 }); montrerTravaux(); hote.change?.(); hote.fini?.(t); if (hote.ouverte?.() === t.app) setTimeout(() => fermer(t.id), 14000); }
    } catch (e) { dire(e.message, true); relever(); }
    b.disabled = false; return;
  }
  if (b.dataset.w === 'refuser') { try { await refuser(t); } catch (e) { dire(e.message, true); } return; }
  b.disabled = true;
  try {
    if (b.dataset.w === 'relancer') { Object.assign(t, await api(`ia/travaux/${id}/relancer`, {}), { recu: Date.now() }); montrerTravaux(); hote.change?.(); clearTimeout(minuterie); minuterie = setTimeout(relever, 1500); }
    else { await api(`ia/travaux/${id}/annuler`, {}); liste = liste.filter((x) => x !== t); montrerTravaux(); hote.fini?.(t); dire(T`« ${t.nom} » est revenue à son état d’avant.`); }
  } catch (e) { b.disabled = false; dire(e.message, true); }
});
