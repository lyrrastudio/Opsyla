// The page at the root: what Opsyla is, shown with real screens drawn by the studio's own code, not with pictures.
import { esc, MODELES } from './rendu.js';
import { LOGO } from './marque.js';
import { ic } from './icones.js';
import { T, LANGUE, $, racine, menuLangue, changerLangue } from './commun.js';
import { APPLICATIONS, construire } from './catalogue-apps.js';
import { donnees, vue } from './vitrine.js';

const DEPOT = 'https://github.com/lyrrastudio/Opsyla';
const EXEMPLES = [
  ['retours', T`Retours clients`, T`Le service client enregistre les retours, l’entrepôt contrôle le colis et le responsable valide au-delà de 200 €.`],
  ['prospects', T`Prospects`, T`Un agent IA lit chaque nouveau prospect et lui donne une note. Un commercial confirme avant le premier appel.`],
  ['arrivees', T`Nouveaux collègues`, T`Les RH annoncent une arrivée, l’informatique prépare le poste et le responsable organise la première semaine.`],
].map(([id, nom, phrase]) => { const m = APPLICATIONS.find((a) => a.id === id), app = construire(m, { langue: LANGUE, expediteur: 'contact@example.com' }); return { m, app, nom, phrase }; });

const OPERATEURS = { egal: '=', different: '≠', superieur: '>', inferieur: '<' }, UNITES = { minutes: T`minutes`, hours: T`heures`, days: T`jours` };
// The accepted path of a process, as a short row of steps filled with the first record.
function etapes({ m, app }) {
  const t = app.tables[0], l = donnees(m, app).tables[t.id][0], remplir = (s) => String(s || '').replace(/\{\{(\w+)\}\}/g, (_, c) => l[c] ?? '');
  const dire = { depart: () => ['depart', 'depart', T`Départ`, T`Un formulaire est envoyé`], ia: () => ['ia', 'agent', T`Agent IA`, T`Lit la demande et propose`], tache: (n) => ['tache', 'personne', n.role, remplir(n.titre)], condition: (n) => ['condition', 'regle', T`Condition`, `${t.champs.find((c) => c.id === n.champ)?.nom} ${OPERATEURS[n.operateur] || ''} ${n.valeur}`], statut: (n) => ['statut', 'donnees', T`Statut`, n.valeur], email: (n) => ['email', 'dehors', T`E-mail`, remplir(n.objet)], attente: (n) => ['attente', 'regle', T`Attente`, `${n.duree} ${UNITES[n.unite]}`], journal: (n) => ['journal', 'donnees', T`Note de suivi`, remplir(n.message)] };
  return app.processus[0].noeuds.filter((n) => n.id !== 'refus' && n.type !== 'journal').slice(0, 6).map((n) => dire[n.type](n));
}
const chemin = (x) => `<ol class="chemin">${etapes(x).map(([icone, genre, quoi, texte], i) => `<li class="${genre}" style="--i:${i}"><i>${ic(icone)}</i><span><b>${esc(quoi)}</b> <em>${esc(texte)}</em></span></li>`).join('')}</ol>`;

const FORCES = [
  ['formulaire', T`Des formulaires qui réagissent`, T`Un champ s’affiche, devient obligatoire ou bloque l’envoi selon ce qui est saisi, sans écrire de code.`],
  ['taches', T`Des décisions suivies`, T`Échéances, relances, remplaçant et décisions à plusieurs. Chacun voit ce qui l’attend.`],
  ['etincelle', T`Des agents IA relus par une personne`, T`L’agent lit le dossier et les documents, puis propose. Une personne valide derrière lui.`],
  ['table', T`Des données en grille`, T`Tri, filtres, saisie directe, import et export Excel ou CSV.`],
  ['utilisateurs', T`Un profil pour chacun`, T`Les profils décident des écrans visibles et des validations. Un groupe d’applications partage ses utilisateurs.`],
  ['branche', T`Des essais sans risque`, T`Chaque application a son dépôt git. Une branche est un environnement complet, en test, en intégration ou en production.`],
  ['importer', T`Vos processus existants repris`, T`Nintex, Power Automate, BPMN, SharePoint Designer et InfoPath. Vous voyez le résultat avant de créer.`],
  ['graphique', T`Un gain mesuré`, T`Le rapport compare le temps passé avec et sans l’application, d’après les dossiers réellement traités.`],
];

let choix = 0, modele = 'opsyla';
const ouvrir = (plus = '') => `<a class="b fort${plus}" href="/studio">${T`Ouvrir le studio`}</a>`;
const fenetre = (x, m) => vue(x.m, x.app, 'accueil', m);

