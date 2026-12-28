// Layout of the screens, shared by all visual templates: banner, access cards, tiles, filterable lists, record, empty states. The character of each template is in modeles.css.
import { esc, valeur, jourCourt, moment, nombreCourt, paysCourant, lignesDe, qui, mesTaches, statut, avis, proposition, champsPoses, libre, limite, imageSignee } from './rendu.js';
import { champsDe } from './regles.js';
import { dessinerRangees } from './rangees.js';
import { traduire } from './langue.js';
import { graphique, trace } from './graphique.js';
import { calendrier, tableLignes } from './vues.js';
import { graine, photo, tableau } from './scenes.js';

// duo: the record opens beside the list. cartes: how a list is shown as cards. scene: large picture of the first screen and the sign-in page. acces: the first screen leads to the others through large cards.
export const RICHES = {
  opsyla: { scene: 'jauge', cartes: 'rangs', acces: true },
  cockpit: { scene: 'ruban', cartes: 'rangs' }, concierge: { scene: 'horizon', cartes: 'rangs', acces: true }, flux: { scene: 'arches', cartes: 'colonnes' }, cabinet: { scene: 'relief', cartes: 'rangs', duo: true },
  galerie: { scene: 'arches', cartes: 'couvertures' }, signal: { scene: 'ruban', cartes: 'rangs' }, classique: { scene: 'facade', cartes: 'rangs', acces: true }, pilotage: { scene: 'relief', cartes: 'rangs' },
  editorial: { scene: 'horizon', cartes: 'rangs', acces: true }, nuit: { scene: 'ruban', cartes: 'rangs' }, guichet: { scene: 'arches', cartes: 'rangs', acces: true }, registre: { scene: 'facade', cartes: 'rangs' },
};
export const modeleDe = (app) => (Object.hasOwn(RICHES, app.modele) ? app.modele : 'classique');

/* ---------- icons and drawings ---------- */
const TRACES = {
  accueil: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z', liste: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', plus: 'M12 5v14M5 12h14', decision: 'M4 12.5l5 5L20 6.5', graphe: 'M5 20V11M12 20V4M19 20v-6', page: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  fleche: 'M5 12h14M13 6l6 6-6 6', reglages: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', retour: 'M14 6l-6 6 6 6', loupe: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.2 16.2L21 21', fermer: 'M6 6l12 12M18 6L6 18',
};
export const icone = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${TRACES[n]}"/></svg>`;
export function iconeEcran(x, i) {
  const a = (t) => x.blocs.some((b) => b.type === t);
  return icone(a('taches') ? 'decision' : /admin|r[ée]glage|param[èe]tr|setting/i.test(x.nom) ? 'reglages' : i === 0 ? 'accueil' : a('formulaire') && !a('liste') ? 'plus' : a('graphique') || a('chiffre') ? 'graphe' : a('liste') ? 'liste' : 'page');
}
export const initiales = (s) => { const m = String(s).split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 2 || /^\p{Lu}/u.test(x)); return ((m[0]?.[0] || '?') + (m.length > 1 ? m[1][0] : m[0]?.[1] || '')).toUpperCase(); };
export const avatar = (nom) => `<i class="a-avatar h${Math.floor(graine(nom)() * 6)}" aria-hidden="true">${esc(initiales(nom))}</i>`;

