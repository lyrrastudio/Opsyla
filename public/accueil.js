// Accueil : la demande est branchée à ce qu'elle produit, et chaque application est montrée telle qu'elle est.
import { esc, dessiner, MODELES } from './rendu.js';
import { EXEMPLE, donneesExemple } from './exemple.js';
import { T, LANGUE, $, api, dire, racine, dialogue, MODES } from './commun.js';
import { entete } from './pages.js';
import { dictee } from './voix.js';
import { ic } from './icones.js';
import { demander, creations } from './travaux.js';
import { SECTEURS, DOMAINES } from './catalogue-apps.js';

const EXEMPLES = [[T`Véhicules de service`, T`Réserver un véhicule de service, avec l’accord du responsable du parc`], [T`Idées des salariés`, T`Recueillir les idées des salariés, puis les faire trier par la direction`], [T`Visiteurs attendus`, T`Suivre les visiteurs attendus et prévenir l’accueil`]];
const PRODUITS = [['personne', T`Écrans`, T`Formulaires, listes et décisions à prendre`], ['donnees', T`Données`, T`Tables et documents, gardés dans n8n`], ['regle', T`Processus`, T`Étapes, validations et agents, exécutés par n8n`]];
let modeleVoulu = '', cherche = '', montre = 'toutes';
export const sansAccent = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const VUES = { toutes: [T`Toutes`, (a) => !a.archivee], publiees: [T`Publiées`, (a) => a.publiee && !a.archivee], brouillons: [T`Brouillons`, (a) => !a.publiee && !a.archivee], archivees: [T`Archivées`, (a) => a.archivee] };
const menu = (a) => `<details class="plus-app"><summary aria-label="${T`Actions pour « ${esc(a.nom)} »`}" title="${T`Actions`}">${ic('points')}</summary><div>${a.archivee && a.droit === 'gerer' ? `<button type="button" data-ranger="remettre">${ic('annuler')}${T`Remettre en service`}</button>` : ''}<button type="button" data-ranger="dupliquer">${ic('copier')}${T`Dupliquer`}</button>${a.droit === 'gerer' ? `<a href="#/equipe/${esc(a.id)}">${ic('equipe')}${T`Partager`}</a>` : ''}${a.archivee || a.droit !== 'gerer' ? '' : `<button type="button" data-ranger="archiver">${ic('archive')}${T`Archiver`}</button>`}${a.droit === 'gerer' && (a.archivee || !a.publiee) ? `<button type="button" class="danger" data-ranger="supprimer">${ic('corbeille')}${T`Supprimer`}</button>` : ''}</div></details>`;

function tuile(a) {
  const app = { ...a.apercu, processus: [] }, e = { role: app.roles[0], ecran: app.ecrans[0].id, donnees: donneesExemple(app) };
  return `<li class="tuile${a.archivee ? ' archivee' : ''}" data-app="${esc(a.id)}" style="--teinte:${esc(a.couleur)}"><div class="vue ${app.format === 'mobile' ? 'mobile' : 'web'}" inert aria-hidden="true"><div class="mini"><div>${dessiner(app, e)}</div></div></div>
    <div class="nom-app"><h3><a href="#${esc(a.id)}">${esc(a.nom)}</a></h3>${menu(a)}</div>${a.description ? `<p>${esc(a.description)}</p>` : ''}
    <div class="pied"><span class="mode-${a.publiee && !a.archivee ? a.mode : 'brouillon'}">${a.archivee ? T`Archivée` : a.publiee ? MODES[a.mode] : T`Brouillon`}</span>${a.branches ? `<a href="#/versions/${esc(a.id)}">${a.branches === 1 ? T`1 autre branche` : T`${a.branches} autres branches`}</a>` : ''}${a.publiee && !a.archivee ? `<a href="/app/${esc(a.id)}" target="_blank" rel="noopener">${T`Ouvrir`}</a>` : ''}${a.publiee && a.droit !== 'consulter' ? `<a href="#/suivi/${esc(a.id)}">${T`Suivi`}</a>` : ''}${a.droit === 'gerer' ? `<a href="#/utilisateurs/${esc(a.id)}">${T`Utilisateurs`}</a>` : ''}</div></li>`;
}

