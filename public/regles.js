// Règles d'un écran : quand, si, alors, sinon. Le même code sert à l'aperçu, à l'application publiée et au contrôle du serveur.
// Un élément est désigné par « bloc » ou « bloc.champ ».
import { resultat } from './calculs.js';
export const ETATS = ['afficher', 'masquer', 'obligatoire', 'facultatif', 'verrouiller'];
export const COMPARAISONS = ['egal', 'different', 'superieur', 'au_moins', 'inferieur', 'au_plus', 'contient', 'vide', 'rempli'];
const UTILES = [...ETATS, 'remplir', 'message', 'naviguer'];
// Ce que chaque déclencheur permet.
export const PERMIS = {
  change: UTILES, ouverture: UTILES, clic: [...UTILES, 'confirmer', 'arreter'],
  envoi: ['message', 'confirmer', 'arreter', 'remplir'], enregistre: ['message', 'naviguer'],
};
export function champsDe(b, t) {
  const l = b.champs?.length ? b.champs.map((id) => t.champs.find((c) => c.id === id)).filter(Boolean) : t.champs; if (!b.dispo?.length) return l;
  // Un formulaire disposé à la main a son propre ordre ; un champ ajouté depuis se met à la fin.
  const o = new Map(b.dispo.map((d, i) => [d.id, i])); return [...l].sort((x, y) => (o.get(x.id) ?? 99) - (o.get(y.id) ?? 99));
}
// Tous les champs de saisie d'un écran : { 'bloc.champ': { bloc, champ } }.
export function saisiesDe(app, ecran) {
  const r = {};
  for (const b of ecran?.blocs || []) { const t = b.type === 'formulaire' && app.tables.find((x) => x.id === b.table); if (t) for (const c of champsDe(b, t)) r[`${b.id}.${c.id}`] = { bloc: b, champ: c }; }
  return r;
}
const actives = (ecran) => (ecran?.regles || []).filter((r) => r.active);
export const nombre = (v) => { const s = String(v ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'); return s === '' ? NaN : Number(s); };
export const estOui = (v) => v === true || ['oui', 'yes', 'true', '1'].includes(String(v ?? '').trim().toLowerCase());
const vide = (v) => v === undefined || v === null || v === false || (Array.isArray(v) && !v.length) || (typeof v !== 'object' && String(v).trim() === '');

export function comparer(type, v, operateur, attendu) {
  if (operateur === 'vide') return vide(v); if (operateur === 'rempli') return !vide(v);
  if (type === 'ouinon') return (estOui(v) === estOui(attendu)) === (operateur === 'egal');
  const n = type === 'nombre', a = n ? nombre(v) : String(v ?? '').trim().toLowerCase(), b = n ? nombre(attendu) : String(attendu ?? '').trim().toLowerCase();
  // Une saisie vide n'est ni plus grande ni plus petite que quoi que ce soit.
  const manque = n ? Number.isNaN(a) || Number.isNaN(b) : a === '' || b === '';
  if (operateur === 'egal') return a === b; if (operateur === 'different') return n ? !(a === b) : a !== b;
  if (manque) return false;
  return { superieur: a > b, au_moins: a >= b, inferieur: a < b, au_plus: a <= b, contient: String(a).includes(String(b)) }[operateur] || false;
}

const contexte = (app, ecran, e, caches = new Set()) => {
  const champs = saisiesDe(app, ecran);
  return { champs, role: e.role, lire: (ref) => { const s = champs[ref]; if (!s || caches.has(ref) || caches.has(s.bloc.id)) return s?.champ.type === 'ouinon' ? false : ''; if (s.champ.formule) return resultat(app.tables.find((t) => t.id === s.bloc.table).champs, s.champ, e.saisies?.[s.bloc.id]) ?? ''; return e.saisies?.[s.bloc.id]?.[s.champ.id]; } };
};
export function verifie(c, x) {
  if (!c.autre && !['vide', 'rempli'].includes(c.operateur) && !String(c.valeur).trim()) return false; // condition pas encore remplie
  if (c.sujet === 'profil') return comparer('texte', x.role, c.operateur, c.valeur);
  const s = x.champs[c.sujet]; if (!s) return false;
  return comparer(s.champ.type, x.lire(c.sujet), c.operateur, c.autre ? x.lire(c.autre) : c.valeur);
}
const vraie = (r, x) => !r.si.length || (r.logique === 'une' ? r.si.some((c) => verifie(c, x)) : r.si.every((c) => verifie(c, x)));

/* État de l'écran à cet instant : éléments masqués, champs obligatoires, champs grisés, règles vraies.
   « gestes » garde l'effet des boutons déjà utilisés. « seul » est donné par le serveur, qui ne connaît qu'un formulaire :
   ce qui dépend d'un clic ou d'un autre formulaire n'y est jamais reproché à la personne. */
export function etatRegles(app, ecran, e, seul) {
  const regles = actives(ecran), gestes = e.gestes || {}, champs = saisiesDe(app, ecran); let caches = new Set(), r;
  const inconnue = (q) => !!seul && (q.quand.type === 'clic' || q.si.some((c) => [c.sujet, c.autre].some((k) => k && k !== 'profil' && k.split('.')[0] !== seul)));
  const vives = regles.filter((q) => ['change', 'ouverture', 'clic'].includes(q.quand.type));
  for (let tour = 0; tour < 10; tour++) {
    const x = contexte(app, ecran, e, caches), vraies = new Set(regles.filter((q) => vraie(q, x)).map((q) => q.id)), actifs = {}, prevus = {}, doute = new Set();
    for (const q of vives) for (const [cote, l] of [[true, q.alors], [false, q.sinon]]) for (const a of l) {
      if (!ETATS.includes(a.type) || !a.cible) continue; (prevus[a.cible] ||= new Set()).add(a.type);
      if (inconnue(q)) doute.add(a.cible); else if (q.quand.type !== 'clic' && vraies.has(q.id) === cote) (actifs[a.cible] ||= new Set()).add(a.type);
    }
    const a = (ref, t) => !!actifs[ref]?.has(t), g = (ref, ...ts) => ts.find((t) => gestes[ref]?.includes(t));
    const masque = (ref) => a(ref, 'masquer') || g(ref, 'afficher', 'masquer') === 'masquer' || (!!prevus[ref]?.has('afficher') && !a(ref, 'afficher') && g(ref, 'afficher', 'masquer') !== 'afficher' && !doute.has(ref));
    const n = new Set([...new Set([...Object.keys(prevus), ...Object.keys(gestes)])].filter(masque)), requis = new Set(), bloques = new Set();
    for (const [ref, { bloc, champ }] of Object.entries(champs)) {
      if (n.has(bloc.id)) n.add(ref); if (a(ref, 'verrouiller') || g(ref, 'verrouiller')) bloques.add(ref);
      const force = g(ref, 'obligatoire', 'facultatif'), oblige = a(ref, 'obligatoire') || force === 'obligatoire' || (champ.requis && !a(ref, 'facultatif') && force !== 'facultatif');
      if (champ.type !== 'ouinon' && !champ.formule && oblige && !n.has(ref) && !doute.has(ref) && !doute.has(bloc.id)) requis.add(ref);
    }
    r = { caches: n, requis, bloques, vraies, x }; if (n.size === caches.size && [...n].every((k) => caches.has(k))) break; caches = n;
  }
  return r;
}

// Règles à dérouler pour un événement. « source » : le champ, le bouton ou le formulaire concerné.
const concernees = (ecran, type, source) => actives(ecran).filter((r) => r.quand.type === type && (!r.quand.element || r.quand.element === source));
export const aDesRegles = (ecran, type, source) => concernees(ecran, type, source).length > 0;
export const remplacer = (texte, dire) => String(texte || '').replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/g, (_, c) => dire(c));

// Déroule les actions ponctuelles, dans l'ordre. Rend { arret, vers }.
export async function derouler(app, ecran, e, type, source, outils) {
  const memoire = (e.vrais ||= {});
  for (const r of concernees(ecran, type, source)) {
    const ok = etatRegles(app, ecran, e).vraies.has(r.id), change = memoire[r.id] !== ok; memoire[r.id] = ok; outils.trace?.(r.id, ok);
    for (const a of ok ? r.alors : r.sinon) {
      if (!PERMIS[type].includes(a.type)) continue;
      if (ETATS.includes(a.type)) { if (type === 'clic') outils.geste(a.cible, a.type); continue; }
      if (outils.seulement && a.type !== outils.seulement) continue;
      // À l'ouverture, « remplir » donne une valeur de départ : il ne remplace pas ce qui est déjà saisi.
      if (a.type === 'remplir') { if (a.cible !== source && (type !== 'ouverture' || vide(etatRegles(app, ecran, e).x.lire(a.cible)))) outils.ecrire(a.cible, a.depuis ? etatRegles(app, ecran, e).x.lire(a.depuis) : a.valeur); continue; }
      // Une règle qui écoute tout l'écran ne parle qu'une fois, quand elle devient vraie ou cesse de l'être.
      if (type === 'change' && !r.quand.element && !change) continue;
      if (a.type === 'message') await outils.fenetre({ texte: a.texte });
      else if (a.type === 'confirmer') { if (!await outils.fenetre({ texte: a.texte, confirmer: true })) return { arret: true, texte: '' }; }
      else if (a.type === 'arreter') return { arret: true, texte: a.texte };
      else if (a.type === 'naviguer') return { vers: a.ecran };
    }
  }
  return {};
}
export function memoriser(app, ecran, e) { const v = etatRegles(app, ecran, e).vraies; e.vrais = Object.fromEntries(actives(ecran).map((r) => [r.id, v.has(r.id)])); }
// Contrôle du serveur : le texte de la règle qui interdit cet envoi, sinon rien.
export function envoiInterdit(app, ecran, e, seul) {
  const { vraies } = etatRegles(app, ecran, e, seul);
  for (const r of concernees(ecran, 'envoi', seul)) {
    if (r.si.some((c) => [c.sujet, c.autre].some((k) => k && k !== 'profil' && k.split('.')[0] !== seul))) continue;
    const a = (vraies.has(r.id) ? r.alors : r.sinon).find((k) => k.type === 'arreter'); if (a) return a;
  }
  return null;
}
// Vrai si la règle parle de cet élément (un formulaire compte aussi ses champs).
export const concerne = (r, ref) => [r.quand.element, ...r.si.flatMap((c) => [c.sujet, c.autre]), ...[...r.alors, ...r.sinon].flatMap((a) => [a.cible, a.depuis])].some((k) => k && (k === ref || k.startsWith(`${ref}.`)));
