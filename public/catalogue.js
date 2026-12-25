// Catalog: pick an industry or a business area, look at a ready-made application, then make it your own.
import { esc, dessiner, MODELES } from './rendu.js';
import { donneesExemple } from './exemple.js';
import { LANGUES } from './langue.js';
import { T, LANGUE, $, dire, racine } from './commun.js';
import { entete } from './pages.js';
import { ic } from './icones.js';
import { sansAccent } from './accueil.js';
import { outils, poserPlan, oublierVues } from './toile.js';
import { creerApp, rappelGroupe, reglageGroupe, groupeVoulu } from './creation.js';
import { SECTEURS, DOMAINES, APPLICATIONS, construire, lire, avecAgent, mailDe } from './catalogue-apps.js';

const L = (s) => lire(s, LANGUE), GROUPES = [[T`Secteurs`, SECTEURS], [T`Domaines d’application`, DOMAINES]], TOUS = [...SECTEURS, ...DOMAINES];
const SOCIETES = ['Atelier Nord', 'Maison Lune', 'Groupe Sorel', 'Verger & Fils'], GENS = ['Alix Moreau', 'Lou Bernard', 'Sacha Petit', 'Maxime Garnier'], PETITS = { score: [82, 64, 91, 38, 73, 55, 47], jours: [5, 2, 10, 3, 1, 4, 8], retard: [25, 40, 15, 60, 35, 20, 45], duree: [60, 45, 90, 120, 60, 30, 75], heures: [6, 14, 3, 8, 5, 12, 4], effectif: [40, 12, 180, 25, 60, 8, 95], remise: [0, 5, 12, 0, 8, 0, 15], mots: [900, 1400, 700, 1100, 1600, 800, 1200] };
// Invented lines, more telling than the sample shared by all applications.
function donnees(m, app) {
  const d = donneesExemple(app), t = app.tables[0], ex = m.exemples.map((x) => lire(x, app.langue));
  d.tables[t.id].forEach((l, i) => t.champs.forEach((c, k) => {
    if (c.type === 'texte') l[c.id] = !k && ex.length ? ex[i % ex.length] : ['client', 'societe', 'adverse'].includes(c.id) ? SOCIETES[(i + 1) % 4] : ['contact', 'parrain', 'relais'].includes(c.id) ? GENS[(i + 2) % 4] : c.id === 'email' ? 'contact@example.com' : l[c.id];
    if (PETITS[c.id]) l[c.id] = PETITS[c.id][i]; else if (c.type === 'nombre') l[c.id] *= m.echelle || 1;
  }));
  for (const f of app.tables.slice(1)) { for (const l of d.tables[f.id]) if (l.prix) l.prix *= m.echelle || 1; if (f.champs.some((c) => c.id === 'surface')) d.tables[f.id].forEach((l, i) => { l.surface = 45 + i * 18; }); t.champs.filter((c) => c.source === f.id).forEach((c) => d.tables[t.id].forEach((l, i) => { l[c.id] = `${f.nom} ${1 + (i % 3)}`; })); }
  // One pending decision per profile, to show the "To do" screen.
  const n = app.processus[0].noeuds, vues = d.tables[t.id].slice(-3);
  d.taches = app.roles.flatMap((role, k) => n.filter((x) => x.type === 'tache' && x.role === role).slice(0, 2).map((x, i) => { const l = vues[(i + k) % 3]; return { id: 100 + k * 10 + i, source: t.id, dossier_id: l.id, role, titre: x.titre.replace(/\{\{(\w+)\}\}/g, (_, c) => l[c] ?? ''), statut: 'a_traiter', createdAt: l.createdAt }; }));
  return d;
}
const vue = (m, app, ecran, modele) => { const e = app.ecrans.find((x) => x.id === ecran); return `<div class="vue ${app.format === 'mobile' ? 'mobile' : 'web'}" inert aria-hidden="true"><div class="mini"><div>${dessiner({ ...app, ...(modele ? { modele } : {}) }, { role: e.roles[0] || app.roles[0], ecran, donnees: donnees(m, app) })}</div></div></div>`; };

