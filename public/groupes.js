// Groups of applications in the studio: which applications, which people, and what the parent page looks like.
import { esc, MODELES } from './rendu.js';
import { initiales } from './riche.js';
import { EXEMPLE } from './exemple.js';
import { LANGUES } from './langue.js';
import { T, $, api, dire, dialogue, racine, MODES } from './commun.js';
import { entete, occuper, ecouter } from './pages.js';
import { ic } from './icones.js';
import { blocSources } from './sources.js';
import { formulaireCreation, brancherCreation } from './creation.js';
import { creations } from './travaux.js';
import { choixImage, brancherImages } from './images.js';
import { situation, remettre, demandes, reglageCourrier, brancherCourrier, identite, champsPersonne } from './motdepasse.js';

const plat = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const etatApp = (a) => (a.archivee ? T`Archivée : elle n’apparaît pas sur la page parent.` : !a.publiee ? T`Pas en ligne : elle n’apparaît pas sur la page parent.` : a.mode === 'test' ? T`En test : elle apparaîtra sur la page parent en intégration ou en production.` : MODES[a.mode]);
export function creerGroupe(suite) {
  const d = dialogue(`<h2>${T`Créer un groupe`}</h2><p>${T`Ses applications partagent les mêmes comptes. Une page parent les réunit, et une seule connexion les ouvre toutes.`}</p><form class="fiche" novalidate><label>${T`Nom du groupe`}<input name="nom" maxlength="60" autocomplete="off" placeholder="${T`Portail des équipes`}"></label><p class="faute" role="alert"></p><div class="fin"><button type="button" class="b" data-fin>${T`Annuler`}</button><button class="b fort">${T`Créer le groupe`}</button></div></form>`), q = $('form', d);
  q.onsubmit = async (ev) => { ev.preventDefault(); const b = $('.fort', d); b.disabled = true; try { const g = await api('groupes', { nom: q.elements.nom.value, langue: document.documentElement.lang }); d.close(); suite(g); } catch (e) { $('.faute', d).textContent = e.message; b.disabled = false; } };
}
// One sign-in on the left, three applications behind it.
const DESSIN_VIDE = `<svg viewBox="0 0 400 230" aria-hidden="true">${[[24, 38], [92, 106], [160, 174]].map(([y]) => `<path class="lien-v" d="M112 115C160 115 150 ${y + 23} 198 ${y + 23}"/>`).join('')}
  <circle class="porte-v" cx="72" cy="115" r="42"/><circle class="clair-v" cx="72" cy="103" r="12"/><path class="clair-v" d="M48 137c2-15 12-21 24-21s22 6 24 21z"/>
  ${[[24, T`Congés`], [92, T`Notes de frais`], [160, T`Formations`]].map(([y, nom]) => `<rect class="carte-v" x="198" y="${y}" width="190" height="46" rx="14"/><rect class="trait-v" x="212" y="${y + 12}" width="22" height="22" rx="7"/><text x="246" y="${y + 28}">${nom}</text>`).join('')}</svg>`;
export async function pageGroupes() {
  document.title = T`Groupes`; const { groupes } = await api('groupes');
  racine.innerHTML = `<main class="accueil groupes">${entete('/groupes')}<div class="titre-page"><h1>${T`Groupes`}</h1><button type="button" class="b fort" data-g="creer">${T`Créer un groupe`}</button></div><p class="chapo">${T`Un groupe réunit des applications qui ont les mêmes utilisateurs. Chacun se connecte une seule fois, puis ouvre celles où il a un profil.`}</p>
    ${groupes.length ? `<ul class="liste-groupes">${groupes.map((g) => `<li style="--teinte:${esc(g.couleur)}"><i aria-hidden="true"></i><div><h2><a href="#/groupes/${esc(g.id)}">${esc(g.nom)}</a></h2><p>${g.apps.length ? esc(g.apps.map((a) => a.nom).join(', ')) : T`Aucune application pour le moment.`}</p></div>${g.utilisateurs === null ? '' : `<span class="puce">${ic('utilisateurs')}<span>${g.utilisateurs === 1 ? T`1 utilisateur` : T`${g.utilisateurs} utilisateurs`}</span></span>`}<span class="vers">${ic('versdroite')}</span></li>`).join('')}</ul>` : `<section class="page-vide"><div><h2>${T`Vous n’avez pas encore de groupe.`}</h2><p>${T`Par exemple, un groupe « Ressources humaines » réunit les congés, les notes de frais et les formations. Chaque salarié se connecte une fois et retrouve les trois.`}</p><button type="button" class="b fort" data-g="creer">${T`Créer mon premier groupe`}</button></div>${DESSIN_VIDE}</section>`}</main>`;
  ecouter({ click: (ev) => { if (ev.target.closest('[data-g=creer]')) creerGroupe((g) => { location.hash = `/groupes/${g.id}`; }); } });
}

