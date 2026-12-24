// Graphiques des applications : barres, parts d'un tout, évolution. Dessinés à partir des dossiers réels, sans bibliothèque.
import { esc, valeur, nombreCourt, paysCourant } from './rendu.js';
import { traduire } from './langue.js';

const mesure = (b, ls) => { if (b.calcul === 'nombre') return ls.length; const vs = ls.map((l) => Number(l[b.champ]) || 0), s = vs.reduce((x, y) => x + y, 0); return b.calcul === 'moyenne' ? (vs.length ? s / vs.length : 0) : s; };

// Dossiers rangés par jour sur deux semaines, par semaine sur quatre mois, par mois au-delà. Une semaine compte sept jours pleins, la dernière finit au dernier dossier.
export function parPeriode(ls, compter) {
  const ds = ls.map((l) => [new Date(l.createdAt), l]).filter(([d]) => !Number.isNaN(+d)); if (!ds.length) return [];
  const midi = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12), debut = midi(new Date(Math.min(...ds.map(([d]) => +d)))), fin = midi(new Date(Math.max(...ds.map(([d]) => +d)))), jours = Math.round((fin - debut) / 864e5) + 1, pays = paysCourant();
  if (jours > 120) {
    const mois = (d) => d.getFullYear() * 12 + d.getMonth(), n = mois(fin) - mois(debut) + 1, g = Array.from({ length: n }, () => []); for (const [d, l] of ds) g[mois(d) - mois(debut)].push(l);
    return g.map((x, i) => ({ nom: new Date(debut.getFullYear(), debut.getMonth() + i, 1).toLocaleDateString(pays, { month: 'short', year: '2-digit' }), v: compter(x) })).slice(-36);
  }
  const pas = jours <= 14 ? 1 : 7, n = Math.ceil(jours / pas), g = Array.from({ length: n }, () => []), dire = (d) => d.toLocaleDateString(pays, { day: 'numeric', month: 'short' }), avant = (k) => new Date(fin.getFullYear(), fin.getMonth(), fin.getDate() - k, 12);
  for (const [d, l] of ds) g[n - 1 - Math.floor(Math.round((fin - midi(d)) / 864e5) / pas)].push(l);
  return g.map((x, i) => { const k = (n - 1 - i) * pas; return { nom: pas === 1 ? dire(avant(k)) : new Intl.DateTimeFormat(pays, { day: 'numeric', month: 'short' }).formatRange(avant(k + 6), avant(k)), v: compter(x) }; });
}
function parValeur(b, t, ls, autres, T) {
  const c = t.champs.find((x) => x.id === b.groupe), dire = (l) => (c ? valeur(c, l[c.id]) : l.statut) || T`Non renseigné`, g = new Map();
  for (const l of ls) { const k = String(dire(l)); g.set(k, [...(g.get(k) || []), l]); }
  // La couleur suit la valeur, pas son rang : elle ne change pas quand les quantités changent.
  const ordre = c?.type === 'choix' ? c.options : [...g.keys()].sort((x, y) => x.localeCompare(y)), tout = [...g].map(([nom, x]) => ({ nom, v: mesure(b, x), i: ordre.indexOf(nom) })).sort((x, y) => y.v - x.v);
  if (tout.length <= autres) return tout; const reste = new Set(tout.slice(autres - 1).map((x) => x.nom));
  return [...tout.slice(0, autres - 1), { nom: T`Autres`, v: mesure(b, ls.filter((l) => reste.has(String(dire(l))))), i: 7 }];
}

// Chemin d'une courbe, points répartis sur la largeur. Sert aussi aux petites tendances des chiffres.
export function trace(vs, w, h, marge = 3) {
  const max = Math.max(...vs, 1e-9), min = Math.min(...vs, 0), x = (i) => (vs.length < 2 ? w / 2 : (i / (vs.length - 1)) * w), y = (v) => h - marge - ((v - min) / (max - min || 1)) * (h - 2 * marge);
  const p = vs.map((v, i) => [+x(i).toFixed(1), +y(v).toFixed(1)]); return { p, ligne: `M${p.map((q) => q.join(' ')).join('L')}`, aire: `M${p[0][0]} ${h}L${p.map((q) => q.join(' ')).join('L')}L${p.at(-1)[0]} ${h}Z` };
}

export function graphique(b, t, ls, app) {
  const T = traduire(app.langue), fmt = (v) => `${nombreCourt(v)}${b.unite ? ` ${b.unite}` : ''}`, vide = `<p class="a-vide">${T`Le graphique apparaîtra avec les premiers dossiers.`}</p>`; if (!ls.length) return vide;
  if (b.vue === 'courbe') {
    const s = parPeriode(ls, (g) => mesure(b, g)); if (!s.length) return vide;
    const vs = s.map((x) => x.v), { ligne, aire, p } = trace(vs, 600, 170, 8), max = Math.max(...vs), quels = [...new Set([0, Math.floor((s.length - 1) / 2), s.length - 1])];
    return `<figure class="a-graphe g-courbe"><span class="g-max">${esc(fmt(max))}</span><div class="g-zone"><svg viewBox="0 0 600 170" preserveAspectRatio="none" aria-hidden="true"><path class="g-repere" d="M0 8H600M0 85H600M0 169.5H600"/><path class="g-aire" d="${aire}"/><path class="g-ligne" d="${ligne}"/></svg>${s.map((x, i) => `<i class="g-point" style="left:${(p[i][0] / 6).toFixed(2)}%;--y:${(p[i][1] / 1.7).toFixed(1)}%;--l:${(100 / s.length).toFixed(2)}%" data-bulle="${esc(`${x.nom} : ${fmt(x.v)}`)}"${i === s.length - 1 ? ' data-fin' : ''}></i>`).join('')}</div>
      <figcaption class="g-axe">${quels.map((i) => `<span>${esc(s[i].nom)}</span>`).join('')}</figcaption><ul class="a-invisible">${s.filter((x) => x.v).map((x) => `<li>${esc(x.nom)} : ${esc(fmt(x.v))}</li>`).join('')}</ul></figure>`;
  }
  const parts = b.vue === 'parts' && b.calcul !== 'moyenne', s = parValeur(b, t, ls, parts ? 6 : 8, T), total = s.reduce((x, y) => x + Math.max(y.v, 0), 0) || 1, max = Math.max(...s.map((x) => x.v), 1e-9);
  if (parts) return `<figure class="a-graphe g-parts"><div class="g-bande" aria-hidden="true">${s.filter((x) => x.v > 0).map((x) => `<i class="s${(x.i + 8) % 8}" style="flex-grow:${(x.v / total).toFixed(4)}" data-bulle="${esc(`${x.nom} : ${fmt(x.v)}`)}"></i>`).join('')}</div><ul>${s.map((x) => `<li><i class="s${(x.i + 8) % 8}"></i><span>${esc(x.nom)}</span><b>${esc(fmt(x.v))}</b><em>${Math.round((Math.max(x.v, 0) / total) * 100)} %</em></li>`).join('')}</ul></figure>`;
  return `<figure class="a-graphe g-barres"><ul>${s.map((x) => `<li><span>${esc(x.nom)}</span><b>${esc(fmt(x.v))}</b><i style="--v:${(Math.max(x.v, 0) / max).toFixed(4)}"></i></li>`).join('')}</ul></figure>`;
}