// The text being searched: name, description, sections and fields, in the studio's language.
let cherche = '', dernier; const index = new Map();
const texteDe = (a) => { if (!index.has(a.id)) { const app = construire(a, { langue: LANGUE }); index.set(a.id, sansAccent([app.nom, app.description, ...a.dans.map((d) => L(TOUS.find(([id]) => id === d)[1])), ...app.tables.flatMap((t) => [t.nom, ...t.champs.map((c) => c.nom)]), ...app.roles].join(' '))); } return index.get(a.id); };
export function pageCatalogue(suite, x, { schemaLu, galerie }) {
  if (suite !== dernier) { if (suite !== 'app' && dernier !== 'app') cherche = ''; dernier = suite; }
  const m = suite === 'app' && APPLICATIONS.find((a) => a.id === x); if (m) { fiche(m, { schemaLu, galerie }); return; }
  const choisi = TOUS.find(([id]) => id === suite), liste = choisi ? APPLICATIONS.filter((a) => a.dans.includes(choisi[0])).sort((a, b) => a.dans.indexOf(choisi[0]) - b.dans.indexOf(choisi[0])) : APPLICATIONS;
  document.title = T`Catalogue`;
  const lien = ([id, nom, icone]) => `<li><a href="#/catalogue/${id}"${id === suite ? ' aria-current="page"' : ''}>${ic(icone)}<span>${esc(L(nom))}</span></a></li>`;
  const tuile = (a) => { const app = construire(a, { langue: LANGUE }); return `<li class="tuile" style="--teinte:${a.couleur}">${vue(a, app, 'accueil')}<h3><a href="#/catalogue/app/${a.id}">${esc(app.nom)}</a></h3><p>${esc(app.description)}</p>${avecAgent(a) ? `<div class="pied"><span class="avec-agent">${T`Avec un agent IA`}</span></div>` : ''}</li>`; };
  const avant = $('.rayonnage > nav'), haut = avant ? scrollY : 0, defile = avant?.scrollTop || 0;
  racine.innerHTML = `<main class="accueil import catalogue">${entete('/catalogue')}${rappelGroupe()}<h1>${T`Des applications prêtes à l’emploi`}</h1>
    <p class="chapo">${T`Choisissez votre secteur ou votre domaine. Chaque application arrive avec ses écrans, ses données, ses règles et son processus : vous l’adaptez, puis vous la publiez.`}</p>
    <div class="rayonnage"><label class="choix-rayon"><select aria-label="${T`Secteurs et domaines`}"><option value="">${T`Toutes les applications`}</option>${GROUPES.map(([t, l]) => `<optgroup label="${t}">${l.map(([id, nom]) => `<option value="${id}"${id === suite ? ' selected' : ''}>${esc(L(nom))}</option>`).join('')}</optgroup>`).join('')}</select></label><nav aria-label="${T`Secteurs et domaines`}"><a class="tout" href="#/catalogue"${choisi ? '' : ' aria-current="page"'}>${T`Toutes les applications`} <span>${APPLICATIONS.length}</span></a>${GROUPES.map(([t, l]) => `<div><h2>${t}</h2><ul>${l.map(lien).join('')}</ul></div>`).join('')}</nav>
      <section aria-label="${T`Applications`}"><div class="tete-rayon"><h2 tabindex="-1"></h2><label class="cherche-app">${ic('loupe')}<input type="search" aria-label="${T`Rechercher dans le catalogue`}" placeholder="${T`Rechercher dans le catalogue`}" value="${esc(cherche)}"></label></div><p class="aucune" role="status"></p><ul class="tuiles"></ul>
        <p class="autre">${choisi ? T`Il vous faut autre chose pour « ${esc(L(choisi[1]))} » ?` : T`Il vous faut autre chose ?`} <button type="button" class="b" data-decrire>${T`Décrire mon application à l’IA`}</button></p></section></div></main>`;
  // A search covers the whole catalog, whichever section is open.
  const garnir = () => {
    const mots = sansAccent(cherche).split(/\s+/).filter(Boolean), l = mots.length ? APPLICATIONS.filter((a) => mots.every((k) => texteDe(a).includes(k))) : liste;
    $('.rayonnage section h2').textContent = mots.length ? T`Résultats pour « ${cherche} »` : choisi ? L(choisi[1]) : T`Toutes les applications`;
    $('.catalogue .tuiles').innerHTML = l.map(tuile).join(''); $('.catalogue .aucune').textContent = !mots.length ? '' : !l.length ? T`Rien dans le catalogue. Décrivez votre application à l’IA, juste en dessous.` : l.length === 1 ? T`1 application, dans tout le catalogue` : T`${l.length} applications, dans tout le catalogue`;
  };
  garnir(); let attente; $('.cherche-app input').oninput = (ev) => { cherche = ev.target.value.trim(); clearTimeout(attente); attente = setTimeout(() => { if ($('.catalogue .tuiles')) garnir(); }, 160); };
  $('[data-decrire]').onclick = () => { if (cherche) sessionStorage.setItem('demande', cherche); else if (choisi) sessionStorage.setItem('demande', T`Une application pour ${L(choisi[1])} : `); const g = groupeVoulu(); location.hash = g ? `/groupes/${g.id}` : ''; };
  $('.choix-rayon select').onchange = (ev) => { location.hash = `/catalogue${ev.target.value ? `/${ev.target.value}` : ''}`; };
  if (choisi) $('.rayonnage section h2').focus({ preventScroll: true });
  // When changing sections, the page keeps its position without ever hiding the start of the list; the panel keeps its own scroll.
  window.scrollTo(0, Math.min(haut, $('.rayonnage').getBoundingClientRect().top + scrollY - 80));
  const nav = $('.rayonnage > nav'), ici = $('[aria-current]', nav); nav.scrollTop = defile;
  const h = ici.getBoundingClientRect(), n = nav.getBoundingClientRect(); if (h.top < n.top || h.bottom > n.bottom) nav.scrollTop += h.top - n.top - n.height / 2;
}

