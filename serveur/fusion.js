// Compares and merges two versions of an application element by element (screen, field, step…), never line by line:
// the result is always a valid application, and a conflict reads as plain language.
const { T } = require('./langue');
const pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const estObjet = (x) => x && typeof x === 'object' && !Array.isArray(x);
const sauf = (o, ...ks) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !ks.includes(k)));
const TYPES = { tables: () => T`Table`, champs: () => T`Champ`, ecrans: () => T`Écran`, blocs: () => T`Bloc`, regles: () => T`Règle`, processus: () => T`Processus`, noeuds: () => T`Étape`, liens: () => T`Suite de l’étape`, dispo: () => T`Place du champ` };
const LIBELLES = { nom: () => T`Nom`, partage: () => T`Source partagée`, description: () => T`Description`, couleur: () => T`Couleur`, format: () => T`Format`, modele: () => T`Modèle`, langue: () => T`Langue de l’application`, voix: () => T`Dictée et lecture à voix haute`, roles: () => T`Profils`, ia: () => T`IA des agents`, gain: () => T`Gain`, texte: () => T`Texte`, titre: () => T`Titre`, consigne: () => T`Consigne`, message: () => T`Message`, valeur: () => T`Valeur`, options: () => T`Choix possibles, un par ligne`, budget: () => T`Budget maximal par mois, en euros`, comportement: () => T`Comportement`, requis: () => T`Obligatoire`, filtre: () => T`Seulement avec le statut`, champs: () => T`Champs`, quand: () => T`Quand`, si: () => T`Si`, alors: () => T`Alors`, sinon: () => T`Sinon`, logique: () => T`Conditions`, active: () => T`Active`, rang: () => T`Ligne`, largeur: () => T`Largeur`, images: () => T`Images`, accueil: () => T`Bandeau d’accueil`, connexion: () => T`Page de connexion`, cartes: () => T`Cartes`, fichier: () => T`Image`, cadrage: () => T`Cadrage`, photo: () => T`Photo de chaque carte` };
const libelle = (k) => (LIBELLES[k] ? LIBELLES[k]() : k);
const nomDe = (x) => x?.nom || x?.titre || x?.texte || x?.consigne?.slice(0, 40) || x?.valeur || x?.message || x?.objet || (x?.quand && T`sans nom`) || x?.type || x?.id || '';

// Links from the same socket form a single choice: two different continuations must not become two parallel ones.
const versCarte = (liens) => { const c = {}; for (const l of liens || []) (c[`${l.de}|${l.sortie}`] ||= []).push(l.vers); for (const k of Object.keys(c)) c[k].sort(); return c; };
const versLiens = (c) => Object.entries(c).flatMap(([k, vs]) => vs.map((vers) => { const [de, sortie] = k.split('|'); return { de, sortie, vers }; }));

