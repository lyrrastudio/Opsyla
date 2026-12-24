// Lignes et colonnes : les blocs d'un écran, et les champs d'un formulaire.
// Deux éléments qui se suivent avec le même « rang » sont côte à côte. « largeur » se compte en douzièmes ; sans elle, la place se partage.
// Sans « rang », un élément garde la mise en page du modèle choisi : une application d'avant ne change pas.
export const LARGEURS = [2, 3, 4, 6, 8, 9, 12], PAR_LIGNE = 6;
export const arrondir = (n) => { const v = Number(n); return v > 0 ? LARGEURS.reduce((a, k) => (Math.abs(k - v) < Math.abs(a - v) ? k : a)) : 0; };

// Les éléments, groupés par ligne : [[a], [b, c]].
export function rangees(l) {
  const r = [];
  for (const x of l) { const d = r.at(-1); if (x.rang && d?.[0].rang === x.rang && d.length < PAR_LIGNE) d.push(x); else r.push([x]); }
  return r;
}
export const ligneDe = (l, x) => rangees(l).find((g) => g.includes(x));

// La largeur de chacun : celles qui sont choisies d'abord, le reste de la ligne est partagé entre les autres.
export function partager(g) {
  const libres = g.filter((x) => !x.largeur).length, reste = Math.max(12 - g.reduce((s, x) => s + (x.largeur || 0), 0), libres * 2), par = Math.floor(reste / (libres || 1)); let plus = reste - par * libres;
  return g.map((x) => x.largeur || Math.min(par + (plus-- > 0 ? 1 : 0), 12));
}
export function dessinerRangees(l, un, seul = un) {
  return rangees(l).map((g) => { if (!g[0].rang) return seul(g[0]); const w = partager(g); return `<div class="a-rangee">${g.map((x, i) => un(x, ` style="--l:${w[i]}"`)).join('')}</div>`; }).join('');
}
const neuf = (l) => { let n = 1; while (l.some((x) => x.rang === `r${n}`)) n++; return `r${n}`; };
// Quand la ligne déborde, les largeurs choisies sont oubliées et la place se partage de nouveau.
const tenir = (g) => { if (partager(g).reduce((s, n) => s + n, 0) > 12) for (const x of g) delete x.largeur; };
const sortir = (x) => { delete x.rang; delete x.largeur; };
// Une ligne qui ne contient plus qu'un élément sans largeur choisie n'en est plus une. Un même nom ne sert qu'à une ligne.
export function ranger(l) {
  const vus = new Set();
  for (const g of rangees(l)) {
    if (!g[0].rang) { for (const x of g) delete x.largeur; continue; }
    if (g.length === 1 && (!g[0].largeur || g[0].largeur === 12) && g[0].type !== 'vide') { sortir(g[0]); continue; }
    if (vus.has(g[0].rang)) { const r = neuf(l); for (const x of g) x.rang = r; } vus.add(g[0].rang);
  }
  return l;
}