// Cover of a card: one drawing per name, always the same for the same text. The colors come from the template (classes m1 to m4).
function motif(nom, w = 6, h = 4) {
  const r = graine(nom), n = (a, b) => a + r() * (b - a), k = () => `m${1 + Math.floor(r() * 4)}`, W = w * 20, H = h * 20; let s = '';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x * 20, Y = y * 20, q = Math.floor(r() * 7); s += `<path class="${k()}" d="M${X} ${Y}h20v20h-20z"/>`;
    s += `<path class="${k()}" d="${[`M${X} ${Y}h20a20 20 0 0 1-20 20z`, `M${X + 20} ${Y}v20a20 20 0 0 1-20-20z`, `M${X + 20} ${Y + 20}h-20a20 20 0 0 1 20-20z`, `M${X} ${Y + 20}v-20a20 20 0 0 1 20 20z`, `M${X + 10} ${Y}a10 10 0 0 1 0 20a10 10 0 0 1 0-20z`, `M${X} ${Y + 10}a10 10 0 0 1 20 0z`, `M${X} ${Y}l20 20h-20z`][q]}"/>`;
  }
  return `<svg class="motif" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;
}
const vide = (texte, fait) => `<div class="a-rien"><svg viewBox="0 0 120 84" aria-hidden="true"><rect class="v1" x="26" y="8" width="68" height="46" rx="7"/><rect class="v2" x="18" y="18" width="84" height="50" rx="7"/><rect class="v3" x="8" y="30" width="104" height="52" rx="8"/>${fait ? '<path class="v4" d="M47 56l9 9 18-19"/>' : '<path class="v4" d="M24 48h34M24 60h52"/>'}</svg><p>${texte}</p></div>`;
const rel = (v) => { const d = new Date(v), s = (d - Date.now()) / 1000; if (Number.isNaN(+d)) return ''; const f = new Intl.RelativeTimeFormat(paysCourant(), { numeric: 'auto' }), a = Math.abs(s); return a < 3600 ? f.format(Math.round(s / 60), 'minute') : a < 86400 ? f.format(Math.round(s / 3600), 'hour') : a < 86400 * 14 ? f.format(Math.round(s / 86400), 'day') : jourCourt(v); };
const chercheable = (cs, l) => esc([...cs.map((c) => valeur(c, l[c.id])), l.statut].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(\d)\s+(?=\d)/g, '$1').toLowerCase());
export const aplatir = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(\d)\s+(?=\d)/g, '$1').toLowerCase().trim();

/* ---------- blocks ---------- */
function chiffre(b, t, app, e) {
  const T = traduire(app.langue), ls = lignesDe(b, t, e), vs = ls.map((l) => Number(l[b.champ]) || 0), somme = vs.reduce((x, y) => x + y, 0), n = b.calcul === 'somme' ? somme : b.calcul === 'moyenne' ? (vs.length ? somme / vs.length : 0) : ls.length;
  let suite = '';
  if (b.calcul !== 'moyenne') {
    const poids = (g) => (b.calcul === 'somme' ? g.reduce((x, l) => x + (Number(l[b.champ]) || 0), 0) : g.length), ages = ls.map((l) => (Date.now() - new Date(l.createdAt)) / 864e5).filter((x) => x >= 0), long = Math.max(...ages, 1), recents = poids(ls.filter((l) => Date.now() - new Date(l.createdAt) < 7 * 864e5));
    // The total as it was, in twenty points up to today.
    if (ages.length > 2) { const cumul = Array.from({ length: 20 }, (_, i) => poids(ls.filter((l) => (Date.now() - new Date(l.createdAt)) / 864e5 >= long * (1 - i / 19) - 1e-6))); const { ligne, aire } = trace(cumul, 120, 36); suite = `<svg class="a-tendance" viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true"><path class="g-aire" d="${aire}"/><path class="g-ligne" d="${ligne}"/></svg>`; }
    if (recents > 0) suite += `<em>${esc(T`+${nombreCourt(recents)} en 7 jours`)}</em>`;
  }
  return `<div class="a-chiffre"><span>${esc(b.texte)}</span><strong style="--n:${(String(nombreCourt(n)).length * .57 + (b.unite ? .3 + b.unite.length * .42 : 0)).toFixed(2)}">${nombreCourt(n)}${b.unite ? `<small>${esc(b.unite)}</small>` : ''}</strong>${suite}</div>`;
}
// "Montant (€)": the unit moves next to the number.
const UNITE = /\s*\(([^)]{1,4})\)\s*$/, unite = (c) => UNITE.exec(c.nom)?.[1] || '';
const mesure = (c, v) => (c.type === 'nombre' && unite(c) ? `<dt>${esc(c.nom.replace(UNITE, ''))}</dt><dd>${esc(v)} ${esc(unite(c))}</dd>` : `<dt>${esc(c.nom)}</dt><dd>${esc(v)}</dd>`);
const infos = (cs, l) => cs.map((c) => [c, valeur(c, l[c.id])]).filter(([c, v]) => v && c.type !== 'long' && !c.signature);
const LOT = 50; // rows drawn at once: a long list opens as fast as a short one
function liste(b, t, app, e, genre) {
  const T = traduire(app.langue), cs = champsDe(b, t), tous = lignesDe(b, t, e), titre = esc(b.texte || t.nom), v = e.vues?.[b.id] || {};
  if (!tous.length) return `<div class="a-barre"><h2>${titre}</h2></div>${vide(T`Rien pour le moment. Les nouveaux dossiers apparaîtront ici.`)}`;
  const comptes = new Map(); for (const l of tous) comptes.set(l.statut, (comptes.get(l.statut) || 0) + 1);
  const agenda = b.vue === 'calendrier', colonnes = b.vue === 'colonnes' || (b.vue === 'cartes' && genre === 'colonnes'), choisi = !colonnes && comptes.has(v.statut) ? v.statut : '', ls = choisi ? tous.filter((l) => l.statut === choisi) : [...tous], q = aplatir(v.cherche), tri = cs.find((c) => c.id === v.tri) || (v.tri === 'statut' && { id: 'statut', type: 'texte' });
  if (tri) ls.sort((x, y) => { const [m, n] = [x[tri.id], y[tri.id]]; if ((m ?? '') === '' || (n ?? '') === '') return ((m ?? '') === '') - ((n ?? '') === ''); return (v.sens === 'bas' ? -1 : 1) * (typeof m === 'number' && typeof n === 'number' ? m - n : String(m).localeCompare(String(n), paysCourant(), { numeric: true })); });
  const puce = (s, n) => `<button data-filtre="${esc(b.id)}" data-valeur="${esc(s)}" aria-pressed="${s === choisi}">${s ? esc(s) : T`Tous`} <b>${n}</b></button>`;
  if (agenda) return calendrier(b, t, tous, app, e, { ton, titre: `<div class="a-barre"><h2>${titre}</h2><span class="a-compteur">${tous.length}</span></div>` });
  const barre = `<div class="a-barre"><h2>${titre}</h2>${comptes.size > 1 && !colonnes ? '' : `<span class="a-compteur">${tous.length}</span>`}${tous.length > 5 ? `<label class="a-cherche">${icone('loupe')}<input type="search" data-recherche="${esc(b.id)}"${tous.length > LOT ? ' data-longue' : ''} id="q-${esc(b.id)}" value="${esc(v.cherche)}" placeholder="${T`Rechercher`}" aria-label="${T`Rechercher`}"></label>` : ''}${comptes.size > 1 && !colonnes ? `<div class="a-puces" role="group" aria-label="${T`Statut`}">${puce('', tous.length)}${[...comptes].sort((x, y) => y[1] - x[1]).slice(0, 8).map(([s, n]) => puce(s, n)).join('')}</div>` : ''}</div>`;
  // Beyond one batch, the search looks at every row and only the first results are drawn.
  const longue = tous.length > LOT, trouves = longue && q ? ls.filter((l) => chercheable(cs, l).includes(q)) : ls, plafond = longue ? Math.max(LOT, v.montres || 0) : tous.length;
  const suite = (vus, total) => (vus < total ? `<div class="a-suite"><span>${T`${vus} sur ${total}`}</span><button class="a-bouton second" data-suite="${esc(b.id)}" data-montres="${plafond + LOT}">${T`Afficher la suite`}</button></div>` : '');
  const attrs = (l) => { const x = chercheable(cs, l); return `data-ligne="${x}"${q && !x.includes(q) ? ' hidden' : ''}${e.dossier?.id === l.id && e.dossier.table === t.id ? ' data-ouvert' : ''}`; };
  const ouvrir = (l) => `data-dossier="${l.id}" data-table="${esc(t.id)}"`, nomDe = (l) => esc(cs[0] && valeur(cs[0], l[cs[0].id])) || T`Sans titre`;
  const personne = (l) => { const p = l.auteur ? qui(e, l.auteur) : ''; return `<span class="a-qui">${p ? `${avatar(p)}<span>${esc(p)}</span>` : ''}<time>${esc(rel(l.createdAt))}</time></span>`; };
  const rien = `<p class="a-vide a-aucun"${q && !(longue ? trouves.length : ls.some((l) => chercheable(cs, l).includes(q))) ? '' : ' hidden'}>${T`Aucun dossier ne correspond à cette recherche.`}</p>`;
  if (b.vue === 'tableau') {
    const tete = (id, nom, n) => `<th${n ? ' class="n"' : ''} aria-sort="${v.tri === id ? (v.sens === 'bas' ? 'descending' : 'ascending') : 'none'}"><button data-tri="${esc(b.id)}" data-colonne="${esc(id)}">${esc(nom)}</button></th>`;
    return `${barre}<div class="a-defile"><table><thead><tr>${cs.map((c) => tete(c.id, c.nom, c.type === 'nombre')).join('')}${tete('statut', T`Statut`)}</tr></thead><tbody>${trouves.slice(0, plafond).map((l) => `<tr ${attrs(l)}>${cs.map((c, i) => `<td${c.type === 'nombre' ? ' class="n"' : ''}>${i ? c.type === 'ouinon' ? `<span class="a-oui${l[c.id] ? '' : ' non'}">${esc(valeur(c, l[c.id]))}</span>` : `<span class="a-cellule">${esc(valeur(c, l[c.id]))}</span>` : `<button class="a-titre" ${ouvrir(l)}>${nomDe(l)}</button>`}</td>`).join('')}<td>${statut(l.statut)}</td></tr>`).join('')}</tbody></table></div>${suite(Math.min(plafond, trouves.length), trouves.length)}${rien}`;
  }
  // Cover of a card: the record's own photo, else the picture chosen for all cards, else the template's drawing.
  const couverture = (l) => {
    const doc = b.photo && e.fichiers && /^([0-9a-f]{36}\.(?:png|jpg|webp))\//.exec(String(l[b.photo] || '')); if (doc) return `<img src="${esc(e.fichiers + doc[1])}" alt="" loading="lazy">`;
    return app.images?.cartes ? photo(app, app.images.cartes) : motif(`${t.id}${valeur(cs[0] || { type: 'texte' }, l[cs[0]?.id])}${l.id}`, 6, 3);
  };
  const carte = (l) => {
    const x = infos(cs.slice(1), l), fort = x.find(([c]) => c.type === 'nombre' && !/ann[ée]e|exercice/i.test(c.nom)), reste = x.filter((y) => y !== fort).slice(0, 4);
    return `<li ${attrs(l)}>${genre === 'couvertures' && !colonnes ? `<span class="a-couverture">${couverture(l)}</span>` : ''}<button ${ouvrir(l)}><strong>${nomDe(l)}</strong></button>${fort ? `<span class="a-fort"><b>${esc(fort[1])}${unite(fort[0]) ? ` ${esc(unite(fort[0]))}` : ''}</b><small>${esc(fort[0].nom.replace(UNITE, ''))}</small></span>` : ''}${reste.length ? `<dl>${reste.map(([c, y]) => `<div><dt>${esc(c.nom)}</dt><dd>${esc(y)}</dd></div>`).join('')}</dl>` : ''}<span class="a-etat">${statut(l.statut)}</span>${personne(l)}</li>`;
  };
  if (colonnes) { const parStatut = (s) => trouves.filter((l) => l.statut === s), vus = [...comptes.keys()].reduce((x, s) => x + Math.min(plafond, parStatut(s).length), 0); return `${barre}<div class="a-colonnes">${[...comptes].sort((x, y) => rang(x[0]) - rang(y[0])).map(([s, n]) => `<section><h3>${statut(s)}<b>${n}</b></h3><ul class="a-cartes">${parStatut(s).slice(0, plafond).map(carte).join('')}</ul></section>`).join('')}</div>${suite(vus, trouves.length)}${rien}`; }
  return `${barre}<ul class="a-cartes ${genre}">${trouves.slice(0, plafond).map(carte).join('')}</ul>${suite(Math.min(plafond, trouves.length), trouves.length)}${rien}`;
}
// Meaning of a status, from its words: to do, good, bad, new.
export const ton = (s) => (/attente|en cours|à (valider|traiter|v[ée]rifier|compl[ée]ter)|pending|review|waiting|progress|to do/i.test(s) ? 'att' : /refus|rejet|annul|reject|declin|cancel|échou|échec|fail/i.test(s) ? 'non' : /accept|approuv|approv|valid|trait|termin|clos|r[ée]solu|r[ée]gl[ée]|done|closed|resolved|complete|enregistr|saved|pay[ée]|paid/i.test(s) ? 'ok' : /^(nouve|new)/i.test(s) ? 'neuf' : '');
export const rang = (s) => ({ neuf: 0, '': 1, att: 2, ok: 3, non: 4 })[ton(s)];

