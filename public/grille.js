// Data at the center of the editor: a grid where columns are configured and rows are filled in.
// Columns are part of the application (they can be undone and published). Rows live in n8n, one set per branch.
import { esc, choixFiche, valeur, moment, jourCourt, lireFichier } from './rendu.js';
import { T, LANGUE, $, api, dire, dialogue, nombre, racine } from './commun.js';
import { PAYS } from './langue.js';
import { ic } from './icones.js';
import { exporter, importer } from './tableau.js';
import { cellule as calculer, champsFormule, dependants, lignesDeValeur, lireFormule, pleines, verifierLignes } from './calculs.js';
import { gesteLignes, recompter, saisieLignes } from './vues.js';
import { ouvrirPartage } from './sources.js';

const ICONES = { texte: 'titre', long: 'texte', nombre: 'chiffre', date: 'calendrier', choix: 'choix', fiche: 'table', ouinon: 'coche', fichier: 'trombone', calcul: 'calcul', lignes: 'lignes', signature: 'signature' }, sorte = (c) => ('formule' in c ? 'calcul' : c.signature ? 'signature' : c.type);
const GENRE = (type) => ({ nombre: 'n', calcul: 'n', ouinon: 'b' }[type] || 's'); // what n8n stores in the column: it cannot change type
const LARGEURS = { long: 260, nombre: 170, ouinon: 120, date: 150 }, PAQUET = 200;
const OPS = { contient: T`contient`, egal: T`est égal à`, different: T`est différent de`, superieur: T`est supérieur à`, inferieur: T`est inférieur à`, vide: T`est vide`, rempli: T`est rempli` };
const opsDe = (type) => (type === 'ouinon' ? ['egal'] : ['fichier', 'lignes'].includes(type) ? ['rempli', 'vide'] : ['nombre', 'date'].includes(type) ? ['egal', 'different', 'superieur', 'inferieur', 'vide', 'rempli'] : ['contient', 'egal', 'different', 'vide', 'rempli']);
const sansValeur = (op) => ['vide', 'rempli'].includes(op);

let avantClic = null; // cell selected before the press: a second click on it opens the input
let C; // provided by the editor: f, app, sel, changer, choisir, libre, publier, types, problemes
let D = null; // rows read from n8n: { app, etat, erreur, publiee, mode, champs, tables, noms }
let actif = { l: 0, c: 0 }, coches = new Set(), edite = null, bulle = null, montrees = PAQUET, cherche = '', ordre = null, neuves = [], pile = [], tirage = null, prete = '';
const permis = new Set(), vues = new Map(), attentes = new Map();
const z = () => $('.tableur'), table = () => C.app().tables.find((t) => t.id === C.sel().table), ouverte = () => !!z() && C.sel().quoi === 'table' && !!table();
const cleVue = () => `grille/${C.app().id}/${table().id}`;
function vueDe() { const k = cleVue(); if (!vues.has(k)) { let v = {}; try { v = JSON.parse(localStorage.getItem(k)) || {}; } catch { /* nothing stored */ } vues.set(k, { tris: v.tris || [], filtres: v.filtres || [], largeurs: v.largeurs || {} }); } return vues.get(k); }
function garderVue() { try { localStorage.setItem(cleVue(), JSON.stringify(vueDe())); } catch { /* private browsing */ } }

/* ---------- rows ---------- */
const lignes = () => D?.tables?.[table().id] || [], enBase = (c) => D?.champs?.[table().id]?.[c.id], remplissable = (c) => !!enBase(c) && GENRE(enBase(c)) === GENRE(c.type), tableEnBase = () => !!D?.champs?.[table().id];
// A source shared by another application: its rows are filled in here, its columns are set over there.
const recue = () => !!table()?.partage, siennes = () => C.f().sources?.siennes.find((s) => s.table === table().id && s.ouverte);
const fermee = () => D?.mode === 'production' && !permis.has(C.app().id);
async function charger(silence) {
  const id = C.app().id; if (!silence || D?.app !== id) D = { app: id, etat: 'lecture' };
  let r; try { r = { ...(await api(`apps/${id}/donnees`)), etat: 'ok' }; } catch (e) { r = { etat: 'erreur', erreur: e.message }; }
  if (D?.app !== id) return; D = { app: id, ...r }; ordre = null; neuves = []; if (ouverte()) dessiner();
}
const vide = (v) => v === null || v === undefined || v === '';
const texteDe = (c, v) => (c.type === 'ouinon' ? (v ? T`Oui` : T`Non`) : valeur(c, v));
function garde(c, f, l) {
  const v = l[c.id]; if (f.op === 'vide') return vide(v); if (f.op === 'rempli') return !vide(v); if (vide(f.valeur) && c.type !== 'ouinon') return true;
  if (c.type === 'ouinon') return !!v === (f.valeur !== 'non');
  const a = c.type === 'nombre' ? (vide(v) ? NaN : Number(v)) : String(v ?? '').toLowerCase(), b = c.type === 'nombre' ? enNombre(f.valeur) : String(f.valeur).toLowerCase();
  return { contient: () => String(a).includes(b), egal: () => a === b, different: () => a !== b, superieur: () => !vide(v) && a > b, inferieur: () => !vide(v) && a < b }[f.op]();
}
const comparer = (c, a, b) => { const x = a[c.id], y = b[c.id]; if (vide(x) || vide(y)) return vide(x) - vide(y) || 0; return c.type === 'nombre' ? x - y : c.type === 'ouinon' ? Number(!!x) - Number(!!y) : String(x).localeCompare(String(y), LANGUE, { numeric: true }); };
// The order only changes on sort, filter, search or refresh: a row does not run away while being filled in.
function visibles() {
  const t = table(), tous = lignes(); if (!ordre) {
    const v = vueDe(), ch = (id) => t.champs.find((c) => c.id === id), q = cherche.trim().toLowerCase(), filtres = v.filtres.filter((f) => ch(f.champ)), tris = v.tris.filter((x) => ch(x.champ));
    ordre = tous.filter((l) => !neuves.includes(l.id) && filtres.every((f) => garde(ch(f.champ), f, l)) && (!q || t.champs.some((c) => texteDe(c, l[c.id]).toLowerCase().includes(q))))
      .sort((a, b) => { for (const x of tris) { const c = ch(x.champ), r = comparer(c, a, b); if (r) return x.sens === 'desc' && !vide(a[c.id]) && !vide(b[c.id]) ? -r : r; } return a.id - b.id; }).map((l) => l.id);
  }
  const par = new Map(tous.map((l) => [l.id, l])); return [...ordre, ...neuves].map((id) => par.get(id)).filter(Boolean);
}
const enNombre = (s) => { const x = String(s).replace(/[\s\u00a0\u202f€$%]/g, ''); return Number(LANGUE === 'en' ? x.replace(/,/g, '') : x.includes(',') ? x.replace(/\./g, '').replace(',', '.') : x); };