function fiche(m, { schemaLu, galerie }) {
  const c = { langue: LANGUE, agent: true, expediteur: '' }, envoi = mailDe(m); let nom = L(m.nom), modele = '', touche = false;
  document.title = L(m.nom); racine.innerHTML = '<main class="accueil import"></main>'; const page = $('main'), retour = m.dans[0];
  const app = () => construire(m, { ...c, expediteur: /@/.test(c.expediteur) ? c.expediteur.trim() : '' });
  function montrer() {
    const a = app(), p = a.processus[0], y = window.scrollY, actif = document.activeElement?.dataset?.c;
    page.innerHTML = `${entete('/catalogue')}<p class="retour"><a class="b petit" href="#/catalogue/${retour}">${ic('versgauche')}${T`Retour au catalogue`}</a></p>${rappelGroupe()}<h1>${esc(L(m.nom))}</h1><p class="chapo">${esc(L(m.description))}</p>
      <div class="obtenu"><div class="apercus"><section class="etale"><div class="tete-plan"><h2>${T`Le processus`}</h2>${outils()}</div>${schemaLu(p, a.tables[0])}</section>
        <section><h2>${T`Les écrans`}</h2><ul class="tuiles">${a.ecrans.map((e) => `<li class="tuile" style="--teinte:${a.couleur}">${vue(m, a, e.id, modele)}<h3>${esc(e.nom)}</h3></li>`).join('')}</ul></section>
        <section class="contenu"><h2>${T`Les données et les profils`}</h2><dl>${a.tables.map((t) => `<div><dt>${esc(t.nom)}</dt><dd>${t.champs.map((x) => esc(x.nom)).join(', ')}</dd></div>`).join('')}<div><dt>${T`Profils`}</dt><dd>${a.roles.map(esc).join(', ')}</dd></div></dl></section></div>
        <form class="finir"><label>${T`Nom de l’application`}<input data-c="nom" maxlength="60" required value="${esc(nom)}"></label>
          <label>${T`Langue de l’application`}<select data-c="langue">${Object.entries(LANGUES).map(([k, n]) => `<option value="${k}"${k === c.langue ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
          ${avecAgent(m) ? `<div><label class="coche"><input type="checkbox" data-c="agent"${c.agent ? ' checked' : ''}>${T`Inclure l’agent IA`}</label><small>${c.agent ? T`Il demande un accès Anthropic, OpenAI ou une IA locale, à régler avant de publier.` : T`Sans agent, ses champs se remplissent à la main.`}</small></div>` : ''}
          ${envoi ? `<label>${T`Expéditeur des e-mails (facultatif)`}<input type="email" data-c="expediteur" value="${esc(c.expediteur)}" autocomplete="off"><small>${T`Si vous l’indiquez, la réponse part par e-mail. Il faut un accès SMTP dans n8n.`}</small></label>` : ''}
          <button type="button" class="b" data-c="modele">${T`Modèle visuel : ${T(MODELES[modele || m.modele][0])}`}</button>
          ${reglageGroupe()}<button class="b fort">${T`Créer l’application`}</button>${a.tables[1] ? `<small>${T`Après la publication, commencez par remplir « ${esc(a.tables[1].nom)} » : le formulaire y prend ses choix.`}</small>` : ''}<small>${T`Tout reste modifiable ensuite, à la main ou en le demandant à l’IA.`}</small></form></div>`;
    oublierVues(); poserPlan(); window.scrollTo(0, y); if (actif) $(`[data-c="${actif}"]`, page)?.focus({ preventScroll: true });
  }
  montrer(); window.scrollTo(0, 0);
  page.addEventListener('input', (ev) => { const k = ev.target.dataset.c; if (k === 'nom') { nom = ev.target.value; touche = true; } });
  page.addEventListener('change', (ev) => {
    const k = ev.target.dataset.c; if (!['langue', 'agent', 'expediteur'].includes(k)) return;
    c[k] = k === 'agent' ? ev.target.checked : ev.target.value; if (k === 'langue' && !touche) nom = lire(m.nom, c.langue);
    // The address only triggers a redraw once the current click is over: otherwise the targeted button vanishes under the mouse.
    if (k === 'expediteur') setTimeout(() => { if (page.isConnected && !page.dataset.envoi) montrer(); }, 250); else montrer();
  });
  page.addEventListener('click', (ev) => { if (ev.target.closest('[data-c="modele"]')) galerie(app(), modele || m.modele, (v) => { modele = v; montrer(); }); });
  page.addEventListener('submit', async (ev) => {
    ev.preventDefault(); const b = $('.finir .fort', page), a = app(); a.nom = nom.trim() || a.nom; if (modele) a.modele = modele;
    b.disabled = true; page.dataset.envoi = '1';
    try { const r = await creerApp(a); location.hash = r.id; dire(r.dit); } catch (e) { dire(e.message, true); b.disabled = false; delete page.dataset.envoi; }
  });
}