function taches(b, app, e) {
  const T = traduire(app.langue), ts = mesTaches(e), titre = b.texte ? `<div class="a-barre"><h2>${esc(b.texte)}</h2>${ts.length ? `<span class="a-compteur">${ts.length}</span>` : ''}</div>` : ''; if (!ts.length) return `${titre}${vide(esc(T`Aucune décision n’attend le profil « ${e.role} ».`), true)}`;
  return `${titre}<ul class="a-decisions">${ts.map((k) => {
    const t = app.tables.find((x) => x.id === k.source), l = (e.donnees.tables[k.source] || []).find((x) => x.id === k.dossier_id), p = l?.auteur ? qui(e, l.auteur) : '';
    return `<li class="a-tache"><div class="a-qui">${p ? `${avatar(p)}<span>${esc(p)}</span>` : ''}${l ? `<time>${esc(rel(l.createdAt))}</time>` : ''}</div><button class="a-titre" data-dossier="${k.dossier_id}" data-table="${esc(k.source)}">${esc(k.titre)}</button>${limite(app, k)}
      ${l && t ? `<dl>${infos(t.champs, l).filter(([, v]) => v !== k.titre).slice(0, 6).map(([c, v]) => `<div>${mesure(c, v)}</div>`).join('')}</dl>` : ''}${avis(app, proposition(e, k.dossier_id, k.source))}
      <div class="a-trancher"><div class="a-champ"><label for="com-${k.id}">${T`Commentaire`} <span>(${T`facultatif`})</span></label><input id="com-${k.id}" data-commentaire="${k.id}" value="${esc(e.commentaires?.[k.id])}"></div><div class="a-choix"><button class="a-bouton" data-decision="approuvee" data-tache="${k.id}">${T`Accepter`}</button><button class="a-bouton second" data-decision="refusee" data-tache="${k.id}">${T`Refuser`}</button></div></div></li>`;
  }).join('')}</ul>`;
}
function bloc(b, app, e, regles, genre) {
  const T = traduire(app.langue), t = app.tables.find((x) => x.id === b.table), titre = b.texte ? `<div class="a-barre"><h2>${esc(b.texte)}</h2></div>` : '';
  if ('table' in b && !t) return `${titre}<p class="a-vide">${T`Choisissez une table pour ce bloc.`}</p>`;
  switch (b.type) {
    case 'titre': return `<h1>${insecable(b.texte)}</h1>`;
    case 'texte': return `<p class="a-texte">${esc(b.texte)}</p>`;
    case 'bouton': return `<button class="a-bouton" data-bouton="${esc(b.id)}" data-vers="${esc(b.vers)}">${app.ecrans.find((x) => x.id === b.vers)?.blocs.some((x) => x.type === 'formulaire') ? icone('plus') : ''}${esc(b.texte)}</button>`;
    case 'chiffre': return chiffre(b, t, app, e);
    case 'graphique': return `${titre}${graphique(b, t, lignesDe(b, t, e), app)}`;
    case 'vide': return libre(T);
    case 'formulaire': { return `${titre}<form data-formulaire="${esc(b.id)}"${b.dispo?.length ? ' class="a-dispose"' : ''} novalidate>${champsPoses(b, t, app, e, regles)}<p class="a-erreur" role="alert"></p><div class="a-envoi"><button class="a-bouton">${esc(b.action)}</button></div></form>`; }
    case 'liste': return liste(b, t, app, e, genre);
    case 'taches': return taches(b, app, e);
    default: return '';
  }
}