// Pose « x » près de « vers ». gauche, droite : dans la même ligne. haut, bas : sur sa propre ligne. avant, apres : dans l'ordre d'une liste.
// dedans : à la place d'un emplacement libre. « avec » : les éléments que le modèle montre déjà sur la même ligne que « vers ».
export function poser(l, id, vers, cote, avec = []) {
  const x = l.find((k) => k.id === id), v = l.find((k) => k.id === vers); if (!x || !v || x === v) return false;
  if (cote === 'dedans') { l.splice(l.indexOf(x), 1); sortir(x); if (v.rang) x.rang = v.rang; if (v.largeur) x.largeur = v.largeur; l.splice(l.indexOf(v), 1, x); ranger(l); return true; }
  if (['gauche', 'droite'].includes(cote)) {
    const g = ligneDe(l, v), pareils = g[0].rang ? g : l.filter((k) => k === v || avec.includes(k.id)), dedans = pareils.includes(x);
    if (!dedans && pareils.length >= PAR_LIGNE) return false;
    if (!g[0].rang && !(dedans && pareils.length > 1)) { const r = neuf(l); for (const k of pareils) k.rang = r; }
    l.splice(l.indexOf(x), 1); if (!dedans) sortir(x); if (v.rang) x.rang = v.rang;
    l.splice(l.indexOf(v) + (cote === 'droite' ? 1 : 0), 0, x); if (!dedans) tenir(ligneDe(l, x)); ranger(l); return true;
  }
  l.splice(l.indexOf(x), 1);
  if (['haut', 'bas'].includes(cote)) { sortir(x); const g = ligneDe(l, v); l.splice(cote === 'haut' ? l.indexOf(g[0]) : l.indexOf(g.at(-1)) + 1, 0, x); ranger(l); return true; }
  const i = l.indexOf(v) + (cote === 'apres' ? 1 : 0), a = l[i - 1], b = l[i]; sortir(x);
  if (a?.rang && a.rang === b?.rang && ligneDe(l, a).length < PAR_LIGNE) x.rang = a.rang; l.splice(i, 0, x); ranger(l); return true;
}
// Un cran dans l'ordre des lignes : dans sa ligne d'abord, puis par-dessus la ligne voisine.
export function avancer(l, x, d) {
  const gs = rangees(l), g = gs.find((k) => k.includes(x)), voisin = g[g.indexOf(x) + d]; if (voisin) return poser(l, x.id, voisin.id, d < 0 ? 'gauche' : 'droite');
  const autre = gs[gs.indexOf(g) + d]; if (g.length > 1) return poser(l, x.id, g[0].id === x.id ? g[1].id : g[0].id, d < 0 ? 'haut' : 'bas');
  if (!autre) return false; const garde = { rang: x.rang, largeur: x.largeur }; l.splice(l.indexOf(x), 1); l.splice(d < 0 ? l.indexOf(autre[0]) : l.indexOf(autre.at(-1)) + 1, 0, x); if (garde.rang) Object.assign(x, garde); ranger(l); return true;
}
// Met « x » au bout de la ligne de l'élément précédent.
export function rejoindre(l, x) { const p = l[l.indexOf(x) - 1]; return !!p && poser(l, x.id, p.id, 'droite'); }
export function isoler(l, x) { const g = ligneDe(l, x); if (g.length < 2) { sortir(x); return; } poser(l, x.id, g.find((k) => k !== x).id, g[0] === x ? 'haut' : 'bas'); }
// Un emplacement libre de plus, à droite de « x ».
export function ajouterColonne(l, x, vide) { const g = ligneDe(l, x); if (g.length >= PAR_LIGNE) return false; x.rang ||= neuf(l); l.splice(l.indexOf(x) + 1, 0, { ...vide, rang: x.rang }); tenir(ligneDe(l, x)); return true; }
export function ajouterLigne(l, vides) { const r = neuf(l); l.push(...vides.map((v) => ({ ...v, rang: r }))); }
// Les champs d'un formulaire, dans l'ordre, avec leur place.
export const placesDe = (b, champs) => champs.map((c) => ({ ...(b.dispo?.find((d) => d.id === c.id) || { id: c.id }) }));
// « n » champs par ligne. Un champ qui a besoin de toute la largeur reste seul.
export function enColonnes(champs, n) {
  const l = []; let de = [], r = 0; const vider = () => { if (de.length > 1) { r++; for (const x of de) x.rang = `r${r}`; } de = []; };
  champs.forEach((c, i) => { const x = { id: c.id }; l.push(x); if (n < 2 || ['long', 'fichier', 'lignes'].includes(c.type) || (n === 2 && !i && c.type === 'texte')) { vider(); return; } de.push(x); if (de.length === n) vider(); });
  vider(); return l;
}
export function elargir(l, x, n) { if (n) { x.largeur = n; x.rang ||= neuf(l); } else delete x.largeur; ranger(l); }
