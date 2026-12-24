// Range les étapes d'un processus de gauche à droite : une colonne par rang, le moins de cordons croisés possible, et des suites bien droites.
// Sert au bouton « Remettre en forme » et aux processus écrits par l'IA.
export const LARGE = 208, ENTREE = 32, PAS = 296, ECART = 34;
const DOUBLES = { tache: ['approuvee', 'refusee'], condition: ['oui', 'non'], ia: ['suite', 'echec'] };
export const hauteur = (n) => (DOUBLES[n.type] ? 126 : 64);
export const hautSortie = (n, s) => (DOUBLES[n.type] ? 78 + Math.max(DOUBLES[n.type].indexOf(s), 0) * 26 : ENTREE);

// Places les plus proches des hauteurs voulues, sans chevauchement et dans l'ordre donné.
function etager(cases, voulu) {
  const blocs = []; let cumul = 0;
  for (const c of cases) {
    let b = { somme: voulu(c) - cumul, poids: 1, cases: [[c, cumul]] }; cumul += c.h + (c.vide ? ECART / 2 : ECART);
    while (blocs.length && blocs.at(-1).somme / blocs.at(-1).poids > b.somme / b.poids) { const a = blocs.pop(); b = { somme: a.somme + b.somme, poids: a.poids + b.poids, cases: [...a.cases, ...b.cases] }; }
    blocs.push(b);
  }
  for (const b of blocs) for (const [c, d] of b.cases) c.y = b.somme / b.poids + d;
}

export function disposer(p) {
  const cases = new Map(p.noeuds.map((n) => [n.id, { n, h: hauteur(n), y: 0, rang: 0, avant: [], apres: [] }]));
  const liens = p.liens.filter((l) => cases.has(l.de) && cases.has(l.vers) && l.de !== l.vers).map((l) => ({ ...l, o: hautSortie(cases.get(l.de).n, l.sortie) }));
  // Rang : le plus long chemin depuis un début. Le compteur protège d'une boucle.
  for (let i = 0, bouge = true; bouge && i <= cases.size; i++) { bouge = false; for (const l of liens) { const a = cases.get(l.de), b = cases.get(l.vers); if (b.rang <= a.rang && a.rang < cases.size) { b.rang = a.rang + 1; bouge = true; } } }
  // Ordre de départ : on suit les réponses de haut en bas.
  const colonnes = [], vus = new Set(), poser = (c) => (colonnes[c.rang] ||= []).push(c);
  const suivre = (id) => { if (vus.has(id)) return; vus.add(id); poser(cases.get(id)); for (const l of liens.filter((x) => x.de === id).sort((a, b) => a.o - b.o)) suivre(l.vers); };
  for (const n of [...p.noeuds].sort((a, b) => (b.type === 'depart') - (a.type === 'depart'))) if (!liens.some((l) => l.vers === n.id)) suivre(n.id);
  for (const n of p.noeuds) suivre(n.id);
  // Un lien qui saute des colonnes y réserve un passage.
  for (const l of liens) {
    let a = cases.get(l.de), o = l.o; const b = cases.get(l.vers);
    for (let r = a.rang + 1; r < b.rang; r++) { const v = { vide: true, h: 18, y: 0, rang: r, avant: [], apres: [] }; poser(v); a.apres.push([v, o, 9]); v.avant.push([a, o, 9]); a = v; o = 9; }
    a.apres.push([b, o, ENTREE]); b.avant.push([a, o, ENTREE]);
  }
  for (let r = 0; r < colonnes.length; r++) colonnes[r] ||= [];
  const indice = () => colonnes.forEach((c) => c.forEach((x, i) => { x.i = i; }));
  const croises = () => { let k = 0; for (const c of colonnes) { const t = c.flatMap((x) => x.apres.map(([v, o]) => [x.i + o / 1000, v.i])); for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) if ((t[i][0] - t[j][0]) * (t[i][1] - t[j][1]) < 0) k++; } return k; };
  indice(); let mieux = croises(), garde = colonnes.map((c) => [...c]);
  for (let tour = 0; tour < 12 && mieux; tour++) {
    const vers = tour % 2 ? 'apres' : 'avant', suite = tour % 2 ? [...colonnes].reverse() : colonnes;
    for (const c of suite) { const m = new Map(c.map((x) => [x, x[vers].length ? x[vers].reduce((s, [v, o]) => s + v.i + (vers === 'avant' ? o / 1000 : 0), 0) / x[vers].length : x.i])); c.sort((a, b) => m.get(a) - m.get(b)); c.forEach((x, i) => { x.i = i; }); }
    const k = croises(); if (k < mieux) { mieux = k; garde = colonnes.map((c) => [...c]); }
  }
  // Hauteurs : chaque étape se met en face de ce qui l'appelle, puis de ce qu'elle appelle, et on finit dans le sens de la lecture.
  const moyenne = (x, l, f) => (l.length ? l.reduce((s, e) => s + f(e), 0) / l.length : x.y);
  for (let tour = 0; tour < 6; tour++) {
    for (const c of garde) etager(c, (x) => moyenne(x, x.avant, ([v, o, e]) => v.y + o - e));
    if (tour < 5) for (const c of [...garde].reverse()) etager(c, (x) => moyenne(x, x.apres, ([v, o, e]) => v.y + e - o));
  }
  const haut = Math.min(...garde.flat().map((x) => x.y));
  for (const { n, rang, y } of cases.values()) { n.x = 40 + rang * PAS; n.y = Math.round((40 + y - haut) / 2) * 2; }
  return p;
}