export function dossier(app, e) {
  const T = traduire(app.langue), t = app.tables.find((x) => x.id === e.dossier.table), l = (e.donnees.tables[t?.id] || []).find((x) => x.id === e.dossier.id), retour = `<button class="a-retour" data-fermer>${icone('retour')}<span>${T`Retour`}</span></button>`;
  if (!l) return `${retour}${vide(T`Ce dossier n’existe plus.`)}`;
  const suivi = e.donnees.journal.filter((j) => j.dossier_id === l.id && j.source === t.id).sort((a, b) => a.id - b.id), auteur = qui(e, l.auteur || '');
  const fait = (c, v) => `<div${c.type === 'long' || c.type === 'lignes' || v.length > 60 ? ' class="long"' : c.type === 'nombre' ? ' class="nb"' : ''}>${c.type === 'lignes' ? `<dt>${esc(c.nom)}</dt><dd>${tableLignes(c, l[c.id], T)}</dd>` : c.signature && e.fichiers ? `<dt>${esc(c.nom)}</dt><dd>${imageSignee(c, l, e)}</dd>` : c.type === 'fichier' && e.fichiers ? `<dt>${esc(c.nom)}</dt><dd><a class="a-lien" href="${esc(e.fichiers + String(l[c.id]).split('/')[0])}" target="_blank" rel="noopener">${icone('page')}<span>${esc(v)}</span></a></dd>` : mesure(c, v)}</div>`;
  return `${retour}<div class="a-fiche"><div class="a-entete">${statut(l.statut)}<h1>${esc(valeur(t.champs[0], l[t.champs[0].id])) || T`Dossier`}</h1></div>
    <div class="a-faits"><dl>${t.champs.slice(1).map((c) => [c, valeur(c, l[c.id])]).filter(([, v]) => v).map(([c, v]) => fait(c, v)).join('')}</dl>${avis(app, proposition(e, l.id, t.id))}</div>
    <div class="a-cours"><h2>${T`Suivi`}</h2><ol class="a-suivi"><li>${avatar(auteur)}<strong>${esc(T`Envoyé par ${auteur}`)}</strong><span>${moment(l.createdAt)}</span></li>${suivi.map((j) => `<li>${avatar(qui(e, j.acteur))}<strong>${esc(j.action)}</strong><span>${esc(qui(e, j.acteur))}, ${moment(j.createdAt)}</span>${j.detail ? `<q>${esc(j.detail)}</q>` : ''}</li>`).join('')}</ol></div></div>`;
}

