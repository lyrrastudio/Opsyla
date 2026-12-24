// Dessine une application à partir de son modèle. Le même code sert à l'aperçu du studio et à l'application publiée.
import { traduire, PAYS } from './langue.js';
import { dictee, ecoute, dicter, lire } from './voix.js';
import { graphique } from './graphique.js';
import { RICHES, composer, enDuo, filtrer, iconeEcran, initiales, motif, rang, ton } from './riche.js';
import { lignesDeValeur, pleines, resultat, totalLignes, verifierLignes } from './calculs.js';
import { calendrier, gesteLignes, installerSignature, recompter, remettreSignatures, saisieLignes, signer, tableLignes } from './vues.js';
import { dessinerRangees, placesDe } from './rangees.js';
import { champsDe, etatRegles, derouler, memoriser, remplacer, aDesRegles, estOui } from './regles.js';
const langueDe = (app) => (app.langue === 'en' ? 'en' : 'fr'), tr = (app) => traduire(langueDe(app));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ---------- couleurs lisibles quelle que soit la teinte choisie ---------- */
const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const assombrir = (h, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;
const eclaircir = (h, k) => `#${[1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16); return Math.round(v + (255 - v) * k).toString(16).padStart(2, '0'); }).join('')}`;
// Modèles visuels : nom et description montrés dans le studio. Les styles sont dans modeles.css.
export const MODELES = {
  cockpit: ['Cockpit', 'Tableau de bord : menu sombre, chiffres et graphiques en tuiles, listes filtrables. Pour piloter une activité.'],
  concierge: ['Concierge', 'Portail de services : grand bandeau illustré, gros boutons, suivi clair. Pour les demandes des salariés.'],
  flux: ['Flux', 'Dossiers en colonnes par statut, sur fond coloré. Pour suivre le travail d’une équipe.'],
  cabinet: ['Cabinet', 'Liste à gauche, fiche ouverte à droite, titres élégants. Pour étudier des dossiers un par un.'],
  galerie: ['Galerie', 'Grandes cartes illustrées et formes rondes. Pour un catalogue, des réservations ou des idées.'],
  signal: ['Signal', 'Salle de suivi sombre, grands chiffres étroits et courbes. Pour un écran partagé ou un usage prolongé.'],
  classique: ['Classique', 'Bandeau de couleur et menu simple. Convient à tout.'],
  pilotage: ['Pilotage', 'Colonne de couleur, chiffres en tuiles, blocs en panneaux. Pour suivre une activité.'],
  editorial: ['Éditorial', 'Grands titres, colonne centrée, beaucoup d’air. Pour informer et recueillir des demandes.'],
  nuit: ['Nuit', 'Fond sombre et menu flottant. Pour un usage prolongé ou en salle peu éclairée.'],
  guichet: ['Guichet', 'Très grandes touches. Pour une tablette, un atelier ou un accueil.'],
  registre: ['Registre', 'Compact, onglets en haut, formulaire à côté des listes. Pour saisir beaucoup.'],
};
export function variables(couleur) {
  // Pour le modèle sombre : même teinte, poussée au plus vif avant d'être éclaircie.
  const rvb = [1, 3, 5].map((i) => parseInt(couleur.slice(i, i + 2), 16)), k = 255 / Math.max(...rvb, 1);
  let clair = `#${rvb.map((v) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, '0')).join('')}`; while (contraste(clair, '#2a3040') < 5.5) clair = eclaircir(clair, 0.1);
  let fonce = couleur; while (contraste(fonce, '#ffffff') < 5.5) fonce = assombrir(fonce, 0.9);
  return `--c:${couleur};--ct:${contraste(couleur, '#ffffff') >= 4.5 ? '#ffffff' : '#14161c'};--cf:${fonce};--cl:${clair}`;
}

/* ---------- valeurs ---------- */
// Nombres, dates et « Oui / Non » suivent la langue de l'application dessinée.
let pays = PAYS.fr, nb = new Intl.NumberFormat(PAYS.fr, { maximumFractionDigits: 2 }), oui = 'Oui', non = 'Non', signe = 'Signé', compter = (n) => `${n} ligne${n > 1 ? 's' : ''}`;
function parler(app) { const T = tr(app); pays = PAYS[langueDe(app)]; nb = new Intl.NumberFormat(pays, { maximumFractionDigits: 2 }); oui = T`Oui`; non = T`Non`; signe = T`Signé`; compter = (n) => (n > 1 ? T`${n} lignes` : T`${n} ligne`); }
export const nombreCourt = (v) => nb.format(v), paysCourant = () => pays;
export const jourCourt = (v) => { const d = new Date(v); return Number.isNaN(+d) ? '' : d.toLocaleDateString(pays, { day: 'numeric', month: 'short' }); };
const jour = (v) => { const d = new Date(`${v}T12:00:00`); return Number.isNaN(+d) ? v : d.toLocaleDateString(pays, { day: 'numeric', month: 'long', year: 'numeric' }); };
export const moment = (v) => { const d = new Date(v); return Number.isNaN(+d) ? '' : d.toLocaleString(pays, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
const resumer = (c, v) => { const n = pleines(c, v).length, t = totalLignes(c, v); return n ? `${compter(n)}${t === null ? '' : ` (${nb.format(t)})`}` : ''; };
export const valeur = (c, v) => (v === null || v === undefined || v === '' ? '' : c.type === 'lignes' ? resumer(c, v) : c.signature ? signe : c.type === 'nombre' ? (/ann[ée]e|exercice/i.test(c.nom) ? String(v) : nb.format(v)) : c.type === 'date' ? jour(v) : c.type === 'ouinon' ? (v ? oui : non) : c.type === 'fichier' ? String(v).replace(/^[^/]*\//, '') : String(v));
// Choix d'un champ « fiche » : le premier champ de chaque ligne de sa table, précisé par le deuxième quand deux lignes portent le même nom.
export function choixFiche(app, c, tables) {
  parler(app); const t = app.tables.find((x) => x.id === c.source), lignes = tables?.[c.source] || []; if (!t?.champs.length) return [];
  const [a, b] = t.champs, nom = (l) => valeur(a, l[a.id]).trim(), compte = (x, f) => lignes.filter((l) => f(l) === x).length;
  const precis = (l) => { const n = nom(l), p = b && valeur(b, l[b.id]); return n && p && compte(n, nom) > 1 ? `${n} (${p})` : n; };
  return [...new Set(lignes.map(precis).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'fr', { numeric: true }));
}
export const lignesDe = (b, t, e) => (e.donnees.tables[t.id] || []).filter((l) => (!b.filtre || l.statut === b.filtre) && (!b.miens || l.auteur === (e.compte?.identifiant || e.role))).sort((x, y) => y.id - x.id);
// Un compte est montré par son nom, un profil par le sien.
export const qui = (e, x) => (Object.hasOwn(e.donnees.noms || {}, x) ? e.donnees.noms[x] : x);
export const mesTaches = (e) => e.donnees.taches.filter((t) => t.statut === 'a_traiter' && t.role === e.role);
// Échéance d'une décision, quand l'étape en a une.
export const limite = (app, k) => { const d = k.echeance && new Date(k.echeance); if (!d || Number.isNaN(+d)) return ''; const T = tr(app), passe = d < Date.now(); return `<p class="a-limite${passe ? ' passee' : ''}">${passe ? T`En retard, à traiter avant le ${moment(d)}` : T`À traiter avant le ${moment(d)}`}</p>`; };
export const ecransVisibles = (app, role) => app.ecrans.filter((x) => !x.roles.length || x.roles.includes(role));

/* ---------- blocs ---------- */
export function saisie(b, c, v, app, e, regles, place = '') {
  const T = tr(app), id = `${b.id}-${c.id}`, ref = `${b.id}.${c.id}`, requis = regles.requis.has(ref), el = ` data-el="${esc(ref)}"${place}${regles.caches.has(ref) ? ' hidden' : ''}`;
  const a = `id="${esc(id)}" name="${esc(c.id)}"${requis ? ' required' : ''}${regles.bloques.has(ref) ? ' disabled' : ''}`;
  if (c.type === 'ouinon') return `<label class="a-coche"${el}><input type="checkbox" ${a}${v ? ' checked' : ''}><span>${esc(c.nom)}</span></label>`;
  const facultatif = `<span${requis ? ' hidden' : ''}>(${T`facultatif`})</span>`, clos = regles.bloques.has(ref) ? ' disabled' : '';
  if (c.formule) { const s = resultat(app.tables.find((x) => x.id === b.table).champs, c, e.saisies?.[b.id]); return `<div class="a-champ" data-type="calcul"${el}><span class="a-nom-champ" id="${esc(id)}">${esc(c.nom)}</span><output class="a-calcul" data-calcul="${esc(ref)}" aria-labelledby="${esc(id)}">${s === null ? '' : nb.format(s)}</output></div>`; }
  if (c.type === 'lignes') return `<div class="a-champ" data-type="lignes"${el}><fieldset class="a-lignes"${clos}><legend>${esc(c.nom)} ${facultatif}</legend>${saisieLignes(ref, c, v, T)}</fieldset></div>`;
  if (c.signature) return `<div class="a-champ" data-type="signature"${el}><fieldset${clos}><legend>${esc(c.nom)} ${facultatif}</legend>${signer(ref, T)}</fieldset></div>`;
  const options = c.type === 'choix' ? c.options : c.type === 'fiche' ? choixFiche(app, c, e.donnees.tables) : null;
  const champ = c.type === 'fichier' ? `<input ${a} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp">${v?.nom ? `<p class="a-detail">${esc(T`Choisi : ${v.nom}`)}</p>` : `<p class="a-detail">${T`PDF ou image, 8 Mo au plus.`}</p>`}`
    : c.type === 'long' ? `<textarea ${a} rows="3">${esc(v)}</textarea>`
    : options ? `<select ${a}><option value="">${options.length ? T`Choisir` : T`Aucun choix enregistré pour le moment`}</option>${options.map((o) => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`
      : `<input ${a} type="${c.type === 'nombre' ? 'number' : c.type === 'date' ? 'date' : 'text'}"${c.type === 'nombre' ? ' step="any"' : ''} value="${esc(v)}">`;
  return `<div class="a-champ" data-type="${c.type}"${el}><label for="${esc(id)}">${esc(c.nom)} <span${requis ? ' hidden' : ''}>(${T`facultatif`})</span></label>${champ}${app.voix && dictee() && ['texte', 'long'].includes(c.type) ? `<button type="button" class="a-lien" data-dicter="${esc(id)}" aria-pressed="false">${T`Dicter`}</button>` : ''}</div>`;
}
// Les champs d'un formulaire, en lignes et colonnes quand la personne les a disposés.
export function champsPoses(b, t, app, e, regles) {
  const s = e.saisies?.[b.id] || {}, cs = champsDe(b, t), un = (c, place) => saisie(b, c, s[c.id], app, e, regles, place);
  return b.dispo?.length ? dessinerRangees(placesDe(b, cs), (p, place) => un(cs.find((c) => c.id === p.id), place)) : cs.map((c) => un(c)).join('');
}
export const statut = (s) => `<span class="a-statut${['Nouveau', 'New'].includes(s) ? ' neuf' : ''} ton-${ton(s)}">${esc(s)}</span>`;

// Dernière proposition de l'agent IA pour un dossier, montrée à la personne qui décide.
export const proposition = (e, dossier, source) => e.donnees.journal.filter((j) => j.dossier_id === dossier && j.source === source && ['IA', 'AI'].includes(j.acteur)).at(-1);
export const avis = (app, j) => (j ? `<div class="a-ia"><p><strong>${esc(j.action)}</strong> ${esc(j.detail)}</p>${app.voix && ecoute() ? `<button type="button" class="a-lien" data-lire="${esc(j.detail)}">${tr(app)`Écouter`}</button>` : ''}</div>` : '');

export const libre = (T) => `<p class="a-libre">${T`Emplacement libre`}</p>`;
function bloc(b, app, e, regles) {
  const T = tr(app); if (b.type === 'vide') return libre(T);
  const t = app.tables.find((x) => x.id === b.table);
  const titre = b.texte ? `<h2>${esc(b.texte)}</h2>` : '';
  if ('table' in b && !t) return `${titre}<p class="a-vide">${T`Choisissez une table pour ce bloc.`}</p>`;
  switch (b.type) {
    case 'titre': return `<h1>${esc(b.texte)}</h1>`;
    case 'texte': return `<p class="a-texte">${esc(b.texte)}</p>`;
    case 'bouton': return `<button class="a-bouton" data-bouton="${esc(b.id)}" data-vers="${esc(b.vers)}">${esc(b.texte)}</button>`;
    case 'chiffre': {
      const ls = lignesDe(b, t, e), vs = ls.map((l) => Number(l[b.champ]) || 0), somme = vs.reduce((x, y) => x + y, 0);
      const n = b.calcul === 'somme' ? somme : b.calcul === 'moyenne' ? (vs.length ? somme / vs.length : 0) : ls.length;
      return `<div class="a-chiffre"><span>${esc(b.texte)}</span><strong>${nb.format(n)}${b.unite ? ` ${esc(b.unite)}` : ''}</strong></div>`;
    }
    case 'graphique': return `${titre}${graphique(b, t, lignesDe(b, t, e), app)}`;
    case 'formulaire': {
      return `${titre}<form data-formulaire="${esc(b.id)}"${b.dispo?.length ? ' class="a-dispose"' : ''} novalidate>${champsPoses(b, t, app, e, regles)}<p class="a-erreur" role="alert"></p><button class="a-bouton">${esc(b.action)}</button></form>`;
    }
    case 'liste': {
      const cs = champsDe(b, t), ls = lignesDe(b, t, e);
      if (!ls.length) return `${titre}<p class="a-vide">${T`Rien pour le moment. Les nouveaux dossiers apparaîtront ici.`}</p>`;
      const ouvrir = (l) => `data-dossier="${l.id}" data-table="${esc(t.id)}"`;
      if (b.vue === 'tableau') return `${titre}<div class="a-defile"><table><thead><tr>${cs.map((c) => `<th${c.type === 'nombre' ? ' class="n"' : ''}>${esc(c.nom)}</th>`).join('')}<th>${T`Statut`}</th></tr></thead><tbody>${ls.map((l) => `<tr>${cs.map((c, i) => `<td${c.type === 'nombre' ? ' class="n"' : ''}>${i ? esc(valeur(c, l[c.id])) : `<button class="a-lien" ${ouvrir(l)}>${esc(valeur(c, l[c.id])) || T`Sans titre`}</button>`}</td>`).join('')}<td>${statut(l.statut)}</td></tr>`).join('')}</tbody></table></div>`;
      if (b.vue === 'calendrier') return calendrier(b, t, ls, app, e, { ton, titre });
      const [premier, ...reste] = cs.filter((c, i) => !i || !c.signature);
      const cartes = (x) => `<ul class="a-liste">${x.map((l) => `<li><button ${ouvrir(l)}><span class="a-haut"><strong>${esc(premier && valeur(premier, l[premier.id])) || T`Sans titre`}</strong>${statut(l.statut)}</span>${reste.map((c) => [c, valeur(c, l[c.id])]).filter(([, v]) => v).map(([c, v]) => `<span class="a-detail">${esc(c.nom)} : ${esc(v)}</span>`).join('')}</button></li>`).join('')}</ul>`;
      if (b.vue !== 'colonnes') return `${titre}${cartes(ls)}`; const etats = [...new Set(ls.map((l) => l.statut))].sort((x, y) => rang(x) - rang(y));
      return `${titre}<div class="a-colonnes">${etats.map((s) => { const x = ls.filter((l) => l.statut === s); return `<section><h3>${statut(s)}<b>${x.length}</b></h3>${cartes(x)}</section>`; }).join('')}</div>`;
    }
    case 'taches': {
      const ts = mesTaches(e);
      if (!ts.length) return `${titre}<p class="a-vide">${esc(T`Aucune décision n’attend le profil « ${e.role} ».`)}</p>`;
      return `${titre}<ul class="a-liste">${ts.map((k) => `<li class="a-tache"><button class="a-lien" data-dossier="${k.dossier_id}" data-table="${esc(k.source)}">${esc(k.titre)}</button>${limite(app, k)}${avis(app, proposition(e, k.dossier_id, k.source))}
        <div class="a-champ"><label for="com-${k.id}">${T`Commentaire`} <span>(${T`facultatif`})</span></label><input id="com-${k.id}" data-commentaire="${k.id}" value="${esc(e.commentaires?.[k.id])}"></div>
        <div class="a-choix"><button class="a-bouton" data-decision="approuvee" data-tache="${k.id}">${T`Accepter`}</button><button class="a-bouton second" data-decision="refusee" data-tache="${k.id}">${T`Refuser`}</button></div></li>`).join('')}</ul>`;
    }
    default: return '';
  }
}

export const imageSignee = (c, l, e) => `<img class="a-signee" src="${esc(e.fichiers + String(l[c.id]).split('/')[0])}" alt="${esc(c.nom)}">`;
function dossier(app, e) {
  const T = tr(app);
  const t = app.tables.find((x) => x.id === e.dossier.table), l = (e.donnees.tables[t?.id] || []).find((x) => x.id === e.dossier.id);
  if (!l) return `<button class="a-lien" data-fermer>${T`Retour`}</button><p class="a-vide">${T`Ce dossier n’existe plus.`}</p>`;
  const suivi = e.donnees.journal.filter((j) => j.dossier_id === l.id && j.source === t.id).sort((a, b) => a.id - b.id);
  return `<button class="a-lien" data-fermer>${T`Retour`}</button><h1>${esc(valeur(t.champs[0], l[t.champs[0].id])) || T`Dossier`}</h1><p>${statut(l.statut)}</p>
    <dl>${t.champs.slice(1).map((c) => [c, valeur(c, l[c.id])]).filter(([, v]) => v).map(([c, v]) => `<div><dt>${esc(c.nom)}</dt><dd>${c.type === 'lignes' ? tableLignes(c, l[c.id], T) : c.signature && e.fichiers ? imageSignee(c, l, e) : c.type === 'fichier' && e.fichiers ? `<a href="${esc(e.fichiers + String(l[c.id]).split('/')[0])}" target="_blank" rel="noopener">${esc(v)}</a>` : esc(v)}</dd></div>`).join('')}</dl>${avis(app, proposition(e, l.id, t.id))}
    <h2>${T`Suivi`}</h2><ol class="a-suivi"><li><strong>${esc(T`Envoyé par ${qui(e, l.auteur)}`)}</strong><span>${moment(l.createdAt)}</span></li>${suivi.map((j) => `<li><strong>${esc(j.action)}</strong><span>${esc(qui(e, j.acteur))}, ${moment(j.createdAt)}</span>${j.detail ? `<q>${esc(j.detail)}</q>` : ''}</li>`).join('')}</ol>`;
}

// « e » : role, ecran, donnees, saisies, commentaires, dossier, message. « edition » rend les blocs sélectionnables.
export function dessiner(app, e, edition) {
  const T = tr(app); parler(app);
  const visibles = edition ? app.ecrans : ecransVisibles(app, e.role);
  const ecran = visibles.find((x) => x.id === e.ecran) || visibles[0];
  const regles = etatRegles(app, ecran, e), v = e.fenetre, n = mesTaches(e).length, aTaches = (x) => x.blocs.some((b) => b.type === 'taches');
  const riche = RICHES[app.modele], corps = riche && ecran ? composer(app, e, ecran, regles, edition).replaceAll('\u202f', '\u00a0') : e.dossier ? `<section class="a-bloc t-dossier">${dossier(app, e)}</section>` : !ecran ? `<p class="a-vide">${T`Aucun écran n’est ouvert à ce profil.`}</p>`
    : dessinerRangees(ecran.blocs, (b, place = '') => `<section class="a-bloc t-${b.type}"${place}${edition ? ` data-bloc="${esc(b.id)}"${edition.bloc === b.id ? ' data-choisi' : ''}` : ''} data-el="${esc(b.id)}"${regles.caches.has(b.id) ? ' hidden' : ''}>${bloc(b, app, e, regles)}</section>`) || `<p class="a-vide">${T`Cet écran est vide.`}</p>`;
  return `<div class="a${riche ? ' riche' : ''} m-${MODELES[app.modele] ? app.modele : 'classique'}" style="${variables(app.couleur)}"><header${v ? ' inert' : ''}><span class="a-nom">${riche ? `<i class="a-marque" aria-hidden="true">${esc(initiales(app.nom))}</i><b>${esc(app.nom)}</b>` : esc(app.nom)}</span>${e.compte && app.roles.length < 2 ? '' : `<label class="a-role"><span>${T`Profil`}</span><select data-role>${app.roles.map((r) => `<option${r === e.role ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select></label>`}${e.compte ? `<details class="a-compte"><summary>${esc(e.compte.nom)}</summary><div><button data-compte="motdepasse">${T`Changer mon mot de passe`}</button><button data-compte="sortir">${T`Se déconnecter`}</button></div></details>` : ''}</header>
    <main tabindex="-1"${v ? ' inert' : ''}>${e.message ? `<p class="a-message" role="status">${esc(e.message)}</p>` : ''}${corps}</main>
    <nav aria-label="${T`Écrans`}"${v ? ' inert' : ''}>${visibles.map((x, i) => `<button data-vers="${esc(x.id)}"${x === ecran && (riche || !e.dossier) ? ' aria-current="page"' : ''}>${riche ? `${iconeEcran(x, i)}<span>${esc(x.nom)}</span>` : esc(x.nom)}${aTaches(x) && n ? `<span class="a-pastille">${n}</span>` : ''}</button>`).join('')}</nav>${v ? `<div class="a-voile"><div class="a-fenetre" role="alertdialog" aria-modal="true" aria-labelledby="a-fenetre-texte"><p id="a-fenetre-texte">${esc(v.texte)}</p><div class="a-choix"><button class="a-bouton" data-fenetre="oui">${v.confirmer ? T`Continuer` : T`J’ai compris`}</button>${v.confirmer ? `<button class="a-bouton second" data-fenetre="non">${T`Annuler`}</button>` : ''}</div></div></div>` : ''}</div>`;
}
const ecranDe = (app, e, edition) => { const l = edition ? app.ecrans : ecransVisibles(app, e.role); return l.find((x) => x.id === e.ecran) || l[0]; };
// Applique l'état des règles sans redessiner : la personne garde sa place dans le champ qu'elle remplit.
function ajuster(racine, app, e, edition) {
  const ecran = ecranDe(app, e, edition); if (!ecran?.regles?.length || e.dossier) return; const r = etatRegles(app, ecran, e);
  for (const el of racine.querySelectorAll('.a [data-el]')) {
    const ref = el.dataset.el; el.hidden = r.caches.has(ref); if (!ref.includes('.')) continue;
    const c = el.querySelector('fieldset, input, select, textarea'), q = r.requis.has(ref), s = el.querySelector('label > span, legend > span'); if (!c) continue; c.disabled = r.bloques.has(ref); c.required = q; if (s && el.tagName !== 'LABEL') s.hidden = q;
  }
}
// Page de connexion, dans le style de l'application. Elle ne dit jamais quels comptes existent.
export function dessinerConnexion(app, { provisoire, change, ferme, message, recu }) {
  const T = tr(app), champ = (nom, titre, type, auto, aide = '') => `<div class="a-champ"><label for="e-${nom}">${titre}</label><input id="e-${nom}" name="${nom}" type="${type}" autocomplete="${auto}" autocapitalize="off" spellcheck="false"${aide ? ` aria-describedby="e-${nom}-aide"` : ''}>${aide ? `<p class="a-detail" id="e-${nom}-aide">${aide}</p>` : ''}</div>`;
  const corps = ferme ? `<p class="a-texte">${esc(message)}</p><button type="button" class="a-bouton" data-compte="sortir">${T`Se déconnecter`}</button>`
    : provisoire ? `<h2>${change ? T`Changer mon mot de passe` : T`Choisissez votre mot de passe`}</h2>${change ? '' : `<p class="a-texte">${T`Celui que vous avez reçu ne sert qu’une fois.`}</p>`}${recu ? '' : champ('actuel', change ? T`Mot de passe actuel` : T`Mot de passe reçu`, 'password', 'current-password')}${champ('nouveau', T`Nouveau mot de passe`, 'password', 'new-password', T`Au moins 10 caractères.`)}${champ('encore', T`Le même, une seconde fois`, 'password', 'new-password')}<p class="a-erreur" role="alert"></p><button class="a-bouton">${T`Enregistrer le mot de passe`}</button>${change ? `<button type="button" class="a-lien" data-compte="revenir">${T`Annuler`}</button>` : ''}`
      : `<h2>${T`Se connecter`}</h2>${champ('identifiant', T`Identifiant`, 'text', 'username')}${champ('motDePasse', T`Mot de passe`, 'password', 'current-password')}<p class="a-erreur" role="alert">${esc(message)}</p><button class="a-bouton">${T`Se connecter`}</button>`;
  return `<div class="a a-entree${RICHES[app.modele] ? ' riche' : ''} m-${MODELES[app.modele] ? app.modele : 'classique'}" style="${variables(app.couleur)}"><header>${RICHES[app.modele] ? `${motif(RICHES[app.modele].motif, app.nom, 6, 8)}<i class="a-marque" aria-hidden="true">${esc(initiales(app.nom))}</i>` : ''}<h1>${esc(app.nom)}</h1>${app.description ? `<p>${esc(app.description)}</p>` : ''}</header><main><form data-entree novalidate>${corps}</form></main></div>`;
}
// Quand le menu défile, l'écran ouvert reste visible.
export function montrerOnglet(racine) { const n = racine.querySelector('.a > nav'), b = n?.querySelector('[aria-current]'); if (b) n.scrollLeft = b.offsetLeft - n.offsetLeft - (n.clientWidth - b.offsetWidth) / 2; }
export function lireFormulaire(app, b, form, saisies, regles) {
  const t = app.tables.find((x) => x.id === b.table), r = {};
  for (const c of champsDe(b, t)) { const el = form.elements[c.id]; r[c.id] = regles.caches.has(`${b.id}.${c.id}`) ? (c.type === 'ouinon' ? false : ['nombre', 'fichier'].includes(c.type) ? null : '') : c.formule ? null : c.type === 'lignes' ? verifierLignes(c, saisies?.[c.id]) || pleines(c, saisies?.[c.id]) : c.type === 'fichier' ? saisies?.[c.id] || null : c.type === 'ouinon' ? el.checked : c.type === 'nombre' ? (el.value === '' ? null : Number(el.value)) : el.value; }
  for (const c of champsDe(b, t)) if (c.formule && !regles.caches.has(`${b.id}.${c.id}`)) r[c.id] = resultat(t.champs, c, r);
  return r;
}
export function manque(app, b, d, regles) {
  const c = champsDe(b, app.tables.find((x) => x.id === b.table)).find((k) => regles.requis.has(`${b.id}.${k.id}`) && (d[k.id] === null || String(d[k.id]).trim() === ''));
  return c && { champ: c.id, texte: tr(app)`Remplissez « ${c.nom} ».` };
}

// Un document choisi est lu tout de suite : il reste choisi même si l'écran se redessine.
export const lireFichier = async (x) => ({ nom: x.name, type: x.type, contenu: await new Promise((ok, non) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = non; r.readAsDataURL(x); }) });
function joindre({ app, e }, el) {
  const f = el.closest('[data-formulaire]'), s = ((e.saisies ||= {})[f.dataset.formulaire] ||= {}), x = el.files[0], erreur = f.querySelector('.a-erreur'); erreur.textContent = ''; delete s[el.name]; if (!x) return;
  if (x.size > 8e6) { el.value = ''; erreur.textContent = tr(app)`Ce document dépasse 8 Mo.`; return; }
  e.lecture = lireFichier(x).then((v) => { s[el.name] = v; }, () => { erreur.textContent = tr(app)`Ce document est illisible.`; });
}

// Branche les gestes communs. « agir » reçoit envoyer, decider, et pour le studio : edition, observer, trace. « redessiner » est appelé après chaque changement d'état.
// Rend « arriver », à appeler après chaque dessin : c'est lui qui déroule les règles d'ouverture d'un écran.
export function brancher(racine, etat, redessiner, agir) {
  const ici = () => { const { app, e } = etat(); return { app, e, ecran: app && ecranDe(app, e, agir.edition) }; };
  const trouver = (ref) => { const { app, e } = etat(), [id, champ] = ref.split('.'), b = app.ecrans.flatMap((x) => x.blocs).find((x) => x.id === id), champs = app.tables.find((t) => t.id === b?.table)?.champs, c = champs?.find((x) => x.id === champ); return c && { b, c, champs, saisies: ((e.saisies ||= {})[id] ||= {}) }; };
  const compter2 = () => { const { app } = etat(); if (app) { parler(app); recompter(racine, trouver); } };
  const suivre = () => { const { app, e } = ici(); if (app) { ajuster(racine, app, e, agir.edition); compter2(); } agir.observer?.(); };
  const change = (ref) => enchainer(async () => { await new Promise((s) => setTimeout(s)); const r = await jouer('change', ref); if (r.vers) aller(r.vers); });
  // Ajouter ou retirer une ligne ne redessine que ces lignes ; la main passe à la ligne utile.
  function lignes(ref, ls, rang) {
    const x = trouver(ref), z = racine.querySelector(`[data-el="${CSS.escape(ref)}"] fieldset`); x.saisies[x.c.id] = ls; const l = z.querySelector('legend').outerHTML; parler(etat().app); z.innerHTML = l + saisieLignes(ref, x.c, ls, tr(etat().app));
    z.querySelector(`[data-saisie][data-rang="${Math.min(rang, Math.max(ls.length, 1) - 1)}"]`)?.focus(); suivre(); change(ref);
  }
  installerSignature(racine, (ref, v) => { const x = trouver(ref); if (!x) return; x.saisies[x.c.id] = v; suivre(); change(ref); });
  const formulaire = (id) => racine.querySelector(`[data-formulaire="${id}"]`);
  // Une fenêtre se pose sur l'application, puis rend la main au champ quitté.
  function fenetre(e, v) {
    const place = document.activeElement?.id; e.fenetres = (e.fenetres || 0) + 1;
    return new Promise((ok) => {
      e.fenetre = { ...v, fermer: (rep) => { e.fenetre = null; redessiner(); const p = place && document.getElementById(place); if (p && racine.contains(p)) p.focus({ preventScroll: true }); ok(rep); } };
      redessiner(); racine.querySelector('[data-fenetre]')?.focus({ preventScroll: true });
    });
  }
  function aller(vers, message = '') {
    const { app, e } = etat(); if (!(agir.edition ? app.ecrans : ecransVisibles(app, e.role)).some((x) => x.id === vers)) return;
    e.ecran = vers; e.dossier = null; e.message = message; redessiner(true);
  }
  async function jouer(type, source, saisies, seulement) {
    const { app, e, ecran } = ici(); if (!ecran || !aDesRegles(ecran, type, source)) return {};
    const T = tr(app), champs = ecran.blocs.filter((b) => b.type === 'formulaire').sort((a, b) => (source.startsWith(b.id) ? 1 : 0) - (source.startsWith(a.id) ? 1 : 0));
    const vues = saisies ? { ...e, saisies } : e; let ecrit = false;
    const dire = (id) => { for (const b of champs) { const c = champsDe(b, app.tables.find((x) => x.id === b.table) || { champs: [] }).find((k) => k.id === id); if (c) { const v = c.formule ? resultat(app.tables.find((x) => x.id === b.table).champs, c, vues.saisies?.[b.id]) : vues.saisies?.[b.id]?.[id]; return valeur(c, c.type === 'fichier' ? v?.nom : c.type === 'nombre' && v !== '' && v !== undefined && v !== null ? Number(v) : v); } } return ''; };
    const r = await derouler(app, ecran, vues, type, source, {
      trace: agir.trace, seulement,
      fenetre: (v) => { parler(app); return fenetre(e, { ...v, texte: remplacer(v.texte, dire) || T`À vérifier.` }); },
      geste: (ref, t) => { const g = (e.gestes ||= {}), oppose = { afficher: 'masquer', masquer: 'afficher', obligatoire: 'facultatif', facultatif: 'obligatoire' }[t]; g[ref] = [...(g[ref] || []).filter((x) => x !== oppose && x !== t), t]; ecrit = true; },
      ecrire: (ref, v) => { const [b, c] = ref.split('.'), champ = app.tables.find((t) => t.id === ecran.blocs.find((x) => x.id === b)?.table)?.champs.find((x) => x.id === c); if (!champ || champ.formule || ['fichier', 'lignes'].includes(champ.type)) return; const x = champ.type === 'ouinon' ? estOui(v) : v ?? '', el = formulaire(b)?.elements[c]; ((e.saisies ||= {})[b] ||= {})[c] = x; if (el?.type === 'checkbox') el.checked = x; else if (el) el.value = x; ecrit = true; },
    });
    if (r.arret) { parler(app); r.texte = remplacer(r.texte, dire) || (type === 'envoi' ? T`Cet envoi n’est pas possible.` : ''); }
    if (ecrit && !r.vers) { ajuster(racine, app, e, agir.edition); compter2(); } agir.observer?.(); return r;
  }
  const enchainer = (fn) => { const { e } = etat(); e.file = (e.file || Promise.resolve()).then(fn).catch((err) => console.error(err)); return e.file; };
  // L'écran affiché a changé : ses règles d'ouverture se déroulent une fois.
  function arriver() {
    remettreSignatures(racine, (ref) => trouver(ref)?.saisies[ref.split('.')[1]]);
    const { app, e, ecran } = ici(); if (!app || !ecran || e.dossier || e.fenetre) return; const cle = `${ecran.id}|${e.role}`; if (e.ouvert === cle) return;
    e.ouvert = cle; if (Object.keys(e.gestes || {}).length) { e.gestes = {}; ajuster(racine, app, e, agir.edition); }
    memoriser(app, ecran, e); if (aDesRegles(ecran, 'ouverture', '')) enchainer(async () => {
      const r = await jouer('ouverture', ''); if (!r.vers || r.vers === ecran.id) return;
      // Dans le studio, on doit pouvoir rester sur l'écran pour le modifier.
      if (agir.edition) { e.message = tr(app)`Une règle ouvre ici l’écran « ${app.ecrans.find((x) => x.id === r.vers)?.nom || '?'} ».`; redessiner(); } else aller(r.vers);
    });
  }
  racine.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button'); if (!b || !racine.contains(b)) return;
    const { app, e } = etat(); if (!app) return; const T = tr(app), d = b.dataset;
    if ('lignePlus' in d || 'ligneMoins' in d) { const ref = d.lignePlus ?? d.ligneMoins, x = trouver(ref), ls = x && gesteLignes(b, 'click', x.saisies[x.c.id]); if (ls) lignes(ref, ls, 'lignePlus' in d ? ls.length : Number(d.rang)); }
    else if ('mois' in d || 'jour' in d) { const id = d.mois ?? d.jour, v = ((e.vues ||= {})[id] ||= {}), avant = b.getAttribute('aria-label'); if ('mois' in d) { v.mois = d.versMois; v.jour = ''; } else v.jour = d.quand; redessiner(); (racine.querySelector('mois' in d ? `[data-mois="${CSS.escape(id)}"][aria-label="${CSS.escape(avant || '')}"]` : `.a-jours time[datetime="${d.quand}"] + ul button`) || racine.querySelector(`[data-mois="${CSS.escape(id)}"]`))?.focus({ preventScroll: true }); }
    else if ('fenetre' in d) e.fenetre?.fermer(d.fenetre === 'oui');
    else if ('bouton' in d) enchainer(async () => { const r = await jouer('clic', d.bouton); if (r.arret) { if (r.texte) await fenetre(e, { texte: r.texte }); } else if (r.vers || d.vers) aller(r.vers || d.vers); });
    else if ('vers' in d) { e.ecran = d.vers; e.dossier = null; e.message = ''; redessiner(true); }
    else if ('dossier' in d) {
      e.dossier = { table: d.table, id: Number(d.dossier) }; e.message = '';
      // Fiche à côté de la liste : la liste ne bouge pas.
      const cote = enDuo(app, e, ecranDe(app, e, agir.edition)) && racine.querySelector('.a').clientWidth >= 720; redessiner(!cote); if (cote) racine.querySelector('.a-volet [data-fermer]')?.focus({ preventScroll: true });
    }
    else if ('filtre' in d || 'tri' in d) {
      const id = d.filtre ?? d.tri, v = ((e.vues ||= {})[id] ||= {});
      if ('filtre' in d) v.statut = d.valeur; else if (v.tri !== d.colonne) Object.assign(v, { tri: d.colonne, sens: 'haut' }); else if (v.sens === 'haut') v.sens = 'bas'; else v.tri = '';
      const place = 'filtre' in d ? `[data-filtre="${CSS.escape(id)}"][data-valeur="${CSS.escape(d.valeur)}"]` : `[data-tri="${CSS.escape(id)}"][data-colonne="${CSS.escape(d.colonne)}"]`; redessiner(); racine.querySelector(place)?.focus({ preventScroll: true });
    }
    else if (d.dicter) dicter(document.getElementById(d.dicter), b, langueDe(app), () => { b.textContent = T`La dictée n’est pas autorisée dans ce navigateur.`; });
    else if (d.lire) lire(d.lire, langueDe(app));
    else if ('fermer' in d) { e.dossier = null; redessiner(true); }
    else if ('decision' in d) {
      racine.querySelectorAll(`[data-tache="${d.tache}"]`).forEach((x) => { x.disabled = true; });
      try { await agir.decider(Number(d.tache), d.decision, e.commentaires?.[d.tache] || ''); e.message = d.decision === 'approuvee' ? T`Demande acceptée.` : T`Demande refusée.`; } catch (err) { e.message = err.message; }
      redessiner(true);
    }
  });
  racine.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && etat().e?.fenetre) { ev.stopPropagation(); const f = etat().e.fenetre; f.fermer(!f.confirmer); } });
  racine.addEventListener('input', (ev) => {
    const { e } = etat(), el = ev.target, f = el.closest('[data-formulaire]'); if (el.type === 'file' || el.dataset.signe) return;
    if (el.dataset.saisie) { const x = trouver(el.dataset.saisie); if (x) { x.saisies[x.c.id] = gesteLignes(el, 'input', x.saisies[x.c.id]); suivre(); } return; }
    if (el.dataset.recherche) { ((e.vues ||= {})[el.dataset.recherche] ||= {}).cherche = el.value; filtrer(el.closest('.a-bloc'), el.value); return; }
    if (f) { const s = ((e.saisies ||= {})[f.dataset.formulaire] ||= {}); s[el.name] = el.type === 'checkbox' ? el.checked : el.value; suivre(); }
    else if (el.dataset.commentaire) (e.commentaires ||= {})[el.dataset.commentaire] = el.value;
  });
  racine.addEventListener('change', async (ev) => {
    const el = ev.target, { e } = etat(), f = el.closest('[data-formulaire]');
    if ('role' in el.dataset) { e.role = el.value; e.dossier = null; e.message = ''; redessiner(true); racine.querySelector('[data-role]')?.focus(); return; }
    if (el.dataset.saisie) { change(el.dataset.saisie); return; }
    if (!f || !el.name) return; const ref = `${f.dataset.formulaire}.${el.name}`;
    if (el.type === 'file') { joindre(etat(), el); await e.lecture; suivre(); }
    // Un tour d'attente : le champ suivant a pris la main, on saura où revenir après une fenêtre.
    enchainer(async () => { await new Promise((s) => setTimeout(s)); const r = await jouer('change', ref); if (r.vers) aller(r.vers); });
  });
  racine.addEventListener('submit', async (ev) => {
    const id = ev.target.dataset.formulaire; if (!id) return; ev.preventDefault();
    const { app, e } = etat(), { ecran } = ici(), b = app.ecrans.flatMap((x) => x.blocs).find((x) => x.id === id), vues = e.fenetres || 0; if (e.fenetre || e.envoi) return;
    const refuser = (texte, champ) => { const f = formulaire(id); if (!f) return; f.querySelector('.a-erreur').textContent = texte; if (champ) (f.elements[champ] || f.querySelector(`[data-el="${CSS.escape(`${id}.${champ}`)}"] input`))?.focus(); else f.querySelector('.a-erreur').scrollIntoView({ block: 'nearest' }); };
    e.envoi = true;
    try {
      await e.lecture; await e.file; if (e.fenetre || (e.fenetres || 0) !== vues) return; // une règle vient de parler : la personne relit avant d'envoyer
      const lireTout = () => { const r = etatRegles(app, ecran, e), d = lireFormulaire(app, b, formulaire(id), e.saisies?.[id], r); return { d, m: manque(app, b, d, r) }; };
      if (!formulaire(id)) return; let { d, m } = lireTout(); if (m) { refuser(m.texte, m.champ); return; }
      const r = await jouer('envoi', id); if (!formulaire(id)) return; if (r.arret) { refuser(r.texte); return; }
      ({ d, m } = lireTout()); if (m) { refuser(m.texte, m.champ); return; }
      const bouton = formulaire(id).querySelector('.a-bouton'); bouton.disabled = true; refuser('');
      try { await agir.envoyer(b, d); } catch (err) { refuser(err.message); const x = formulaire(id)?.querySelector('.a-bouton'); if (x) x.disabled = false; return; }
      const message = tr(app)`C’est envoyé.`; delete e.saisies?.[id]; e.message = message; redessiner(true); memoriser(app, ecran, e); await jouer('ouverture', '', undefined, 'remplir');
      const s = await jouer('enregistre', id, { ...e.saisies, [id]: d }); if (s.vers) aller(s.vers, message);
    } finally { e.envoi = false; }
  });
  return arriver;
}