function fusionner(base, nous, eux, choix = {}) {
  const conflits = [];
  const aller = (b, n, e, chemin, noms) => {
    if (pareil(n, e) || pareil(b, e)) return n;
    if (pareil(b, n)) return e;
    const cle = chemin.at(-1);
    if (cle === 'x' || cle === 'y') return n; // the position of a step in the diagram is not worth a question
    if (estObjet(n) && estObjet(e)) {
      const r = {}; for (const k of new Set([...Object.keys(n), ...Object.keys(e)])) { const v = aller(b?.[k], n[k], e[k], [...chemin, k], [...noms, libelle(k)]); if (v !== undefined) r[k] = v; }
      return r;
    }
    // The conditions and actions of a rule are read together: one version is chosen, they are not mixed.
    if (Array.isArray(n) && Array.isArray(e) && !['si', 'alors', 'sinon'].includes(cle)) {
      if (cle === 'liens') return versLiens(carte(versCarte(b), versCarte(n), versCarte(e), chemin, noms));
      const id = (x) => (estObjet(x) ? x.id : String(x)), bs = Array.isArray(b) ? b : [];
      const [mb, mn, me] = [bs, n, e].map((l) => new Map(l.map((x) => [id(x), x]))), ordre = (l) => l.map(id).filter((k) => mb.has(k) && mn.has(k) && me.has(k));
      const [devant, derriere] = pareil(ordre(n), ordre(bs)) ? [e, n] : [n, e], suite = devant.map(id);
      derriere.forEach((x, i) => { const k = id(x); if (suite.includes(k)) return; const p = i ? suite.indexOf(id(derriere[i - 1])) : -1; suite.splice(p + 1, 0, k); });
      return suite.map((k) => { const m = mn.get(k) ?? me.get(k) ?? mb.get(k), t = estObjet(m); return aller(mb.get(k), mn.get(k), me.get(k), [...chemin, k], t ? [...noms.slice(0, -1), `${TYPES[cle] ? TYPES[cle]() : ''} « ${nomDe(m)} »`] : noms); }).filter((x) => x !== undefined);
    }
    const id = chemin.join('/');
    if (!['nous', 'eux'].includes(choix[id])) conflits.push({ id, ou: noms.join(' › '), nous: montrer(n), eux: montrer(e) });
    return choix[id] === 'eux' ? e : n;
  };
  const carte = (b, n, e, chemin, noms) => { const r = {}; for (const k of new Set([...Object.keys(n), ...Object.keys(e)])) { const v = aller(b[k], n[k], e[k], [...chemin, k], [...noms.slice(0, -1), TYPES.liens(), etape(chemin, k)]); if (v?.length) r[k] = v; } return r; };
  const etape = (chemin, k) => { const de = k.split('|')[0]; for (const a of [nous, eux]) { const x = a.processus.find((p) => p.id === chemin[1])?.noeuds.find((q) => q.id === de); if (x) return `« ${nomDe(x)} »`; } return de; };
  const montrer = (v) => (v === undefined ? T`Supprimé` : v === true ? T`Oui` : v === false ? T`Non` : estObjet(v) ? T`Modifié` : Array.isArray(v) ? v.map((x) => (estObjet(x) ? nomDe(x) : x)).join(', ') || T`Vide` : String(v).slice(0, 300) || T`Vide`);
  return { app: aller(base || {}, nous, eux, [], []), conflits };
}

// What changes from one version to the other, in short sentences.
function ecarts(a, b) {
  const r = []; if (pareil(a, b)) return r;
  if (!a) return [T`Première version`];
  const reglages = Object.keys(b).filter((k) => k !== 'id' && !TYPES[k] && !pareil(a[k], b[k]));
  if (reglages.length) r.push(T`Réglages : ${reglages.map(libelle).join(', ')}`);
  for (const [k, sous] of [['ecrans', 'blocs'], ['tables', 'champs'], ['processus', 'noeuds']]) {
    if (pareil(a[k], b[k])) continue; const avant = r.length;
    const liste = (x, y, type, ou = '') => {
      const vieux = new Map((x || []).map((i) => [i.id, i])), neufs = new Set((y || []).map((i) => i.id));
      for (const i of y || []) {
        const v = vieux.get(i.id), nom = `${ou}${TYPES[type]()} « ${nomDe(i)} »`;
        if (!v) r.push(T`${nom} : ajouté`);
        else if (type === k) { if (!pareil(sauf(v, sous, 'liens', 'regles'), sauf(i, sous, 'liens', 'regles'))) r.push(T`${nom} : modifié`); if (!pareil(v[sous], i[sous])) liste(v[sous], i[sous], sous, `${nom}, `); if (!pareil(v.regles, i.regles)) liste(v.regles, i.regles, 'regles', `${nom}, `); if (!pareil(versCarte(v.liens), versCarte(i.liens))) r.push(T`${nom} : liens modifiés`); }
        else if (!pareil(sauf(v, 'x', 'y'), sauf(i, 'x', 'y'))) r.push(T`${nom} : modifié`);
      }
      for (const i of x || []) if (!neufs.has(i.id)) r.push(T`${`${ou}${TYPES[type]()} « ${nomDe(i)} »`} : supprimé`);
    };
    liste(a[k], b[k], k); if (r.length === avant) r.push(T`${{ ecrans: T`Écrans`, tables: T`Données`, processus: T`Processus` }[k]} : ordre ou disposition`);
  }
  return r;
}
module.exports = { fusionner, ecarts };