/* ---------- writing to n8n ---------- */
function demanderPermis() {
  const d = dialogue(`<h2>${T`Modifier les données en production`}</h2><p>${T`Ces lignes sont celles que vos utilisateurs voient et remplissent. Chaque modification sera immédiate, sans repasser par une publication.`}</p><div class="fin"><button class="b" data-fin>${T`Garder en lecture seule`}</button><button class="b fort" data-ok>${T`Autoriser les modifications`}</button></div>`);
  $('[data-ok]', d).onclick = () => { permis.add(C.app().id); d.close(); dessiner(); };
}
function possible(c) {
  if (D?.etat !== 'ok') { dire(D?.erreur || T`Les lignes arrivent de n8n…`, !!D?.erreur); return false; }
  if (D.decalee) { dire(T`Publiez cette branche pour utiliser les données de son environnement.`, true); return false; }
  if (!tableEnBase()) { dire(T`Publiez l’application pour saisir des lignes dans cette table.`, true); return false; }
  if (c && 'formule' in c) { dire(T`« ${c.nom} » se calcule tout seul.`); return false; }
  if (fermee()) { demanderPermis(); return false; }
  if (c && !remplissable(c)) { dire(T`Publiez l’application pour remplir « ${c.nom} ».`, true); return false; }
  return true;
}
const poster = (corps, t = table()) => api(`apps/${D.app}/donnees/${t.id}`, { ...corps, ...(D.mode === 'production' ? { production: true } : {}) });
// Writes to the same row follow one another, in typing order.
async function ecrire(l, c, v, sansPile) {
  const avant = l[c.id] ?? null, base = D, t = table(), k = `${t.id}/${l.id}`; if (typeof v !== 'object' && (v ?? null) === avant) return; if (v === null && vide(avant)) return;
  const jeton = {}; (l.attente ||= {})[c.id] = jeton; const provisoire = Array.isArray(v) ? JSON.stringify(v) : v && typeof v === 'object' ? `/${v.nom}` : v; l[c.id] = provisoire; if (!sansPile && !(v && typeof v === 'object') && c.type !== 'fichier') { pile.push({ base, t: t.id, l, c: c.id, avant }); if (pile.length > 60) pile.shift(); } corps();
  const suite = (attentes.get(k) || Promise.resolve()).then(() => poster({ action: 'modifier', id: l.id, valeurs: { [c.id]: v } }, t)); attentes.set(k, suite.catch(() => {}));
  try { const r = await suite; if (l.attente[c.id] === jeton) { l[c.id] = r.ligne[c.id]; delete l.attente[c.id]; } for (const k of dependants(t.champs, [c.id])) l[k.id] = r.ligne[k.id] ?? null; l.updatedAt = r.ligne.updatedAt; }
  catch (e) { if (l.attente[c.id] === jeton) { l[c.id] = avant; delete l.attente[c.id]; } dire(e.message, true); }
  if (D === base && ouverte()) corps();
}
async function ajouterLigne() {
  if (!possible()) return; const base = D, t = table(), b = $('.ligne-plus button', z()); if (b) b.disabled = true;
  try { const { ligne } = await poster({ action: 'ajouter', valeurs: {} }); if (D !== base) return; (D.tables[t.id] ||= []).push(ligne); neuves.push(ligne.id); if (!ouverte() || table() !== t) return; montrees = Math.max(montrees, visibles().length); actif = { l: visibles().length - 1, c: 0 }; dessiner(); viser(true); } catch (e) { dire(e.message, true); if (b) b.disabled = false; }
}
function supprimerLignes() {
  const ids = [...coches], n = ids.length; if (!n || !possible()) return; const base = D, t = table();
  const d = dialogue(`<h2>${n > 1 ? T`Supprimer ${n} lignes ?` : T`Supprimer cette ligne ?`}</h2><p>${D.mode === 'test' ? T`Elles disparaissent de la branche « ${branche()} », dans n8n. Vous ne pourrez pas les retrouver.` : T`Ce sont de vraies données de la branche « ${branche()} ». Vous ne pourrez pas les retrouver.`}</p><div class="fin"><button class="b" data-fin>${T`Garder`}</button><button class="b fort rouge" data-ok>${T`Supprimer`}</button></div>`);
  $('[data-ok]', d).onclick = async (ev) => { ev.target.disabled = true; try { for (let i = 0; i < n; i += 500) await poster({ action: 'supprimer', ids: ids.slice(i, i + 500) }, t); base.tables[t.id] = base.tables[t.id].filter((l) => !coches.has(l.id)); coches.clear(); pile = pile.filter((p) => !ids.includes(p.l.id)); d.close(); if (ouverte()) dessiner(); dire(n > 1 ? T`${n} lignes supprimées.` : T`Ligne supprimée.`); } catch (e) { d.close(); dire(e.message, true); } };
}

/* ---------- import and export ---------- */
const importable = (c) => remplissable(c) && !('formule' in c) && !['fichier', 'lignes'].includes(c.type);
const enTexte = (c, v) => pleines(c, v).map((l) => c.colonnes.map((k) => valeur(k, calculer(c, k, l))).filter(Boolean).join(', ')).join('\n');
const aExporter = () => (coches.size ? visibles().filter((l) => coches.has(l.id)) : visibles());
function sortir(format, lignes = aExporter(), modele) {
  const t = table(), oui = T`Oui`, non = T`Non`, champs = modele ? t.champs.filter(importable) : t.champs;
  const cols = [...champs.map((c) => ({ nom: c.nom, genre: { long: 'long', nombre: 'nombre', date: 'date' }[c.type] || 'texte' })), ...(modele ? [] : [{ nom: T`Statut` }, { nom: T`Auteur` }, { nom: T`Créée le`, genre: 'moment' }])];
  exporter(format, t.nom, cols, lignes.map((l) => [...champs.map((c) => { const v = l[c.id]; return c.type === 'ouinon' ? (v ? oui : non) : vide(v) ? null : c.type === 'lignes' ? enTexte(c, v) : c.type === 'fichier' ? texteDe(c, v) : v; }), l.statut, D.noms?.[l.auteur] || l.auteur, l.createdAt]));
}
function importerLignes() {
  if (!possible()) return; const t = table(), base = D, ici = C.app().id;
  importer({
    table: t, tous: t.champs, champs: t.champs.filter(importable), lignes: () => base.tables[t.id] || [], choix: choixDe, traite: C.app().processus.some((p) => p.table === t.id),
    lieu: T`sur la branche « ${branche()} » (${MODE[base.mode]})`, poster: (corps) => api(`apps/${ici}/donnees/${t.id}`, { ...corps, ...(base.mode === 'production' ? { production: true } : {}) }), modele: () => sortir('xlsx', [], true),
    async fini(ids, message, erreur) { if (C.app().id === ici) { await charger(true); if (ouverte() && table().id === t.id) { coches = new Set(ids); dessiner(); } } if (message) dire(message, erreur); },
  });
}

/* ---------- columns ---------- */
// A calculation is a number with a formula, a signature is a document: only the menu presents them as separate types.
function changerType(c, sorte) {
  const type = { calcul: 'nombre', signature: 'fichier' }[sorte] || sorte;
  C.changer((a) => { c.type = type; for (const k of ['formule', 'signature']) delete c[k]; if (sorte === 'calcul') { const n = table().champs.find((x) => x !== c && x.type === 'nombre' && !x.formule); c.formule = n ? `{{${n.id}}}` : '0'; c.requis = false; } if (sorte === 'signature') c.signature = true;
    if (type === 'lignes') Object.assign(c, { colonnes: c.colonnes || [{ id: 'article', nom: T`Article`, type: 'texte' }, { id: 'quantite', nom: T`Quantité`, type: 'nombre' }, { id: 'prix', nom: T`Prix unitaire`, type: 'nombre' }, { id: 'total', nom: T`Total`, type: 'nombre', formule: '{{quantite}} * {{prix}}' }], total: c.total ?? 'total' }); else { delete c.colonnes; delete c.total; }
    if (type === 'choix') c.options ||= []; else delete c.options; if (type === 'fiche') c.source ||= a.tables.find((x) => x !== table())?.id || table().id; else delete c.source; if (type === 'ouinon') c.requis = false; });
}
function ajouterChamp() { const t = table(); C.changer(() => { t.champs.push({ id: C.libre('champ', t.champs.map((c) => c.id)), nom: T`Nouveau champ`, type: 'texte', requis: false }); }); const c = t.champs.at(-1), g = $('.cadre-grille', z()); g.scrollLeft = g.scrollWidth; ouvrirBulle('champ', $(`[data-champ="${c.id}"]`, z()), { champ: c.id }); const i = $('.bulle input'); i.focus(); i.select(); }
function oterChamp(id) {
  const t = table(), nom = t.champs.find((c) => c.id === id).nom; fermerBulle();
  C.changer((a) => { t.champs = t.champs.filter((c) => c.id !== id); for (const x of a.ecrans) for (const k of x.blocs) if (k.table === t.id && k.champs) k.champs = k.champs.filter((y) => y !== id); for (const p of a.processus) if (p.table === t.id) for (const n of p.noeuds) if (n.champs) n.champs = n.champs.filter((y) => y !== id); });
  dire(T`« ${nom} » est retiré. Le bouton Annuler le remet, avec ses données.`);
}
function deplacerChamp(id, d) { const t = table(), i = t.champs.findIndex((c) => c.id === id), j = i + d; if (j < 0 || j >= t.champs.length) return; C.changer(() => { [t.champs[i], t.champs[j]] = [t.champs[j], t.champs[i]]; }); }

