// Creating an application: the same form on the home page and inside a group. In a group, it says what the application will find there.
import { esc, MODELES } from './rendu.js';
import { EXEMPLE } from './exemple.js';
import { T, LANGUE, $, api, dire } from './commun.js';
import { dictee } from './voix.js';
import { ic } from './icones.js';
import { demander } from './travaux.js';
import { SECTEURS, DOMAINES } from './catalogue-apps.js';

const EXEMPLES = [[T`Véhicules de service`, T`Réserver un véhicule de service, avec l’accord du responsable du parc`], [T`Idées des salariés`, T`Recueillir les idées des salariés, puis les faire trier par la direction`], [T`Visiteurs attendus`, T`Suivre les visiteurs attendus et prévenir l’accueil`]];
let modeleVoulu = 'opsyla'; // the official template, until someone chooses another

/* ---------- the group the next application will join ---------- */
// It follows the person to the catalog and to the import, is always shown there, and is forgotten as soon as they go elsewhere.
const CLE = 'creer-dans';
export const groupeVoulu = () => { try { return JSON.parse(sessionStorage.getItem(CLE)); } catch { return null; } };
const vouloir = (g) => sessionStorage.setItem(CLE, JSON.stringify(g));
export const oublierGroupe = () => sessionStorage.removeItem(CLE);
const corps = (g) => (g ? { groupe: g.id, profils: !!g.profils } : {});
// Creates the application, in the chosen group if there is one, and says what happened to the people of the group.
export async function creerApp(app, g = groupeVoulu()) {
  const r = await api('apps', { app, ...corps(g) }); oublierGroupe();
  return { id: r.app.id, dit: !g ? T`« ${r.app.nom} » est créée. Vérifiez-la, puis publiez.` : r.recus ? (r.recus === 1 ? T`« ${r.app.nom} » est créée dans le groupe. 1 personne y a déjà son profil.` : T`« ${r.app.nom} » est créée dans le groupe. ${r.recus} personnes y ont déjà leur profil.`) : T`« ${r.app.nom} » est créée dans le groupe « ${g.nom} ».` };
}
const caseProfils = (oui) => `<label class="coche"><input type="checkbox" data-profils${oui ? ' checked' : ''}><span>${T`Donner aux personnes du groupe les profils du même nom`}</span></label>`;
export const rappelGroupe = () => { const g = groupeVoulu(); return g ? `<div class="dans-groupe">${ic('groupes')}<span>${T`Dans le groupe « ${esc(g.nom)} »`}</span><button type="button" class="b petit" data-hors-groupe>${T`Créer hors du groupe`}</button></div>` : ''; };
export const reglageGroupe = () => { const g = groupeVoulu(); return g?.gens ? `<div class="profils-g">${caseProfils(g.profils)}</div>` : ''; };
document.addEventListener('change', (ev) => { const g = 'profils' in (ev.target.dataset || {}) && groupeVoulu(); if (g) vouloir({ ...g, profils: ev.target.checked }); });
document.addEventListener('click', (ev) => { if (!ev.target.closest?.('[data-hors-groupe]')) return; oublierGroupe(); for (const x of document.querySelectorAll('.dans-groupe, .profils-g')) x.remove(); });

/* ---------- the form ---------- */
const connus = (g) => `<div class="connus"><p>${T`L’IA tient compte de ce que le groupe a déjà :`}</p><ul>
  <li>${ic('table')}<span>${g.sources.length ? esc(g.sources.map((s) => s.nom).join(', ')) : T`Aucune source partagée`}</span></li>
  <li>${ic('mallette')}<span>${esc([...new Map(g.apps.flatMap((a) => a.roles).map((r) => [r.toLowerCase(), r])).values()].join(', ')) || T`Aucun profil`}</span></li>
  <li>${ic('utilisateurs')}<span>${!g.utilisateurs ? T`Aucun utilisateur` : g.utilisateurs === 1 ? T`1 utilisateur` : T`${g.utilisateurs} utilisateurs`}</span></li></ul>${g.utilisateurs ? caseProfils(true) : ''}</div>`;
