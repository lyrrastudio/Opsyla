// Lit un tableau déposé par quelqu'un (Excel .xlsx ou CSV) et rend ses lignes. Rien n'est enregistré, aucune formule n'est calculée.
const { T } = require('./langue');
const { Illisible, decoder, lireZip, lireXml, enfant, enfants, tous } = require('./importer/outils');
const MAX_LIGNES = 5000, MAX_COLONNES = 100;

const trop = () => new Illisible(T`Ce fichier est trop grand : 5 000 lignes et 100 colonnes au plus. Importez-le en plusieurs fois.`);
const inconnu = () => new Illisible(T`Le studio ne reconnaît pas ce fichier. Déposez un fichier Excel (.xlsx) ou CSV.`);
const rempli = (l) => l.some((x) => x !== '' && x !== null);
function garder(lignes) {
  const l = lignes.filter((x) => rempli(x.v)); for (const x of l) { for (let i = 0; i < x.v.length; i++) x.v[i] ??= ''; while (x.v.length && x.v.at(-1) === '') x.v.pop(); }
  if (l.length > MAX_LIGNES + 1 || l.some((x) => x.v.length > MAX_COLONNES)) throw trop(); return l;
}

/* ---------- Excel ---------- */
const deux = (n) => String(n).padStart(2, '0');
const estDate = (id, f) => (f === undefined ? (id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58) : /[ymdhs]/i.test(f.replace(/"[^"]*"|\\.|_.|\*.|\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, '').replace(/general/i, '')));
// Excel compte les jours depuis 1900 (en croyant 1900 bissextile), ou depuis 1904 sur d'anciens Mac.
function jourExcel(n, de1904) {
  if (n < 0 || n > 2958466) return n; const minutes = Math.round((n % 1) * 1440); if (n < 1) return `${deux(Math.floor(minutes / 60) % 24)}:${deux(minutes % 60)}`;
  const d = new Date(Math.round((Math.floor(n) - (de1904 ? 24107 : n < 60 ? 25568 : 25569)) * 1440 + minutes) * 60000), s = d.toISOString(); return minutes ? s.slice(0, 16) : s.slice(0, 10);
}
const texte = (el) => el.e.map((x) => (x.n === 't' ? x.t : x.n === 'r' ? enfants(x, 't').map((y) => y.t).join('') : '')).join('').replace(/_x([0-9a-f]{4})_/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\r\n?/g, '\n');
const colonne = (ref) => { let n = 0; for (const c of /^[A-Z]*/.exec(ref || '')[0]) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
function lireExcel(o) {
  const parts = new Map(lireZip(o).map((x) => [x.nom.replace(/^\//, '').toLowerCase(), x.octets])), xml = (nom) => { const p = parts.get(nom.toLowerCase()); return p ? lireXml(decoder(p)) : null; };
  const classeur = enfant(xml('xl/workbook.xml'), 'workbook'); if (!classeur) throw inconnu();
  const liens = new Map(tous(xml('xl/_rels/workbook.xml.rels'), 'Relationship').map((r) => [r.a.Id, r.a.Target])), de1904 = /^(1|true)$/.test(enfant(classeur, 'workbookPr')?.a.date1904 || '');
  const communs = enfants(enfant(xml('xl/sharedStrings.xml'), 'sst'), 'si').map(texte), styles = enfant(xml('xl/styles.xml'), 'styleSheet');
  const formats = new Map(enfants(enfant(styles, 'numFmts'), 'numFmt').map((f) => [Number(f.a.numFmtId), f.a.formatCode || ''])), dates = enfants(enfant(styles, 'cellXfs'), 'xf').map((x) => { const id = Number(x.a.numFmtId || 0); return estDate(id, formats.get(id)); });
  const feuilles = [];
  for (const s of enfants(enfant(classeur, 'sheets'), 'sheet')) {
    const cible = liens.get(s.a.id); if (!cible || (s.a.state && s.a.state !== 'visible') || feuilles.length >= 50) continue; const p = cible.startsWith('/') ? cible.slice(1) : `xl/${cible}`, octets = parts.get(p.toLowerCase()); if (!octets) continue;
    if (octets.length > 3e7) throw trop(); const racine = enfant(xml(p), 'worksheet'); if (!racine) continue; // une feuille de graphique n'a pas de lignes
    let n = 0; const lignes = enfants(enfant(racine, 'sheetData'), 'row').map((r) => {
      n = Number(r.a.r) || n + 1; const v = []; let i = -1;
      for (const c of enfants(r, 'c')) {
        const k = colonne(c.a.r); i = k >= 0 ? k : i + 1; const brut = enfant(c, 'v')?.t ?? '', t = c.a.t; let x = '';
        if (t === 's') x = communs[Number(brut)] ?? ''; else if (t === 'inlineStr') x = enfant(c, 'is') ? texte(enfant(c, 'is')) : ''; else if (t === 'b') x = brut === '1'; else if (t === 'str') x = texte({ e: [{ n: 't', t: brut }] }); else if (t === 'd') x = brut.replace(/T00:00(:00(\.0+)?)?Z?$/, ''); else if (t === 'e' || brut === '') x = t === 'e' ? brut : '';
        else { x = Number(brut); if (!Number.isFinite(x)) x = brut; else if (dates[Number(c.a.s || 0)]) x = jourExcel(x, de1904); }
        if (typeof x === 'string') x = x.trim(); if (x === '') continue; if (i >= MAX_COLONNES) throw trop(); v[i] = x;
      }
      return { n, v: Array.from(v, (x) => x ?? '') };
    });
    feuilles.push({ nom: s.a.name || '', lignes: garder(lignes) });
  }
  return feuilles;
}

/* ---------- CSV ---------- */
function lireCsv(s) {
  const dit = /^sep=(.)\r?\n/i.exec(s); let i = dit ? dit[0].length : 0, sep = dit?.[1];
  if (!sep) { // le séparateur le plus présent sur la première ligne, hors guillemets
    const tete = /^(?:"(?:[^"]|"")*"|[^"\r\n])*/.exec(s.replace(/^[\r\n]+/, ''))[0].replace(/"(?:[^"]|"")*"/g, ''), compte = (c) => tete.split(c).length;
    sep = [';', '\t', ',', '|'].reduce((a, b) => (compte(b) > compte(a) ? b : a));
  }
  const lignes = []; let n = dit ? 2 : 1, l = { n, v: [] }, x = '', cite = false, clos = false;
  // Une apostrophe protège les textes qu'un tableur prendrait pour une formule : on la retire.
  const cellule = () => { l.v.push(x.trim().replace(/^'(?=[=+\-@])/, '')); x = ''; clos = false; };
  for (; i < s.length; i++) {
    const c = s[i];
    if (cite) { if (c === '"') { if (s[i + 1] === '"') { x += '"'; i++; } else { cite = false; clos = true; } } else { if (c === '\n') n++; if (c !== '\r') x += c; } continue; }
    if (c === '"' && !x.trim() && !clos) { cite = true; x = ''; } else if (c === sep) cellule(); else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; cellule(); lignes.push(l); n++; l = { n, v: [] }; if (lignes.length > 50000) throw trop(); } else x += c;
  }
  if (cite) throw new Illisible(T`Ce fichier CSV est incomplet : un guillemet n’est pas refermé.`); if (x || l.v.length) { cellule(); lignes.push(l); }
  return [{ nom: '', lignes: garder(lignes) }];
}

function lireClasseur({ nom, contenu } = {}) {
  const o = Buffer.from(String(contenu || ''), 'base64'); if (!o.length) throw new Illisible(T`Ce fichier est vide.`); if (o.length > 10e6) throw new Illisible(T`Ce fichier dépasse 10 Mo.`);
  if (o.readUInt32BE(0) === 0xd0cf11e0) throw new Illisible(T`Ce fichier est à l’ancien format Excel (.xls), ou protégé par un mot de passe. Enregistrez-le en .xlsx sans mot de passe, puis recommencez.`);
  let feuilles;
  if (o[0] === 0x50 && o[1] === 0x4b) feuilles = lireExcel(o);
  else { const s = decoder(o); if (s.includes('\0') || /^\s*(<|%PDF|\{\\rtf)/.test(s)) throw inconnu(); feuilles = lireCsv(s); }
  feuilles = feuilles.filter((f) => f.lignes.length); if (!feuilles.length) throw new Illisible(T`Ce fichier ne contient aucune ligne.`);
  return { nom: String(nom || '').slice(0, 200), feuilles };
}
module.exports = { lireClasseur, Illisible };