/* ---------- drawing ---------- */
const branche = () => C.f().branches.find((b) => b.id === C.app().id)?.nom || 'main';
const pastel = (s) => { let h = 7; for (const x of String(s)) h = (h * 31 + x.codePointAt(0)) % 997; return h % 8; };
const puce = (v) => `<span class="puce p${pastel(v)}">${esc(v)}</span>`;
function contenu(c, l) {
  const v = l[c.id]; if (c.type === 'ouinon') return `<span class="case${v ? ' oui' : ''}">${v ? ic('valide') : ''}</span>`; if (vide(v)) return '';
  if (['choix', 'fiche'].includes(c.type)) return puce(v); if (c.type === 'lignes') return esc(texteDe(c, v)); if (c.type === 'fichier') return `<span class="piece">${ic(c.signature ? 'signature' : 'trombone')}${esc(texteDe(c, v))}</span>`; if (c.type === 'date') return esc(/^\d{4}-\d\d-\d\d$/.test(v) ? new Date(`${v}T12:00:00`).toLocaleDateString(PAYS[LANGUE]) : v);
  if (c.type === 'nombre') return esc(/ann[ée]e|exercice|year/i.test(c.nom) ? String(v) : nombre(v, 2)); return esc(v);
}
const lireVal = (c, l) => (c.type === 'ouinon' ? texteDe(c, l[c.id]) : vide(l[c.id]) ? T`vide` : texteDe(c, l[c.id]));
const MODE = { test: T`Test`, integration: T`Intégration`, production: T`Production` };
function avis() {
  const pub = `<button class="b petit" data-d="publier">${T`Publier`}</button>`, s = C.f().problemes.filter((p) => p.table === table().id).map((p) => `<p class="note-d souci-d">${esc(p.quoi)}</p>`).join('');
  if (D?.etat === 'erreur') return `${s}<p class="note-d souci-d">${esc(D.erreur)} <button class="b petit" data-d="actualiser">${T`Réessayer`}</button></p>`; if (D?.etat !== 'ok') return s;
  if (D.decalee) return `${s}<p class="note-d prod">${T`Cette branche est passée en « ${MODE[D.mode]} ». Publiez-la pour utiliser les données de cet environnement.`} ${pub}</p>`;
  if (!tableEnBase() && recue()) return `${s}<p class="note-d">${T`Cette source est partagée par une autre application. Ses lignes apparaîtront ici après la publication.`} ${pub}</p>`;
  if (!tableEnBase()) return `${s}<p class="note-d">${T`Préparez vos colonnes ici. Vous pourrez saisir des lignes après la publication : elles sont rangées dans n8n.`} ${pub}</p>`;
  const attendues = table().champs.filter((c) => !remplissable(c)); if (attendues.length) return `${s}<p class="note-d">${attendues.length > 1 ? T`${attendues.length} champs pourront être remplis après la publication.` : T`« ${attendues[0].nom} » pourra être rempli après la publication.`} ${pub}</p>`;
  if (fermee()) return `${s}<p class="note-d prod">${T`Vous regardez les données en production, en lecture seule.`} <button class="b petit" data-d="permis">${T`Autoriser les modifications`}</button></p>`;
  return s;
}
function tete() {
  const t = table(), v = vueDe(), n = visibles().length, tot = lignes().length, mode = D?.mode || C.f().branches.find((b) => b.id === C.app().id)?.mode || 'test', outil = (d, i, nom, x) => `<button class="b petit nu${x ? ' en-cours' : ''}" data-d="${d}" aria-haspopup="dialog">${ic(i)}${nom}${x ? ` (${x})` : ''}</button>`;
  return `<div class="tete-d"><input class="titre-d" data-nom-table aria-label="${T`Nom de la table`}" value="${esc(t.nom)}"${recue() ? ' readonly' : ''} style="width:${Math.min(Math.max(t.nom.length + 2, 9), 34)}ch"><button class="partage-b${recue() || siennes() ? ' actif' : ''}" data-d="partager" title="${recue() ? T`Source partagée par une autre application` : siennes() ? T`Partagée avec le groupe` : T`Partager avec les applications du groupe`}" aria-label="${recue() ? T`Source partagée par une autre application` : siennes() ? T`Partagée avec le groupe` : T`Partager avec les applications du groupe`}" aria-haspopup="dialog">${ic('partage')}${recue() || siennes() ? `<span>${T`Partagée`}</span>` : ''}</button><span class="lieu ${mode}" title="${recue() || siennes() ? T`Données partagées de l’environnement ${MODE[mode]}` : T`Chaque branche a ses propres données.`}">${ic('branche')}${esc(branche())}<b>${MODE[mode]}</b></span><span class="compte" role="status">${D?.etat === 'lecture' ? T`Lecture dans n8n…` : tableEnBase() ? (n < tot ? T`${nombre(n)} lignes sur ${nombre(tot)}` : tot > 1 ? T`${nombre(tot)} lignes` : T`${tot} ligne`) : ''}</span></div>
    <div class="outils-d">${coches.size ? `<button class="b petit doux" data-d="supprimer">${ic('corbeille')}${coches.size > 1 ? T`Supprimer ${coches.size} lignes` : T`Supprimer la ligne`}</button>` : ''}<button class="b petit nu court" data-d="importer" title="${T`Importer des lignes`}" aria-haspopup="dialog">${ic('importer')}<span>${T`Importer`}</span></button><button class="b petit nu court" data-d="exporter" title="${T`Exporter les lignes`}" aria-haspopup="dialog">${ic('exporter')}<span>${T`Exporter`}</span></button>${outil('filtrer', 'filtre', T`Filtrer`, v.filtres.length)}${outil('trier', 'tri', T`Trier`, v.tris.length)}<label class="cherche">${ic('loupe')}<input type="search" data-cherche placeholder="${T`Rechercher`}" aria-label="${T`Rechercher dans les lignes`}" value="${esc(cherche)}"></label><button class="rond-b" data-d="actualiser" title="${T`Actualiser`}" aria-label="${T`Actualiser`}">${ic('actualiser')}</button><button class="rond-b" data-d="plus-table" title="${T`Autres actions`}" aria-label="${T`Autres actions`}" aria-haspopup="dialog">${ic('points')}</button></div>`;
}
const largeurDe = (c) => vueDe().largeurs[c.id] || LARGEURS[c.type] || 190;
function corps() {
  const g = $('.cadre-grille', z()); if (!g || edite) return; const t = table(), v = vueDe(), ls = visibles(), vus = ls.slice(0, montrees), x = g.scrollLeft, y = g.scrollTop, dedans = g.contains(document.activeElement) && document.activeElement.closest('[data-l]');
  actif.l = Math.min(actif.l, Math.max(vus.length - 1, 0)); actif.c = Math.min(actif.c, Math.max(t.champs.length - 1, 0));
  const tri = (c) => { const s = v.tris.find((k) => k.champ === c.id); return s ? ic(s.sens === 'desc' ? 'descend' : 'monte') : ''; }, traite = C.app().processus.some((p) => p.table === t.id);
  g.innerHTML = `<div class="grille" role="grid" aria-label="${esc(t.nom)}" aria-rowcount="${ls.length + 1}" style="grid-template-columns:4rem ${t.champs.map((c) => `${largeurDe(c)}px`).join(' ')} 3rem 9.5rem 10rem minmax(9rem,1fr)">
    <div role="row" class="rangee tetes"><div role="columnheader" class="num"><input type="checkbox" data-toutes aria-label="${T`Choisir toutes les lignes`}"${vus.length && vus.every((l) => coches.has(l.id)) ? ' checked' : ''}${vus.length ? '' : ' disabled'}></div>${t.champs.map((c, i) => `<div role="columnheader" class="col${i ? '' : ' fixe'}${remplissable(c) || D?.etat !== 'ok' ? '' : ' attendue'}"${v.tris.some((k) => k.champ === c.id) ? ` aria-sort="${v.tris.find((k) => k.champ === c.id).sens === 'desc' ? 'descending' : 'ascending'}"` : ''}><button data-champ="${esc(c.id)}" aria-haspopup="dialog" title="${esc(c.nom)} - ${C.types[c.type]}">${ic(ICONES[sorte(c)])}<span>${esc(c.nom)}</span>${c.requis ? `<em title="${T`Obligatoire dans les formulaires`}">*</em>` : ''}${tri(c)}${ic('chevron')}</button><i class="poignee" data-largeur="${esc(c.id)}"></i></div>`).join('')}
      <div role="columnheader" class="col plus-col">${recue() ? '' : `<button data-d="champ-plus" title="${T`Ajouter un champ`}" aria-label="${T`Ajouter un champ`}">${ic('plus')}</button>`}</div>${[T`Statut`, T`Auteur`, T`Créée le`].map((n) => `<div role="columnheader" class="col auto" title="${T`Rempli automatiquement`}">${ic('cadenas')}<span>${n}</span></div>`).join('')}</div>
    ${vus.map((l, i) => `<div role="row" class="rangee${coches.has(l.id) ? ' cochee' : ''}" data-ligne="${l.id}" aria-rowindex="${i + 2}"><div role="rowheader" class="num"><span>${i + 1}</span><input type="checkbox" data-coche="${l.id}" aria-label="${T`Choisir la ligne ${i + 1}`}"${coches.has(l.id) ? ' checked' : ''}></div>${t.champs.map((c, j) => `<div role="gridcell" class="cel ${c.type}${j ? '' : ' fixe'}${remplissable(c) ? '' : ' attendue'}${c.requis && vide(l[c.id]) && remplissable(c) ? ' manque' : ''}${l.attente?.[c.id] ? ' envoi' : ''}" data-l="${i}" data-c="${j}" tabindex="${i === actif.l && j === actif.c ? 0 : -1}" aria-label="${esc(`${c.nom} : ${lireVal(c, l)}`)}">${contenu(c, l)}</div>`).join('')}<div class="cel creux"></div><div role="gridcell" class="cel auto">${vide(l.statut) ? '' : puce(l.statut)}</div><div role="gridcell" class="cel auto">${esc(D.noms?.[l.auteur] || l.auteur || '')}</div><div role="gridcell" class="cel auto" title="${esc(moment(l.createdAt))}">${esc(moment(l.createdAt))}</div></div>`).join('')}
    ${tableEnBase() ? `<div class="ligne-plus"><button data-d="ligne-plus">${ic('plus')}${T`Ajouter une ligne`}</button>${traite ? `<small>${T`Une ligne ajoutée ici ne lance pas le processus.`}</small>` : ''}${ls.length > montrees ? `<button data-d="suite">${T`Afficher ${Math.min(PAQUET, ls.length - montrees)} lignes de plus`}</button>` : ''}</div>` : ''}</div>
    ${D?.etat === 'ok' && tableEnBase() && !ls.length ? `<p class="rien">${lignes().length ? T`Aucune ligne ne correspond à la recherche ou aux filtres.` : T`Cette table est vide sur la branche « ${branche()} ».`}</p>` : ''}`;
  const toutes = $('[data-toutes]', g); toutes.indeterminate = !toutes.checked && vus.some((l) => coches.has(l.id)); g.scrollLeft = x; g.scrollTop = y; if (dedans) cellule()?.focus({ preventScroll: true });
}
function dessiner() {
  const s = z(); if (!s || !ouverte()) return; const el = document.activeElement, dans = el && s.contains(el) && !el.closest('.bulle') && ('nomTable' in el.dataset ? '[data-nom-table]' : 'cherche' in el.dataset ? '[data-cherche]' : ''), pos = dans && el.type !== 'search' ? [el.selectionStart, el.selectionEnd] : null;
  if (!$('.cadre-grille', s)) s.innerHTML = '<div class="haut-d"></div><div class="avis-d"></div><div class="cadre-grille"></div>';
  if (!dans) $('.haut-d', s).innerHTML = tete(); else { const n = document.createElement('div'); n.innerHTML = tete(); for (const k of ['.compte', '.lieu', '.partage-b']) $(k, s)?.replaceWith($(k, n)); }
  $('.avis-d', s).innerHTML = avis(); corps(); if (pos) try { el.setSelectionRange(...pos); } catch { /* field without a selection */ }
  if (bulle && !bulle.garder) redessinerBulle();
}
// Called by the editor on every change of the application or of the selection.
export function dessinerDonnees() {
  const s = z(); if (!s) return; if (!ouverte()) { if (edite) finir(false); fermerBulle(); s.innerHTML = ''; prete = ''; return; }
  const k = cleVue(); if (prete !== k) { const autre = !prete.startsWith(`grille/${C.app().id}/`); prete = k; if (edite) finir(false); fermerBulle(); s.innerHTML = ''; actif = { l: 0, c: 0 }; coches = new Set(); montrees = PAQUET; cherche = ''; ordre = null; neuves = []; if (autre || D?.app !== C.app().id) { pile = []; charger(); } else charger(true); }
  dessiner();
}
export const relireDonnees = () => { if (ouverte()) charger(true); else D = null; };

