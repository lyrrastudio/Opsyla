// Editor: screens on the left, live preview and diagram at the center, settings on the right.
import { esc, dessiner, dessinerConnexion, brancher, montrerOnglet, lireFichier, MODELES } from './rendu.js';
import { donneesExemple } from './exemple.js';
import { simulateur, donneesVides } from './simulateur.js';
import { T, LANGUE, $, api, dire, racine, dialogue, changerLangue, menuLangue, session, MODES, nombre, euros, tokens, prix, NOMS_IA, modeleDe } from './commun.js';
import { LANGUES } from './langue.js';
import { pageSauvegardes } from './sauvegardes.js';
import { entete, pageIA, pageOutils, rapportGain, telechargerGain, occuper, quitter } from './pages.js';
import { panneauVersions } from './versions.js';
import { panneauSuivi } from './suivi.js';
import { poser as poserPlace, placesDe, enColonnes, avancer, rejoindre, isoler, ligneDe, ajouterColonne, ajouterLigne, elargir, ranger as rangerRangs, PAR_LIGNE } from './rangees.js';
import { champsDe } from './regles.js';
import { installerGlisser, poignee, ranger as rangerListe } from './glisser.js';
import { panneauUtilisateurs } from './utilisateurs.js';
import { panneauEquipe } from './equipe.js';
import { pageAccueil, poserRayon } from './accueil.js';
import { pageImporter } from './importer.js';
import { oublierGroupe } from './creation.js';
import { pageCatalogue } from './catalogue.js';
import { pageEntree } from './entree.js';
import { revoirGroupe, pageGroupes, pageGroupe } from './groupes.js';
import { dictee, dicter } from './voix.js';
import { installer, dessinerRegles, voyants, eclair, designer, reglesDe, bougerCarte, rangerCartes } from './regles-editeur.js';
import { ic } from './icones.js';
import { disposer, hauteur, hautSortie, LARGE as L, ENTREE } from './disposition.js';
import { installerPlan, outils, poserPlan, cadrerPlan, montrerPion, echelle, oublierVues, aGlisse } from './toile.js';
import { petit, bords, poserPanneaux, ouvrirAssistant, installerPanneaux, vignetteBloc, vignetteLigne } from './panneaux.js';
import { installerDonnees, dessinerDonnees, relireDonnees } from './grille.js';
import { pastille } from './sources.js';
import { demander, suivre, travailDe, creations } from './travaux.js';
import { montrerDemandes } from './demandes.js';
import { depublier } from './depublier.js';
import { PLACES, choixImage, brancherImages } from './images.js';

/* ---------- vocabulary ---------- */
const CHAMPS = { texte: T`Texte court`, long: T`Texte long`, nombre: T`Nombre`, date: T`Date`, choix: T`Liste de choix`, fiche: T`Choix dans une table`, ouinon: T`Oui ou non`, fichier: T`Document (PDF ou image)`, calcul: T`Calcul`, lignes: T`Lignes multiples`, signature: T`Signature` };
const BLOCS = { titre: T`Titre`, texte: T`Texte`, formulaire: T`Formulaire`, liste: T`Liste de dossiers`, chiffre: T`Chiffre`, graphique: T`Graphique`, taches: T`Décisions à prendre`, bouton: T`Bouton`, vide: T`Emplacement libre` };
const NOEUDS = {
  depart: [T`Départ`, 'depart'], tache: [T`Tâche humaine`, 'personne'], condition: [T`Condition`, 'regle'], attente: [T`Attente`, 'regle'], statut: [T`Statut`, 'donnees'], modifier: [T`Modifier un champ`, 'donnees'],
  journal: [T`Note de suivi`, 'donnees'], email: [T`E-mail`, 'dehors'], http: [T`Service web`, 'dehors'], ia: [T`Agent IA`, 'agent'],
};
const SORTIES = { tache: [['approuvee', T`Accepté`], ['refusee', T`Refusé`]], condition: [['oui', T`Oui`], ['non', T`Non`]], ia: [['suite', T`Proposition faite`], ['echec', T`Pas de réponse`]] };
const sortiesDe = (n) => SORTIES[n.type] || [['suite', '']];
const OPERATEURS = { egal: T`est égal à`, different: T`est différent de`, superieur: T`est supérieur à`, inferieur: T`est inférieur à`, contient: T`contient`, vide: T`est vide`, rempli: T`est rempli` };
const UNITES = { minutes: T`minutes`, hours: T`heures`, days: T`jours` };

/* ---------- state ---------- */
let g = { n8n: false, apps: [] };
let f = null; // open application: { app, version, problemes, publieLe, aJour }
let arriver = null;
let sel = {}, vue = 'deux', vuePetite = 'ecran', passe = [], futur = [], derniereCle = '', derniereFois = 0, essai, allumes, sim, occupe = '';
const app = () => f.app;
const ecran = () => app().ecrans.find((x) => x.id === sel.ecran) || app().ecrans[0];
const proc = () => app().processus.find((x) => x.id === sel.processus) || app().processus[0];
const table = (id) => app().tables.find((t) => t.id === id);
const copie = (x) => JSON.parse(JSON.stringify(x));
// The person's permission on the open application. The server always checks; here, only what is allowed is offered.
const fige = () => lecture() || petit(); // nothing moves in the diagram: it is only read
const lecture = () => f?.droit === 'consulter', gere = () => f?.droit === 'gerer', publiable = () => gere() || (!lecture() && (f.branches.find((b) => b.id === app().id)?.mode || 'test') === 'test');
const libre = (base, pris) => { const b = base.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 26).replace(/^(?![a-z])/, 'x_'); let s = b, n = 2; while (pris.includes(s)) s = `${b}_${n++}`; return s; };

// The preview: the width shown, and sample data to see the application as it will live.
let mode = 'modifier', largeur = '', exemples = localStorage.getItem('exemples') !== 'non';
const LARGEURS = { ordinateur: [T`Ordinateur`, 'ecran'], tablette: [T`Tablette`, 'tablette'], telephone: [T`Téléphone`, 'telephone'] }, largeurDe = () => petit() ? 'telephone' : largeur || (app().format === 'mobile' ? 'telephone' : 'ordinateur');
function remettreEssai() { const role = app().roles.includes(essai?.role) ? essai.role : app().roles[0]; essai = { role, ecran: ecran().id, donnees: exemples ? donneesExemple(app()) : donneesVides(), tables: JSON.stringify(app().tables), message: '' }; allumes = {}; sim = simulateur(essai.donnees, allumer); if (exemples) sim.exemples(app()); allumes = {}; }
function allumer(p, cle) { if (cle === null) allumes = {}; else (allumes[p] ||= new Set()).add(cle); }

// Every change goes through here: it can be undone and it is saved. "cle" groups the keystrokes of a same field.
function changer(fn, { cle = '', reglages = true } = {}) {
  if (lecture()) { rafraichir(true); dire(T`Vous pouvez consulter cette application, pas la modifier.`, true); return; }
  const avant = copie(app());
  if (!cle || cle !== derniereCle || Date.now() - derniereFois > 1500) { passe.push(avant); if (passe.length > 80) passe.shift(); }
  derniereCle = cle; derniereFois = Date.now(); futur = [];
  fn(app()); rafraichir(reglages); enregistrer();
}
function voyager(de, vers) { if (!de.length) return; vers.push(copie(app())); f.app = de.pop(); derniereCle = ''; if (!proc()?.noeuds.some((n) => n.id === sel.noeud)) sel.noeud = null; if (sel.quoi === 'bloc' && !ecran().blocs.some((b) => b.id === sel.bloc)) sel.quoi = 'ecran'; remettreEssai(); rafraichir(true); enregistrer(); }

let enCours = null, encore = false, delai;
function enregistrer() { f.sale = true; f.aJour = false; clearTimeout(delai); delai = setTimeout(pousser, 500); etatHaut(); }
async function pousser() {
  clearTimeout(delai); if (enCours) { encore = true; return enCours; }
  const fiche = f;
  enCours = (async () => {
    do {
      encore = false; fiche.sale = false;
      const r = await api(`apps/${fiche.app.id}`, { app: fiche.app, version: fiche.version }, 'PUT');
      fiche.version = r.version; fiche.problemes = r.problemes; fiche.aJour = r.aJour; fiche.echec = false; let neuve = false;
      // The fields of a shared source are those of the application that shares it.
      for (const t of r.app.tables) { const ici = t.partage && fiche.app.tables.find((x) => x.id === t.id && x.partage === t.partage); if (ici && JSON.stringify(ici) !== JSON.stringify(t)) { Object.assign(ici, t); neuve = true; } } if (neuve && f === fiche) apercu();
    } while (encore || fiche.sale);
  })();
  try { await enCours; } catch (e) { fiche.sale = true; fiche.echec = true; dire(e.message, true); } finally { enCours = null; if (f === fiche) { etatHaut(); arbre(); schema(); dessinerDonnees(); } }
}
window.addEventListener('beforeunload', (e) => { if (f?.sale || enCours) e.preventDefault(); });