function dessiner() {
  document.title = T`Opsyla, vos applications internes dans votre n8n`;
  racine.innerHTML = `<div class="presente">
  <header class="tete-p"><a class="enseigne" href="/" aria-label="${T`Opsyla, page de présentation`}">${LOGO}</a>
    <nav aria-label="${T`Sur cette page`}"><a href="#voir-etapes">${T`Comment ça marche`}</a><a href="#voir-apparence">${T`Apparence`}</a><a href="#voir-forces">${T`Fonctions`}</a><a href="#voir-donnees">${T`Vos données`}</a></nav>
    <div>${menuLangue()}${ouvrir()}</div></header>
  <main>
  <section class="ouverture">
    <div class="dire"><h1>${T`Décrivez l’application. Opsyla la construit.`}</h1>
      <p class="chapo">${T`Ses écrans, ses données et ses processus sont créés dans votre propre n8n. Vous ajustez, vous publiez, vos équipes s’en servent.`}</p>
      <form><label for="p-demande">${T`Quelle application vous faut-il ?`}</label><textarea id="p-demande" rows="4" maxlength="4000"></textarea><button class="b fort">${T`Créer cette application`}</button></form>
      <div class="exemples" role="group" aria-label="${T`Exemples`}">${EXEMPLES.map((x, i) => `<button type="button" data-exemple="${i}">${esc(x.nom)}</button>`).join('')}</div></div>
    <figure class="resultat"></figure>
  </section>

  <section id="voir-etapes" class="etapes-p"><h2>${T`De la phrase à l’application en service`}</h2>
    <ol><li><h3>${T`Décrivez`}</h3><p>${T`Dites qui s’en sert, ce qu’on y saisit et qui décide. L’IA propose les écrans, les données et les processus. Vous pouvez aussi partir d’une des ${APPLICATIONS.length} applications du catalogue, ou d’une page vide.`}</p></li>
      <li><h3>${T`Ajustez`}</h3><p>${T`Cliquez sur un élément de l’écran pour le régler, glissez un bloc à sa place, dessinez le processus en dessous. Tout s’essaie avant d’être publié.`}</p></li>
      <li><h3>${T`Publiez`}</h3><p>${T`Opsyla crée les tables et les workflows dans n8n, puis donne une adresse à l’application. Cette étape se fait sans IA : le même dessin donne toujours les mêmes workflows.`}</p></li></ol>
    <div class="regle-p"><h3>${T`Une règle se lit comme une phrase`}</h3><div><p class="depart"><b>${T`Quand`}</b> ${T`le montant change`}</p><p class="regle"><b>${T`Si`}</b> ${T`il dépasse 200 €`}</p><p class="donnees"><b>${T`Alors`}</b> ${T`demander l’accord du responsable`}</p></div></div>
  </section>

  <section id="voir-apparence" class="apparence-p"><div><h2>${T`${Object.keys(MODELES).length} modèles visuels, une seule couleur à choisir`}</h2><p>${T`Le contenu ne change pas : seule l’allure change. Essayez sur cette application.`}</p>
      <div class="modeles-p" role="group" aria-label="${T`Modèles visuels`}">${Object.entries(MODELES).map(([k, [nom]]) => `<button type="button" data-modele="${k}">${T(nom)}</button>`).join('')}</div><p class="dit-modele" aria-live="polite"></p></div>
    <figure class="allure"></figure></section>

  <section id="voir-forces" class="forces-p"><h2>${T`Ce que vos applications savent faire`}</h2><ul>${FORCES.map(([i, t, d]) => `<li>${ic(i)}<div><h3>${t}</h3><p>${d}</p></div></li>`).join('')}</ul></section>

  <section id="voir-donnees" class="chez-vous"><h2>${T`Vos données restent chez vous`}</h2>
    <ul><li><h3>Opsyla</h3><p>${T`Sur votre ordinateur ou votre serveur. Il garde le dessin de vos applications, leurs versions, leurs comptes et leurs documents.`}</p></li>
      <li><h3>${T`Votre n8n`}</h3><p>${T`Les tables, les dossiers, les workflows et les clés d’accès. Vous pouvez tout y ouvrir et tout y relire.`}</p></li>
      <li><h3>${T`L’IA que vous choisissez`}</h3><p>${T`Anthropic, OpenAI ou une IA locale. Elle reçoit vos demandes, le dessin de l’application et ce que vous donnez à lire aux agents.`}</p></li></ul></section>

  <section class="fin-p"><div><h2>${T`Votre première application commence par une phrase`}</h2><p>${T`Opsyla est ouvert et gratuit, sous licence Apache 2.0. Il faut un n8n en marche et un compte sur ce n8n.`}</p></div><div>${ouvrir()}<a class="b" href="${DEPOT}" target="_blank" rel="noopener">${ic('ouvrir')}${T`Voir le code sur GitHub`}</a></div></section>
  </main>
  <footer class="pied-p"><span class="enseigne">${LOGO}</span><p>${T`Développé par Lyrra Studio.`}</p></footer></div>`;
}
function montrerExemple(i, ecrire) {
  const x = EXEMPLES[choix = i]; if (ecrire) $('#p-demande').value = x.phrase;
  racine.querySelectorAll('[data-exemple]').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  $('.resultat').innerHTML = `${fenetre(x)}${chemin(x)}<figcaption>${T`Exemple du catalogue : ${esc(x.app.nom)}. Son écran d’accueil, et son processus dans n8n.`}</figcaption>`;
}
function montrerModele(k) {
  modele = k; racine.querySelectorAll('[data-modele]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.modele === k));
  $('.dit-modele').textContent = T(MODELES[k][1]); $('.allure').innerHTML = fenetre(EXEMPLES[2], k);
}
dessiner(); montrerExemple(0, true); montrerModele(modele);
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();

racine.addEventListener('click', (ev) => { const b = ev.target.closest('[data-exemple], [data-modele]'); if (!b) return; if (b.dataset.modele) montrerModele(b.dataset.modele); else montrerExemple(+b.dataset.exemple, true); });
racine.addEventListener('change', (ev) => { if (ev.target.matches('[data-langue]')) changerLangue(ev.target.value); });
// The sentence waits in this tab: the studio's home puts it in its field, after sign-in if needed.
racine.addEventListener('submit', (ev) => { ev.preventDefault(); const t = $('#p-demande').value.trim(); if (t) sessionStorage.setItem('demande', t); location.href = '/studio'; });