/* ---------- cells ---------- */
const cellule = () => $(`[data-l="${actif.l}"][data-c="${actif.c}"]`, z());
function viser(entrer) {
  const g = $('.cadre-grille', z()); for (const x of g.querySelectorAll('[data-l][tabindex="0"]')) x.tabIndex = -1; const c = cellule(); if (!c) return; c.tabIndex = 0; c.focus({ preventScroll: true });
  const r = c.getBoundingClientRect(), b = g.getBoundingClientRect(), h = $('.tetes', g).offsetHeight, gauche = c.classList.contains('fixe') ? 0 : ($('.tetes .fixe', g)?.getBoundingClientRect().right || b.left);
  if (r.top < b.top + h) g.scrollTop -= b.top + h - r.top; else if (r.bottom > b.bottom - 8) g.scrollTop += r.bottom - b.bottom + 8; if (gauche && r.left < gauche) g.scrollLeft -= gauche - r.left; else if (r.right > b.right) g.scrollLeft += r.right - b.right + 4;
  if (entrer) editer();
}
function bouger(dl, dc) { const n = Math.min(visibles().length, montrees), m = table().champs.length; actif = { l: Math.min(Math.max(actif.l + dl, 0), n - 1), c: Math.min(Math.max(actif.c + dc, 0), m - 1) }; viser(); }
const ici = () => ({ l: visibles()[actif.l], c: table().champs[actif.c] });
function editer(debut) {
  const { l, c } = ici(), el = cellule(); if (!l || !c || !el || edite || !possible(c)) return;
  if (c.type === 'ouinon') { ecrire(l, c, !l[c.id]); return; }
  if (['choix', 'fiche', 'fichier', 'lignes'].includes(c.type)) { ouvrirBulle(['fichier', 'lignes'].includes(c.type) ? c.type : 'valeurs', el, { champ: c.id, ligne: l.id, q: debut || '' }); return; }
  const v = l[c.id]; el.classList.add('en-saisie'); el.innerHTML = c.type === 'long' ? `<textarea rows="5" aria-label="${esc(c.nom)}"></textarea>` : `<input aria-label="${esc(c.nom)}" type="${c.type === 'date' ? 'date' : 'text'}"${c.type === 'nombre' ? ' inputmode="decimal"' : ''}${c.type === 'texte' ? ' maxlength="300"' : ''}>`;
  const i = el.firstElementChild; i.value = debut && c.type !== 'date' ? debut : vide(v) ? '' : c.type === 'nombre' && LANGUE !== 'en' ? String(v).replace('.', ',') : v; edite = { l, c, i }; i.focus(); if (!debut && c.type !== 'date') i.select(); if (c.type === 'date') try { i.showPicker(); } catch { /* the browser requires a user gesture */ }
  i.addEventListener('blur', () => { if (edite?.i === i) finir(true); });
}
function finir(garder) {
  const { l, c, i } = edite, s = i.value.trim(); edite = null; let v = s === '' ? null : s;
  if (garder && v !== null && c.type === 'nombre') { v = enNombre(s); if (!Number.isFinite(v)) { dire(T`« ${s} » n’est pas un nombre.`, true); garder = false; } }
  corps(); if (garder) ecrire(l, c, v);
}
function annulerCellule() { const p = pile.pop(); if (!p) return; if (p.base !== D || p.t !== table().id) return; const c = table().champs.find((x) => x.id === p.c); if (c && possible(c)) { ecrire(p.l, c, p.avant, true); dire(T`Valeur précédente remise.`); } }
function lireColle(c, s) {
  if (s === '') return null; if (c.type === 'nombre') { const v = enNombre(s); return Number.isFinite(v) ? v : undefined; } if (c.type === 'ouinon') return /^(oui|yes|true|vrai|1|x)$/i.test(s);
  if (c.type === 'date') { const m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(s), [j, k] = LANGUE === 'en' ? [2, 1] : [1, 2]; const v = m ? `${m[3]}-${m[k].padStart(2, '0')}-${m[j].padStart(2, '0')}` : s; return /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined; }
  if (['choix', 'fiche'].includes(c.type)) return choixDe(c).find((x) => x.toLowerCase() === s.toLowerCase()); return ['fichier', 'lignes'].includes(c.type) ? undefined : s;
}
const choixDe = (c) => (c.type === 'choix' ? c.options || [] : choixFiche(C.app(), c, D?.tables || {}));