/* ---------- home and n8n ---------- */
async function connecter() { try { if (f) { await pousser(); sessionStorage.setItem('reprendre', app().id); } location.href = (await api('n8n/connecter', {})).adresse; } catch (e) { dire(e.message, true); } }
/* ---------- editor ---------- */
async function ouvrir(id) {
  const e = await api('etat'); let r = await api(`apps/${id}`);
  while (r.version < (appliquees[id] || 0)) r = await api(`apps/${id}`); // the AI has just changed it while it was being opened
  g = e; f = r; passe = []; futur = []; sel = { ecran: r.app.ecrans[0].id, processus: r.app.processus[0]?.id, quoi: 'ecran' }; mode = lecture() ? 'essayer' : 'modifier'; remettreEssai();
  oublierVues(); vuePetite = 'ecran'; racine.innerHTML = `<div class="s${lecture() ? ' lecture' : ''}"><header class="haut"></header>${bords(lecture())}
    <aside class="gauche"><div class="arbre"></div><div class="arbre bas-arbre"></div><form class="assistant"><div class="assistant-t"><button type="button" class="assistant-b" aria-expanded="false" aria-controls="modif">${ic('etincelle')}${T`Demander une modification`}${ic('chevron')}</button><button type="button" class="histo" title="${T`Historique des demandes`}" aria-label="${T`Historique des demandes`}">${ic('versions')}</button></div><textarea id="modif" aria-label="${T`Demander une modification`}" placeholder="${T`Par exemple : si le montant dépasse 10 000 euros, affiche une justification obligatoire`}"></textarea><div class="bas"><button class="b doux">${T`Modifier avec l’IA`}</button>${dictee() ? `<button type="button" class="b" data-dicter="modif" aria-pressed="false" title="${T`Le son est traité par votre navigateur.`}">${T`Dicter`}</button>` : ''}</div><p role="status"></p></form><p class="note-petit">${T`Sur un téléphone, vous consultez, essayez et publiez. Pour construire l’application, ouvrez-la sur un ordinateur.`}</p></aside>
    <main class="centre"><div class="scene"><div class="cadre"></div>${poignee()}<div class="barre-scene"></div></div><nav class="ecrans-b" aria-label="${T`Écrans de l’application`}"></nav><section class="atelier" aria-label="${T`Schéma du processus`}"></section><section class="tableur" aria-label="${T`Données`}"></section><section class="fiche-app" aria-label="${T`Réglages de l’application`}"></section></main>
    <aside class="droite" aria-label="${T`Réglages`}"></aside></div>`;
  arriver = null; arriver = brancher($('.cadre'), () => ({ app: app(), e: essai }), apercu, {
    edition: true, observer: voyants, trace: eclair,
    envoyer: async (b, d) => { sim.envoyer(app(), b, d, essai.role); if (b.processus && app().processus.some((p) => p.id === b.processus)) sel.processus = b.processus; schema(); },
    decider: async (t, d, c) => { sim.decider(t, d, c, essai.role); schema(); },
  });
  // "Edit": the preview does not react, a click selects the element and opens its settings. "Try": it behaves like the application.
  const retenir = (ev) => { if (!modifie() || !ev.target.closest('main [data-bloc]')) return false; if (ev.type !== 'pointerdown') ev.preventDefault(); ev.stopPropagation(); return true; };
  for (const k of ['pointerdown', 'mousedown']) $('.cadre').addEventListener(k, (ev) => { designer(ev) || retenir(ev); }, true);
  $('.cadre').addEventListener('keydown', (ev) => { if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(ev.key) && ev.target.matches('select, input, textarea, button')) retenir(ev); }, true);
  $('.cadre').addEventListener('click', (ev) => {
    const im = !lecture() && ev.target.closest('[data-changer]')?.dataset.changer;
    if (sel.quoi === 'connexion') { ev.preventDefault(); ev.stopPropagation(); if (im || ev.target.closest('header')) $('.droite [data-image-fichier]')?.focus(); return; }
    if (designer(ev)) return; retenir(ev); const b = ev.target.closest('[data-bloc]'), n = ev.target.closest('nav [data-vers]'), champ = ev.target.closest('[data-el*="."]')?.dataset.el || null;
    // While a rule is being written, the preview only serves to try it.
    if (sel.quoi === 'regles') { if (n) choisir({ ecran: n.dataset.vers, regle: null }); return; }
    if (!modifie()) return;
    // The picture lies behind the words of the banner: a click anywhere around them selects it.
    if (im || (!b && ev.target.closest('.a-tete.grand'))) { ev.stopPropagation(); choisir({ quoi: 'image', image: 'accueil' }); return; }
    if (ev.target.closest('.a-couverture')) { choisir({ quoi: 'image', image: 'cartes', bloc: b.dataset.bloc, champ: null }); return; }
    if (n) choisir({ quoi: 'ecran', ecran: n.dataset.vers }, true); else if (b && !(sel.quoi === 'bloc' && sel.bloc === b.dataset.bloc && (sel.champ || null) === champ)) { sel = { ...sel, quoi: 'bloc', bloc: b.dataset.bloc, champ }; racine.querySelectorAll('.scene [data-bloc]').forEach((x) => x.toggleAttribute('data-choisi', x === b)); poserVue(); marquerChamp(); arbre(); reglages(); }
  }, true);
  $('.barre-scene').onclick = (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.mode) { mode = b.dataset.mode; if (mode === 'modifier') essai.dossier = null; apercu(); $(`[data-mode=${mode}]`)?.focus(); return; }
    if (b.dataset.largeur) { largeur = b.dataset.largeur; apercu(); } else { if ('exemples' in b.dataset) { exemples = !exemples; localStorage.setItem('exemples', exemples ? 'oui' : 'non'); } remettreEssai(); apercu(); schema(); }
    $(b.dataset.largeur ? `[data-largeur=${largeur}]` : 'exemples' in b.dataset ? '[data-exemples]' : '.rejouer')?.focus();
  };
  $('.assistant').onsubmit = demanderIA;
  // A request used again joins what is already being written, it does not replace it.
  $('.histo').onclick = () => montrerDemandes(app(), (texte) => { ouvrirAssistant(true, false); const z = $('#modif'); z.value = [z.value.trim(), texte].filter(Boolean).join('\n\n'); z.focus(); }).catch((e) => dire(e.message, true)); etatAssistant();
  new ResizeObserver(cadrer).observe($('.scene')); poserPanneaux();
  rafraichir(true); lireSources();
}
// On a phone, one view at a time: the outline, the screen or the process.
const vueDe = () => (petit() ? vuePetite : vue);
function poserVue() { const k = vueDe(), s = $('.s'); if (!s) return; $('.centre').className = `centre ${k === 'plan' ? 'ecran' : k}`; s.classList.toggle('au-plan', k === 'plan' && !['table', 'app'].includes(sel.quoi)); s.classList.toggle('choix-regle', ['bloc', 'noeud', 'lien', 'image'].includes(sel.quoi)); bandeEcrans(); }
function rafraichir(tout) { if (sel.quoi === 'table' && !table(sel.table)) sel.quoi = 'ecran'; poserVue(); $('.s')?.classList.toggle('regles', sel.quoi === 'regles'); $('.s')?.classList.toggle('en-table', sel.quoi === 'table'); $('.s')?.classList.toggle('en-app', sel.quoi === 'app'); document.title = `${app().nom} - Opsyla`; etatHaut(); arbre(); apercu(); schema(); dessinerDonnees(); if (tout) reglages(); else vignettes(); }
function ouvrirPage(page) { choisir({ quoi: 'app', page: visible(page) ? page : 'general' }); $('.fiche-app').scrollTop = 0; $('.bas-arbre .choisi')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
// The address follows the open page: reloading does not leave the application.
function choisir(s) { sel = { ...sel, ...s }; const h = sel.quoi === 'app' ? `#/${sel.page}/${app().id}` : `#${app().id}`; if (location.hash !== h) history.replaceState(null, '', h); if (s.ecran) { essai.ecran = s.ecran; essai.dossier = null; } rafraichir(true); }

// The request goes to the server, which carries on alone. The result comes back through appliquerTravail, wherever the person is in the studio.
const appliquees = {};
async function demanderIA(ev) {
  ev.preventDefault(); const z = $('#modif'), demande = z.value.trim(), b = $('.assistant .doux'); if (!demande) { z.focus(); return; }
  b.disabled = true; const fiche = f;
  try { await pousser(); if (fiche.echec) return; await demander({ demande, app: fiche.app.id }); if (z.isConnected) z.value = ''; } catch (e) { dire(e.message, true); } finally { etatAssistant(); }
}
function etatAssistant() { const z = $('.assistant'); if (!z || !f) return; const t = travailDe(app().id); $('.doux', z).disabled = !!t; const p = $('p', z), x = !t ? '' : t.etat === 'pret' ? T`La proposition de l’IA attend votre réponse, en bas à droite.` : T`L’IA travaille. Vous pouvez continuer à modifier, ou changer de page.`; if (p.textContent !== x) p.textContent = x; }
async function appliquerTravail(t) {
  const chemin = `ia/travaux/${t.id}/appliquer`;
  if (f?.app.id === t.app) {
    // Not while typing, nor during a gesture, nor under an open dialog.
    if (tire || document.querySelector('dialog[open]') || Date.now() - derniereFois < 1800) return null;
    const fiche = f, z = $('.s'), la = document.activeElement?.id; await pousser(); if (fiche.echec || f !== fiche || fiche.sale) return null; z.inert = true;
    try {
      const r = await api(chemin, {}); appliquees[t.app] = r.version; if (f !== fiche) return r;
      passe.push(copie(app())); futur = []; derniereCle = ''; Object.assign(f, { app: r.app, version: r.version, problemes: r.problemes, aJour: r.aJour });
      if (!app().ecrans.some((x) => x.id === sel.ecran)) sel.ecran = app().ecrans[0].id;
      if (!(sel.quoi === 'regles' || (sel.quoi === 'bloc' && ecran().blocs.some((x) => x.id === sel.bloc)) || (sel.quoi === 'noeud' && proc()?.noeuds.some((x) => x.id === sel.noeud)) || (sel.quoi === 'table' && table(sel.table)) || ['ecran', 'app', 'image', 'connexion'].includes(sel.quoi))) sel = { ecran: sel.ecran, processus: proc()?.id, quoi: 'ecran' };
      remettreEssai(); rafraichir(true); return r;
    } finally { z.inert = false; if (la) document.getElementById(la)?.focus({ preventScroll: true }); }
  }
  const r = await api(chemin, {}); appliquees[t.app] = r.version; if (f?.app.id === t.app && f.version < r.version) await ouvrir(t.app); return r;
}
async function travailFini(t) {
  if (f || !t.app) return; const h = location.hash;
  if (/^#?$/.test(h)) { g = await api('etat'); poserRayon(g); } else if (t.groupe) await revoirGroupe(t.groupe);
}
function travailChange() { etatAssistant(); $('.montage')?.classList.toggle('actif', !!creations().length); }

function etatHaut() {
  const h = $('.haut'); if (!h || !f) return;
  const etat = occupe || (f.echec ? T`Non enregistré` : f.sale || enCours ? T`Enregistrement…` : f.aJour ? T`Publiée, à jour` : f.aRepublier ? T`À republier` : f.publieLe ? T`Modifiée depuis la publication` : f.depublieLe ? T`Dépubliée, brouillon enregistré` : T`Brouillon enregistré`) + (lecture() ? T`, consultation seule` : '');
  const ici = (k) => (sel.quoi === 'app' && sel.page === k ? ' aria-current="true"' : ''), rond = (attrs, i, t) => `<button class="rond-b" ${attrs} title="${t}" aria-label="${t}">${ic(i)}</button>`;
  h.innerHTML = `<div class="cote"><a class="rond-b" href="#" title="${T`Applications`}" aria-label="${T`Applications`}">${ic('grille')}</a><div class="nom"><h1>${esc(app().nom)}</h1><span class="note${f.echec ? ' rouge' : f.aJour ? ' vert' : ''}" role="status">${esc(etat)}</span></div>
    <label class="branche">${ic('branche')}<select data-branche aria-label="${T`Branche`}">${f.branches.map((b) => `<option value="${esc(b.id)}"${b.id === app().id ? ' selected' : ''}>${esc(b.nom)} (${MODES[b.mode].toLowerCase()})</option>`).join('')}</select></label>${rond(`data-choix-app="versions"${ici('versions')}`, 'versions', T`Versions`)}${f.publieLe && !lecture() ? rond(`data-choix-app="suivi"${ici('suivi')}`, 'liste', T`Suivi des dossiers`) : ''}</div>
    <div class="vues" role="group" aria-label="${T`Affichage`}">${(petit() ? [['plan', T`Contenu`, 'liste'], ['ecran', T`Écran`, 'telephone'], ['processus', T`Processus`, 'regles']] : [['ecran', T`Écran`], ['deux', T`Les deux`], ['processus', T`Processus`]]).map(([k, t, i]) => `<button data-vue="${k}" aria-pressed="${vueDe() === k && !['table', 'app'].includes(sel.quoi)}">${i ? ic(i) : ''}${t}</button>`).join('')}</div>
    <div class="cote droit">${rond(`data-a="annuler"${passe.length ? '' : ' disabled'}`, 'annuler', T`Annuler`)}${rond(`data-a="retablir"${futur.length ? '' : ' disabled'}`, 'retablir', T`Rétablir`)}${f.publieLe ? `<a class="b" href="/app/${esc(app().id)}" target="_blank" rel="noopener">${T`Ouvrir`}${ic('ouvrir')}</a>` : ''}${f.publieLe && !lecture() && publiable() ? rond(`data-a="depublier"${occupe ? ' disabled' : ''}`, 'couper', T`Dépublier cette branche`) : ''}${lecture() ? '' : `<button class="b fort" data-a="publier"${occupe || !publiable() ? ' disabled' : ''}${publiable() ? '' : ` title="${T`Publier hors du mode test est réservé aux personnes qui gèrent cette application.`}"`}>${T`Publier`}</button>`}</div>`;
}
racine.addEventListener('click', async (ev) => {
  const q = ev.target.closest('[data-moi]')?.dataset.moi; if (!q) return;
  if (q === 'sortir') { await api('deconnexion', {}).catch(() => {}); location.href = '/studio'; }
  if (q === 'detacher') {
    const m = $('.moi'); if (m) m.open = false;
    const d = dialogue(`<h2>${T`Rattacher un autre n8n`}</h2><p>${T`Le studio oublie ${esc(session.n8n)} et tout le monde est déconnecté. Rien n’est supprimé dans ce n8n.`}</p><p>${T`Les applications publiées s’arrêtent jusqu’à ce que vous les publiiez dans le nouveau n8n. Leurs dossiers restent dans l’ancien.`}</p><div class="fin"><button class="b" data-fin>${T`Garder ce n8n`}</button><button class="b fort" data-ok>${T`Détacher ce n8n`}</button></div>`);
    $('[data-ok]', d).onclick = async () => { try { await api('n8n/detacher', {}); location.href = '/studio'; } catch (e) { d.close(); dire(e.message, true); } };
  }
});
racine.addEventListener('change', (ev) => { if ('branche' in ev.target.dataset && ev.target.closest('.haut')) location.hash = sel.quoi === 'app' ? `#/${sel.page}/${ev.target.value}` : ev.target.value; });
racine.addEventListener('change', async (ev) => { if (!('langue' in ev.target.dataset)) return; const l = ev.target.value; if (f && (f.sale || enCours)) await pousser(); changerLangue(l); });
racine.addEventListener('click', (ev) => { const b = ev.target.closest('[data-dicter]'); if (b && !b.closest('.a')) dicter(document.getElementById(b.dataset.dicter), b, LANGUE, () => dire(T`La dictée n’est pas autorisée dans ce navigateur.`, true)); });
racine.addEventListener('click', (ev) => {
  const b = ev.target.closest('.haut button'); if (!b) return;
  if (b.dataset.vue) { const k = b.dataset.vue; if (petit()) vuePetite = k; else vue = k; if (['table', 'app'].includes(sel.quoi)) choisir({ quoi: 'ecran' }); poserVue(); etatHaut(); $(`[data-vue=${k}]`).focus(); cadrer(); }
  if (b.dataset.a === 'annuler') voyager(passe, futur);
  if (b.dataset.a === 'retablir') voyager(futur, passe);
  if (b.dataset.a === 'publier') publier();
  if (b.dataset.a === 'depublier') {
    const fiche = f; depublier({ id: app().id, nom: app().nom, branche: f.branches.find((x) => x.id === app().id)?.nom || '', mode: f.mode }, (r) => {
      Object.assign(fiche, { publieLe: r.publieLe, aJour: r.aJour, depublieLe: r.depublieLe }); if (f !== fiche) return;
      relireDonnees(); etatHaut(); if (sel.quoi === 'app' && ['versions', 'suivi'].includes(sel.page)) reglages();
    });
  }
});
// Each thumbnail is the application itself, drawn with the template and filled with samples.
const rayonsModeles = (modele, actuel, e) => `<div class="modeles grands ${modele.format}">${Object.entries(MODELES).map(([k, [nom, texte]]) => `<div class="modele"><div class="mini" inert aria-hidden="true"><div>${dessiner({ ...modele, modele: k, ...(k === 'opsyla' && modele.id === 'exemple' && { couleur: '#ff6a00' }) }, e)}</div></div><button data-modele="${k}" aria-pressed="${k === actuel}">${T(nom)}</button><p>${T(texte)}</p></div>`).join('')}</div>`;
function galerie(modele, actuel, choisir, libre) {
  const e = { role: modele.roles[0], ecran: modele.ecrans[0].id, donnees: donneesExemple(modele) };
  const d = dialogue(`<h2>${T`Choisir un modèle visuel`}</h2><p>${libre ? T`Vous pourrez en changer à tout moment.` : T`Vos écrans, vos données et vos processus ne changent pas. Publiez ensuite pour l’appliquer à l’application publiée.`}</p>
    ${rayonsModeles(modele, actuel, e)}
    <div class="fin">${libre ? `<button class="b" data-modele="">${T`Laisser l’IA choisir`}</button>` : ''}<button class="b" data-fin>${T`Fermer`}</button></div>`);
  d.className = 'galerie';
  d.addEventListener('click', (ev) => { const b = ev.target.closest('[data-modele]'); if (b) { d.close(); choisir(b.dataset.modele); } });
}
async function publier() {
  await pousser(); if (f.echec) return;
  if (f.problemes.length) {
    const d = dialogue(`<h2>${T`À compléter avant de publier`}</h2><p>${T`Choisissez une ligne pour ouvrir le réglage à corriger.`}</p><ul>${f.problemes.map((p, i) => `<li><button data-i="${i}"><strong>${esc(p.ou)}</strong><br>${esc(p.quoi)}</button></li>`).join('')}</ul><div class="fin"><button class="b" data-fin>${T`Fermer`}</button></div>`);
    d.addEventListener('click', (ev) => { const b = ev.target.closest('[data-i]'); if (b) { d.close(); allerA(f.problemes[b.dataset.i]); } }); return;
  }
  if (!g.n8n) { const d = dialogue(`<h2>${T`Relier le studio à n8n`}</h2><p>${T`n8n va vous demander d’autoriser le studio à créer des workflows et des tables. Une seule fois suffit. Vous reviendrez ici ensuite.`}</p><div class="fin"><button class="b" data-fin>${T`Plus tard`}</button><button class="b fort" data-ok>${T`Ouvrir n8n`}</button></div>`); $('[data-ok]', d).onclick = connecter; return; }
  const fiche = f; occupe = T`Publication dans n8n…`; etatHaut();
  try {
    const r = await api(`apps/${app().id}/publier`, {}); fiche.publieLe = r.publieLe; fiche.depublieLe = null; fiche.aJour = r.aJour; fiche.aRepublier = r.aRepublier; fiche.mode = r.mode; relireDonnees(); lireSources();
    const n = Object.values(r.workflows).length;
    dialogue(`<h2>${T`L’application est publiée`}</h2><p>${T`${n} workflows sont actifs dans le dossier « Studio » de n8n.`}</p><p>${r.mode === 'test' ? T`Cette branche est en test : on y change de profil librement. Le mode se choisit dans la page Versions.` : T`Il faut un compte de l’application pour l’ouvrir.`}</p>${r.exclus?.length ? `<p class="souci">${T`Ces utilisateurs n’ont plus de profil dans cette version et ne peuvent plus entrer : ${esc(r.exclus.join(', '))}.`}</p>` : ''}<div class="fin"><button class="b" data-fin>${T`Fermer`}</button><a class="b" href="${esc(g.n8nUrl)}/workflow/${esc(r.workflows[proc()?.id] || Object.values(r.workflows)[0])}" target="_blank" rel="noopener" style="display:inline-grid;place-items:center;color:inherit;text-decoration:none">${T`Voir dans n8n`}</a><a class="b fort" href="/app/${esc(app().id)}" target="_blank" rel="noopener" style="display:inline-grid;place-items:center;color:inherit;text-decoration:none">${T`Ouvrir l’application`}</a></div>`);
    if (f === fiche && sel.quoi === 'app' && ['versions', 'suivi'].includes(sel.page)) reglages();
  } catch (e) { if (e.code === 428) g.n8n = false; dire(e.message, true); } finally { occupe = ''; if (f) etatHaut(); }
}
function ouvrirRegles(regle) { vue = 'deux'; choisir({ quoi: 'regles', regle: regle || null }); cadrer(); }
installer({
  app, ecran, sel: () => sel, essai: () => essai, problemes: () => f.problemes, regles: () => !!f && sel.quoi === 'regles' && !!$('.atelier'), changer, libre, nomBloc: (b) => b.texte || BLOCS[b.type],
  ouvrir: ouvrirRegles, fermer: () => choisir({ quoi: 'ecran' }),
});
installerDonnees({ f: () => f, app, sel: () => sel, changer, libre, publier: () => publier(), types: CHAMPS, sources: (s) => { f.sources = s; arbre(); dessinerDonnees(); } });
// Sources shared inside the group: read apart, so that the editor opens without waiting for them.
async function lireSources() { const fiche = f; try { fiche.sources = await api(`apps/${fiche.app.id}/sources`); if (f === fiche) { arbre(); dessinerDonnees(); } } catch { /* the next opening tries again */ } }
function allerA(p) {
  vuePetite = p.noeud || p.processus ? 'processus' : 'ecran';
  if (p.regle) { sel.ecran = p.ecran; essai.ecran = p.ecran; ouvrirRegles(p.regle); return; }
  if (p.noeud) { if (vue === 'ecran') vue = 'deux'; choisir({ quoi: 'noeud', processus: p.processus, noeud: p.noeud }); } else if (p.processus) choisir({ quoi: 'processus', processus: p.processus });
  else if (p.bloc) choisir({ quoi: 'bloc', ecran: p.ecran, bloc: p.bloc }); else if (p.table) choisir({ quoi: 'table', table: p.table });
}

/* ---------- tree ---------- */
const offertes = () => (lecture() ? [] : (f.sources?.offertes || []).filter((s) => !app().tables.some((t) => t.partage === s.id)));
function prendreSource(id) {
  const s = offertes().find((x) => x.id === id); if (!s) return; if (app().tables.length >= 12) { dire(T`Une application contient 12 tables au plus.`, true); return; }
  changer((a) => { const t = libre(s.nom, a.tables.map((x) => x.id)); a.tables.push({ id: t, nom: s.nom, partage: s.id, champs: copie(s.champs) }); sel = { ...sel, quoi: 'table', table: t }; });
  dire(T`« ${s.nom} » est ajoutée. Publiez pour lire et modifier ses lignes.`);
}
function arbre() {
  const z = $('.arbre'); if (!z || !f) return; const pb = (k, v) => (f.problemes.some((p) => p[k] === v) ? `<span class="pb" title="${T`À compléter`}"></span>` : ''), y = z.scrollTop, tenu = document.activeElement?.closest?.('.arbre button'), attr = tenu && ['data-choix-bloc', 'data-ecran', 'data-choix-table', 'data-choix-app'].find((k) => tenu.hasAttribute(k)), garde = attr && `.arbre [${attr}="${CSS.escape(tenu.getAttribute(attr))}"]`;
  const pbRegles = (e) => (f.problemes.some((p) => p.regle && p.ecran === e.id) ? `<span class="pb" title="${T`À compléter`}"></span>` : '');
  const ligne = (attrs, choisi, nom, p, i) => `<button ${attrs} class="${choisi ? 'choisi' : ''}"${choisi ? ' aria-current="true"' : ''}>${ic(i)}<span>${esc(nom)}</span>${p}</button>`, plus = (k) => `<button class="rond-b mini-b" data-plus="${k}" title="${T`Ajouter`}" aria-label="${T`Ajouter`}">${ic('plus')}</button>`;
  z.innerHTML = `<div><h2>${T`Écrans`}</h2>${plus('ecran')}</div><ul>${app().ecrans.map((e) => `<li>${ligne(`data-ecran="${esc(e.id)}"`, sel.quoi === 'ecran' && e === ecran(), e.nom, e === ecran() ? '' : pb('ecran', e.id), 'ecran')}${e === ecran() ? `<ul>${e.blocs.map((b, i) => `<li${b.rang && [e.blocs[i - 1], e.blocs[i + 1]].some((k) => k?.rang === b.rang) ? ` class="cote${e.blocs[i - 1]?.rang === b.rang ? '' : ' debut'}"` : ''}>${ligne(`data-choix-bloc="${esc(b.id)}"`, sel.quoi === 'bloc' && sel.bloc === b.id, b.texte || BLOCS[b.type], pb('bloc', b.id), b.type)}</li>`).join('')}<li class="vers-regles">${ligne('data-choix-regles', sel.quoi === 'regles', T`Règles (${e.regles.length})`, pbRegles(e), 'regles')}</li></ul>` : ''}</li>`).join('')}<li>${ligne('data-choix-connexion', sel.quoi === 'connexion', T`Page de connexion`, '', 'verrou')}</li></ul>
    <div><h2>${T`Données`}</h2>${pastille(f.branches.find((b) => b.id === app().id)?.mode || 'test')}${plus('table')}</div><ul>${app().tables.map((t) => `<li>${ligne(`data-choix-table="${esc(t.id)}"`, sel.quoi === 'table' && sel.table === t.id, t.nom, `${t.partage || f.sources?.siennes.some((s) => s.ouverte && s.table === t.id) ? `<i class="partagee" title="${T`Partagée avec le groupe`}">${ic('partage')}</i>` : ''}${pb('table', t.id)}`, 'table')}</li>`).join('')}</ul>${offertes().length ? `<div class="du-groupe"><h3>${T`Partagées par le groupe`}</h3></div><ul>${offertes().map((s) => `<li>${ligne(`data-source="${esc(s.id)}" title="${esc(T`Utiliser « ${s.nom} », partagée par ${s.de}`)}"`, false, s.nom, `<small>${esc(s.de)}</small><i class="partagee">${ic('plus')}</i>`, 'table')}</li>`).join('')}</ul>` : ''}`;
  // Always visible under the list, even when it scrolls; once open, it shows one line per page.
  const la = sel.quoi === 'app'; $('.bas-arbre').innerHTML = `${la ? `<div><h2>${T`Réglages de l’application`}</h2></div>` : ''}<ul>${la ? Object.entries(PAGES).filter(([k]) => visible(k)).map(([k, [nom, i]]) => `<li>${ligne(`data-choix-app="${k}"`, sel.page === k, nom, '', i)}</li>`).join('') : `<li>${ligne(`data-choix-app="${sel.page || 'general'}"`, false, T`Réglages de l’application`, '', 'reglages')}</li>`}</ul>`;
  z.scrollTop = y; if (garde) $(garde)?.focus({ preventScroll: true });
}
racine.addEventListener('click', (ev) => {
  const b = ev.target.closest('.arbre button'); if (!b) return; const d = b.dataset; if (d.ecran || 'choixConnexion' in d) vuePetite = 'ecran';
  if (d.ecran) choisir({ quoi: sel.quoi === 'regles' && d.ecran !== sel.ecran ? 'regles' : 'ecran', ecran: d.ecran, regle: null });
  else if ('choixRegles' in d) ouvrirRegles(sel.regle); else if ('choixConnexion' in d) choisir({ quoi: 'connexion' });
  else if (d.choixBloc) choisir({ quoi: 'bloc', bloc: d.choixBloc, champ: null });
  else if (d.choixTable) choisir({ quoi: 'table', table: d.choixTable }); else if (d.source) prendreSource(d.source);
  else if (d.choixApp) ouvrirPage(d.choixApp);
  else if (d.plus === 'ecran') changer((a) => { const id = libre('ecran', a.ecrans.map((x) => x.id)); a.ecrans.push({ id, nom: T`Nouvel écran`, roles: [], blocs: [], regles: [] }); sel = { ...sel, quoi: 'ecran', ecran: id }; essai.ecran = id; });
  else if (d.plus === 'table') changer((a) => { const id = libre('table', a.tables.map((x) => x.id)); a.tables.push({ id, nom: T`Nouvelle table`, champs: [{ id: 'nom', nom: T`Nom`, type: 'texte', requis: true }] }); sel = { ...sel, quoi: 'table', table: id }; });
});

/* ---------- preview ---------- */
function apercu(suivre) {
  bandeEcrans();
  if (suivre && app().ecrans.some((x) => x.id === essai.ecran) && essai.ecran !== sel.ecran) { sel.ecran = essai.ecran; sel.regle = null; if (sel.quoi === 'bloc') sel.quoi = 'ecran'; arbre(); reglages(); }
  if (exemples && essai.tables !== JSON.stringify(app().tables)) { const { ecran: ou, dossier } = essai; remettreEssai(); Object.assign(essai, { ecran: ou, dossier }); }
  $('.barre-scene').innerHTML = `${lecture() || ['regles', 'connexion'].includes(sel.quoi) ? '' : `<div class="formats modes" role="group" aria-label="${T`Usage de l’aperçu`}">${[['modifier', T`Modifier`, T`Un clic choisit un élément et ouvre ses réglages`], ['essayer', T`Essayer`, T`L’aperçu se comporte comme l’application`]].map(([k, nom, aide]) => `<button type="button" data-mode="${k}" aria-pressed="${k === mode}" title="${aide}">${nom}</button>`).join('')}</div>`}<div class="formats" role="group" aria-label="${T`Format de l’aperçu`}">${Object.entries(LARGEURS).map(([k, [nom, i]]) => `<button type="button" data-largeur="${k}" aria-pressed="${k === largeurDe()}" title="${nom}" aria-label="${nom}">${ic(i)}</button>`).join('')}</div>${sel.quoi === 'connexion' ? '' : `<button type="button" class="b petit" data-exemples aria-pressed="${exemples}">${T`Données d’exemple`}</button><button type="button" class="b petit rejouer">${T`Recommencer l’essai`}</button>`}`;
  const c = $('.cadre'), y = $('main', c)?.scrollTop || 0; essai.ecran = ecran().id; if (!app().roles.includes(essai.role)) essai.role = app().roles[0];
  if (sel.quoi === 'connexion') { c.innerHTML = dessinerConnexion(app(), {}); $('main', c).inert = true; c.className = `cadre ${lecture() ? '' : 'modifie '}${app().format} l-${largeurDe()}`; poserChangeur(c, 'connexion'); cadrer(); return; }
  c.innerHTML = dessiner(app(), essai, { bloc: sel.quoi === 'bloc' && modifie() ? sel.bloc : null }); marquerChamp(); c.className = `cadre ${modifie() ? 'modifie ' : ''}${app().format} l-${largeurDe()}${suivre === true ? ' arrive' : ''}`; if (modifie()) poserChangeur(c, 'accueil'); montrerOnglet(c); $('main', c).scrollTop = suivre === true ? 0 : y; cadrer(); voyants(); if (suivre && sel.quoi === 'regles' && $('.atelier').dataset.regle?.split('/')[0] !== sel.ecran) schema(); arriver?.();
}
// Under the screen shown alone, every screen in miniature: a click shows it. Drawn a moment later, so that typing stays smooth.
let aDessiner = 0;
function bandeEcrans() {
  const z = $('.ecrans-b'); if (!z || !f || vueDe() !== 'ecran' || petit() || ['table', 'app'].includes(sel.quoi)) return;
  const l = [...app().ecrans.map((e) => [e.id, e.nom]), ['', T`Page de connexion`]], cle = JSON.stringify([app().id, app().format, l]), ici = () => (sel.quoi === 'connexion' ? '' : ecran().id);
  if (z.dataset.cle !== cle) { z.dataset.cle = cle; z.className = `ecrans-b ${app().format}`; z.innerHTML = l.map(([id, nom]) => `<button type="button" data-vignette="${esc(id)}" title="${esc(nom)}"><span class="mini" inert aria-hidden="true"><div></div></span><span class="nom">${esc(nom)}</span></button>`).join(''); }
  clearTimeout(aDessiner); aDessiner = setTimeout(() => {
    if (!f || !z.isConnected) return; const choisi = [...z.children].find((b) => b.dataset.vignette === ici());
    for (const b of z.children) b.toggleAttribute('aria-current', b === choisi);
    if (choisi) { choisi.setAttribute('aria-current', 'true'); const a = choisi.offsetLeft - z.offsetLeft, w = choisi.offsetWidth; if (a < z.scrollLeft || a + w > z.scrollLeft + z.clientWidth) z.scrollLeft = a - (z.clientWidth - w) / 2; }
    for (const b of z.children) {
      const e = app().ecrans.find((x) => x.id === b.dataset.vignette), html = e ? dessiner(app(), { ...essai, ecran: e.id, dossier: null, role: !e.roles.length || e.roles.includes(essai.role) ? essai.role : e.roles[0] }) : dessinerConnexion(app(), {});
      if (b.dessin === html) continue; b.dessin = html;
      // Parsed apart and without names, so that no field of a miniature is mistaken for one of the preview.
      const t = document.createElement('template'); t.innerHTML = html; for (const x of t.content.querySelectorAll('[id], [name], [for]')) for (const k of ['id', 'name', 'for']) x.removeAttribute(k);
      $('.mini > div', b).replaceChildren(t.content);
    }
  }, 120);
}
racine.addEventListener('click', (ev) => { const b = ev.target.closest('.ecrans-b > button'); if (!b) return; choisir(b.dataset.vignette ? { quoi: 'ecran', ecran: b.dataset.vignette, regle: null } : { quoi: 'connexion' }); });
// A visible way in, even for the templates that show no picture on their first screen until one is chosen.
function poserChangeur(c, place) {
  const z = $(place === 'connexion' ? '.a-entree > header' : '.a-tete.grand', c); if (!z || lecture()) return;
  z.insertAdjacentHTML('beforeend', `<button type="button" class="a-changer" data-changer="${place}">${ic('image')}${place === 'connexion' || app().images?.accueil || $('.a-image', z).offsetHeight ? T`Changer l’image` : T`Ajouter une image`}</button>`);
  // The button never covers a button or a text of the application: other corner, otherwise in the flow of the heading.
  const b = z.lastElementChild, textes = [...z.querySelectorAll('h1, h2, p')].flatMap((x) => { const r = document.createRange(); r.selectNodeContents(x); return [...r.getClientRects()]; }), gene = () => { const r = b.getBoundingClientRect(); return [...z.querySelectorAll('.a-bouton')].map((x) => x.getBoundingClientRect()).concat(textes).some((q) => { return q.left < r.right && r.left < q.right && q.top < r.bottom && r.top < q.bottom; }); };
  for (const place of ['en-bas', 'en-haut', 'en-ligne']) { if (!gene()) break; b.className = `a-changer ${place}`; }
  z.toggleAttribute('data-image-choisie', sel.quoi === 'image' && sel.image === place);
}
const modifie = () => !!f && mode === 'modifier' && !fige() && sel.quoi !== 'regles';
function marquerChamp() { for (const x of racine.querySelectorAll('.scene form [data-el]')) x.toggleAttribute('data-champ-choisi', modifie() && sel.quoi === 'bloc' && x.dataset.el === sel.champ); }
// Columns do not show on a phone, where everything stacks: the preview gets wider.
function montrerColonnes() { if ($('.cadre').offsetWidth >= 480) return; largeur = 'tablette'; apercu(); dire(T`Sur un téléphone, les colonnes s’empilent. L’aperçu montre maintenant la tablette.`); }
function cadrer() { const s = $('.scene'), c = $('.cadre'); if (!s || !c || !s.clientHeight) return; if (petit()) { c.style.transform = c.style.top = ''; return; } const plus = Math.max($('.barre-scene', s).offsetHeight - 40, 0); c.style.top = `calc(50% - ${24 + plus / 2}px)`; const k = Math.min((s.clientHeight - 78 - plus) / c.offsetHeight, (s.clientWidth - 40) / c.offsetWidth, 1); c.style.transform = `scale(${k}) translate(-50%, -50%)`; }

/* ---------- diagram ---------- */
const sortie = (n, s) => [n.x + L, n.y + hautSortie(n, s)], entree = (n) => [n.x, n.y + ENTREE];
const courbe = ([x1, y1], [x2, y2]) => { const d = Math.max(45, Math.abs(x2 - x1) / 2); return `M${x1} ${y1}C${x1 + d} ${y1} ${x2 - d} ${y2} ${x2} ${y2}`; };
// A cord that would run over a step goes around it, above or below, whichever is shorter.
function trajet(p, l) {
  const a = p.noeuds.find((n) => n.id === l.de), b = p.noeuds.find((n) => n.id === l.vers), [x1, y1] = sortie(a, l.sortie), [x2, y2] = entree(b), droit = courbe([x1, y1], [x2, y2]), d = Math.max(45, Math.abs(x2 - x1) / 2), autres = p.noeuds.filter((n) => n !== a && n !== b);
  const sur = (n, x, y, m) => x > n.x - m && x < n.x + L + m && y > n.y - m && y < n.y + hauteur(n) + m; let gene = false;
  for (let t = 0.04; t < 1 && !gene; t += 0.04) { const u = 1 - t, x = u ** 3 * x1 + 3 * u * u * t * (x1 + d) + 3 * u * t * t * (x2 - d) + t ** 3 * x2, y = (u ** 3 + 3 * u * u * t) * y1 + (3 * u * t * t + t ** 3) * y2; gene = autres.some((n) => sur(n, x, y, 6)); }
  const milieu = autres.filter((n) => n.x + L > x1 + 24 && n.x < x2 - 24); if (!gene || !milieu.length) return droit;
  const voies = milieu.flatMap((n) => [n.y - 20, n.y + hauteur(n) + 20]).filter((y) => !milieu.some((n) => y > n.y - 14 && y < n.y + hauteur(n) + 14)).sort((s, t) => Math.abs(s - y1) + Math.abs(s - y2) - Math.abs(t - y1) - Math.abs(t - y2)), y = voies[0];
  const xa = Math.max(x1 + 30, Math.min(...milieu.map((n) => n.x)) - 8), xb = Math.min(x2 - 30, Math.max(...milieu.map((n) => n.x + L)) + 8), g = (xa - x1) * 0.55, h = (x2 - xb) * 0.55; if (y === undefined || xb <= xa) return droit;
  return `M${x1} ${y1}C${x1 + g} ${y1} ${xa - g} ${y} ${xa} ${y}L${xb} ${y}C${xb + h} ${y} ${x2 - h} ${y2} ${x2} ${y2}`;
}
const cleLien = (l) => `${l.de}|${l.sortie}|${l.vers}`;
function resumer(n, t) {
  const c = t?.champs.find((x) => x.id === n.champ)?.nom || n.champ || '…';
  return { depart: n.chaque ? quandFixe(n) : T`Un formulaire est envoyé`, tache: `${[n.role || T`Personne`, ...(n.autres || [])].join(', ')} : ${n.titre}`, condition: `${c} ${OPERATEURS[n.operateur]} ${['vide', 'rempli'].includes(n.operateur) ? '' : n.valeur || '…'}`, attente: `${n.duree} ${UNITES[n.unite]}`, statut: n.valeur, modifier: `${c} : ${n.valeur || '…'}`, journal: n.message || '…', email: n.a ? T`À ${n.a}` : T`Destinataire à choisir`, http: n.url || T`Adresse à saisir`, ia: n.consigne || T`Consigne à écrire` }[n.type];
}
const FREQUENCES = { '': T`Un formulaire est envoyé`, jour: T`Chaque jour`, semaine: T`Chaque semaine`, mois: T`Chaque mois` };
const JOURS = [1, 2, 3, 4, 5, 6, 7].map((x) => new Date(2024, 0, x, 12).toLocaleDateString(LANGUE === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long' }));
const quandFixe = (n) => (n.chaque === 'semaine' ? T`Le ${(n.jours || []).map((x) => JOURS[x - 1]).join(', ')} à ${n.heure}` : n.chaque === 'mois' ? T`Le ${n.jour} du mois à ${n.heure}` : T`Chaque jour à ${n.heure}`);
let tire = null;
// The diagram of a process, read-only: the preview of an import.
const schemaLu = (p, t) => `<div class="plan lu" data-toile="import/${esc(p.id)}"><div class="feuillet"><svg aria-hidden="true">${p.liens.map((l) => `<path class="cordon ${l.sortie}" d="${trajet(p, l)}"/>`).join('')}</svg>
  ${p.noeuds.map((n) => `<div class="noeud pion ${NOEUDS[n.type][1]}" style="left:${n.x}px;top:${n.y}px"><span class="corps-n"><i>${ic(n.type)}</i><span><b>${NOEUDS[n.type][0]}</b><em title="${esc(resumer(n, t))}">${esc(resumer(n, t))}</em></span></span>${SORTIES[n.type] ? `<span class="sorties">${sortiesDe(n).map(([, x]) => `<span>${x}</span>`).join('')}</span>` : ''}</div>`).join('')}</div></div>`;
// The words of a step are cut short in the diagram: on a phone, a tap shows them in full.
function detailNoeud(p, t) { const n = sel.quoi === 'noeud' && p.noeuds.find((x) => x.id === sel.noeud); return `<p class="detail-n" role="status">${n ? `<b>${NOEUDS[n.type][0]}</b><span>${esc(resumer(n, t))}</span>` : `<b>${T`Touchez une étape pour lire son contenu.`}</b>`}</p>`; }
function schema() {
  const z = $('.atelier'); if (!z || !f) return; z.classList.toggle('mode-regles', sel.quoi === 'regles'); if (sel.quoi === 'regles') { dessinerRegles(z); return; } delete z.dataset.regle; const p = proc(), t = p && table(p.table), lum = allumes[p?.id] || new Set();
  z.innerHTML = `<div class="tete-plan"><div class="onglets" role="tablist" aria-label="${T`Processus`}">${app().processus.map((x) => `<button role="tab" data-proc="${esc(x.id)}" aria-selected="${x === p}">${esc(x.nom)}</button>`).join('')}<button class="rond-b mini-b" data-proc-plus title="${T`Ajouter un processus`}" aria-label="${T`Ajouter un processus`}">${ic('plus')}</button></div>
    ${p ? `<details class="ajout"><summary class="b petit">${ic('plus')}${T`Ajouter une étape`}</summary><div>${Object.entries(NOEUDS).filter(([k]) => k !== 'depart').map(([k, [nom, fam]]) => `<button class="${fam}" data-noeud-plus="${k}"><i>${ic(k)}</i>${nom}</button>`).join('')}</div></details>${outils()}` : ''}</div>
    ${p ? `<div class="plan${fige() ? ' fige' : ''}" data-toile="${esc(app().id)}/${esc(p.id)}"><div class="feuillet"><svg aria-hidden="true">${p.liens.map((l) => { const k = cleLien(l), d = trajet(p, l); return `<path class="prise-cordon" data-cordon="${esc(k)}" d="${d}"/><path class="cordon ${l.sortie}${lum.has(k) ? ' allume' : ''}${sel.quoi === 'lien' && sel.lien === k ? ' choisi' : ''}" d="${d}"/>`; }).join('')}<path class="cordon tire" id="tire" d=""/></svg>
      ${p.noeuds.map((n) => `<div class="noeud pion ${NOEUDS[n.type][1]}${sel.quoi === 'noeud' && sel.noeud === n.id ? ' choisi' : ''}${lum.has(n.id) ? ' allume' : ''}${f.problemes.some((q) => q.processus === p.id && q.noeud === n.id) ? ' fautif' : ''}" data-noeud="${esc(n.id)}" style="left:${n.x}px;top:${n.y}px"><button data-choix-noeud="${esc(n.id)}" title="${esc(resumer(n, t))}"><span class="corps-n"><i>${ic(n.type)}</i><span><b>${NOEUDS[n.type][0]}</b><em>${esc(resumer(n, t))}</em></span></span>${SORTIES[n.type] ? `<span class="sorties">${sortiesDe(n).map(([, s]) => `<span>${s}</span>`).join('')}</span>` : ''}</button>${n.type === 'depart' ? '' : '<i class="entree"></i>'}${sortiesDe(n).map(([k]) => `<i class="prise ${k}" data-prise="${k}" style="top:${hautSortie(n, k) - 9}px" title="${T`Tirer un lien`}"></i>`).join('')}</div>`).join('')}</div></div>` : `<div class="vide-plan"><p>${T`Un processus décrit ce qui se passe après l’envoi d’un formulaire.`}</p><button class="b fort" data-proc-plus>${T`Ajouter un processus`}</button></div>`}${petit() && p ? detailNoeud(p, t) : ''}`;
  poserPlan(); $('.onglets [aria-selected="true"]', z)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function ajouterProcessus() {
  if (!app().tables.length) { dire(T`Ajoutez d’abord une table dans Données.`, true); return; }
  changer((a) => { const id = libre('processus', a.processus.map((x) => x.id)); a.processus.push({ id, nom: T`Nouveau processus`, table: a.tables[0].id, noeuds: [{ id: 'depart', type: 'depart', x: 40, y: 40 }], liens: [] }); sel = { ...sel, quoi: 'processus', processus: id }; });
}
const DEFAUTS = { tache: () => ({ titre: T`Valider la demande`, role: app().roles.at(-1) }), condition: (t) => ({ champ: t?.champs[0]?.id || '', operateur: 'egal', valeur: '' }), attente: () => ({ duree: 1, unite: 'days' }), statut: () => ({ valeur: T`Traité` }), modifier: (t) => ({ champ: t?.champs[0]?.id || '', valeur: '' }), journal: () => ({ message: T`Demande prise en compte` }), email: () => ({ expediteur: '', a: '', objet: '', message: '' }), http: () => ({ methode: 'POST', url: '', champ: '' }), ia: () => ({ consigne: '', champs: [], documents: !!app().tables.find((t) => t.id === proc().table)?.champs.some((c) => c.type === 'fichier'), tables: [] }) };
function ajouterNoeud(type) {
  changer(() => {
    const p = proc(), id = libre(type, p.noeuds.map((n) => n.id)), de = p.noeuds.find((n) => sel.quoi === 'noeud' && n.id === sel.noeud) || p.noeuds.at(-1);
    const s = sortiesDe(de).map(([k]) => k).find((k) => !p.liens.some((l) => l.de === de.id && l.sortie === k));
    const x = de.x + L + 88; let y = de.y + (s && s === sortiesDe(de)[1]?.[0] ? 140 : 0); while (p.noeuds.some((n) => Math.abs(n.x - x) < L && Math.abs(n.y - y) < 125)) y += 140;
    p.noeuds.push({ id, type, x, y, ...DEFAUTS[type](table(p.table)) }); if (s) p.liens.push({ de: de.id, sortie: s, vers: id });
    // An agent suggests, a person decides: the approval task comes with it, including for when it does not respond.
    if (type === 'ia') {
      const v = libre('tache', p.noeuds.map((n) => n.id)); let vy = y; while (p.noeuds.some((n) => Math.abs(n.x - x - L - 88) < L && Math.abs(n.y - vy) < 125)) vy += 140;
      p.noeuds.push({ id: v, type: 'tache', x: x + L + 88, y: vy, titre: T`Valider la proposition de l’IA`, role: app().roles.at(-1) }); p.liens.push({ de: id, sortie: 'suite', vers: v }, { de: id, sortie: 'echec', vers: v });
    }
    sel = { ...sel, quoi: 'noeud', noeud: id };
  });
  montrerPion($(`[data-noeud="${sel.noeud}"]`));
}
function ranger() {
  if (sel.quoi === 'regles') { rangerCartes(); cadrerPlan(true); return; }
  if (!proc()) return; changer(() => { disposer(proc()); }); cadrerPlan(true); dire(T`Le schéma est rangé. Le bouton Annuler rend les places d’avant.`);
}
installerPlan({ ranger, bouger: bougerCarte });
// The positions of a form's fields. The first move starts from what the template shows, so that nothing else shifts.
function placer(b, fn) {
  const cs = champsDe(b, table(b.table)), deux = app().format !== 'mobile' && $(`.cadre [data-bloc="${CSS.escape(b.id)}"]`)?.classList.contains('l12');
  const l = b.dispo?.length ? placesDe(b, cs) : enColonnes(cs, deux ? 2 : 1); fn(l); b.dispo = l;
}
// A new block of a kind, ready to be placed.
function blocNeuf(a, k) {
  const id = libre(k, a.ecrans.flatMap((x) => x.blocs.map((y) => y.id))), cible = a.tables[0]?.id || '';
  return { id, type: k, texte: BLOCS[k], ...{ formulaire: { table: cible, processus: a.processus.find((p) => p.table === cible)?.id || '', action: T`Envoyer`, champs: [] }, liste: { table: cible, champs: [], vue: 'cartes', miens: false, filtre: '' }, chiffre: { table: cible, calcul: 'nombre', champ: '', unite: '', filtre: '' }, graphique: { table: cible, vue: 'barres', groupe: 'statut', calcul: 'nombre', champ: '', unite: '', filtre: '' }, bouton: { vers: a.ecrans[0].id } }[k] };
}
function lignesVides(a, n) { const pris = a.ecrans.flatMap((x) => x.blocs.map((y) => y.id)); return Array.from({ length: n }, () => { const id = libre('vide', pris); pris.push(id); return { id, type: 'vide', texte: '' }; }); }
// Dropped from the palette: the block, or a row of free slots, goes where the band was shown.
function poserNeuf({ type, n }, vers, cote, avec) {
  let ok = true;
  changer((a) => {
    const l = ecran().blocs, x = n ? lignesVides(a, n) : [blocNeuf(a, type)];
    if (vers === null) { if (n) ajouterLigne(l, x); else l.push(x[0]); }
    else { l.push(x[0]); ok = poserPlace(l, x[0].id, vers, cote, avec); if (!ok) { l.pop(); return; } x.slice(1).forEach((k, i) => { l.push(k); poserPlace(l, k.id, x[i].id, 'droite'); }); }
    sel = { ...sel, quoi: 'bloc', bloc: x[0].id, champ: null };
  });
  if (!ok) dire(T`Une ligne contient ${PAR_LIGNE} éléments au plus.`, true); else if (n) montrerColonnes();
}
installerGlisser({
  actif: () => !!f && !petit() && sel.quoi !== 'regles' && (modifie() || lecture()), modifie, modifiable: () => !!f && !petit() && !lecture(),
  poser: (quoi, id, vers, cote, avec) => {
    if (quoi === 'neuf') { poserNeuf(id, vers, cote, avec); return; }
    if (quoi === 'ecran') { changer((a) => rangerListe(a.ecrans, id, vers, cote === 'avant')); return; }
    const plein = ['gauche', 'droite'].includes(cote) && T`Une ligne contient ${PAR_LIGNE} éléments au plus.`; let ok = true;
    changer(() => {
      if (quoi === 'champ') { const [bloc, x] = id.split('.'), b = ecran().blocs.find((k) => k.id === bloc); placer(b, (l) => { ok = poserPlace(l, x, vers.split('.')[1], cote); }); sel = { ...sel, quoi: 'bloc', bloc, champ: id }; }
      else { ok = poserPlace(ecran().blocs, id, vers, cote, avec); sel = { ...sel, quoi: 'bloc', bloc: id, champ: null }; }
    });
    if (!ok && plein) dire(plein, true);
  },
  cote: (id, avecPrecedent) => { const l = ecran().blocs, x = l.find((k) => k.id === id); changer(() => { if (avecPrecedent) rejoindre(l, x); else isoler(l, x); sel = { ...sel, quoi: 'bloc', bloc: id, champ: null }; }); if (avecPrecedent) montrerColonnes(); },
});
// The menu of steps closes on a click elsewhere or with Escape.
document.addEventListener('pointerdown', (ev) => { const d = $('.ajout[open]'); if (d && !d.contains(ev.target)) d.open = false; });
document.addEventListener('keydown', (ev) => { const d = $('.ajout[open]'); if (ev.key === 'Escape' && d) { d.open = false; $('summary', d).focus(); } });
racine.addEventListener('click', (ev) => {
  const c = ev.target.closest('[data-cordon]'); if (c && !tire && !fige()) { choisir({ quoi: 'lien', lien: c.dataset.cordon }); return; }
  const b = ev.target.closest('.atelier button'); if (!b) return; const d = b.dataset;
  if (d.proc) choisir({ quoi: 'processus', processus: d.proc }); else if ('procPlus' in d) ajouterProcessus(); else if (d.noeudPlus) ajouterNoeud(d.noeudPlus);
  else if (d.choixNoeud && (fige() ? !aGlisse() : ev.detail === 0)) { choisir({ quoi: 'noeud', noeud: d.choixNoeud }); $(`[data-choix-noeud="${d.choixNoeud}"]`)?.focus(); } // keyboard
});
// Mouse and finger: move a step, or pull a cord from a socket.
racine.addEventListener('pointerdown', (ev) => {
  const n = ev.target.closest('.noeud'); if (!n || ev.button || fige()) return; const p = proc(), noeud = p.noeuds.find((x) => x.id === n.dataset.noeud), prise = ev.target.closest('.prise');
  ev.preventDefault(); tire = { noeud, prise: prise?.dataset.prise, x: ev.clientX, y: ev.clientY, x0: noeud.x, y0: noeud.y, el: n, avant: copie(app()), bouge: false };
});
window.addEventListener('pointermove', (ev) => {
  if (!tire) return; const k = echelle(), dx = (ev.clientX - tire.x) / k, dy = (ev.clientY - tire.y) / k; if (!tire.bouge && Math.hypot(dx, dy) * k < 4) return; tire.bouge = true;
  if (tire.prise) { const [x, y] = sortie(tire.noeud, tire.prise), r = $('.plan > div').getBoundingClientRect(); $('#tire').setAttribute('d', courbe([x, y], [(ev.clientX - r.left) / k, (ev.clientY - r.top) / k])); $('#tire').setAttribute('class', `cordon tire ${tire.prise}`); return; }
  tire.noeud.x = tire.x0 + dx; tire.noeud.y = tire.y0 + dy; tire.el.style.left = `${tire.noeud.x}px`; tire.el.style.top = `${tire.noeud.y}px`;
  const p = proc(); p.liens.forEach((l) => { const d = trajet(p, l), c = $(`[data-cordon="${cleLien(l)}"]`); c.setAttribute('d', d); c.nextElementSibling.setAttribute('d', d); });
});
window.addEventListener('pointerup', (ev) => {
  if (!tire) return; const t = tire; tire = null;
  if (t.prise) { const cible = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.noeud'); if (t.bouge && cible) relier(t.noeud.id, t.prise, cible.dataset.noeud); else schema(); return; }
  if (t.bouge) { t.noeud.x = Math.round(t.noeud.x / 10) * 10; t.noeud.y = Math.round(t.noeud.y / 10) * 10; passe.push(t.avant); futur = []; derniereCle = ''; enregistrer(); }
  choisir({ quoi: 'noeud', noeud: t.noeud.id });
});
function relier(de, s, vers) {
  const p = proc(), va = (a, b, vus = new Set()) => a === b || (!vus.has(a) && vus.add(a) && p.liens.some((l) => l.de === a && va(l.vers, b, vus)));
  if (p.noeuds.find((n) => n.id === vers).type === 'depart' || va(vers, de)) { dire(T`Ce lien ferait tourner le processus en boucle.`, true); schema(); return; }
  if (p.liens.some((l) => cleLien(l) === `${de}|${s}|${vers}`)) { schema(); return; }
  changer(() => { p.liens = p.liens.filter((l) => !(l.de === de && l.sortie === s)); p.liens.push({ de, sortie: s, vers }); });
}
function supprimer() {
  if (sel.quoi === 'lien') changer(() => { const p = proc(); p.liens = p.liens.filter((l) => cleLien(l) !== sel.lien); sel.quoi = 'processus'; });
  if (sel.quoi === 'noeud' && proc()?.noeuds.find((n) => n.id === sel.noeud)?.type !== 'depart') changer(() => { const p = proc(); p.noeuds = p.noeuds.filter((n) => n.id !== sel.noeud); p.liens = p.liens.filter((l) => l.de !== sel.noeud && l.vers !== sel.noeud); sel.quoi = 'processus'; });
}
window.addEventListener('keydown', (ev) => {
  if (!f || fige() || ev.target.closest?.('input, textarea, select, dialog')) return;
  if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); if (ev.shiftKey) voyager(futur, passe); else voyager(passe, futur); }
  else if (['Delete', 'Backspace'].includes(ev.key) && ['lien', 'noeud'].includes(sel.quoi) && !ev.target.closest?.('.scene, .arbre, .droite, .fiche-app')) { ev.preventDefault(); supprimer(); }
});

/* ---------- settings ---------- */
// Each setting declares the path it changes; a single listener applies the change.
let cibles = [];
const lier = (objet, cle, apres) => cibles.push({ objet, cle, apres }) - 1;
const options = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${esc(k)}"${k === (v ?? '') ? ' selected' : ''}>${esc(t)}</option>`).join('');
const r = (nom, html, aide) => { const id = `r${cibles.length}`; return `<div class="r"><label for="${id}">${nom}</label>${html.replace(' data-r', ` id="${id}" data-r`)}${aide ? `<small>${aide}</small>` : ''}</div>`; };
const ligne = (nom, o, k, aide, type = 'text') => r(nom, `<input type="${type}" data-r="${lier(o, k)}" value="${esc(o[k])}">`, aide);
const zone = (nom, o, k, aide, n = 3) => r(nom, `<textarea rows="${n}" data-r="${lier(o, k)}">${esc(o[k])}</textarea>`, aide);
const menu = (nom, o, k, opts, aide, apres) => r(nom, `<select data-r="${lier(o, k, apres || (() => {}))}">${options(opts[o[k]] !== undefined ? opts : { [o[k] || '']: o[k] ? T`À choisir de nouveau` : T`À choisir`, ...opts }, o[k])}</select>`, aide);
const coche = (nom, o, k) => `<label class="coche"><input type="checkbox" data-r="${lier(o, k)}"${o[k] ? ' checked' : ''}>${nom}</label>`;
const appartenir = (nom, o, k, v) => `<label class="coche"><input type="checkbox" data-r="${lier(o, k)}" data-dans="${esc(v)}"${o[k]?.map(String).includes(String(v)) ? ' checked' : ''}>${esc(nom)}</label>`;
const parNom = (l) => Object.fromEntries(l.map((x) => [x.id, x.nom]));
const actions = (...a) => `<div class="actions">${a.filter(Boolean).map(([k, t, rouge]) => `<button class="b ${rouge ? 'danger' : ''}" data-geste="${k}">${t}</button>`).join('')}</div>`;
const souci = (k, v) => f.problemes.filter((p) => p[k] === v).map((p) => `<p class="souci">${esc(p.quoi)}</p>`).join('');

// The application's settings: one page per topic, at the center.
const PAGES = {
  general: [T`Général`, 'reglages', T`Ce que voient les personnes en ouvrant l’application.`], apparence: [T`Apparence`, 'apparence', T`La couleur donne toutes les teintes du modèle visuel. Vos écrans, vos données et vos processus ne changent pas.`],
  langue: [T`Langues`, 'http', T`La langue de l’application et celle du studio se choisissent séparément.`], profils: [T`Profils`, 'tache', T`Un profil décide des écrans qu’une personne voit et des demandes qu’elle valide.`],
  utilisateurs: [T`Utilisateurs`, 'utilisateurs', T`Ces comptes ouvrent l’application en intégration et en production, sur toutes ses branches. Ils ne donnent pas accès au studio.`],
  equipe: [T`Équipe`, 'equipe', T`Qui voit cette application dans le studio, qui la modifie et qui la gère.`],
  versions: [T`Versions`, 'versions', T`Cette application a son propre dépôt git. Chaque branche a ses propres données et ses propres workflows : vous testez sans toucher aux autres.`],
  suivi: [T`Suivi des dossiers`, 'liste', T`Où en est chaque dossier de cette branche. La page se met à jour toute seule.`],
  ia: [T`IA des agents`, 'ia', T`Qui répond aux agents de cette application, comment, et jusqu’à quel montant.`], gain: [T`Gain`, 'graphique', T`Temps et argent gagnés, d’après les dossiers réels et vos hypothèses.`],
};
const RESERVEES = ['utilisateurs', 'equipe'], visible = (k) => k in PAGES && (gere() || !RESERVEES.includes(k)) && !(k === 'suivi' && lecture());
const hypotheses = {}, mesures = {}; // per application: what the AI assumed, what n8n counted
function pageApp(a) {
  const minutes = (nom, k, aide) => ligne(nom, a.gain, k, aide, 'number').replace('<input', '<input data-zero min="0" step="any"');
  const P = {
    general: () => `${ligne(T`Nom`, a, 'nom')}${zone(T`Description`, a, 'description')}${menu(T`Format`, a, 'format', { mobile: T`Téléphone`, web: T`Ordinateur` }, T`La taille d’écran pour laquelle l’application est dessinée.`)}<div class="r"><span>${T`Voix`}</span>${coche(T`Dictée et lecture à voix haute`, a, 'voix')}</div>`,
    apparence: () => `${ligne(T`Couleur`, a, 'couleur', '', 'color')}<div class="galerie-app"></div><h3>${T`Images`}</h3><p class="aide">${T`Vous pouvez aussi cliquer sur une image dans l’aperçu.`}</p><div class="images-app">${['accueil', 'connexion'].map((k) => `<section><h4>${PLACES[k][0]}</h4>${choixImage(a, k, [k === 'accueil' ? 'connexion' : 'accueil'])}</section>`).join('')}</div>`,
    langue: () => `${menu(T`Langue de l’application`, a, 'langue', LANGUES, T`Boutons, messages, dates et suivi. Pour traduire aussi vos textes, demandez-le à l’IA.`, () => { const [x, y] = a.langue === 'en' ? ['Nouveau', 'New'] : ['New', 'Nouveau']; for (const e of a.ecrans) for (const k of e.blocs) if (k.filtre === x) k.filtre = y; for (const p of a.processus) for (const n of p.noeuds) if (n.type === 'condition' && n.champ === 'statut' && n.valeur === x) n.valeur = y; remettreEssai(); })}<div class="r"><span>${T`Langue du studio`}</span>${menuLangue()}<small>${T`Pour vous seulement, sur ce navigateur.`}</small></div>`,
    profils: () => `<ul class="profils">${a.roles.map((x, i) => { const vus = a.ecrans.filter((e) => !e.roles.length || e.roles.includes(x)), decide = a.processus.some((p) => p.noeuds.some((n) => n.type === 'tache' && n.role === x)); return `<li><div class="rang"><input aria-label="${T`Nom du profil`}" data-profil="${i}" value="${esc(x)}">${a.roles.length > 1 ? `<button class="b danger" data-geste="oter-profil" data-i="${i}">${T`Supprimer`}</button>` : ''}</div><p class="aide">${vus.length ? T`Voit : ${esc(vus.map((e) => e.nom).join(', '))}.` : T`Ne voit aucun écran.`}${decide ? ` ${T`Valide des demandes.`}` : ''}</p></li>`; }).join('')}</ul>
      <div class="gestes-app"><button class="b" data-geste="plus-profil">${T`Ajouter un profil`}</button>${gere() ? `<button class="b" data-choix-app="utilisateurs">${T`Utilisateurs`} (${f.utilisateurs})</button>` : ''}</div><p class="aide">${T`Les écrans d’un profil se choisissent dans les réglages de chaque écran, sous « Visible par ».`}</p>`,
    ia: () => reglagesIA(a),
    gain: () => `${minutes(T`Temps par dossier sans l’application`, 'avant', T`En minutes.`)}${minutes(T`Temps par dossier avec l’application`, 'apres', T`En minutes.`)}${minutes(T`Coût d’une heure de travail`, 'cout', T`En euros.`)}${minutes(T`Dossiers attendus par mois`, 'volume')}<div class="gestes-app"><button class="b" data-geste="estimer">${T`Proposer des temps avec l’IA`}</button></div><p class="aide" role="status">${hypotheses[a.id] ? T`Estimation à vérifier : ${esc(hypotheses[a.id])}` : ''}</p><article id="rapport"></article>`,
    utilisateurs: () => `<p><button class="b" data-choix-app="versions">${T`Choisir le mode des branches`}</button></p><div class="gens"></div>`,
    equipe: () => '<div class="gens equipe"></div>',
    versions: () => `<div class="versions"><p>${T`Lecture…`}</p></div>`,
    suivi: () => `<div class="suivi"><p>${T`Lecture…`}</p></div>`,
  };
  const k = visible(sel.page) ? sel.page : 'general', [nom, , phrase] = PAGES[k];
  return `<div class="page-app p-${k}"><h2>${nom}</h2><p class="chapo-app">${phrase}</p>${P[k]()}</div>`;
}
// Each thumbnail of the "Appearance" page is the application itself: it follows the color while it is being picked.
function vignettes() {
  rapport(); const z = $('.galerie-app'); if (!z) return; const a = app(), e = { role: a.roles[0], ecran: a.ecrans[0].id, donnees: donneesExemple(a) };
  z.innerHTML = rayonsModeles(a, a.modele || 'classique', e);
}
function rapport() {
  const z = $('.fiche-app #rapport'); if (!z) return; const id = app().id, r = rapportGain(app(), mesures[id]);
  z.innerHTML = id in mesures ? `${r.html}${r.pret ? `<p class="gestes"><button class="b fort" data-geste="telecharger">${T`Télécharger le rapport`}</button> <button class="b" data-geste="imprimer">${T`Imprimer`}</button></p>` : ''}` : `<p>${T`Lecture…`}</p>`;
}
// These pages read from the server once displayed.
function completer() {
  const id = app().id, fiche = f;
  if (sel.page === 'gain') api(`apps/${id}/mesures`).catch(() => null).then((m) => { mesures[id] = m; if (f === fiche) rapport(); });
  const lu = $('.fiche-app :is(.versions, .suivi)');
  if (lu) (async () => { if (f.sale || enCours) await pousser(); await (sel.page === 'suivi' ? panneauSuivi(lu, id) : panneauVersions(lu, id, { relire: relireFiche, page: ouvrirPage })); })().catch((e) => { if (lu.isConnected) lu.innerHTML = `<p class="souci">${esc(e.message)}</p>`; });
  if (!$('.fiche-app .gens')) return;
  if (sel.page === 'equipe') { const z = $('.fiche-app .gens'); panneauEquipe(z, id).catch((e) => { if (z.isConnected) z.innerHTML = `<p class="souci">${esc(e.message)}</p>`; }); }
  if (sel.page === 'utilisateurs') { const z = $('.fiche-app .gens'); (async () => { if (f.sale || enCours) await pousser(); await panneauUtilisateurs(z, id, (n) => { fiche.utilisateurs = n; }); })().catch((e) => { if (z.isConnected) z.innerHTML = `<p class="souci">${esc(e.message)}</p>`; }); }
}
// A merge, a restored version or a changed mode: the editor takes back what the server kept.
async function relireFiche() {
  const fiche = f, avant = f.version, r = await api(`apps/${app().id}`); if (f !== fiche) return; Object.assign(f, r); if (r.version !== avant) { passe = []; futur = []; }
  if (!app().ecrans.some((x) => x.id === sel.ecran)) sel.ecran = app().ecrans[0].id;
  if (!app().processus.some((x) => x.id === sel.processus)) sel.processus = app().processus[0]?.id;
  remettreEssai(); rafraichir(false); relireDonnees(); lireSources();
}
function reglages() {
  const auCentre = sel.quoi === 'app', z = $(auCentre ? '.fiche-app' : '.droite'); if (!z) return; $(auCentre ? '.droite' : '.fiche-app').innerHTML = ''; cibles = []; let h = ''; const a = app(), tables = parNom(a.tables);
  const b = sel.quoi === 'bloc' && ecran().blocs.find((x) => x.id === sel.bloc), p = proc(), n = sel.quoi === 'noeud' && p?.noeuds.find((x) => x.id === sel.noeud);
  if (b) h = reglagesBloc(b, tables);
  else if (n) h = reglagesNoeud(n, p);
  else if (sel.quoi === 'lien') h = `<h2>${T`Lien`}</h2><p class="aide">${T`Tirez un cordon depuis une prise ronde pour changer la suite d’une étape.`}</p>${actions(['oter', T`Supprimer le lien`, 1])}`;
  else if (sel.quoi === 'processus' && p) h = `<h2>${T`Processus`}</h2>${f.problemes.filter((q) => q.processus === p.id && !q.noeud).map((q) => `<p class="souci">${esc(q.quoi)}</p>`).join('')}${ligne(T`Nom`, p, 'nom')}${menu(T`Table des dossiers`, p, 'table', tables)}<p class="aide">${p.noeuds.some((x) => x.chaque) ? T`Il démarre à heure fixe. Ajoutez des étapes avec les boutons au-dessus du schéma.` : T`Il démarre quand un formulaire relié à ce processus est envoyé. Ajoutez des étapes avec les boutons au-dessus du schéma.`}</p>${actions(['oter-processus', T`Supprimer le processus`, 1])}`;
  else if (sel.quoi === 'ecran') { const e = ecran(); h = `<h2>${T`Écran`}</h2>${ligne(T`Nom`, e, 'nom')}<h3>${T`Visible par`}</h3>${a.roles.map((x) => appartenir(x, e, 'roles', x)).join('')}<p class="aide">${T`Rien de coché : visible par tous.`}</p><h3>${T`Ajouter un bloc`}</h3><p class="aide">${T`Glissez un bloc à l’endroit voulu de l’écran, ou cliquez dessus pour l’ajouter à la fin.`}</p><div class="palette">${jetonsBlocs()}</div><h3>${T`Ajouter une ligne`}</h3><div class="palette trois">${[2, 3, 4].map((n) => `<button data-geste="plus-ligne" data-n="${n}">${vignetteLigne(n)}${T`${n} colonnes`}</button>`).join('')}</div><p class="aide">${T`Glissez ensuite des blocs dans les emplacements, ou choisissez un emplacement pour y mettre un nouveau bloc.`}</p><h3>${T`Règles`}</h3><p class="aide">${T`Afficher un champ, ouvrir une fenêtre ou changer d’écran selon ce qui est saisi.`}</p><button class="b" data-geste="regles">${e.regles.length ? T`Ouvrir les règles (${e.regles.length})` : T`Ajouter des règles`}</button>${`<p class="aide">${T`Pour changer l’ordre, glissez les écrans et les blocs dans la liste de gauche, ou les blocs dans l’aperçu. Déposez un bloc au bord d’un autre pour les mettre côte à côte. Au clavier : Alt et les flèches.`}</p>` + actions( a.ecrans.length > 1 && ['oter-ecran', T`Supprimer l’écran`, 1])}`; }
  else if (sel.quoi === 'image') h = `<h2>${PLACES[sel.image][0]}</h2><p class="aide">${PLACES[sel.image][1]}</p>${sel.image === 'cartes' ? photoCartes(ecran().blocs.find((x) => x.id === sel.bloc)) : ''}${choixImage(a, sel.image, sel.image === 'accueil' ? ['connexion'] : [])}`;
  else if (sel.quoi === 'connexion') h = `<h2>${T`Page de connexion`}</h2><p class="aide">${T`Elle s’ouvre en intégration et en production. Elle suit le modèle visuel, la couleur, le nom et la description de l’application.`}</p><h3>${PLACES.connexion[0]}</h3>${choixImage(a, 'connexion', ['accueil'])}${gere() ? `<h3>${T`Utilisateurs`}</h3><button class="b" data-choix-app="utilisateurs">${T`Gérer les utilisateurs`}</button>` : ''}`;
  else if (auCentre) h = pageApp(a);
  const y = z.scrollTop; z.innerHTML = h; vignettes(); if (lecture()) for (const x of z.querySelectorAll('input, select:not([data-langue]), textarea, button:not([data-choix-app], [data-geste=regles], [data-geste=telecharger], [data-geste=imprimer])')) x.disabled = true;
  z.scrollTop = y; if (auCentre) completer();
  const dep = $('[data-depense]', z); if (dep && f.publieLe && a.processus.some((p2) => p2.noeuds.some((x) => x.type === 'ia'))) { const id = a.id; api(`apps/${id}/mesures`).then((m) => { if (dep.isConnected) dep.textContent = T`Dépensé ce mois-ci : ${euros(m.coutDuMois)}.`; }, () => {}); }
}
// A card can carry the photo its record holds, when the table has a document field.
function photoCartes(b) {
  const cs = table(b?.table)?.champs.filter((c) => c.type === 'fichier' && !c.signature) || [];
  return `<h3>${T`Une photo par dossier`}</h3>${cs.length ? menu(T`Photo de chaque carte`, b, 'photo', { '': T`Aucune`, ...parNom(cs) }, T`Quand le document du dossier est une image, sa carte la montre dans l’application publiée.`) : `<p class="aide">${T`Ajoutez un champ « Document » à cette table pour que chaque carte montre sa propre photo.`}</p>`}<h3>${T`La même image partout`}</h3>`;
}
brancherImages(racine, (z) => (f && z.closest('.droite, .fiche-app') && !lecture() ? { objet: app(), envoyer: (c) => api(`apps/${app().id}/image`, c), poser: (place, i) => changer((a) => { const x = { ...a.images }; if (i) x[place] = i; else delete x[place]; if (Object.keys(x).length) a.images = x; else delete a.images; }) } : null));
// Who answers this application's agents, how, and up to what amount.
function reglagesIA(a) {
  const r0 = modeleDe({}, g.ia), r1 = modeleDe(a.ia, g.ia), ms = g.ia.fournisseurs[r1.fournisseur].modeles;
  return `${menu(T`Fournisseur`, a.ia, 'fournisseur', { '': T`Réglage du studio (${NOMS_IA[r0.fournisseur]})`, anthropic: 'Anthropic', openai: 'OpenAI', local: NOMS_IA.local }, '', () => { a.ia.modele = ''; })}
    ${menu(T`Modèle`, a.ia, 'modele', { '': r1.modele ? T`Par défaut (${modeleDe({ ...a.ia, modele: '' }, g.ia).modele.id})` : T`Aucun modèle connu`, ...Object.fromEntries(ms.map((m) => [m.id, m.id])) })}
    ${zone(T`Comportement`, a.ia, 'comportement', T`Valable pour tous les agents de l’application. Par exemple : reste prudent, signale tout montant qui paraît inhabituel.`, 4)}
    ${ligne(T`Budget maximal par mois, en euros`, a.ia, 'budget', T`0 : pas de limite. Au-delà, l’agent n’est plus appelé et l’étape de secours prend le relais.`, 'number').replace('<input', '<input data-zero min="0" step="any"')}
    <p class="aide" data-depense></p><a class="b" href="#/ia">${T`Réglages de l’IA du studio`}</a>`;
}
const estAval = (p, id, type, vus = new Set()) => p.liens.some((l) => l.de === id && !vus.has(l.vers) && vus.add(l.vers) && (p.noeuds.find((n) => n.id === l.vers)?.type === type || estAval(p, l.vers, type, vus)));
// Order of magnitude for one record: shared framing, instruction, record, documents and tables consulted, then the answer.
function coutAgent(n, t, m) {
  const entree = 450 + tokens(n.consigne) + tokens(app().ia.comportement) + t.champs.length * 25 + n.champs.length * 25 + (n.documents ? 3000 : 0) + n.tables.length * 1500, sortie = 500 + n.champs.length * 30;
  return { entree, sortie, euros: m ? prix(m, entree, sortie, g.ia.taux) : 0 };
}
function essayerAgent(n, p) {
  const t = table(p.table), a = app(), r1 = modeleDe(a.ia, g.ia), st = g.ia.studio;
  const d = dialogue(`<h2>${T`Essayer l’agent`}</h2><p>${T`Remplissez un dossier d’exemple. Rien n’est enregistré.`}</p><form>${t.champs.filter((c) => !n.champs.includes(c.id) && !c.formule && !c.signature && c.type !== 'lignes').map((c) => `<div class="r"><label for="es-${c.id}">${esc(c.nom)}</label>${c.type === 'long' ? `<textarea id="es-${c.id}" name="${c.id}" rows="3"></textarea>` : c.type === 'choix' ? `<select id="es-${c.id}" name="${c.id}"><option></option>${c.options.map((o) => `<option>${esc(o)}</option>`).join('')}</select>` : `<input id="es-${c.id}" name="${c.id}" type="${{ nombre: 'number', date: 'date', ouinon: 'checkbox', fichier: 'file' }[c.type] || 'text'}" step="any"${c.type === 'fichier' ? ' accept=".pdf,.png,.jpg,.jpeg,.webp"' : ''}>`}</div>`).join('')}
    <div class="r"><label for="es-avec">${T`Répondre avec`}</label><select id="es-avec"><option value="studio">${esc(T`L’IA du studio (${NOMS_IA[st.fournisseur]}${st.modele ? `, ${st.modele}` : ''})`)}</option><option value="agents">${esc(T`L’IA des agents (${NOMS_IA[r1.fournisseur]}, ${r1.modele?.id || '?'})`)}</option></select></div>${n.tables.length ? `<p class="aide">${T`Les tables consultées ne sont pas lues pendant cet essai.`}</p>` : ''}
    <div class="resultat" role="status"></div><div class="fin"><button type="button" class="b" data-fin>${T`Fermer`}</button><button class="b fort">${T`Essayer`}</button></div></form>`);
  $('form', d).onsubmit = async (ev) => {
    ev.preventDefault(); const b = $('.fort', d), z = $('.resultat', d), dossier = {}; b.disabled = true; z.textContent = T`L’agent travaille…`;
    try {
      for (const c of t.champs) { const el = $(`[name="${c.id}"]`, d); if (!el) continue; if (c.type === 'fichier') { if (el.files[0]) dossier[c.id] = await lireFichier(el.files[0]); } else if (c.type === 'ouinon') dossier[c.id] = el.checked; else if (el.value !== '') dossier[c.id] = c.type === 'nombre' ? Number(el.value) : el.value; }
      const q = await api('ia/essai', { app: a, processus: p.id, noeud: n.id, dossier, avec: $('#es-avec', d).value });
      z.innerHTML = `<h3>${T`Proposition`}</h3>${q.reponses.length ? `<dl>${q.reponses.map((x) => `<div><dt>${esc(x.nom)}</dt><dd>${esc(x.valeur === true ? T`Oui` : x.valeur === false ? T`Non` : x.valeur)}</dd></div>`).join('')}</dl>` : ''}<p>${esc(q.explication)}</p>${q.cout === null ? '' : `<p class="aide">${T`${nombre(q.entree)} tokens lus, ${nombre(q.sortie)} écrits, soit environ ${euros(q.cout)}.`}</p>`}`;
    } catch (e) { z.innerHTML = `<p class="souci">${esc(e.message)}</p>`; } finally { b.disabled = false; }
  };
}
async function allegerConsigne(n) {
  if (!n.consigne.trim()) { dire(T`Écrivez d’abord la consigne.`, true); return; }
  const fiche = f, texte = n.consigne; dire(T`L’IA raccourcit la consigne…`);
  let x; try { x = await api('ia/alleger', { texte }); } catch (e) { dire(e.message, true); return; } if (f !== fiche) return;
  const a = tokens(texte), b = tokens(x.texte); if (b >= a) { dire(T`Cette consigne est déjà courte.`); return; }
  const m = modeleDe(app().ia, g.ia).modele, d = dialogue(`<h2>${T`Une consigne plus courte`}</h2><p>${T`Environ ${nombre(b)} tokens au lieu de ${nombre(a)}, soit ${nombre((1 - b / a) * 100)} % de moins.`}${m?.entree ? ` ${T`Pour 1 000 dossiers, vous économisez environ ${euros(prix(m, a - b, 0, g.ia.taux) * 1000)}.`}` : ''}</p><h3>${T`Avant`}</h3><p class="texte">${esc(texte)}</p><h3>${T`Après`}</h3><p class="texte">${esc(x.texte)}</p>${x.perdu ? `<p><strong>${T`À vérifier :`}</strong> ${esc(x.perdu)}</p>` : ''}<div class="fin"><button class="b" data-fin>${T`Garder l’ancienne`}</button><button class="b fort" data-ok>${T`Utiliser la nouvelle`}</button></div>`);
  $('[data-ok]', d).onclick = () => { d.close(); changer((ap) => { for (const p of ap.processus) for (const k of p.noeuds) if (k === n) k.consigne = x.texte; }); };
}
const jetonsBlocs = () => Object.entries(BLOCS).filter(([k]) => k !== 'vide').map(([k, v]) => `<button data-geste="plus-bloc" data-type="${k}">${vignetteBloc(k)}${v}</button>`).join('');
// Position of an element in its row. "l": the list it belongs to; "fait" receives what has to change.
function reglagesPlace(l, x, champ) {
  const o = { largeur: String(x.largeur || '') }, seul = ligneDe(l, x).length < 2, i = l.indexOf(x), b = champ && ecran().blocs.find((k) => k.id === sel.bloc);
  const fait = () => { const n = Number(o.largeur); if (champ) placer(b, (p) => elargir(p, p.find((k) => k.id === x.id), n)); else elargir(l, x, n); };
  return `<h3>${T`Disposition`}</h3>${menu(T`Largeur`, o, 'largeur', { '': seul ? T`Toute la ligne` : T`Partagée avec la ligne`, 2: T`Un sixième`, 3: T`Un quart`, 4: T`Un tiers`, 6: T`La moitié`, 8: T`Deux tiers`, 9: T`Trois quarts`, ...(seul ? {} : { 12: T`Toute la ligne` }) }, '', fait)}
    <div class="jetons">${i > 0 && ligneDe(l, x)[0] === x ? `<button data-geste="cote">${T`Mettre à côté du précédent`}</button>` : ''}${champ ? '' : `<button data-geste="colonne">${T`Ajouter une colonne à droite`}</button>`}${seul ? '' : `<button data-geste="seul">${T`Seul sur sa ligne`}</button>`}</div>
    <p class="aide">${champ ? T`Glissez le champ dans l’aperçu pour le déplacer. Au bord d’un autre champ, il se met à côté.` : T`Glissez le bloc dans l’aperçu pour le déplacer. Au bord d’un autre bloc, il se met à côté.`} ${T`Sur un téléphone, tout s’empile.`}</p>`;
}
// A field picked in the preview: its settings, without going through the table.
function reglagesChamp(b, t, c) {
  const sorte = c.signature ? 'signature' : c.formule ? 'calcul' : c.type, autres = champsDe(b, t).length > 1; let h = `<h2>${T`Champ`}</h2>${souci('table', t.id)}${t.partage ? `<p><strong>${esc(c.nom)}</strong></p>` : ligne(T`Nom`, c, 'nom')}<p class="aide">${T`Type : ${CHAMPS[sorte]}`}</p>`;
  if (t.partage) h += `<p class="aide">${T`Ce champ se règle dans l’application qui partage la source.`}</p>`;
  else if (c.type !== 'ouinon' && !c.formule) h += coche(T`Obligatoire`, c, 'requis');
  if (c.type === 'choix' && !t.partage) h += r(T`Choix possibles, un par ligne`, `<textarea rows="5" data-lignes data-r="${lier(c, 'options')}">${esc((c.options || []).join('\n'))}</textarea>`);
  if (c.type === 'fiche' && !t.partage) h += menu(T`Proposer les lignes de`, c, 'source', parNom(app().tables), T`Le premier champ de cette table sert de libellé.`);
  if (sorte === 'fichier') { const v = essai.saisies?.[b.id]?.[c.id]; h += `<div class="r"><label for="essai-doc">${T`Document d’essai, facultatif`}</label><input type="file" id="essai-doc" data-essai-doc accept=".pdf,.png,.jpg,.jpeg,.webp"><small>${v?.nom ? esc(T`Dans l’aperçu : ${v.nom}`) : T`Il sert seulement à essayer le formulaire dans l’aperçu.`}</small></div>`; }
  const l = b.dispo?.length ? placesDe(b, champsDe(b, t)) : champsDe(b, t).map((x) => ({ id: x.id }));
  return `${h}${reglagesPlace(l, l.find((x) => x.id === c.id), true)}${reglesDe(sel.champ, T`Règles du champ « ${esc(c.nom)} »`)}${actions(['voir-formulaire', T`Réglages du formulaire`], ['voir-table', T`Ouvrir dans les données`], autres && ['retirer-champ', T`Retirer du formulaire`, 1])}`;
}
function reglagesBloc(b, tables) {
  const choisi = b.type === 'formulaire' && sel.champ?.startsWith(`${b.id}.`) && table(b.table)?.champs.find((c) => `${b.id}.${c.id}` === sel.champ); if (choisi) return reglagesChamp(b, table(b.table), choisi);
  if (b.type === 'vide') return `<h2>${BLOCS.vide}</h2><p class="aide">${T`Glissez un bloc ici, ou choisissez ce que vous voulez y mettre. Laissé tel quel, il garde une place vide dans la ligne.`}</p><h3>${T`Mettre ici`}</h3><div class="palette">${jetonsBlocs()}</div>${reglagesPlace(ecran().blocs, b)}${actions(['oter-bloc', T`Supprimer`, 1])}`;
  const a = app(), t = table(b.table), i = ecran().blocs.indexOf(b); let h = `<h2>${BLOCS[b.type]}</h2>${souci('bloc', b.id)}`;
  h += b.type === 'texte' ? zone(T`Texte`, b, 'texte', '', 5) : ligne({ chiffre: T`Libellé`, bouton: T`Texte du bouton` }[b.type] || T`Titre`, b, 'texte');
  if ('table' in b) h += menu(T`Table`, b, 'table', tables, '', () => { if (b.champs) b.champs = []; delete b.dispo; if ('processus' in b) b.processus = a.processus.find((p) => p.table === b.table)?.id || ''; if ('champ' in b) b.champ = ''; if ('groupe' in b) b.groupe = 'statut'; });
  if (b.type === 'formulaire') h += menu(T`Après l’envoi`, b, 'processus', { '': T`Enregistrer seulement`, ...parNom(a.processus.filter((p) => p.table === b.table)) }, T`Un processus ajoute des étapes : validation, statut, e-mail…`) + ligne(T`Texte du bouton`, b, 'action');
  if (b.type === 'bouton') h += menu(T`Ouvre l’écran`, b, 'vers', parNom(a.ecrans));
  if (b.type === 'liste') h += menu(T`Présentation`, b, 'vue', { cartes: T`Cartes`, tableau: T`Tableau`, colonnes: T`Colonnes par statut`, calendrier: T`Calendrier` }, '', () => { if (b.vue === 'calendrier') b.date = t?.champs.find((c) => c.type === 'date')?.id || ''; else delete b.date; }) + (b.vue !== 'calendrier' ? '' : t?.champs.some((c) => c.type === 'date') ? menu(T`Placer selon la date`, b, 'date', parNom(t.champs.filter((c) => c.type === 'date'))) : `<p class="souci">${T`Ajoutez d’abord un champ « Date » à cette table.`}</p>`) + coche(T`Seulement les dossiers du profil connecté`, b, 'miens');
  if (b.type === 'graphique') h += menu(T`Présentation`, b, 'vue', { barres: T`Barres`, parts: T`Parts d’un total`, courbe: T`Évolution dans le temps` }) + (b.vue === 'courbe' ? '' : menu(T`Regrouper par`, b, 'groupe', { statut: T`Statut`, ...parNom((t?.champs || []).filter((c) => !['long', 'fichier', 'date', 'nombre', 'lignes'].includes(c.type))) }));
  if (['chiffre', 'graphique'].includes(b.type)) h += menu(T`Calcul`, b, 'calcul', { nombre: T`Nombre de dossiers`, somme: T`Somme`, moyenne: T`Moyenne` }) + (b.calcul === 'nombre' ? '' : menu(T`Champ`, b, 'champ', parNom((t?.champs || []).filter((c) => c.type === 'nombre')))) + ligne(T`Unité`, b, 'unite');
  if (b.type === 'liste' && b.vue === 'cartes' && a.modele === 'galerie') h += `<button class="b" data-geste="image-cartes">${T`Images des cartes`}</button>`;
  if ('filtre' in b) h += ligne(T`Seulement avec le statut`, b, 'filtre', T`Vide : tous les statuts.`);
  if (b.champs && t) h += `<h3>${T`Champs affichés`}</h3>${t.champs.map((c) => appartenir(c.nom, b, 'champs', c.id)).join('')}<p class="aide">${T`Rien de coché : tous les champs.`}</p>`;
  if (b.type === 'formulaire' && t) h += `<h3>${T`Disposition des champs`}</h3><div class="jetons">${[1, 2, 3].map((n) => `<button data-geste="colonnes" data-n="${n}">${n === 1 ? T`1 colonne` : T`${n} colonnes`}</button>`).join('')}${b.dispo ? `<button data-geste="colonnes" data-n="0">${T`Comme le modèle`}</button>` : ''}</div><p class="aide">${T`Pour régler un seul champ, sa place ou ses règles, cliquez dessus dans l’aperçu.`}</p>`;
  h += reglagesPlace(ecran().blocs, b) + reglesDe(b.id, T`Règles`);
  return h + actions(i > 0 && ['bloc-haut', T`Monter`], i < ecran().blocs.length - 1 && ['bloc-bas', T`Descendre`], ['oter-bloc', T`Supprimer`, 1]);
}
// Optional settings of a task: several people, due date, email.
function suiviTache(n) {
  const autres = app().roles.filter((x) => x !== n.role), nb = (nom, k, aide) => ligne(nom, n, k, aide, 'number').replace('<input', `<input data-zero${k === 'delai' ? ' data-refaire' : ''} min="0"`);
  return `${autres.length ? `<h3>${T`Demander aussi, en même temps`}</h3>${autres.map((x) => appartenir(x, n, 'autres', x)).join('')}${n.autres?.length ? menu(T`La demande est acceptée quand`, n, 'accord', { '': T`tous ont accepté`, un: T`un seul a accepté` }) : ''}` : ''}
    <h3>${T`Échéance`}</h3>${nb(T`Répondre en`, 'delai', n.delai ? '' : T`0 : pas d’échéance.`)}${n.delai ? menu(T`Unité`, n, 'unite', UNITES) + nb(T`Nombre de relances`, 'relances', T`Une relance à chaque échéance dépassée.`) + menu(T`Sans réponse, confier à`, n, 'remplacant', { '': T`Personne d’autre`, ...Object.fromEntries(autres.map((x) => [x, x])) }) : ''}
    <h3>${T`Prévenir`}</h3>${coche(T`Envoyer un e-mail aux personnes concernées`, n, 'prevenir')}${n.prevenir ? ligne(T`Expéditeur`, n, 'expediteur', T`Une adresse autorisée par le compte SMTP de n8n.`) : ''}<p class="aide">${n.prevenir ? T`Le message part à l’adresse e-mail de chaque personne qui a ce profil.` : T`La tâche est toujours signalée dans l’application.`}</p>`;
}
// When the process starts: when a form is submitted, or on a schedule.
function reglagesDepart(n, t) {
  const h = menu(T`Il démarre quand`, n, 'chaque', FREQUENCES, '', () => { if (n.chaque) Object.assign(n, { heure: n.heure || '08:00', sur: n.sur || 'dossiers', filtre: n.filtre || '', fuseau: n.fuseau || Intl.DateTimeFormat().resolvedOptions().timeZone, jours: n.chaque === 'semaine' ? n.jours || [1] : undefined, jour: n.chaque === 'mois' ? n.jour || 1 : undefined }); else for (const k of ['chaque', 'heure', 'jours', 'jour', 'sur', 'filtre', 'fuseau']) delete n[k]; });
  if (!n.chaque) return `${h}<p class="aide">${T`Le dossier est enregistré avec le statut « Nouveau », puis les étapes s’enchaînent.`}</p>`;
  return h + (n.chaque === 'semaine' ? `<h3>${T`Jours`}</h3><div class="jours">${JOURS.map((x, i) => appartenir(x, n, 'jours', i + 1)).join('')}</div>` : '') + (n.chaque === 'mois' ? menu(T`Le`, n, 'jour', Object.fromEntries(Array.from({ length: 28 }, (_, i) => [i + 1, String(i + 1)])), T`Du 1 au 28, pour exister tous les mois.`) : '')
    + ligne(T`À`, n, 'heure', T`Heure de ${n.fuseau || Intl.DateTimeFormat().resolvedOptions().timeZone}.`, 'time') + menu(T`Il travaille sur`, n, 'sur', { dossiers: T`Les dossiers déjà enregistrés`, nouveau: T`Un nouveau dossier vide` }, n.sur === 'nouveau' ? '' : T`Les étapes sont suivies une fois pour chaque dossier.`)
    + (n.sur === 'nouveau' ? '' : ligne(T`Seulement avec le statut`, n, 'filtre', n.filtre ? '' : T`Vide : tous les dossiers de la table, à chaque passage.`))
    + `<p class="aide">${T`Il partira seul une fois l’application publiée.`}</p>${actions(['lancer', T`Essayer maintenant dans l’aperçu`])}`;
}
function reglagesNoeud(n, p) {
  const t = table(p.table), champs = parNom(t?.champs || []), textes = parNom((t?.champs || []).filter((c) => ['texte', 'long', 'choix'].includes(c.type))), jetons = (k) => `<div class="jetons" role="group" aria-label="${T`Insérer un champ`}">${(t?.champs || []).map((c) => `<button data-geste="inserer" data-cle="${k}" data-champ="${esc(c.id)}">${esc(c.nom)}</button>`).join('')}</div>`;
  const avecChamps = (html, k) => html.replace(/<\/div>$/, `${jetons(k)}</div>`);
  let h = `<h2>${NOEUDS[n.type][0]}</h2>${f.problemes.filter((q) => q.processus === p.id && q.noeud === n.id).map((q) => `<p class="souci">${esc(q.quoi)}</p>`).join('')}`;
  if (n.type === 'depart') h += reglagesDepart(n, t);
  if (n.type === 'tache') h += avecChamps(zone(T`Ce qu’il faut décider`, n, 'titre', '', 2), 'titre') + menu(T`Attribuée au profil`, n, 'role', Object.fromEntries(app().roles.map((x) => [x, x])), n.delai ? '' : T`Le processus attend sa réponse, sans limite de temps.`) + suiviTache(n);
  if (n.type === 'condition') h += menu(T`Champ`, n, 'champ', { ...champs, statut: T`Statut` }) + menu(T`Comparaison`, n, 'operateur', OPERATEURS) + (['vide', 'rempli'].includes(n.operateur) ? '' : ligne(T`Valeur`, n, 'valeur', t?.champs.find((c) => c.id === n.champ)?.type === 'ouinon' ? T`Écrivez oui ou non.` : ''));
  if (n.type === 'attente') h += ligne(T`Durée`, n, 'duree', '', 'number') + menu(T`Unité`, n, 'unite', UNITES);
  if (n.type === 'statut') h += ligne(T`Nouveau statut`, n, 'valeur', T`Visible dans les listes et le suivi.`);
  if (n.type === 'modifier') h += menu(T`Champ`, n, 'champ', parNom((t?.champs || []).filter((c) => !c.formule && !['lignes', 'fichier'].includes(c.type)))) + avecChamps(zone(T`Nouvelle valeur`, n, 'valeur', '', 2), 'valeur');
  if (n.type === 'journal') h += avecChamps(zone(T`Note`, n, 'message'), 'message');
  if (n.type === 'email') h += ligne(T`Expéditeur`, n, 'expediteur', T`Une adresse autorisée par le compte SMTP de n8n.`) + avecChamps(ligne(T`Destinataire`, n, 'a'), 'a') + ligne(T`Objet`, n, 'objet') + avecChamps(zone(T`Message`, n, 'message', '', 6), 'message');
  if (n.type === 'http') h += menu(T`Méthode`, n, 'methode', { GET: 'GET', POST: 'POST', PUT: 'PUT', PATCH: 'PATCH', DELETE: 'DELETE' }) + avecChamps(ligne(T`Adresse`, n, 'url', T`Sauf GET et DELETE, le dossier est envoyé en JSON.`), 'url') + menu(T`Garder la réponse dans`, n, 'champ', { '': T`Ne pas garder`, ...textes });
  if (n.type === 'ia') {
    const { fournisseur, modele: m } = modeleDe(app().ia, g.ia), c = coutAgent(n, t, m), remplis = (t?.champs || []).filter((k) => !k.formule && !['fiche', 'fichier', 'lignes'].includes(k.type)), autresTables = app().tables.filter((x) => x !== t);
    if (!estAval(p, n.id, 'tache')) h += `<p class="souci">${T`Personne ne valide cette proposition. Ajoutez une tâche humaine après l’agent.`}</p>`;
    h += avecChamps(zone(T`Consigne`, n, 'consigne', T`Dites ce que l’agent doit lire, chercher et proposer. Il reçoit déjà tout le dossier.`, 7), 'consigne') + actions(['essayer', T`Essayer l’agent`], ['alleger', T`Raccourcir la consigne`])
      + `<h3>${T`Champs à remplir`}</h3>${remplis.map((k) => appartenir(k.nom, n, 'champs', k.id)).join('')}<p class="aide">${T`Rien de coché : l’agent écrit seulement son avis dans le suivi.`}</p><h3>${T`Ce qu’il peut lire`}</h3>${t?.champs.some((k) => k.type === 'fichier' && !k.signature) ? coche(T`Les documents joints au dossier`, n, 'documents') : `<p class="aide">${T`Pour lire une facture, ajoutez à la table un champ « Document ».`}</p>`}${autresTables.map((x) => appartenir(T`Table « ${x.nom} »`, n, 'tables', x.id)).join('')}
      <h3>${T`Coût estimé`}</h3><p class="aide">${m ? (m.entree || m.sortie ? T`Environ ${euros(c.euros)} par dossier avec ${m.id} (${nombre(c.entree)} tokens lus, ${nombre(c.sortie)} écrits).` : T`${m.id} (${NOMS_IA[fournisseur]}) : aucun coût compté.`) : T`Aucun modèle n’est indiqué pour ${NOMS_IA[fournisseur]}.`}</p>${m?.entree ? `<details><summary>${T`Comparer les modèles, pour 1 000 dossiers`}</summary><table>${Object.values(g.ia.fournisseurs).flatMap((x) => x.modeles).filter((x) => x.entree).map((x) => `<tr><td>${esc(x.id)}</td><td class="n">${euros(coutAgent(n, t, x).euros * 1000)}</td></tr>`).join('')}</table></details>` : ''}`;
  }
  const autres = Object.fromEntries(p.noeuds.filter((x) => x !== n && x.type !== 'depart').map((x) => [x.id, (x.type === 'tache' ? resumer(x, t) : `${NOEUDS[x.type][0]} : ${resumer(x, t)}`).slice(0, 60)]));
  h += `<h3>${T`Ensuite`}</h3>${sortiesDe(n).map(([k, nom]) => { const v = p.liens.filter((l) => l.de === n.id && l.sortie === k), id = `suite-${k}`; return `<div class="r"><label for="${id}">${nom ? T`Si « ${nom} »` : T`Étape suivante`}</label><select id="${id}" data-suite="${k}">${options({ '': T`Fin du processus`, ...autres }, v[0]?.vers)}</select>${v.length > 1 ? `<small>${T`${v.length} étapes partent d’ici en parallèle.`}</small>` : ''}</div>`; }).join('')}`;
  return h + (n.type === 'depart' ? '' : actions(['oter', T`Supprimer l’étape`, 1]));
}
racine.addEventListener('input', (ev) => {
  const el = ev.target; if (!el.closest('.droite, .fiche-app') || el.dataset.r === undefined || el.type === 'checkbox' || el.tagName === 'SELECT') return;
  const { objet, cle } = cibles[el.dataset.r];
  changer(() => { objet[cle] = 'lignes' in el.dataset ? el.value.split('\n').map((x) => x.trim()).filter(Boolean) : el.type === 'number' ? ('zero' in el.dataset ? Math.max(Number(el.value) || 0, 0) : Number(el.value) || 1) : el.value; }, { cle: `${el.dataset.r}${sel.quoi}${sel.quoi === 'app' ? sel.page : sel.noeud || sel.bloc || ''}`, reglages: false });
});
racine.addEventListener('change', (ev) => {
  const el = ev.target; if (!el.closest('.droite, .fiche-app')) return; const id = el.id;
  if (el.dataset.suite) {
    const de = sel.noeud, s = el.dataset.suite;
    if (el.value) relier(de, s, el.value); else changer(() => { const p = proc(); p.liens = p.liens.filter((l) => !(l.de === de && l.sortie === s)); });
    reglages();
  } else if (el.dataset.profil !== undefined) {
    const i = Number(el.dataset.profil), v = el.value.trim(), avant = app().roles[i]; if (!v || app().roles.includes(v)) { el.value = avant; return; }
    changer((a) => { a.roles[i] = v; for (const e of a.ecrans) { e.roles = e.roles.map((x) => (x === avant ? v : x)); for (const r of e.regles) for (const c of r.si) if (c.sujet === 'profil' && c.valeur === avant) c.valeur = v; } for (const p of a.processus) for (const n of p.noeuds) { if (n.role === avant) n.role = v; if (n.remplacant === avant) n.remplacant = v; if (n.autres) n.autres = n.autres.map((x) => (x === avant ? v : x)); } if (essai.role === avant) essai.role = v; });
  } else if (el.dataset.r !== undefined && (el.type === 'checkbox' || el.tagName === 'SELECT')) {
    const { objet, cle, apres } = cibles[el.dataset.r];
    changer(() => { if (cle === 'prevenir' && el.checked && !objet.expediteur) objet.expediteur = app().processus.flatMap((p) => p.noeuds).find((x) => x.expediteur)?.expediteur || ''; if (el.dataset.dans !== undefined) { const v = el.dataset.dans; const l = objet[cle] || []; objet[cle] = el.checked ? [...l, cle === 'jours' ? Number(v) : v] : l.filter((x) => String(x) !== v); } else objet[cle] = el.type === 'checkbox' ? el.checked : el.value; apres?.(); });
    if (id) document.getElementById(id)?.focus();
  } else if ('refaire' in el.dataset) { const { objet } = cibles[el.dataset.r]; if (objet.delai && !objet.unite) objet.unite = 'days'; if (Number(el.defaultValue) > 0 !== objet.delai > 0) { reglages(); const c = $('.droite [data-refaire]'); (objet.delai ? c?.closest('.r').nextElementSibling?.querySelector('select') : c)?.focus(); } }
});
// A trial document is chosen in the settings: in the preview, a click serves to configure the field.
racine.addEventListener('change', async (ev) => {
  if (!ev.target.matches('[data-essai-doc]')) return; const x = ev.target.files[0], [bloc, c] = sel.champ.split('.'); if (!x) return; if (x.size > 8e6) { dire(T`Ce document dépasse 8 Mo.`, true); return; }
  const v = await lireFichier(x).catch(() => null); if (!v) { dire(T`Ce document est illisible.`, true); return; } ((essai.saisies ||= {})[bloc] ||= {})[c] = v; apercu(); reglages();
});
racine.addEventListener('click', (ev) => {
  const pg = ev.target.closest(':is(.haut, .fiche-app, .droite) [data-choix-app]'); if (pg) { const k = pg.dataset.choixApp, haut = pg.closest('.haut'); ouvrirPage(k); if (haut) $(`.haut [data-choix-app=${k}]`)?.focus(); return; }
  const m = ev.target.closest('.fiche-app [data-modele]')?.dataset.modele; if (m) { if (m !== app().modele) changer((a) => { a.modele = m; }); $(`.fiche-app [data-modele="${m}"]`).focus({ preventScroll: true }); return; }
  const el = ev.target.closest(':is(.droite, .fiche-app) [data-geste]'); if (!el) return; const { geste, i } = el.dataset, e = ecran(), b = e.blocs.find((x) => x.id === sel.bloc);
  const G = {
    lancer: () => { const n = sim.lancer(app(), proc()); apercu(); schema(); dire(n > 1 ? T`${n} dossiers suivis dans l’aperçu.` : n ? T`Un dossier suivi dans l’aperçu.` : T`Aucun dossier ne correspond : rien à faire.`); },
    oter: () => supprimer(), essayer: () => essayerAgent(proc().noeuds.find((x) => x.id === sel.noeud), proc()), alleger: () => allegerConsigne(proc().noeuds.find((x) => x.id === sel.noeud)),
    regles: () => ouvrirRegles(), imprimer: () => print(), telecharger: () => telechargerGain(app(), mesures[app().id]),
    estimer: () => occuper(el, T`L’IA estime…`, async () => { const fiche = f; await pousser(); const x = await api(`apps/${fiche.app.id}/estimer`, {}); hypotheses[fiche.app.id] = x.hypotheses; if (f === fiche) changer((a) => { a.gain.avant = Math.max(Math.round(x.avant), 0); a.gain.apres = Math.max(Math.round(x.apres), 0); }); }),
    'oter-processus': () => changer((a) => { const p = proc(); a.processus = a.processus.filter((x) => x !== p); for (const x of a.ecrans) for (const k of x.blocs) if (k.processus === p.id) k.processus = ''; sel = { ...sel, quoi: 'ecran', processus: null, noeud: null }; }),
    'plus-ligne': () => { changer((a) => { const vides = lignesVides(a, Number(el.dataset.n)); ajouterLigne(e.blocs, vides); sel = { ...sel, quoi: 'bloc', bloc: vides[0].id, champ: null }; }); montrerColonnes(); $('.cadre [data-choisi]')?.scrollIntoView({ block: 'nearest' }); },
    colonne: () => { let ok; changer((a) => { ok = ajouterColonne(e.blocs, b, { id: libre('vide', a.ecrans.flatMap((x) => x.blocs.map((y) => y.id))), type: 'vide', texte: '' }); if (ok) sel.bloc = e.blocs[e.blocs.indexOf(b) + 1].id; }); if (!ok) dire(T`Une ligne contient ${PAR_LIGNE} éléments au plus.`, true); montrerColonnes(); },
    cote: () => { const c = sel.champ?.split('.')[1]; let ok; changer(() => { if (c) placer(b, (l) => { ok = rejoindre(l, l.find((x) => x.id === c)); }); else ok = rejoindre(e.blocs, b); }); if (!ok) dire(T`Une ligne contient ${PAR_LIGNE} éléments au plus.`, true); montrerColonnes(); },
    seul: () => changer(() => { const c = sel.champ?.split('.')[1]; if (c) placer(b, (l) => isoler(l, l.find((x) => x.id === c))); else isoler(e.blocs, b); }),
    colonnes: () => { const n = Number(el.dataset.n); changer(() => { if (n) b.dispo = enColonnes(champsDe(b, table(b.table)), n); else delete b.dispo; }); if (n > 1) montrerColonnes(); },
    'image-cartes': () => choisir({ quoi: 'image', image: 'cartes' }),
    'voir-formulaire': () => { sel.champ = null; marquerChamp(); reglages(); }, 'voir-table': () => choisir({ quoi: 'table', table: b.table }),
    'retirer-champ': () => changer(() => { const c = sel.champ.split('.')[1]; b.champs = champsDe(b, table(b.table)).map((x) => x.id).filter((x) => x !== c); if (b.dispo) { b.dispo = rangerRangs(b.dispo.filter((x) => x.id !== c)); if (!b.dispo.length) delete b.dispo; } sel.champ = null; }),
    'plus-bloc': () => changer((a) => { const x = blocNeuf(a, el.dataset.type), place = sel.quoi === 'bloc' && b?.type === 'vide' ? b : null; e.blocs.splice(place ? e.blocs.indexOf(place) : e.blocs.length, place ? 1 : 0, { ...(place?.rang && { rang: place.rang }), ...(place?.largeur && { largeur: place.largeur }), ...x }); sel = { ...sel, quoi: 'bloc', bloc: x.id }; }),
    'oter-bloc': () => changer(() => { e.blocs = rangerRangs(e.blocs.filter((x) => x !== b)); sel.quoi = 'ecran'; }),
    'bloc-haut': () => changer(() => avancer(e.blocs, b, -1)), 'bloc-bas': () => changer(() => avancer(e.blocs, b, 1)),
    'oter-ecran': () => changer((a) => { a.ecrans = a.ecrans.filter((x) => x !== e); sel = { ...sel, quoi: 'ecran', ecran: a.ecrans[0].id }; essai.ecran = sel.ecran; }),
    'plus-profil': () => changer((a) => { let v = T`Nouveau profil`, k = 2; while (a.roles.includes(v)) v = `${T`Nouveau profil`} ${k++}`; a.roles.push(v); }),
    'oter-profil': () => changer((a) => { const [x] = a.roles.splice(i, 1); for (const y of a.ecrans) y.roles = y.roles.filter((k) => k !== x); for (const n of a.processus.flatMap((p) => p.noeuds)) { if (n.autres) n.autres = n.autres.filter((k) => k !== x); if (n.remplacant === x) n.remplacant = ''; } }),
    inserer: () => { const n = proc().noeuds.find((x) => x.id === sel.noeud), c = el.dataset.cle; changer(() => { n[c] = `${n[c]}${n[c] && !/\s$/.test(n[c]) ? ' ' : ''}{{${el.dataset.champ}}}`; }); },
  };
  G[geste]();
});

installerPanneaux({
  page: () => ouvrirPage(sel.page || 'general'),
  change: () => { if (!f || !$('.s')) return; if (petit() && !['ecran', 'table', 'app', 'connexion'].includes(sel.quoi)) choisir({ quoi: 'ecran', regle: null }); else rafraichir(true); },
});

/* ---------- navigation ---------- */
let suivis = false;
async function aller() {
  try {
    if (f && (f.sale || enCours)) await pousser();
    Object.assign(session, await api('session')); if (!session.compte || !session.relie) { quitter(); f = null; pageEntree(); return; }
    if (!suivis) { suivis = true; suivre({ appliquer: appliquerTravail, fini: travailFini, change: travailChange, ouverte: () => f?.app.id }); }
    const id = decodeURIComponent(location.hash.slice(1)); quitter(); if (id.startsWith('/')) { f = null; const [, page, x, y] = id.split('/'); if (!['catalogue', 'importer'].includes(page)) oublierGroupe(); if (x && page in PAGES) { await ouvrir(x); ouvrirPage(page); } else if (page === 'ia') await pageIA(); else if (page === 'outils') await pageOutils(); else if (page === 'sauvegardes') await pageSauvegardes(); else if (page === 'groupes') await (x ? pageGroupe(x, { galerie }) : pageGroupes()); else if (page === 'importer') pageImporter({ schemaLu, galerie }); else if (page === 'catalogue') pageCatalogue(x, y, { schemaLu, galerie }); else location.hash = ''; } else if (id) { oublierGroupe(); await ouvrir(id); } else { oublierGroupe(); f = null; g = await api('etat'); pageAccueil(g, { galerie }); }
  } catch (e) { dire(e.message, true); if (location.hash) location.hash = ''; }
}
window.addEventListener('hashchange', aller);
const retour = new URLSearchParams(location.search).get('n8n');
if (retour) { const id = sessionStorage.getItem('reprendre') || ''; sessionStorage.removeItem('reprendre'); history.replaceState(null, '', `/studio${id ? `#${id}` : ''}`); setTimeout(() => dire(retour === 'ok' ? T`Le studio est relié à n8n. Vous pouvez publier.` : retour, retour !== 'ok'), 300); }
aller();
