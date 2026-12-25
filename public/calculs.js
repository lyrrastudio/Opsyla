// Calculated fields and line items. The same code serves the preview, the published application and the server check.
// A formula only knows numbers, fields {{like_this}}, + - * / % and parentheses: nothing else is ever executed.
const nombre = (v) => { const s = String(v ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.'); return s === '' ? NaN : Number(s); };
const net = (x) => (Number.isFinite(x) ? Math.round(x * 1e6) / 1e6 : null);
const memoire = new Map();
// Reads a formula and returns a tree, or null if it is malformed.
export function lireFormule(texte) {
  const s = String(texte || ''); if (memoire.has(s)) return memoire.get(s);
  const jetons = [...s.replace(/[×xX](?![^{]*\}\})/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').matchAll(/\{\{\s*([a-z][a-z0-9_]*)\s*\}\}|(\d+(?:[.,]\d+)?)|([-+*/%()])|(\S)/g)];
  let i = 0, faux = false; const vu = (c) => jetons[i]?.[3] === c, prendre = (c) => (vu(c) ? (i++, true) : false);
  const atome = () => {
    const j = jetons[i]; if (!j) { faux = true; return null; }
    if (prendre('-')) return { op: '-', a: { n: 0 }, b: atome() }; if (prendre('+')) return atome();
    let r; if (prendre('(')) { r = somme(); if (!prendre(')')) faux = true; } else if (j[1]) { i++; r = { champ: j[1] }; } else if (j[2]) { i++; r = { n: nombre(j[2]) }; } else { faux = true; i++; return null; }
    while (prendre('%')) r = { op: '/', a: r, b: { n: 100 } }; return r;
  };
  const produit = () => { let a = atome(); while (!faux && (vu('*') || vu('/'))) { const op = jetons[i++][3]; a = { op, a, b: atome() }; } return a; };
  const somme = () => { let a = produit(); while (!faux && (vu('+') || vu('-'))) { const op = jetons[i++][3]; a = { op, a, b: produit() }; } return a; };
  const arbre = jetons.length && jetons.length < 200 ? somme() : null, r = !faux && i === jetons.length ? arbre : null;
  if (memoire.size > 500) memoire.clear(); memoire.set(s, r); return r;
}
export const champsFormule = (x) => (!x ? [] : x.champ ? [x.champ] : x.op ? [...champsFormule(x.a), ...champsFormule(x.b)] : []);
// A field left empty counts as zero; if everything is empty, there is no result.
function evaluer(x, lire) { if (x.champ) { const v = lire(x.champ); return Number.isFinite(v) ? v : 0; } if (!x.op) return x.n; const a = evaluer(x.a, lire), b = evaluer(x.b, lire); return { '+': a + b, '-': a - b, '*': a * b, '/': a / b }[x.op]; }
export function resultat(champs, c, valeurs, vus = new Set()) {
  const x = lireFormule(c.formule); if (!x || vus.has(c.id)) return null; const suite = new Set([...vus, c.id]); let rempli = false;
  const lire = (id) => { const k = champs.find((y) => y.id === id), v = !k || k === c ? NaN : k.formule ? resultat(champs, k, valeurs, suite) : k.type === 'lignes' ? totalLignes(k, valeurs?.[id]) : nombre(valeurs?.[id]); if (v !== null && Number.isFinite(v)) rempli = true; return v; };
  const v = evaluer(x, lire); return rempli || !champsFormule(x).length ? net(v) : null;
}

/* ---------- line items ---------- */
// Lines arrive as an array (input) or as text (which is how n8n stores them).
export function lignesDeValeur(v) { if (typeof v === 'string') { try { v = JSON.parse(v); } catch { return []; } } return Array.isArray(v) ? v.filter((l) => l && typeof l === 'object') : []; }
const vide = (v) => v === undefined || v === null || String(v).trim() === '';
export const pleines = (c, v) => lignesDeValeur(v).filter((l) => c.colonnes.some((k) => !k.formule && !vide(l[k.id])));
export const cellule = (c, k, l) => (k.formule ? resultat(c.colonnes, k, l) : l[k.id]);
export function totalLignes(c, v) { const k = c.colonnes?.find((x) => x.id === c.total), ls = k ? pleines(c, v) : []; return ls.length ? net(ls.reduce((s, l) => { const n = nombre(cellule(c, k, l)); return s + (Number.isFinite(n) ? n : 0); }, 0)) : null; }
// Checks the lines received: returns clean lines, or undefined if a value is not acceptable.
export function verifierLignes(c, v) {
  if (v !== null && v !== undefined && !Array.isArray(v) && typeof v !== 'string') return undefined; const r = [], ls = pleines(c, v); if (ls.length > 200) return undefined;
  for (const l of ls) {
    const p = {}; for (const k of c.colonnes) {
      if (k.formule) continue; let x = l[k.id]; if (vide(x)) { p[k.id] = null; continue; } if (typeof x === 'object') return undefined;
      if (k.type === 'nombre') { x = nombre(x); if (!Number.isFinite(x)) return undefined; } else if (k.type === 'date') { if (!/^\d{4}-\d{2}-\d{2}$/.test(x) || Number.isNaN(Date.parse(x))) return undefined; } else x = String(x).trim().slice(0, 300); p[k.id] = x;
    }
    for (const k of c.colonnes) if (k.formule) p[k.id] = resultat(c.colonnes, k, p); r.push(p);
  }
  return r;
}
// Adds the results to a record's values. Lines become text, the way n8n keeps them.
export function completer(champs, valeurs, ignore = () => false) {
  const r = { ...valeurs };
  for (const c of champs) if (c.formule && !ignore(c)) { const v = resultat(champs, c, valeurs); if (v !== null || c.id in r) r[c.id] = v; }
  for (const c of champs) if (c.type === 'lignes' && Array.isArray(r[c.id])) r[c.id] = r[c.id].length ? JSON.stringify(r[c.id]) : null;
  return r;
}
// Calculated fields that depend, directly or not, on one of the given fields.
export function dependants(champs, ids) {
  const l = new Set(ids); for (let n = -1; n !== l.size;) { n = l.size; for (const c of champs) if (c.formule && champsFormule(lireFormule(c.formule)).some((k) => l.has(k))) l.add(c.id); }
  return champs.filter((c) => c.formule && l.has(c.id));
}