/* ---------- composition of a screen ---------- */
// Width of each block on a twelve-column grid: figures share a row, a form or a chart sits beside the list that follows it.
// "avez-vous" does not break at the hyphen in a large heading.
const insecable = (s) => esc(s).replace(/(?<![^\s])[\p{L}’]{1,9}-[\p{L}’]{1,9}(?![^\s])/gu, '<span class="a-uni">$&</span>');
function largeurs(bs) {
  const w = {}, large = (b) => b.type === 'liste' && (['colonnes', 'calendrier'].includes(b.vue) || (b.vue === 'tableau' && (!b.champs.length || b.champs.length > 4)));
  for (let i = 0; i < bs.length; i++) {
    const b = bs[i], s = bs[i + 1];
    if (b.type === 'chiffre') { let n = i; while (bs[n]?.type === 'chiffre') n++; const c = n - i, par = c <= 4 ? c : c % 3 ? 4 : 3; for (let k = i; k < n; k++) w[bs[k].id] = 12 / par; i = n - 1; continue; }
    const deux = { 'graphique-graphique': [7, 5], 'graphique-liste': [5, 7], 'liste-graphique': [7, 5], 'formulaire-liste': [5, 7], 'taches-graphique': [7, 5] }[`${b.type}-${s?.type}`];
    if (deux && !large(b) && !large(s)) { w[b.id] = deux[0]; w[s.id] = deux[1]; i++; }
  }
  return w;
}
export const enDuo = (app, e, ecran) => !!(RICHES[modeleDe(app)].duo && e.dossier && ecran?.blocs.some((b) => b.type === 'liste' && b.table === e.dossier.table) && !ecran.blocs.some((b) => b.type === 'formulaire'));
// The other screens, as large cards. Those already opened by a button of the banner are not repeated.
function acces(app, e, ecran, visibles, actions) {
  const xs = visibles.filter((x) => x !== ecran && !actions.some((b) => b.vers === x.id)).slice(0, 6), n = mesTaches(e).length; if (!xs.length) return '';
  return `<div class="a-acces n${xs.length}">${xs.map((x) => { const dit = x.blocs.find((b) => b.type === 'texte')?.texte; return `<button data-vers="${esc(x.id)}">${iconeEcran(x, app.ecrans.indexOf(x))}<span><strong>${esc(x.nom)}</strong>${dit ? `<small>${esc(dit)}</small>` : ''}</span>${n && x.blocs.some((b) => b.type === 'taches') ? `<b class="a-pastille">${n}</b>` : icone('fleche')}</button>`; }).join('')}</div>`;
}
export function composer(app, e, ecran, regles, edition, visibles) {
  const R = RICHES[modeleDe(app)], T = traduire(app.langue), duo = enDuo(app, e, ecran); if (e.dossier && !duo) return `<section class="a-bloc t-dossier">${dossier(app, e)}</section>`;
  if (!ecran.blocs.length) return vide(T`Cet écran est vide.`);
  const premier = ecran === visibles[0], genre = R.cartes, bs = ecran.blocs, tete = [], actions = []; let reste = bs;
  if (bs[0].type === 'titre' && !bs[0].rang) { let i = 1; while (bs[i]?.type === 'texte' && !bs[i].rang) i++; tete.push(...bs.slice(0, i)); actions.push(...bs.slice(i).filter((b) => b.type === 'bouton' && !b.rang).slice(0, 3)); reste = bs.slice(i).filter((b) => !actions.includes(b)); }
  // A row laid out by hand splits the automatic widths in two.
  const w = {}; let suite = []; for (const b of [...reste, { rang: 'fin' }]) { if (b.rang) { Object.assign(w, largeurs(suite)); suite = []; } else if (!regles.caches.has(b.id)) suite.push(b); }
  const section = (b, place = '') => `<section class="a-bloc t-${b.type}${b.vue ? ` v-${b.vue}` : ''} l${w[b.id] || 12}"${place}${edition ? ` data-bloc="${esc(b.id)}"${edition.bloc === b.id ? ' data-choisi' : ''}` : ''} data-el="${esc(b.id)}"${regles.caches.has(b.id) ? ' hidden' : ''}>${bloc(b, app, e, regles, genre)}</section>`;
  const corps = `${tete.length ? `<div class="a-tete${premier ? ' grand' : ''}">${premier ? tableau(app, 'accueil', R.scene) : ''}<div class="a-dire">${tete.map((b) => section(b)).join('')}</div>${actions.length ? `<div class="a-actions">${actions.map((b) => section(b)).join('')}</div>` : ''}</div>` : ''}${premier && R.acces ? acces(app, e, ecran, visibles, actions) : ''}<div class="a-grille">${dessinerRangees(reste, section)}</div>`;
  return duo ? `<div class="a-duo"><div class="a-gauche">${corps}</div><aside class="a-volet t-dossier">${dossier(app, e)}</aside></div>` : corps;
}
// Search: rows are hidden without redrawing, so that people keep focus on what they are typing.
export function filtrer(section, texte) {
  const q = aplatir(texte); let n = 0; for (const l of section.querySelectorAll('[data-ligne]')) { l.hidden = !!q && !l.dataset.ligne.includes(q); if (!l.hidden) n++; }
  const r = section.querySelector('.a-aucun'); if (r) r.hidden = !q || n > 0;
}
