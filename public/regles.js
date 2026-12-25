// Rules of a screen: when, if, then, else. The same code serves the preview, the published application and the server check.
// An element is referred to as "bloc" or "bloc.champ".
import { resultat } from './calculs.js';
export const ETATS = ['afficher', 'masquer', 'obligatoire', 'facultatif', 'verrouiller'];
export const COMPARAISONS = ['egal', 'different', 'superieur', 'au_moins', 'inferieur', 'au_plus', 'contient', 'vide', 'rempli'];
const UTILES = [...ETATS, 'remplir', 'message', 'naviguer'];
// What each trigger allows.
export const PERMIS = {
  change: UTILES, ouverture: UTILES, clic: [...UTILES, 'confirmer', 'arreter'],
  envoi: ['message', 'confirmer', 'arreter', 'remplir'], enregistre: ['message', 'naviguer'],
};
export function champsDe(b, t) {
  const l = b.champs?.length ? b.champs.map((id) => t.champs.find((c) => c.id === id)).filter(Boolean) : t.champs; if (!b.dispo?.length) return l;
  // A form laid out by hand has its own order; a field added since goes to the end.
  const o = new Map(b.dispo.map((d, i) => [d.id, i])); return [...l].sort((x, y) => (o.get(x.id) ?? 99) - (o.get(y.id) ?? 99));
}
// All the input fields of a screen: { 'bloc.champ': { bloc, champ } }.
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
  // An empty input is neither greater nor smaller than anything.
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
  if (!c.autre && !['vide', 'rempli'].includes(c.operateur) && !String(c.valeur).trim()) return false; // condition not filled in yet
  if (c.sujet === 'profil') return comparer('texte', x.role, c.operateur, c.valeur);
  const s = x.champs[c.sujet]; if (!s) return false;
  return comparer(s.champ.type, x.lire(c.sujet), c.operateur, c.autre ? x.lire(c.autre) : c.valeur);
}
const vraie = (r, x) => !r.si.length || (r.logique === 'une' ? r.si.some((c) => verifie(c, x)) : r.si.every((c) => verifie(c, x)));

/* State of the screen right now: hidden elements, required fields, disabled fields, rules that hold.
   "gestes" keeps the effect of buttons already used. "seul" is given by the server, which only knows one form:
   whatever depends on a click or on another form is never held against the person there. */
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

// Rules to run for an event. "source": the field, button or form concerned.
const concernees = (ecran, type, source) => actives(ecran).filter((r) => r.quand.type === type && (!r.quand.element || r.quand.element === source));
export const aDesRegles = (ecran, type, source) => concernees(ecran, type, source).length > 0;
export const remplacer = (texte, dire) => String(texte || '').replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/g, (_, c) => dire(c));

// Runs the one-off actions, in order. Returns { arret, vers }.
export async function derouler(app, ecran, e, type, source, outils) {
  const memoire = (e.vrais ||= {});
  for (const r of concernees(ecran, type, source)) {
    const ok = etatRegles(app, ecran, e).vraies.has(r.id), change = memoire[r.id] !== ok; memoire[r.id] = ok; outils.trace?.(r.id, ok);
    for (const a of ok ? r.alors : r.sinon) {
      if (!PERMIS[type].includes(a.type)) continue;
      if (ETATS.includes(a.type)) { if (type === 'clic') outils.geste(a.cible, a.type); continue; }
      if (outils.seulement && a.type !== outils.seulement) continue;
      // On opening, "remplir" gives a starting value: it does not replace what has already been typed.
      if (a.type === 'remplir') { if (a.cible !== source && (type !== 'ouverture' || vide(etatRegles(app, ecran, e).x.lire(a.cible)))) outils.ecrire(a.cible, a.depuis ? etatRegles(app, ecran, e).x.lire(a.depuis) : a.valeur); continue; }
      // A rule listening to the whole screen speaks only once, when it becomes true or stops being so.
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
// Server check: the text of the rule that forbids this submission, otherwise nothing.
export function envoiInterdit(app, ecran, e, seul) {
  const { vraies } = etatRegles(app, ecran, e, seul);
  for (const r of concernees(ecran, 'envoi', seul)) {
    if (r.si.some((c) => [c.sujet, c.autre].some((k) => k && k !== 'profil' && k.split('.')[0] !== seul))) continue;
    const a = (vraies.has(r.id) ? r.alors : r.sinon).find((k) => k.type === 'arreter'); if (a) return a;
  }
  return null;
}
// True if the rule mentions this element (a form also counts its fields).
export const concerne = (r, ref) => [r.quand.element, ...r.si.flatMap((c) => [c.sujet, c.autre]), ...[...r.alors, ...r.sinon].flatMap((a) => [a.cible, a.depuis])].some((k) => k && (k === ref || k.startsWith(`${ref}.`)));