export const formulaireCreation = (g) => `<form id="creer"><label for="demande">${g ? T`Créer une application dans ce groupe` : T`Votre demande`}</label>
      <div class="invite">${ic('etincelle')}<textarea id="demande" rows="3" placeholder="${T`Quelle application voulez-vous ? Dites qui s’en sert, ce qu’on y saisit et qui décide.`}"></textarea><button class="b fort" title="${T`Créer l’application`}" aria-label="${T`Créer l’application`}">${ic('versdroite')}</button></div>
      <div class="suite">${g ? connus(g) : `<div class="idees"><span>${T`Exemples :`}</span>${EXEMPLES.map(([n], i) => `<button type="button" data-idee="${i}">${n}</button>`).join('')}</div>`}
      <div class="bas"><button type="button" class="b" id="modele">${ic('apparence')}<span></span></button>${dictee() ? `<button type="button" class="b" data-dicter="demande" aria-pressed="false" title="${T`Le son est traité par votre navigateur.`}">${T`Dicter`}</button>` : ''}<button type="button" class="b" id="vide">${ic('ecran')}${T`Partir d’une page vide`}</button><span class="etat-ia" role="status"></span></div></div>
      <a class="ailleurs" href="#/catalogue">${ic('grille')}<span><b>${T`Choisir une application prête à l’emploi`}</b> ${T`Ventes, marketing, RH, immobilier, santé, construction et ${SECTEURS.length + DOMAINES.length - 6} autres rayons`}</span>${ic('versdroite')}</a>
      <a class="ailleurs" href="#/importer">${ic('importer')}<span><b>${T`Importer un processus existant`}</b> Nintex for SharePoint, Nintex K2, Power Automate, BPMN, SharePoint Designer, InfoPath</span>${ic('versdroite')}</a></form>`;

export function brancherCreation(zone, { galerie, groupe = null }) {
  const form = $('#creer', zone), texte = $('#demande', zone), ici = () => groupe && { id: groupe.id, nom: groupe.nom, gens: groupe.utilisateurs || 0, profils: !!$('[data-profils]', form)?.checked };
  const nommer = () => { $('#modele span', zone).textContent = T`Modèle visuel : ${modeleVoulu ? T(MODELES[modeleVoulu][0]) : T`au choix de l’IA`}`; }; nommer();
  const debut = sessionStorage.getItem('demande'); if (debut) { sessionStorage.removeItem('demande'); texte.value = debut; texte.focus(); texte.setSelectionRange(debut.length, debut.length); }
  $('.invite', form).onclick = (ev) => { if (!ev.target.closest('button')) texte.focus(); }; // the whole field is clickable, not only its text
  $('#modele', zone).onclick = () => galerie(EXEMPLE, modeleVoulu, (m) => { modeleVoulu = m; nommer(); }, true);
  const idees = $('.idees', form); if (idees) idees.onclick = (ev) => { const i = ev.target.dataset.idee; if (i) { texte.value = EXEMPLES[i][1]; texte.focus(); } };
  for (const a of form.querySelectorAll('.ailleurs')) a.onclick = () => { if (groupe) vouloir(ici()); else oublierGroupe(); };
  form.onsubmit = async (ev) => {
    ev.preventDefault(); const demande = texte.value.trim(); if (!demande) { texte.focus(); return; }
    const b = $('.fort', form); b.disabled = true;
    try { await demander({ demande, modele: modeleVoulu, ...corps(ici()) }); if (b.isConnected) { texte.value = ''; $('.etat-ia', form).textContent = T`C’est parti. Vous pouvez continuer à naviguer, une notification vous préviendra.`; } } catch (e) { dire(e.message, true); } finally { b.disabled = false; }
  };
  $('#vide', zone).onclick = async (ev) => { const b = ev.currentTarget; b.disabled = true; try { const r = await creerApp({ langue: LANGUE, nom: T`Nouvelle application`, modele: modeleVoulu || 'opsyla', tables: [{ id: 'demandes', nom: T`Demandes`, champs: [{ id: 'objet', nom: T`Objet`, type: 'texte', requis: true }] }] }, ici()); location.hash = r.id; if (groupe) dire(r.dit); } catch (e) { dire(e.message, true); b.disabled = false; } };
}