/* ---------- popovers: field, values, filters, sorts ---------- */
const optionsHtml = (o, v, hors = () => false) => Object.entries(o).map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}${hors(k) ? ' disabled' : ''}>${esc(t)}</option>`).join('');
const parNom = (l) => Object.fromEntries(l.map((x) => [x.id, x.nom]));
// A formula, with the fields that can be inserted and whatever is wrong with it.
function reglageFormule(o, champs, rang) {
  const x = lireFormule(o.formule), dispo = champs.filter((k) => k !== o && (k.type === 'nombre' || (k.type === 'lignes' && k.total))), faux = !x ? T`Ce calcul est mal écrit.` : champsFormule(x).some((id) => !dispo.some((k) => k.id === id)) ? T`Ce calcul utilise un champ qui n’est pas un nombre.` : '';
  return `<label class="r"><span>${T`Calcul`}</span><input data-formule="${rang}" maxlength="300" spellcheck="false" value="${esc(o.formule)}" placeholder="{{quantite}} * {{prix}}"></label>${faux ? `<p class="souci">${faux}</p>` : ''}${dispo.length ? `<div class="jetons" role="group" aria-label="${T`Insérer un champ`}">${dispo.map((k) => `<button data-b="formule" data-rang="${rang}" data-id="${esc(k.id)}">${esc(k.type === 'lignes' ? T`Total de ${k.nom}` : k.nom)}</button>`).join('')}</div>` : ''}`;
}
const TYPES_COLONNE = { texte: T`Texte court`, nombre: T`Nombre`, date: T`Date`, calcul: T`Calcul` };
const reglageLignes = (c) => `<fieldset class="colonnes-l"><legend>${T`Colonnes de chaque ligne`}</legend>${c.colonnes.map((k, i) => `<div class="colonne-l"><input data-col-nom="${i}" maxlength="40" value="${esc(k.nom)}" aria-label="${T`Nom de la colonne`}"><select data-col-type="${i}" aria-label="${T`Type de la colonne`}">${optionsHtml(TYPES_COLONNE, sorte(k))}</select><button data-b="oter-col" data-rang="${i}" aria-label="${esc(T`Retirer la colonne ${k.nom}`)}"${c.colonnes.length > 1 ? '' : ' disabled'}>${ic('fermer')}</button>${'formule' in k ? `<div class="formule-l">${reglageFormule(k, c.colonnes, i)}</div>` : ''}</div>`).join('')}<button class="b" data-b="plus-col"${c.colonnes.length < 10 ? '' : ' disabled'}>${T`Ajouter une colonne`}</button></fieldset>
  <label class="r"><span>${T`Colonne à additionner`}</span><select data-col-total>${optionsHtml({ '': T`Aucune`, ...parNom(c.colonnes.filter((k) => k.type === 'nombre')) }, c.total)}</select><small>${T`Le total s’affiche sous les lignes et peut servir dans un calcul.`}</small></label>`;
const BULLES = {
  lignes() {
    const c = table().champs.find((x) => x.id === bulle.champ), l = lignes().find((x) => x.id === bulle.ligne); if (!c || !l) return null; bulle.v ??= lignesDeValeur(l[c.id]);
    return `<h3>${esc(c.nom)}</h3><div class="a-champ a-lignes">${saisieLignes(`x.${c.id}`, c, bulle.v, T)}</div><button class="b fort" data-b="garder-lignes">${T`Enregistrer`}</button>`;
  },
  champ() {
    const t = table(), i = t.champs.findIndex((c) => c.id === bulle.champ), c = t.champs[i]; if (!c) return null; const b = enBase(c), act = (a, ico, nom, k = '') => `<button data-b="${a}"${k}>${ic(ico)}${nom}</button>`;
    if (recue()) return `<h3>${esc(c.nom)}</h3><p class="aide">${T`Ce champ se règle dans l’application qui partage la source.`}</p><div class="gestes-d">${act('croissant', 'monte', T`Trier du plus petit au plus grand`)}${act('decroissant', 'descend', T`Trier du plus grand au plus petit`)}${act('filtre', 'filtre', T`Filtrer sur ce champ`)}</div>`;
    return `<label class="r"><span>${T`Nom du champ`}</span><input data-champ-nom maxlength="60" value="${esc(c.nom)}"></label><label class="r"><span>${T`Type`}</span><select data-champ-type>${optionsHtml(C.types, sorte(c), (k) => b && GENRE(k) !== GENRE(b))}</select>${b ? `<small>${T`Ce champ contient déjà des données : certains types demandent un nouveau champ.`}</small>` : ''}</label>
      ${c.type === 'choix' ? `<label class="r"><span>${T`Choix possibles, un par ligne`}</span><textarea rows="5" data-champ-options>${esc((c.options || []).join('\n'))}</textarea></label>` : ''}${c.type === 'fiche' ? `<label class="r"><span>${T`Proposer les lignes de`}</span><select data-champ-source>${optionsHtml(parNom(C.app().tables), c.source)}</select><small>${T`Le premier champ de cette table sert de libellé.`}</small></label>` : ''}${'formule' in c ? reglageFormule(c, t.champs, '') : ''}${c.type === 'lignes' ? reglageLignes(c) : ''}${c.type === 'ouinon' || 'formule' in c ? '' : `<label class="coche"><input type="checkbox" data-champ-requis${c.requis ? ' checked' : ''}>${T`Obligatoire dans les formulaires`}</label>`}
      <div class="gestes-d">${act('croissant', 'monte', T`Trier du plus petit au plus grand`)}${act('decroissant', 'descend', T`Trier du plus grand au plus petit`)}${act('filtre', 'filtre', T`Filtrer sur ce champ`)}${act('gauche', 'versgauche', T`Déplacer à gauche`, i ? '' : ' disabled')}${act('droite', 'versdroite', T`Déplacer à droite`, i < t.champs.length - 1 ? '' : ' disabled')}${act('oter', 'corbeille', T`Supprimer le champ`, t.champs.length > 1 ? ' class="rouge"' : ' disabled')}</div>`;
  },
  valeurs() {
    const c = table().champs.find((x) => x.id === bulle.champ), l = lignes().find((x) => x.id === bulle.ligne); if (!c || !l) return null; const q = bulle.q.trim().toLowerCase(), tous = choixDe(c), o = tous.filter((x) => x.toLowerCase().includes(q)).slice(0, 80); bulle.o = [...(vide(l[c.id]) || q ? [] : [null]), ...o]; bulle.i = Math.min(Math.max(bulle.i ?? (q ? 0 : bulle.o.indexOf(l[c.id])), 0), Math.max(bulle.o.length - 1, 0));
    return `<input data-valeur-q role="combobox" aria-expanded="true" aria-controls="liste-valeurs" aria-activedescendant="valeur-${bulle.i}" placeholder="${T`Chercher un choix`}" aria-label="${esc(c.nom)}" value="${esc(bulle.q)}"><div class="valeurs-d" id="liste-valeurs" role="listbox">${bulle.o.map((x, i) => `<button role="option" tabindex="-1" id="valeur-${i}" data-valeur="${i}" aria-selected="${i === bulle.i}">${x === null ? T`Laisser vide` : puce(x)}</button>`).join('')}</div>${tous.length ? (o.length ? '' : `<p class="aide">${T`Aucun choix ne correspond.`}</p>`) : `<p class="aide">${c.type === 'choix' ? T`Ajoutez des choix dans le menu de la colonne.` : T`La table liée n’a pas encore de ligne.`}</p>`}`;
  },
  fichier() {
    const c = table().champs.find((x) => x.id === bulle.champ), l = lignes().find((x) => x.id === bulle.ligne); if (!c || !l) return null; const v = l[c.id], m = /^([0-9a-f]{36}\.\w+)\//.exec(v || '');
    return `${vide(v) ? `<p class="aide">${T`Aucun document.`}</p>` : `<p class="piece">${ic('trombone')}${esc(texteDe(c, v))}</p>`}${m ? `<a class="b petit" href="/app/${esc(C.app().id)}/fichier/${esc(m[1])}" target="_blank" rel="noopener">${T`Ouvrir`}</a>` : ''}<label class="b petit envoi-d">${vide(v) ? T`Choisir un document` : T`Remplacer`}<input type="file" data-fichier accept=".pdf,.png,.jpg,.jpeg,.webp"></label>${vide(v) ? '' : `<button class="b petit" data-b="oter-fichier">${T`Retirer`}</button>`}<p class="aide">${T`PDF ou image, 8 Mo au plus.`}</p>`;
  },
  filtrer() {
    const t = table(), v = vueDe(); return `<h3>${T`Afficher seulement les lignes où`}</h3>${v.filtres.map((x, i) => { const c = t.champs.find((k) => k.id === x.champ); if (!c) return ''; const champ = sansValeur(x.op) ? '' : c.type === 'ouinon' ? `<select data-f="valeur" data-i="${i}" aria-label="${T`Valeur`}">${optionsHtml({ oui: T`Oui`, non: T`Non` }, x.valeur || 'oui')}</select>` : `<input data-f="valeur" data-i="${i}" aria-label="${T`Valeur`}" type="${c.type === 'date' ? 'date' : 'text'}" value="${esc(x.valeur || '')}"${['choix', 'fiche'].includes(c.type) ? ` list="choix-f${i}"` : ''}>${['choix', 'fiche'].includes(c.type) ? `<datalist id="choix-f${i}">${choixDe(c).slice(0, 200).map((k) => `<option value="${esc(k)}">`).join('')}</datalist>` : ''}`;
      return `<div class="regle-d"><select data-f="champ" data-i="${i}" aria-label="${T`Champ`}">${optionsHtml(parNom(t.champs), x.champ)}</select><select data-f="op" data-i="${i}" aria-label="${T`Comparaison`}">${optionsHtml(Object.fromEntries(opsDe(c.type).map((k) => [k, OPS[k]])), x.op)}</select>${champ || '<span></span>'}<button class="rond-b mini-b" data-b="oter-filtre" data-i="${i}" aria-label="${T`Retirer ce filtre`}">${ic('fermer')}</button></div>`; }).join('')}<button class="b petit" data-b="plus-filtre">${ic('plus')}${T`Ajouter un filtre`}</button>`;
  },
  trier() {
    const t = table(), v = vueDe(); return `<h3>${T`Trier les lignes par`}</h3>${v.tris.map((x, i) => `<div class="regle-d deux-d"><select data-t="champ" data-i="${i}" aria-label="${T`Champ`}">${optionsHtml(parNom(t.champs), x.champ)}</select><select data-t="sens" data-i="${i}" aria-label="${T`Sens`}">${optionsHtml({ asc: T`Croissant`, desc: T`Décroissant` }, x.sens)}</select><button class="rond-b mini-b" data-b="oter-tri" data-i="${i}" aria-label="${T`Retirer ce tri`}">${ic('fermer')}</button></div>`).join('')}${v.tris.length < t.champs.length ? `<button class="b petit" data-b="plus-tri">${ic('plus')}${T`Ajouter un tri`}</button>` : ''}`;
  },
  exporter() {
    const n = aExporter().length, tot = lignes().length; return `<h3>${n === 1 ? T`Exporter 1 ligne` : T`Exporter ${nombre(n)} lignes`}</h3><div class="gestes-d"><button data-b="xlsx">${ic('table')}${T`Fichier Excel (.xlsx)`}</button><button data-b="csv">${ic('texte')}${T`Fichier CSV`}</button></div><p class="aide">${coches.size ? T`Seules les lignes cochées sont exportées.` : n < tot ? T`Les filtres et la recherche s’appliquent.` : T`Toutes les lignes de la branche « ${branche()} ».`}</p>`;
  },
  'plus-table': () => `<div class="gestes-d">${`<button data-b="largeurs">${ic('versdroite')}${T`Remettre les largeurs d’origine`}</button>`}<button class="rouge" data-b="oter-table">${ic('corbeille')}${recue() ? T`Retirer de cette application` : T`Supprimer la table`}</button></div><p class="aide">${T`Le statut, l’auteur et la date sont remplis automatiquement.`}</p>`,
};
function ouvrirBulle(type, ancre, plus = {}) {
  fermerBulle(); if (!ancre) return; const el = document.createElement('div'); el.className = `bulle ${type}`; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', { champ: T`Réglages du champ`, valeurs: T`Choisir une valeur`, fichier: T`Document`, lignes: T`Lignes du dossier`, filtrer: T`Filtrer`, trier: T`Trier`, exporter: T`Exporter les lignes` }[type] || T`Autres actions`); bulle = { type, el, ...plus };
  const h = BULLES[type](); if (h === null) { bulle = null; return; } el.innerHTML = h; z().append(el); const a = ancre.getBoundingClientRect(), s = z().getBoundingClientRect(), L = el.offsetWidth, M = 8;
  bulle.retour = type === 'champ' ? `[data-champ="${plus.champ}"]` : ['valeurs', 'fichier', 'lignes'].includes(type) ? null : `[data-d="${type}"]`; el.style.left = `${Math.max(M, Math.min(a.left - s.left, s.width - L - M))}px`; const dessous = a.bottom - s.top + 4, H = el.offsetHeight; el.style.top = `${dessous + H > s.height - M ? Math.max(M, H < a.top - s.top - M ? a.top - s.top - H - 4 : s.height - H - M) : dessous}px`; el.style.maxHeight = `calc(100% - ${M * 2}px)`;
  const i = $('input, select, button', el); i?.focus({ preventScroll: true }); if (i?.matches('[data-valeur-q]')) i.setSelectionRange(i.value.length, i.value.length); choisi();
}
function redessinerBulle() {
  const el = bulle.el, a = document.activeElement, dans = el.contains(a) ? [...el.querySelectorAll('input, select, textarea, button')].indexOf(a) : -1, pos = dans >= 0 && a.selectionStart !== undefined ? [a.selectionStart, a.selectionEnd] : null; if (dans >= 0 && a.matches('input:not([type=checkbox]), textarea') && !bulle.force) return; bulle.force = false;
  const h = BULLES[bulle.type](); if (h === null) { fermerBulle(); return; } el.innerHTML = h; if (dans >= 0) { const tous = el.querySelectorAll('input, select, textarea, button'), n = tous[Math.min(dans, tous.length - 1)]; n?.focus({ preventScroll: true }); if (pos?.[0] !== null && pos) try { n.setSelectionRange(...pos); } catch { /* list */ } } choisi();
}
const choisi = () => $('[aria-selected="true"]', bulle?.el || document.createElement('i'))?.scrollIntoView({ block: 'nearest' });
function fermerBulle(rendre) { if (!bulle) return; const b = bulle; bulle = null; b.el.remove(); if (rendre && ouverte()) (b.retour ? $(b.retour, z()) : cellule())?.focus({ preventScroll: true }); }
function prendre(i) { const c = table().champs.find((x) => x.id === bulle.champ), l = lignes().find((x) => x.id === bulle.ligne), v = bulle.o[i]; if (v === undefined) return; fermerBulle(true); ecrire(l, c, v); }
function changerVue(fn, force) { fn(vueDe()); garderVue(); ordre = null; neuves = []; montrees = PAQUET; actif.l = 0; if (bulle && force) bulle.force = true; $('.haut-d', z()).innerHTML = tete(); corps(); if (bulle && force) redessinerBulle(); }
const nouveauFiltre = (c) => ({ champ: c.id, op: opsDe(c.type)[0], valeur: c.type === 'ouinon' ? 'oui' : '' });

/* ---------- interactions ---------- */
export function installerDonnees(contexte) {
  C = contexte; const dedans = (ev) => ouverte() && ev.target.closest?.('.tableur');
  document.addEventListener('pointerdown', (ev) => { avantClic = ouverte() && document.activeElement?.closest('.tableur [data-l]'); if (bulle && !bulle.el.contains(ev.target)) { bulle.ferme = ev.target.closest('[data-champ], [data-d]'); const m = bulle.retour; fermerBulle(); if (m && ev.target.closest(m)) tirage = { rien: true }; else if (tirage?.rien) tirage = null; } else if (tirage?.rien) tirage = null; }, true);
  racine.addEventListener('pointerdown', (ev) => { if (!dedans(ev)) return; const p = ev.target.closest('[data-largeur]'); if (!p) return; ev.preventDefault(); const c = table().champs.find((x) => x.id === p.dataset.largeur); tirage = { c, x: ev.clientX, l: largeurDe(c) }; });
  window.addEventListener('pointermove', (ev) => { if (!tirage?.c) return; vueDe().largeurs[tirage.c.id] = Math.min(Math.max(Math.round(tirage.l + ev.clientX - tirage.x), 80), 700); corps(); });
  window.addEventListener('pointerup', () => { if (tirage?.c) { garderVue(); tirage = null; } });
  racine.addEventListener('click', (ev) => {
    if (!dedans(ev)) return; const b = ev.target.closest('button, [data-l]'); if (!b) return; const d = b.dataset, deja = tirage?.rien; tirage = null;
    if (d.l !== undefined) { if (edite) return; const l = Number(d.l), c = Number(d.c), meme = avantClic === b; actif = { l, c }; viser(); if (meme || ici().c.type === 'ouinon' || (ev.detail > 1)) editer(); return; }
    if (d.champ && !b.closest('.bulle')) { if (!deja) ouvrirBulle('champ', b, { champ: d.champ }); return; }
    if (d.valeur !== undefined) { prendre(Number(d.valeur)); return; }
    if (bulle && ('lignePlus' in d || 'ligneMoins' in d)) { bulle.v = gesteLignes(b, 'click', bulle.v); bulle.force = true; redessinerBulle(); const x = bulle.el.querySelectorAll('.a-rang'); x[Math.min('lignePlus' in d ? x.length : Number(d.rang), x.length - 1)]?.querySelector('input')?.focus(); return; }
    if (d.b) gestesBulle(d.b, Number(d.i), d); if (!d.d) return;
    ({ partager: () => ouvrirPartage({ id: C.app().id, table: table(), etat: C.f().sources, gere: C.f().droit === 'gerer', suite: C.sources }), publier: () => C.publier(), permis: demanderPermis, actualiser: () => charger(), importer: importerLignes, exporter: () => { if (deja) return; if (D?.etat !== 'ok') { possible(); return; } ouvrirBulle('exporter', b); }, 'champ-plus': ajouterChamp, 'ligne-plus': ajouterLigne, supprimer: supprimerLignes, suite: () => { montrees += PAQUET; corps(); }, filtrer: () => { if (deja) return; if (!vueDe().filtres.length) { vueDe().filtres.push(nouveauFiltre(table().champs[0])); garderVue(); $('.haut-d', z()).innerHTML = tete(); } ouvrirBulle('filtrer', $('[data-d="filtrer"]', z())); }, trier: () => { if (!deja) ouvrirBulle('trier', b); }, 'plus-table': () => { if (!deja) ouvrirBulle('plus-table', b); } })[d.d]?.();
  });
  function gestesBulle(g, i, d) {
    const t = table(), id = bulle.champ, tri = (sens) => { fermerBulle(true); changerVue((v) => { v.tris = [{ champ: id, sens }]; }); };
    ({
      croissant: () => tri('asc'), decroissant: () => tri('desc'), filtre: () => { fermerBulle(); changerVue((v) => { v.filtres.push(nouveauFiltre(t.champs.find((c) => c.id === id))); }); ouvrirBulle('filtrer', $('[data-d="filtrer"]', z())); $('.regle-d:last-of-type [data-f="valeur"]', bulle.el)?.focus(); },
      gauche: () => { fermerBulle(); deplacerChamp(id, -1); }, droite: () => { fermerBulle(); deplacerChamp(id, 1); }, oter: () => oterChamp(id),
      'plus-filtre': () => changerVue((v) => { v.filtres.push(nouveauFiltre(t.champs[0])); }, true), 'oter-filtre': () => changerVue((v) => { v.filtres.splice(i, 1); }, true),
      'plus-tri': () => changerVue((v) => { v.tris.push({ champ: t.champs.find((c) => !v.tris.some((x) => x.champ === c.id)).id, sens: 'asc' }); }, true), 'oter-tri': () => changerVue((v) => { v.tris.splice(i, 1); }, true),
      formule: () => { const c = t.champs.find((x) => x.id === id), o = d.rang === '' ? c : c.colonnes[d.rang], q = `[data-formule="${d.rang}"]`, z1 = $(q, bulle.el), p = z1.selectionStart ?? o.formule.length, j = `{{${d.id}}}`; C.changer(() => { o.formule = o.formule.slice(0, p) + j + o.formule.slice(p); }); bulle.force = true; redessinerBulle(); const n = $(q, bulle.el); n.focus(); n.setSelectionRange(p + j.length, p + j.length); },
      'plus-col': () => { const c = t.champs.find((x) => x.id === id); C.changer(() => { c.colonnes.push({ id: C.libre('colonne', c.colonnes.map((x) => x.id)), nom: T`Colonne`, type: 'texte' }); }); bulle.force = true; redessinerBulle(); const n = [...bulle.el.querySelectorAll('[data-col-nom]')].at(-1); n.focus(); n.select(); },
      'oter-col': () => { const c = t.champs.find((x) => x.id === id); C.changer(() => { const [k] = c.colonnes.splice(d.rang, 1); if (c.total === k.id) c.total = ''; }); bulle.force = true; redessinerBulle(); $('[data-b="plus-col"]', bulle.el).focus(); },
      'garder-lignes': () => { const c = t.champs.find((x) => x.id === id), l = lignes().find((x) => x.id === bulle.ligne), v = verifierLignes(c, bulle.v); if (!v) { dire(T`Une valeur de ces lignes ne convient pas.`, true); return; } fermerBulle(true); ecrire(l, c, v); },
      'oter-fichier': () => { const c = t.champs.find((x) => x.id === id), l = lignes().find((x) => x.id === bulle.ligne); fermerBulle(true); ecrire(l, c, null); },
      xlsx: () => { sortir('xlsx'); fermerBulle(true); }, csv: () => { sortir('csv'); fermerBulle(true); },
      largeurs: () => { fermerBulle(true); changerVue((v) => { v.largeurs = {}; }); },
      'oter-table': () => { fermerBulle(); if (siennes()) { dire(T`Cette table est partagée avec le groupe. Arrêtez d’abord le partage.`, true); return; } const nom = t.nom; C.changer((a) => { a.tables = a.tables.filter((x) => x !== t); C.sel().quoi = 'ecran'; }); dire(T`La table « ${nom} » est retirée de l’application. Le bouton Annuler la remet.`); },
    })[g]();
  }
  racine.addEventListener('dblclick', (ev) => { if (dedans(ev) && ev.target.closest('[data-largeur]')) { delete vueDe().largeurs[ev.target.dataset.largeur]; garderVue(); corps(); } });
  racine.addEventListener('focusin', (ev) => { if (!dedans(ev) || edite) return; const c = ev.target.closest('[data-l]'); if (c) actif = { l: Number(c.dataset.l), c: Number(c.dataset.c) }; });
  racine.addEventListener('input', (ev) => {
    if (!dedans(ev)) return; const el = ev.target, d = el.dataset, t = table();
    if ('nomTable' in d) { C.changer(() => { t.nom = el.value; }, { cle: `table-${t.id}`, reglages: false }); el.style.width = `${Math.min(Math.max(el.value.length + 2, 9), 34)}ch`; }
    if ('cherche' in d) { cherche = el.value; ordre = null; neuves = []; actif.l = 0; montrees = PAQUET; dessiner(); }
    if (!bulle) return; const c = t.champs.find((x) => x.id === bulle.champ);
    if ('champNom' in d) C.changer(() => { c.nom = el.value; }, { cle: `champ-${t.id}-${c.id}`, reglages: false });
    if ('champOptions' in d) C.changer(() => { c.options = el.value.split('\n').map((x) => x.trim()).filter(Boolean); }, { cle: `options-${t.id}-${c.id}`, reglages: false });
    const col = (i) => (i === '' ? c : c.colonnes[i]);
    if ('formule' in d) { C.changer(() => { col(d.formule).formule = el.value; }, { cle: `formule-${t.id}-${c.id}-${d.formule}`, reglages: false }); bulle.force = true; redessinerBulle(); }
    if ('colNom' in d) C.changer(() => { col(d.colNom).nom = el.value; }, { cle: `col-${t.id}-${c.id}-${d.colNom}`, reglages: false });
    if (d.saisie) { bulle.v = gesteLignes(el, 'input', bulle.v); recompter(bulle.el, () => ({ champs: t.champs, c, saisies: { [c.id]: bulle.v } })); }
    if ('valeurQ' in d) { bulle.q = el.value; bulle.i = undefined; bulle.force = true; redessinerBulle(); }
    if (d.f === 'valeur' && el.tagName === 'INPUT') changerVue((v) => { v.filtres[d.i].valeur = el.value; });
  });
  racine.addEventListener('change', async (ev) => {
    if (!dedans(ev)) return; const el = ev.target, d = el.dataset, t = table();
    if ('toutes' in d) { const vus = visibles().slice(0, montrees); coches = el.checked ? new Set(vus.map((l) => l.id)) : new Set(); dessiner(); $('[data-toutes]', z())?.focus(); return; }
    if (d.coche) { const id = Number(d.coche); if (el.checked) coches.add(id); else coches.delete(id); dessiner(); $(`[data-coche="${id}"]`, z())?.focus({ preventScroll: true }); return; }
    if (!bulle) return; const c = t.champs.find((x) => x.id === bulle.champ);
    if ('champType' in d) { changerType(c, el.value); return; } if ('colTotal' in d) C.changer(() => { c.total = el.value; });
    if ('colType' in d) C.changer(() => { const k = c.colonnes[d.colType]; delete k.formule; k.type = el.value === 'calcul' ? 'nombre' : el.value; if (el.value === 'calcul') k.formule = c.colonnes.filter((x) => x !== k && x.type === 'nombre' && !x.formule).slice(0, 2).map((x) => `{{${x.id}}}`).join(' * ') || '0'; if (c.total === k.id && k.type !== 'nombre') c.total = ''; }); if ('champSource' in d) C.changer(() => { c.source = el.value; }); if ('champRequis' in d) C.changer(() => { c.requis = el.checked; });
    if ('fichier' in d && el.files[0]) { const l = lignes().find((x) => x.id === bulle.ligne); let v; try { v = await lireFichier(el.files[0]); } catch (e) { dire(e.message, true); return; } fermerBulle(true); ecrire(l, c, v); }
    if (d.f && !(d.f === 'valeur' && el.tagName === 'INPUT')) changerVue((v) => { const x = v.filtres[d.i]; if (d.f === 'champ') Object.assign(x, nouveauFiltre(t.champs.find((k) => k.id === el.value))); else x[d.f] = el.value; }, true);
    if (d.t) changerVue((v) => { v.tris[d.i][d.t] = el.value; }, true);
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && bulle && !bulle.el.contains(ev.target)) { ev.preventDefault(); fermerBulle(true); } });
  racine.addEventListener('keydown', (ev) => {
    if (!dedans(ev)) return; const k = ev.key, el = ev.target, stop = () => { ev.preventDefault(); ev.stopPropagation(); };
    if (bulle?.el.contains(el)) {
      if (k === 'Escape') { stop(); fermerBulle(true); } else if (el.matches('[data-valeur-q]') && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab'].includes(k)) { if (k === 'Tab') { fermerBulle(true); return; } stop(); if (k === 'Enter') { prendre(bulle.i); return; } bulle.i = Math.min(Math.max(bulle.i + (k === 'ArrowDown' ? 1 : -1), 0), bulle.o.length - 1); bulle.force = true; redessinerBulle(); } else if (k === 'Enter' && el.matches('[data-champ-nom]')) { stop(); fermerBulle(true); } return;
    }
    if (edite) {
      if (k === 'Escape') { stop(); finir(false); viser(); } else if (k === 'Tab') { stop(); finir(true); bouger(0, ev.shiftKey ? -1 : 1); } else if (k === 'Enter' && !(ev.shiftKey && edite.c.type === 'long')) { stop(); finir(true); bouger(1, 0); } return;
    }
    if (!el.closest('[data-l]')) return; const mod = ev.metaKey || ev.ctrlKey;
    if (mod && k.toLowerCase() === 'z' && !ev.shiftKey && pile.length) { stop(); annulerCellule(); return; } if (mod || ev.altKey) return;
    const pas = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], PageDown: [12, 0], PageUp: [-12, 0], Home: [0, -99], End: [0, 99] }[k];
    if (pas) { stop(); bouger(...pas); } else if (k === 'Enter' || k === 'F2' || (k === ' ' && ici().c?.type === 'ouinon')) { stop(); editer(); } else if (k === 'Delete' || k === 'Backspace') { stop(); const { l, c } = ici(); if (l && c && possible(c)) ecrire(l, c, c.type === 'ouinon' ? false : null); } else if (k.length === 1 && k !== ' ' && ici().c?.type !== 'ouinon') { stop(); editer(k); }
  });
  const surCellule = () => ouverte() && !edite && !bulle && document.activeElement?.closest('.tableur [data-l]');
  document.addEventListener('copy', (ev) => { if (!surCellule() || String(getSelection())) return; const { l, c } = ici(); ev.preventDefault(); ev.clipboardData.setData('text/plain', vide(l[c.id]) ? '' : c.type === 'nombre' && LANGUE !== 'en' ? String(l[c.id]).replace('.', ',') : c.type === 'nombre' || c.type === 'date' ? String(l[c.id]) : texteDe(c, l[c.id])); });
  document.addEventListener('paste', (ev) => { if (!surCellule()) return; ev.preventDefault(); const { l, c } = ici(); if (!possible(c)) return; const s = ev.clipboardData.getData('text/plain').trim(), v = lireColle(c, s); if (v === undefined) dire(T`« ${s.slice(0, 40)} » ne convient pas à « ${c.nom} ».`, true); else ecrire(l, c, v); });
}