// Vos applications : une recherche dès qu'il y en a plusieurs, et les archivées à part.
export const rayon = (g) => `<section class="rayon"><div class="tete-rayon"><h2>${T`Vos applications`}</h2>${g.apps.length > 1 || g.apps.some((a) => a.archivee) ? `<label class="cherche-app">${ic('loupe')}<input type="search" id="cherche-app" aria-label="${T`Rechercher une application`}" placeholder="${T`Rechercher une application`}" value="${esc(cherche)}"></label><div class="filtres-app" role="group" aria-label="${T`Applications montrées`}"></div>` : ''}</div>${g.apps.length ? `<ul class="tuiles">${g.apps.map(tuile).join('')}</ul><p class="aucune" role="status"></p>` : `<p>${T`Aucune pour le moment. Décrivez la première ci-dessus, ou prenez un exemple.`}</p>`}</section>`;
function filtrer(g) {
  const mots = sansAccent(cherche).split(/\s+/).filter(Boolean), va = (a) => { const t = sansAccent(`${a.nom} ${a.description}`); return mots.every((m) => t.includes(m)); };
  if (!g.apps.some(VUES[montre][1])) montre = 'toutes';
  let n = 0; for (const a of g.apps) { const li = $(`.rayon [data-app="${a.id}"]`), oui = !!VUES[montre][1](a) && va(a); li.hidden = !oui; n += oui; }
  const z = $('.filtres-app'); if (z) z.innerHTML = Object.entries(VUES).map(([k, [nom, f]]) => { const c = g.apps.filter(f).length; return k === 'toutes' || c ? `<button type="button" data-montre="${k}" aria-pressed="${k === montre}">${nom} <span>${c}</span></button>` : ''; }).join('');
  $('.rayon .aucune').textContent = n ? '' : cherche ? T`Aucune application ne correspond à « ${cherche} ».` : T`Aucune application en service. Les vôtres sont dans « Archivées ».`;
}
async function ranger(g, a, geste) {
  const suite = async (chemin, corps, dit) => { const r = await api(`apps/${a.id}/${chemin}`, corps); Object.assign(g, await api('etat')); poserRayon(g); dire(dit(r)); return r; };
  if (geste === 'dupliquer') { const r = await suite('dupliquer', {}, (x) => T`« ${x.nom} » est créée, en brouillon. Ses données et ses utilisateurs ne sont pas copiés.`); $(`[data-app="${r.id}"] h3 a`)?.focus(); return; }
  if (geste === 'remettre') { await suite('remettre', {}, () => T`« ${a.nom} » est de nouveau en service.`); return; }
  const sup = geste === 'supprimer', d = dialogue(sup ? `<h2>${T`Supprimer « ${esc(a.nom)} » ?`}</h2><p>${T`L’application, ses branches, ses utilisateurs et ses documents quittent le studio. Ses processus sont archivés dans n8n. Ses tables restent dans n8n.`}</p><p>${T`Le studio ne permet pas de revenir en arrière. Une copie reste sur l’ordinateur du studio, dans le dossier « donnees/corbeille ».`}</p><form><label class="r"><span>${T`Pour confirmer, écrivez le nom de l’application`}</span><input name="nom" autocomplete="off" required></label><p class="faute" role="alert"></p><div class="fin"><button type="button" class="b" data-fin>${T`Garder l’application`}</button><button class="b fort" data-ok disabled>${T`Supprimer l’application`}</button></div></form>`
    : `<h2>${T`Archiver « ${esc(a.nom)} » ?`}</h2><p>${a.publiee ? T`Elle se ferme pour ses utilisateurs et ses processus s’arrêtent dans n8n. Rien n’est effacé : vous la remettrez en service quand vous voudrez.` : T`Elle quitte votre liste. Vous la retrouverez dans « Archivées ».`}</p><form><p class="faute" role="alert"></p><div class="fin"><button type="button" class="b" data-fin>${T`Annuler`}</button><button class="b fort" data-ok>${T`Archiver`}</button></div></form>`);
  const form = $('form', d), ok = $('[data-ok]', d); if (sup) form.elements.nom.oninput = (ev) => { ok.disabled = ev.target.value.trim() !== a.nom; };
  form.onsubmit = async (ev) => { ev.preventDefault(); ok.disabled = true; $('.faute', d).textContent = ''; try { await suite(geste, sup ? { nom: form.elements.nom.value } : {}, () => (sup ? T`« ${a.nom} » est supprimée.` : T`« ${a.nom} » est archivée.`)); d.close(); } catch (e) { $('.faute', d).textContent = e.message; ok.disabled = false; } };
}
document.addEventListener('pointerdown', (ev) => { for (const m of document.querySelectorAll('.plus-app[open]')) if (!m.contains(ev.target)) m.open = false; });
document.addEventListener('keydown', (ev) => { const m = ev.key === 'Escape' && $('.plus-app[open]'); if (m) { m.open = false; $('summary', m).focus(); } });
function poserRayon(g) {
  const z = $('.rayon'); if (!z) return; z.outerHTML = rayon(g); const r = $('.rayon'); if (!g.apps.length) return; filtrer(g);
  r.addEventListener('input', (ev) => { if (ev.target.id === 'cherche-app') { cherche = ev.target.value.trim(); filtrer(g); } });
  r.addEventListener('click', async (ev) => {
    const m = ev.target.closest('[data-montre]')?.dataset.montre; if (m) { montre = m; filtrer(g); $(`[data-montre=${m}]`).focus(); return; }
    const b = ev.target.closest('[data-ranger]'); if (!b) return; b.closest('details').open = false; const a = g.apps.find((x) => x.id === b.closest('[data-app]').dataset.app);
    try { await ranger(g, a, b.dataset.ranger); } catch (e) { dire(e.message, true); }
  });
}
export function pageAccueil(g, { galerie }) {
  document.title = 'Opsyla';
  racine.innerHTML = `<main class="maison${g.apps.length ? ' connue' : ''}">${entete('')}<section class="etabli">
    <h1>${T`Décrivez l’application, Opsyla la construit`}</h1>
    <div class="montage"><form id="creer"><label for="demande">${T`Votre demande`}</label>
      <textarea id="demande" placeholder="${T`Quelle application voulez-vous ? Dites qui s’en sert, ce qu’on y saisit et qui décide.`}"></textarea>
      <p class="idees">${T`Exemples :`} ${EXEMPLES.map(([n], i) => `<button type="button" data-idee="${i}">${n}</button>`).join(' ')}</p>
      <div class="bas"><button class="b fort">${T`Créer l’application`}</button><button type="button" class="b" id="modele"></button>${dictee() ? `<button type="button" class="b" data-dicter="demande" aria-pressed="false" title="${T`Le son est traité par votre navigateur.`}">${T`Dicter`}</button>` : ''}<button type="button" class="b nu" id="vide">${T`Partir d’une page vide`}</button><span class="etat-ia" role="status"></span></div>
      <a class="ailleurs" href="#/catalogue">${ic('grille')}<span><b>${T`Choisir une application prête à l’emploi`}</b> ${T`Ventes, marketing, RH, immobilier, santé, construction et ${SECTEURS.length + DOMAINES.length - 6} autres rayons`}</span></a>
      <a class="ailleurs" href="#/importer">${ic('importer')}<span><b>${T`Importer un processus existant`}</b> Nintex for SharePoint, Nintex K2, Power Automate, BPMN, SharePoint Designer, InfoPath</span></a></form>
      <svg class="cordons" viewBox="0 0 100 300" preserveAspectRatio="none" aria-hidden="true">${[50, 150, 250].map((y) => `<path d="M0 150C55 150 45 ${y} 100 ${y}"/>`).join('')}</svg>
      <ul class="produits">${PRODUITS.map(([k, n, t]) => `<li class="${k}"><b>${n}</b><span>${t}</span></li>`).join('')}</ul></div></section>
    <section class="rayon"></section></main>`; poserRayon(g);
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
