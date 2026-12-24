// Accueil : la demande est branchée à ce qu'elle produit, et chaque application est montrée telle qu'elle est.
import { esc, dessiner, MODELES } from './rendu.js';
import { EXEMPLE, donneesExemple } from './exemple.js';
import { T, LANGUE, $, api, dire, racine, MODES } from './commun.js';
import { entete } from './pages.js';
import { dictee } from './voix.js';
import { ic } from './icones.js';
import { demander, creations } from './travaux.js';
import { SECTEURS, DOMAINES } from './catalogue-apps.js';

const EXEMPLES = [[T`Véhicules de service`, T`Réserver un véhicule de service, avec l’accord du responsable du parc`], [T`Idées des salariés`, T`Recueillir les idées des salariés, puis les faire trier par la direction`], [T`Visiteurs attendus`, T`Suivre les visiteurs attendus et prévenir l’accueil`]];
const PRODUITS = [['personne', T`Écrans`, T`Formulaires, listes et décisions à prendre`], ['donnees', T`Données`, T`Tables et documents, gardés dans n8n`], ['regle', T`Processus`, T`Étapes, validations et agents, exécutés par n8n`]];
let modeleVoulu = '';

function tuile(a) {
  const app = { ...a.apercu, processus: [] }, e = { role: app.roles[0], ecran: app.ecrans[0].id, donnees: donneesExemple(app) };
  return `<li class="tuile" style="--teinte:${esc(a.couleur)}"><div class="vue ${app.format === 'mobile' ? 'mobile' : 'web'}" inert aria-hidden="true"><div class="mini"><div>${dessiner(app, e)}</div></div></div>
    <h3><a href="#${esc(a.id)}">${esc(a.nom)}</a></h3>${a.description ? `<p>${esc(a.description)}</p>` : ''}
    <div class="pied"><span class="mode-${a.publiee ? a.mode : 'brouillon'}">${a.publiee ? MODES[a.mode] : T`Brouillon`}</span>${a.branches ? `<a href="#/versions/${esc(a.id)}">${a.branches === 1 ? T`1 autre branche` : T`${a.branches} autres branches`}</a>` : ''}${a.publiee ? `<a href="/app/${esc(a.id)}" target="_blank" rel="noopener">${T`Ouvrir`}</a>` : ''}${a.publiee ? `<a href="#/suivi/${esc(a.id)}">${T`Suivi`}</a>` : ''}<a href="#/utilisateurs/${esc(a.id)}">${T`Utilisateurs`}</a></div></li>`;
}

export const rayon = (g) => `<section class="rayon"><h2>${T`Vos applications`}</h2>${g.apps.length ? `<ul class="tuiles">${g.apps.map(tuile).join('')}</ul>` : `<p>${T`Aucune pour le moment. Décrivez la première ci-dessus, ou prenez un exemple.`}</p>`}</section>`;
export function pageAccueil(g, { galerie }) {
  document.title = 'Opsyla';
  racine.innerHTML = `<main class="maison">${entete('')}<section class="etabli">
    <h1>${T`Décrivez l’application, Opsyla la construit`}</h1>
    <div class="montage"><form id="creer"><label for="demande">${T`Votre demande`}</label>
      <textarea id="demande" placeholder="${T`Quelle application voulez-vous ? Dites qui s’en sert, ce qu’on y saisit et qui décide.`}"></textarea>
      <p class="idees">${T`Exemples :`} ${EXEMPLES.map(([n], i) => `<button type="button" data-idee="${i}">${n}</button>`).join(' ')}</p>
      <div class="bas"><button class="b fort">${T`Créer l’application`}</button><button type="button" class="b" id="modele"></button>${dictee() ? `<button type="button" class="b" data-dicter="demande" aria-pressed="false" title="${T`Le son est traité par votre navigateur.`}">${T`Dicter`}</button>` : ''}<button type="button" class="b nu" id="vide">${T`Partir d’une page vide`}</button><span class="etat-ia" role="status"></span></div>
      <a class="ailleurs" href="#/catalogue">${ic('grille')}<span><b>${T`Choisir une application prête à l’emploi`}</b> ${T`Ventes, marketing, RH, immobilier, santé, construction et ${SECTEURS.length + DOMAINES.length - 6} autres rayons`}</span></a>
      <a class="ailleurs" href="#/importer">${ic('importer')}<span><b>${T`Importer un processus existant`}</b> Nintex for SharePoint, Nintex K2, Power Automate, BPMN, SharePoint Designer, InfoPath</span></a></form>
      <svg class="cordons" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">${[50, 150, 250].map((y) => `<path d="M0 150C55 150 45 ${y} 100 ${y}"/>`).join('')}</svg>
      <ul class="produits">${PRODUITS.map(([k, n, t]) => `<li class="${k}"><b>${n}</b><span>${t}</span></li>`).join('')}</ul></div></section>
    ${rayon(g)}</main>`;
  const debut = sessionStorage.getItem('demande'); if (debut) { sessionStorage.removeItem('demande'); const z = $('#demande'); z.value = debut; z.focus(); z.setSelectionRange(debut.length, debut.length); }
  $('.montage').classList.toggle('actif', !!creations().length);
  const nommer = () => { $('#modele').textContent = T`Modèle visuel : ${modeleVoulu ? T(MODELES[modeleVoulu][0]) : T`au choix de l’IA`}`; }; nommer();
  $('#modele').onclick = () => galerie(EXEMPLE, modeleVoulu, (m) => { modeleVoulu = m; nommer(); }, true);
  $('.idees').onclick = (ev) => { const i = ev.target.dataset.idee; if (i) { $('#demande').value = EXEMPLES[i][1]; $('#demande').focus(); } };
  $('#creer').onsubmit = async (ev) => {
    ev.preventDefault(); const demande = $('#demande').value.trim(); if (!demande) { $('#demande').focus(); return; }
    const b = $('#creer .fort'), z = $('.etat-ia'); b.disabled = true;
    try { await demander({ demande, modele: modeleVoulu }); if (b.isConnected) { $('#demande').value = ''; z.textContent = T`C’est parti. Vous pouvez continuer à naviguer, une notification vous préviendra.`; } } catch (e) { dire(e.message, true); } finally { b.disabled = false; }
  };
  $('#vide').onclick = async () => { try { const r = await api('apps', { app: { langue: LANGUE, nom: T`Nouvelle application`, modele: modeleVoulu || 'cockpit', tables: [{ id: 'demandes', nom: T`Demandes`, champs: [{ id: 'objet', nom: T`Objet`, type: 'texte', requis: true }] }] } }); location.hash = r.app.id; } catch (e) { dire(e.message, true); } };
}