// The group on screen is read again when the AI has finished an application for it.
let vivant = null;
export const revoirGroupe = (id) => { if (vivant?.id === id && location.hash === `#/groupes/${id}`) return vivant.relire(); };
export async function pageGroupe(id, { galerie }) {
  let g = await api(`groupes/${id}`), gens = g.gere ? await api(`groupes/${id}/utilisateurs`) : null, etat = await api('etat');
  const adresse = () => `${location.origin}${g.base}`, nomApp = (a) => g.apps.find((x) => x.id === a)?.nom || a;
  const libres = () => etat.apps.filter((a) => !a.groupe && !a.archivee && a.droit === 'gerer');
  const relire = async () => { [g, etat] = await Promise.all([api(`groupes/${id}`), api('etat')]); gens = g.gere ? await api(`groupes/${id}/utilisateurs`) : null; dessiner(); };
  const personne = (u) => `<li${u.actif ? '' : ' class="eteint"'}><div>${identite(u)}</div><p>${Object.entries(u.acces).map(([a, rs]) => `<span class="profil-de"><b>${esc(nomApp(a))}</b> ${esc(rs.join(', '))}</span>`).join('') || T`Aucun profil : cette personne n’ouvre aucune application.`}${situation(u) ? `<span class="profil-de">${esc(situation(u))}</span>` : ''}</p><div class="gestes"><button class="b" data-u="modifier" data-id="${esc(u.id)}">${T`Modifier`}</button><button class="b danger" data-u="supprimer" data-id="${esc(u.id)}">${T`Supprimer`}</button></div></li>`;
  const lesApps = () => `<section class="bloc-g"><div class="titre"><h2>${T`Applications`}</h2>${g.gere ? `<button type="button" class="b" data-g="ajouter">${ic('plus')}${T`Ajouter une application existante`}</button>` : ''}</div>${g.apps.length ? `<ul>${g.apps.map((a, i) => `<li style="--teinte:${esc(a.couleur)}"><i aria-hidden="true"></i><div><strong>${esc(a.nom)}</strong><p>${etatApp(a)}</p></div><div class="gestes"><a class="b" href="#${esc(a.id)}">${ic(a.droit === 'consulter' ? 'ecran' : 'modifier')}${a.droit === 'consulter' ? T`Voir` : T`Modifier`}</a>${g.gere ? `<button type="button" class="b rond" data-g="monter" data-id="${esc(a.id)}" aria-label="${T`Monter ${esc(a.nom)}`}"${i ? '' : ' disabled'}>${ic('chevron')}</button><button type="button" class="b rond" data-g="descendre" data-id="${esc(a.id)}" aria-label="${T`Descendre ${esc(a.nom)}`}"${i < g.apps.length - 1 ? '' : ' disabled'}>${ic('chevron')}</button><button type="button" class="b danger" data-g="retirer" data-id="${esc(a.id)}">${T`Retirer`}</button>` : ''}</div></li>`).join('')}</ul>` : `<p>${T`Créez la première ci-dessus, ou ajoutez une application existante.`}</p>`}${g.cachees ? `<p>${g.cachees === 1 ? T`Une autre application du groupe ne vous est pas partagée.` : T`${g.cachees} autres applications du groupe ne vous sont pas partagées.`}</p>` : ''}</section>`;
  const lesGens = () => `<section class="bloc-g gens"><div class="titre"><h2>${T`Utilisateurs`}</h2><button type="button" class="b" data-u="ajouter"${g.apps.length ? '' : ' disabled'}>${T`Ajouter un utilisateur`}</button></div>${demandes(gens.utilisateurs, true)}${gens.utilisateurs.length ? `<ul>${gens.utilisateurs.map(personne).join('')}</ul>` : `<p>${g.apps.length ? T`Personne pour le moment.` : T`Ajoutez d’abord une application : ses utilisateurs rejoindront le groupe.`}</p>`}${reglageCourrier(gens)}</section>`;
  const allure = () => `<section class="bloc-g allure"><h2>${T`Page parent`}</h2><div class="r"><label for="g-nom">${T`Nom`}</label><input id="g-nom" data-champ="nom" maxlength="60" value="${esc(g.nom)}"></div>
    <div class="r"><label for="g-desc">${T`Description`}</label><input id="g-desc" data-champ="description" maxlength="300" value="${esc(g.description)}"></div>
    <div class="duo"><div class="r"><label for="g-coul">${T`Couleur`}</label><input id="g-coul" type="color" data-champ="couleur" value="${esc(g.couleur)}"></div><div class="r"><label for="g-lang">${T`Langue`}</label><select id="g-lang" data-champ="langue">${Object.entries(LANGUES).map(([k, n]) => `<option value="${k}"${k === g.langue ? ' selected' : ''}>${n}</option>`).join('')}</select></div><div class="r"><span>${T`Modèle visuel`}</span><button type="button" class="b" data-g="modele">${T(MODELES[g.modele][0])}</button></div></div>
    <div class="duo"><div><h3>${T`Image de la page parent`}</h3>${choixImage(g, 'accueil', ['connexion'])}</div><div><h3>${T`Image de la page de connexion`}</h3>${choixImage(g, 'connexion', ['accueil'])}</div></div></section>
    <section class="bloc-g"><h2>${T`Supprimer le groupe`}</h2><p>${T`Les applications restent. Chacune garde les personnes qui y ont un profil, avec leur mot de passe.`}</p><p><button type="button" class="b danger" data-g="supprimer">${T`Supprimer le groupe`}</button></p></section>`;
  function tracer() {
    // What is being written survives the page being redrawn.
    const y = scrollY, avant = $('#demande'), ecrit = avant && { texte: avant.value, la: document.activeElement === avant && [avant.selectionStart, avant.selectionEnd], profils: $('#creer [data-profils]')?.checked, etat: $('#creer .etat-ia').textContent }; document.title = g.nom;
    racine.innerHTML = `<main class="accueil groupes un">${entete('/groupes')}<p class="retour"><a class="b petit" href="#/groupes">${ic('versgauche')}${T`Tous les groupes`}</a></p><div class="titre-page"><h1>${esc(g.nom)}</h1><a class="b fort" href="${esc(g.base)}" target="_blank" rel="noopener">${ic('ouvrir')}${T`Ouvrir la page parent`}</a></div><div class="adresse-c"><span>${T`Adresse à donner aux utilisateurs`}</span><code>${esc(adresse())}</code><button type="button" class="b petit" data-g="copier">${ic('copier')}${T`Copier`}</button></div>${g.gere ? '' : `<p class="souci">${T`Un groupe se gère avec le droit « Gérer » sur toutes ses applications.`}</p>`}${g.gere ? `<div class="montage plat${creations().some((t) => t.groupe === id) ? ' actif' : ''}">${formulaireCreation(g)}</div>` : ''}${lesApps()}${blocSources(g)}${g.gere ? lesGens() + allure() : ''}</main>`;
    if (g.gere) { brancherCreation($('.montage'), { galerie, groupe: g }); const z = $('#demande'); if (ecrit) { z.value ||= ecrit.texte; $('#creer .etat-ia').textContent = ecrit.etat; const k = $('#creer [data-profils]'); if (k && ecrit.profils === false) k.checked = false; if (ecrit.la) { z.focus({ preventScroll: true }); z.setSelectionRange(...ecrit.la); } } }
    scrollTo(0, y);
  }
  const regler = async (c) => { try { g = await api(`groupes/${id}`, c, 'PUT'); dessiner(); dire(T`Groupe enregistré.`); } catch (e) { dire(e.message, true); await relire(); } };
  const essayer = async (d, b, fn) => { b.disabled = true; $('.faute', d).textContent = ''; try { await fn(); } catch (x) { $('.faute', d).textContent = x.message; b.disabled = false; } };
  function ajouter() {
    const l = libres(); if (!l.length) { dialogue(`<h2>${T`Ajouter une application`}</h2><p>${T`Toutes les applications que vous gérez sont déjà dans un groupe ou archivées.`}</p><div class="fin"><button class="b" data-fin>${T`Fermer`}</button></div>`); return; }
    const d = dialogue(`<h2>${T`Ajouter une application`}</h2><form class="fiche" novalidate>${l.length > 6 ? `<input type="search" data-trier placeholder="${T`Chercher une application`}" aria-label="${T`Chercher une application`}">` : ''}<fieldset><legend class="cache">${T`Application`}</legend><div class="choix-apps">${l.map((a) => `<label style="--teinte:${esc(a.couleur)}"><input type="radio" name="app" value="${esc(a.id)}"${l.length === 1 ? ' checked' : ''}><i aria-hidden="true">${esc(initiales(a.nom))}</i><span><b>${esc(a.nom)}</b><small>${a.publiee ? MODES[a.mode] : T`Pas en ligne`}</small></span></label>`).join('')}</div></fieldset><ul class="a-savoir"><li>${ic('utilisateurs')}<span>${T`Ses utilisateurs rejoignent le groupe et gardent leurs profils.`}</span></li><li>${ic('cadenas')}<span>${T`Une personne déjà dans le groupe garde un seul compte, avec le mot de passe du groupe.`}</span></li><li>${ic('sortir')}<span>${T`Les personnes connectées devront se connecter de nouveau.`}</span></li></ul><p class="faute" role="alert"></p><div class="fin"><button type="button" class="b" data-fin>${T`Annuler`}</button><button class="b fort">${T`Ajouter au groupe`}</button></div></form>`), q = $('form', d);
    d.classList.add('ajout-g'); q.addEventListener('input', (ev) => { if (ev.target.name === 'app') $('.faute', d).textContent = ''; if (!('trier' in ev.target.dataset)) return; const x = plat(ev.target.value); for (const y of q.querySelectorAll('.choix-apps label')) y.hidden = !plat(y.innerText).includes(x) && !$('input', y).checked; });
    q.onsubmit = (ev) => { ev.preventDefault(); if (!q.querySelector('[name=app]:checked')) { $('.faute', d).textContent = T`Choisissez une application.`; return; } essayer(d, $('.fort', d), async () => { const r = await api(`apps/${new FormData(q).get('app')}/groupe`, { groupe: id }); d.close(); await relire(); dire(r.reunis.length ? T`Application ajoutée. Comptes réunis : ${r.reunis.join(', ')}.` : T`Application ajoutée.`); }); };
  }
  function fiche(u) {
    const d = dialogue(`<h2>${u ? T`Modifier ${esc(u.nom)}` : T`Ajouter un utilisateur`}</h2><form class="fiche" novalidate>${champsPersonne(u)}
      ${g.apps.map((a) => `<fieldset><legend>${T`Profils dans ${esc(a.nom)}`}</legend>${a.roles.map((r) => `<label class="coche"><input type="checkbox" data-de="${esc(a.id)}" value="${esc(r)}"${u?.acces[a.id]?.includes(r) ? ' checked' : ''}><span>${esc(r)}</span></label>`).join('')}</fieldset>`).join('')}
      ${u ? `<label class="coche"><input type="checkbox" name="actif"${u.actif ? ' checked' : ''}><span>${T`Peut se connecter aux applications du groupe`}</span></label><button type="button" class="b" data-neuf>${T`Donner un nouveau mot de passe`}</button>` : ''}<p class="faute" role="alert"></p><div class="fin"><button type="button" class="b" data-fin>${T`Annuler`}</button><button class="b fort">${u ? T`Enregistrer` : T`Ajouter`}</button></div></form>`), q = $('form', d);
    q.onsubmit = (ev) => {
      ev.preventDefault(); const acces = {}; for (const x of q.querySelectorAll('[data-de]:checked')) (acces[x.dataset.de] ||= []).push(x.value);
      essayer(d, $('.fin .fort', d), async () => { const r = await api(`groupes/${id}/utilisateurs${u ? `/${u.id}` : ''}`, { nom: q.elements.nom.value, identifiant: q.elements.identifiant.value, courriel: q.elements.courriel.value, acces, actif: q.elements.actif?.checked }, u ? 'PUT' : 'POST'); d.close(); await relire(); if (r.motDePasse) remettre(r.utilisateur, r.motDePasse); else dire(T`Utilisateur enregistré.`); });
    };
    const n = $('[data-neuf]', d); if (n) n.onclick = () => essayer(d, n, async () => { d.close(); await neuf(u); });
  }
  const neuf = async (u) => { const r = await api(`groupes/${id}/utilisateurs/${u.id}/motdepasse`, {}); await relire(); remettre(r.utilisateur, r.motDePasse); };
  function confirmer(titre, texte, bouton, fn) { const d = dialogue(`<h2>${titre}</h2><p>${texte}</p><p class="faute" role="alert"></p><div class="fin"><button class="b" data-fin>${T`Annuler`}</button><button class="b fort" data-ok>${bouton}</button></div>`), b = $('[data-ok]', d); b.onclick = () => essayer(d, b, async () => { await fn(); d.close(); }); }
  const gestes = {
    ajouter, copier: async () => { try { await navigator.clipboard.writeText(adresse()); dire(T`Adresse copiée.`); } catch { getSelection().selectAllChildren($('.adresse-c code')); } }, modele: () => galerie(EXEMPLE, g.modele, (m) => regler({ modele: m }), true),
    monter: (a) => deplacer(a, -1), descendre: (a) => deplacer(a, 1),
    retirer: (a) => confirmer(T`Retirer « ${esc(nomApp(a))} » du groupe ?`, T`L’application garde les personnes qui y ont un profil, avec leur mot de passe. Elles devront se connecter de nouveau.`, T`Retirer du groupe`, async () => { await api(`apps/${a}/groupe`, { groupe: '' }); await relire(); dire(T`Application retirée du groupe.`); }),
    arreter: (x) => { const s = g.sources.find((y) => y.id === x); confirmer(T`Arrêter de partager « ${esc(s.nom)} » ?`, T`Aucune ligne n’est effacée : l’application « ${esc(s.de)} » garde ses données.`, T`Arrêter le partage`, async () => { await api(`apps/${s.app}/sources/${s.table}`, { partager: false }); await relire(); dire(T`« ${s.nom} » n’est plus partagée. Vos lignes restent.`); }); },
    supprimer: () => confirmer(T`Supprimer le groupe « ${esc(g.nom)} » ?`, T`La page parent disparaît et chaque application retrouve ses propres comptes. Les personnes sans profil perdent leur compte.`, T`Supprimer le groupe`, async () => { await api(`groupes/${id}/supprimer`, {}); location.hash = '/groupes'; dire(T`Groupe supprimé.`); }),
  };
  async function deplacer(a, sens) { const l = g.apps.map((x) => x.id), i = l.indexOf(a); [l[i], l[i + sens]] = [l[i + sens], l[i]]; await regler({ apps: l }); const memes = `[data-id="${a}"]`; ($(`[data-g=${sens < 0 ? 'monter' : 'descendre'}]${memes}:not(:disabled)`) || $(`[data-g=${sens < 0 ? 'descendre' : 'monter'}]${memes}`))?.focus(); }
  ecouter({
    click: (ev) => {
      const b = ev.target.closest('[data-g], [data-u]'); if (!b) return; if (b.dataset.g) { gestes[b.dataset.g]?.(b.dataset.id); return; }
      const u = gens.utilisateurs.find((x) => x.id === b.dataset.id), a = b.dataset.u;
      if (a === 'ajouter') fiche(); if (a === 'modifier') fiche(u); if (a === 'neuf') occuper(b, T`En cours…`, () => neuf(u)); if (a === 'ecarter') occuper(b, T`En cours…`, async () => { await api(`groupes/${id}/utilisateurs/${u.id}/ecarter`, {}); await relire(); });
      if (a === 'supprimer') confirmer(T`Supprimer ${esc(u.nom)} ?`, T`Cette personne ne pourra plus ouvrir aucune application du groupe. Ses dossiers restent.`, T`Supprimer ce compte`, async () => { await api(`groupes/${id}/utilisateurs/${u.id}/supprimer`, {}); await relire(); dire(T`Compte supprimé.`); });
    },
    change: (ev) => { const k = ev.target.dataset.champ; if (k) regler({ [k]: ev.target.value }); },
  });
  // These listeners live on the page itself: they disappear with it each time it is redrawn.
  function dessiner() { tracer(); const z = $('main'); brancherCourrier(z, relire); brancherImages(z, () => ({ objet: g, envoyer: (c) => api(`groupes/${id}/image`, c), poser: (place, i) => { const images = { ...g.images }; if (i) images[place] = i; else delete images[place]; return regler({ images }); } })); }
  vivant = { id, relire }; dessiner();
}
