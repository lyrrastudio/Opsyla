// Importing a process from another system: drop the file, see what the studio makes of it, then create the application.
import { esc, dessiner, MODELES } from './rendu.js';
import { donneesExemple } from './exemple.js';
import { T, $, api, dire, racine } from './commun.js';
import { entete } from './pages.js';
import { creerApp, rappelGroupe, reglageGroupe } from './creation.js';
import { ic } from './icones.js';
import { outils, poserPlan, oublierVues } from './toile.js';

const MAX = 17e6;
const SYSTEMES = [
  ['Nintex for SharePoint', T`Dans l’éditeur du workflow, bouton Exporter.`, '.nwf'],
  ['Nintex K2', T`Le package créé avec Package and Deployment, ou le fichier du workflow.`, '.kspx, .kprx'],
  ['Power Automate', T`Menu Exporter du flux, ou la solution qui le contient.`, '.zip, .json'],
  ['BPMN 2.0', T`L’export BPMN de Camunda, Bizagi, Signavio ou d’un autre outil de modélisation.`, '.bpmn, .xml'],
  ['SharePoint Designer', T`Le fichier du workflow, avec son fichier de règles s’il en a un.`, '.xoml, .rules, .xaml'],
  ['InfoPath', T`Le modèle de formulaire publié.`, '.xsn'],
];
const COMPTES = {
  tache: (n) => (n === 1 ? T`1 tâche` : T`${n} tâches`), condition: (n) => (n === 1 ? T`1 condition` : T`${n} conditions`), statut: (n) => (n === 1 ? T`1 changement de statut` : T`${n} changements de statut`),
  email: (n) => (n === 1 ? T`1 e-mail` : T`${n} e-mails`), modifier: (n) => (n === 1 ? T`1 champ modifié` : T`${n} champs modifiés`), attente: (n) => (n === 1 ? T`1 attente` : T`${n} attentes`),
  http: (n) => (n === 1 ? T`1 appel web` : T`${n} appels web`), journal: (n) => (n === 1 ? T`1 message de journal` : T`${n} messages de journal`),
};
const ETATS = [['complete', T`À compléter`, T`Rien ne manque.`], ['approche', T`Approché`, T`Aucune adaptation n’a été nécessaire.`], ['repris', T`Repris`, '']];
const enumerer = (l) => (l.length < 2 ? l.join('') : T`${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);
const repris = (b) => enumerer([b.champs ? (b.champs === 1 ? T`un formulaire de 1 champ` : T`un formulaire de ${b.champs} champs`) : '', ...Object.entries(COMPTES).map(([k, f]) => (b.compte[k] ? f(b.compte[k]) : ''))].filter(Boolean));
const lire = (fichier) => new Promise((ok, non) => { const l = new FileReader(); l.onload = () => ok({ nom: fichier.name, contenu: String(l.result).split(',')[1] || '' }); l.onerror = () => non(new Error(T`Le fichier « ${fichier.name} » n’a pas pu être lu.`)); l.readAsDataURL(fichier); });

export function pageImporter({ schemaLu, galerie }) {
  let fichiers = [], r = null, nom = '', modele = '', ouvert = 0; const reponses = {};
  document.title = T`Importer un processus`; racine.innerHTML = '<main class="accueil import"></main>'; const page = $('main');

  function accueillir() {
    r = null;
    page.innerHTML = `${entete('')}${rappelGroupe()}<h1>${T`Importez un processus existant`}</h1>
      <p class="chapo">${T`Le studio lit le fichier exporté de votre outil actuel et en tire les écrans, les données et les processus. Vous voyez le résultat avant de créer l’application.`}</p>
      <div class="depot"><input type="file" id="fichiers" multiple accept=".nwf,.kspx,.kprx,.zip,.json,.bpmn,.xml,.xoml,.rules,.xaml,.xsn"><label for="fichiers">${ic('importer')}<strong>${T`Déposez vos fichiers ici`}</strong><span class="b fort">${T`Choisir des fichiers`}</span></label><p class="etat-import" role="status"></p></div>
      <h2>${T`Où trouver le fichier`}</h2>
      <dl class="systemes">${SYSTEMES.map(([n, t, e]) => `<div><dt>${n}</dt><dd>${t}</dd><dd class="ext">${e}</dd></div>`).join('')}</dl>
      <p class="aide">${T`Les fichiers restent sur cet ordinateur. Ils ne sont ni envoyés à une IA ni conservés.`}</p>`;
  }
  const occupe = (t, faute) => { const z = $('.etat-import', page); if (z) { z.textContent = t; z.classList.toggle('faute', !!faute); } $('.depot', page)?.classList.toggle('lit', !!t && !faute); };

  async function analyser(choix) {
    const suite = await api('importer', { fichiers, ...(choix ? { choix } : {}) }); if (!page.isConnected) return;
    r = suite; ouvert = 0; if (!choix) nom = r.app.nom; oublierVues(); montrer();
  }
  async function recevoir(liste) {
    const l = [...liste]; if (!l.length) return;
    if (l.reduce((s, x) => s + x.size, 0) > MAX) { const t = T`Ces fichiers dépassent 17 Mo. Importez-les en plusieurs fois.`; if (r) dire(t, true); else occupe(t, true); return; }
    if (r) accueillir(); occupe(l.length === 1 ? T`Lecture de « ${l[0].name} »…` : T`Lecture de ${l.length} fichiers…`);
    try { fichiers = await Promise.all(l.map(lire)); await analyser(); window.scrollTo(0, 0); } catch (e) { occupe(e.message, true); }
  }

  const schemas = () => {
    const ps = r.app.processus, p = ps[ouvert]; if (!p) return `<p class="aide">${T`Ce fichier ne décrit qu’un formulaire : son envoi enregistre la demande.`}</p>`;
    return `<div class="tete-plan">${ps.length > 1 ? `<div class="onglets" role="tablist" aria-label="${T`Processus`}">${ps.map((x, i) => `<button role="tab" data-voir="${i}" aria-selected="${i === ouvert}">${esc(x.nom)}</button>`).join('')}</div>` : `<h2>${T`Le processus`}</h2>`}${outils()}</div>${schemaLu(p, r.app.tables.find((t) => t.id === p.table))}`;
  };
  // An address asked for once serves every step waiting for it.
  const demandes = () => [...r.questions.reduce((m, q) => m.set(q.cle, m.get(q.cle) || q), new Map()).values()];
  const ecranVu = (e) => { const role = e.roles?.[0] || r.app.roles[0]; return `<li class="tuile" style="--teinte:${esc(r.app.couleur)}"><div class="vue ${r.app.format === 'mobile' ? 'mobile' : 'web'}" inert aria-hidden="true"><div class="mini"><div>${dessiner({ ...r.app, ...(modele ? { modele } : {}) }, { role, ecran: e.id, donnees: donneesExemple(r.app) })}</div></div></div><h3>${esc(e.nom)}</h3></li>`; };
  const point = (p) => `<li><strong title="${esc(p.quoi.join(', '))}">${esc(p.quoi.slice(0, 3).join(', '))}${p.quoi.length > 3 ? ` ${p.quoi.length === 4 ? T`et 1 autre` : T`et ${p.quoi.length - 3} autres`}` : ''}</strong><p>${esc(p.detail)}</p></li>`;
  const groupe = ([etat, titre, rien]) => {
    const n = r.bilans.reduce((s, b) => s + b.points.filter((p) => p.etat === etat).length, 0), plusieurs = r.bilans.length > 1;
    const corps = r.bilans.map((b) => { const l = b.points.filter((p) => p.etat === etat), t = etat === 'repris' ? `<p class="total">${esc(repris(b))}</p>` : ''; if (!l.length && !t) return ''; return `${plusieurs ? `<h4>${esc(b.nom)}</h4>` : ''}${t}<ul>${l.slice(0, 5).map(point).join('')}</ul>${l.length > 5 ? `<details><summary>${l.length === 6 ? T`Voir 1 autre remarque` : T`Voir ${l.length - 5} autres remarques`}</summary><ul>${l.slice(5).map(point).join('')}</ul></details>` : ''}`; }).join('');
    return `<section class="${etat}"><h3>${titre}${n && etat !== 'repris' ? ` <span>${n}</span>` : ''}</h3>${corps || `<p>${rien}</p>`}</section>`;
  };

  function montrer() {
    const gardes = r.flux.filter((x) => x.garde), sys = [...new Set(gardes.map((x) => x.systeme))], qs = demandes();
    page.innerHTML = `${entete('')}<p class="retour"><button type="button" class="b petit" data-i="autre">${ic('versgauche')}${T`Choisir d’autres fichiers`}</button></p>${rappelGroupe()}
      <h1>${T`Voici l’application obtenue`}</h1><p class="chapo">${gardes.length === 1 ? T`Un processus lu, de ${esc(enumerer(sys))}.` : T`${gardes.length} processus lus, de ${esc(enumerer(sys))}.`} ${T`Rien n’est encore créé.`}</p>
      <div class="obtenu"><div class="apercus"><section class="etale">${schemas()}</section><section><h2>${T`Les écrans`}</h2><ul class="tuiles">${r.app.ecrans.slice(0, 6).map(ecranVu).join('')}</ul></section></div>
        <form class="finir"><label>${T`Nom de l’application`}<input data-r="nom" maxlength="60" required value="${esc(nom)}"></label>
          ${r.flux.length > 1 ? `<fieldset><legend>${T`Processus à reprendre`}</legend>${r.flux.map((x, i) => `<label class="coche"><input type="checkbox" data-flux="${i}"${x.garde ? ' checked' : ''}>${esc(x.nom)}</label>`).join('')}<small>${T`${r.max} au plus dans une même application.`}</small></fieldset>` : ''}
          ${qs.length ? `<fieldset class="adresses"><legend>${T`Adresses e-mail à préciser`}</legend>${qs.map((q) => `<label>${q.genre === 'expediteur' ? T`Expéditeur des e-mails` : q.nom ? T`Adresse de « ${esc(q.nom)} »` : T`Destinataire de « ${esc(q.objet || T`E-mail`)} »`}<input type="email" data-q="${esc(q.cle)}" value="${esc(reponses[q.cle] || '')}" autocomplete="off"></label>`).join('')}<small>${T`Facultatif ici, mais nécessaire avant de publier.`}</small></fieldset>` : ''}
          <button type="button" class="b" data-i="modele">${T`Modèle visuel : ${T(MODELES[modele || r.app.modele]?.[0] || '')}`}</button>
          ${reglageGroupe()}<button class="b fort">${T`Créer l’application`}</button></form></div>
      <section class="bilan"><div class="titre-bilan"><h2>${T`Bilan de l’import`}</h2><button type="button" class="b petit" data-i="bilan">${T`Télécharger le bilan`}</button></div><div class="trois">${ETATS.map(groupe).join('')}</div>
        ${r.ignores.length ? `<details class="ignores"><summary>${r.ignores.length === 1 ? T`1 fichier n’a pas été lu` : T`${r.ignores.length} fichiers n’ont pas été lus`}</summary><ul>${r.ignores.map((x) => `<li><strong>${esc(x.nom)}</strong> ${esc(x.pourquoi)}</li>`).join('')}</ul></details>` : ''}</section>`;
    poserPlan();
  }

  function telecharger() {
    const l = [nom, '', ...r.bilans.flatMap((b) => [`${b.nom} (${b.systeme})`, `${T`Repris`} : ${repris(b)}`, ...ETATS.flatMap(([k, t]) => { const p = b.points.filter((x) => x.etat === k); return p.length ? ['', t, ...p.map((x) => `- ${x.quoi.join(', ')} : ${x.detail}`)] : []; }), '']), ...(r.ignores.length ? [T`Fichiers non lus`, ...r.ignores.map((x) => `- ${x.nom} : ${x.pourquoi}`)] : [])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([l.join('\n')], { type: 'text/plain;charset=utf-8' })); a.download = `${T`Bilan de l’import`} - ${nom.replace(/[\\/:*?"<>|]/g, ' ')}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function creer(bouton) {
    const app = structuredClone(r.app); app.nom = nom.trim() || r.app.nom; if (modele) app.modele = modele;
    for (const q of r.questions) {
      const v = (reponses[q.cle] || '').trim(), n = v && app.processus.find((p) => p.id === q.processus)?.noeuds.find((x) => x.id === q.noeud); if (!n) continue;
      if (q.genre === 'expediteur') n.expediteur = v; else n.a = [n.a, v].filter(Boolean).join(', ');
    }
    bouton.disabled = true;
    try { const f = await creerApp(app); location.hash = f.id; dire(f.dit); } catch (e) { dire(e.message, true); bouton.disabled = false; }
  }

  accueillir();
  page.addEventListener('change', async (ev) => {
    if (ev.target.id === 'fichiers') { recevoir(ev.target.files); return; }
    if (!('flux' in ev.target.dataset)) return;
    const choix = [...page.querySelectorAll('[data-flux]:checked')].map((x) => Number(x.dataset.flux));
    if (!choix.length || choix.length > r.max) { ev.target.checked = !ev.target.checked; dire(choix.length ? T`Une application reprend ${r.max} processus au plus.` : T`Gardez au moins un processus.`, true); return; }
    const la = ev.target.dataset.flux, y = window.scrollY; for (const x of page.querySelectorAll('[data-flux]')) x.disabled = true;
    try { await analyser(choix); } catch (e) { dire(e.message, true); montrer(); } window.scrollTo(0, y); $(`[data-flux="${la}"]`, page)?.focus({ preventScroll: true });
  });
  page.addEventListener('input', (ev) => { const d = ev.target.dataset; if (d.r === 'nom') nom = ev.target.value; else if (d.q) reponses[d.q] = ev.target.value; });
  page.addEventListener('submit', (ev) => { ev.preventDefault(); creer(ev.submitter || $('.finir .fort', page)); });
  page.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-i], [data-voir]'); if (!b) return;
    if (b.dataset.voir) { ouvert = Number(b.dataset.voir); $('.etale', page).innerHTML = schemas(); poserPlan(); $(`[data-voir="${ouvert}"]`, page).focus(); return; }
    if (b.dataset.i === 'autre') accueillir(); else if (b.dataset.i === 'bilan') telecharger();
    else galerie(r.app, modele || r.app.modele, (m) => { modele = m; const y = window.scrollY; montrer(); window.scrollTo(0, y); });
  });
  page.addEventListener('dragover', (ev) => { if (![...ev.dataTransfer.types].includes('Files')) return; ev.preventDefault(); $('.depot', page)?.classList.add('vise'); });
  page.addEventListener('dragleave', (ev) => { if (!page.contains(ev.relatedTarget)) $('.depot', page)?.classList.remove('vise'); });
  page.addEventListener('drop', (ev) => { if (!ev.dataTransfer.files.length) return; ev.preventDefault(); $('.depot', page)?.classList.remove('vise'); recevoir(ev.dataTransfer.files); });
}
