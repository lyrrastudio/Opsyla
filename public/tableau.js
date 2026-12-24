// Import et export des lignes d'une table : écrit un fichier Excel ou CSV, et range les colonnes d'un fichier dans les champs avant d'écrire dans n8n.
import { esc, lireFichier } from './rendu.js';
import { T, LANGUE, $, api, dire, dialogue, nombre } from './commun.js';
import { ic } from './icones.js';

/* ---------- export ---------- */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (o) => { let c = 0xffffffff; for (const b of o) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(fichiers) {
  const corps = [], index = []; let ici = 0; const code = new TextEncoder();
  for (const [nom, texte] of fichiers) {
    const n = code.encode(nom), o = code.encode(texte), commun = [20, 0, 0, 0, 0x5c21]; // version, sans compression, date fixe
    const tete = (sig, avant, apres) => { const b = new Uint8Array(4 + avant.length * 2 + 12 + 4 + apres.length * 2), v = new DataView(b.buffer); v.setUint32(0, sig, true); let p = 4; for (const x of avant) { v.setUint16(p, x, true); p += 2; } for (const x of [crc(o), o.length, o.length]) { v.setUint32(p, x, true); p += 4; } v.setUint16(p, n.length, true); p += 4; for (const x of apres) { v.setUint16(p, x, true); p += 2; } return b; };
    corps.push(tete(0x04034b50, commun, []), n, o); index.push(tete(0x02014b50, [20, ...commun], [0, 0, 0, 0, 0, ici & 0xffff, ici >>> 16]), n); ici += 30 + n.length + o.length;
  }
  const t = index.reduce((s, x) => s + x.length, 0), f = new DataView(new ArrayBuffer(22)); f.setUint32(0, 0x06054b50, true); f.setUint16(8, fichiers.length, true); f.setUint16(10, fichiers.length, true); f.setUint32(12, t, true); f.setUint32(16, ici, true);
  return new Blob([...corps, ...index, f.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const lettre = (i) => (i > 25 ? lettre(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
const xml = (s) => esc(String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, ''));
const TETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org';
// Colonnes : { nom, genre: texte | long | nombre | date | moment }. Un texte reste un texte : aucune formule n'est écrite.
function excel(nom, cols, rangs) {
  const cel = (x, i, l, g) => { const r = `${lettre(i)}${l}`; if (x === null || x === undefined || x === '') return ''; if (typeof x === 'number') return `<c r="${r}"${g ? ` s="${g}"` : ''}><v>${x}</v></c>`; return `<c r="${r}" t="inlineStr"${g ? ` s="${g}"` : ''}><is><t xml:space="preserve">${xml(x)}</t></is></c>`; };
  const jours = (s) => Date.parse(`${s}T00:00:00Z`) / 864e5 + 25569, instant = (s) => { const d = new Date(s); return Math.round(((d - d.getTimezoneOffset() * 6e4) / 864e5 + 25569) * 1440) / 1440; };
  const mettre = (c, x) => { if (x === null || x === undefined || x === '') return [null]; if (c.genre === 'date') return /^\d{4}-\d\d-\d\d$/.test(x) ? [jours(x), 2] : [x]; if (c.genre === 'moment') return [instant(x), 3]; return [x, c.genre === 'long' ? 4 : 0]; };
  const largeur = (c, i) => Math.min(Math.max(c.nom.length + 4, { date: 12, moment: 18, nombre: 12 }[c.genre] || 0, ...rangs.slice(0, 200).map((r) => (c.genre === 'date' || c.genre === 'moment' ? 0 : String(r[i] ?? '').length + 2))), 50);
  const feuille = `${TETE}<worksheet xmlns="${NS}/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${largeur(c, i)}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${cols.map((c, i) => cel(c.nom, i, 1, 1)).join('')}</row>${rangs.map((r, l) => `<row r="${l + 2}">${r.map((x, i) => { const [v, g] = mettre(cols[i], x); return cel(v, i, l + 2, g); }).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:${lettre(cols.length - 1)}${rangs.length + 1}"/></worksheet>`;
  const titre = nom.replace(/[[\]:*?/\\]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31).trim() || T`Lignes`, rel = `${NS}/officeDocument/2006/relationships`;
  return zip([
    ['[Content_Types].xml', `${TETE}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
    ['_rels/.rels', `${TETE}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${TETE}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="${xml(titre)}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${TETE}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${TETE}<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEFEBFF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="22" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`],
    ['xl/worksheets/sheet1.xml', feuille],
  ]);
}
// En français, Excel attend des points-virgules et des virgules décimales.
function csv(cols, rangs) {
  const fr = LANGUE !== 'en', sep = fr ? ';' : ',', deux = (n) => String(n).padStart(2, '0');
  const mettre = (c, x) => {
    if (x === null || x === undefined) return ''; if (typeof x === 'number') return fr ? String(x).replace('.', ',') : String(x);
    if (c?.genre === 'moment') { const d = new Date(x); return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())} ${deux(d.getHours())}:${deux(d.getMinutes())}`; }
    const s = String(x).replace(/^(?=[=+\-@])/, "'"); return /["\r\n;,\t|]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return new Blob(['\ufeff', [cols.map((c) => mettre(null, c.nom)), ...rangs.map((r) => r.map((x, i) => mettre(cols[i], x)))].map((l) => `${l.join(sep)}\r\n`).join('')], { type: 'text/csv;charset=utf-8' });
}
export function exporter(format, nom, cols, rangs) {
  const d = new Date(), jour = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, a = document.createElement('a');
  a.href = URL.createObjectURL(format === 'csv' ? csv(cols, rangs) : excel(nom, cols, rangs)); a.download = `${nom.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim() || 'table'} ${jour}.${format === 'csv' ? 'csv' : 'xlsx'}`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

/* ---------- lecture des valeurs d'un fichier ---------- */
const simple = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const vide = (v) => v === null || v === undefined || v === '';
export function lireNombre(s) {
  let x = String(s).replace(/[\s\u00a0\u202f'’€$£%]|EUR|USD/gi, ''); const p = x.lastIndexOf('.'), v = x.lastIndexOf(',');
  if (p >= 0 && v >= 0) x = p > v ? x.replace(/,/g, '') : x.replace(/\./g, '').replace(',', '.'); // les deux : le dernier est la décimale
  else if (v >= 0) x = x.split(',').length > 2 || (LANGUE === 'en' && /^-?\d{1,3},\d{3}$/.test(x)) ? x.replace(/,/g, '') : x.replace(',', '.'); else if (x.split('.').length > 2) x = x.replace(/\./g, '');
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(x) ? Number(x) : NaN;
}
const JMA = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:[ T].*)?$/;
// Jour ou mois d'abord ? Une seule date comme 25/12 tranche pour toute la colonne ; sinon, l'usage de la langue.
export const jourDAbord = (valeurs) => { let jour = false, mois = false; for (const v of valeurs) { const m = JMA.exec(v); if (m) { if (m[1] > 12) jour = true; if (m[2] > 12) mois = true; } } return jour === mois ? LANGUE !== 'en' : jour; };
export function lireDate(s, jourAvant) {
  const m = JMA.exec(s), iso = m ? `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[jourAvant ? 2 : 1].padStart(2, '0')}-${m[jourAvant ? 1 : 2].padStart(2, '0')}` : /^\d{4}-\d\d-\d\d/.exec(s)?.[0], d = iso && new Date(`${iso}T00:00:00Z`);
  return d && !Number.isNaN(+d) && d.toISOString().slice(0, 10) === iso ? iso : null;
}
// Rend une fonction qui convertit une cellule : { v } si elle convient, { e } avec l'explication sinon.
function convertisseur(c, choix, colonne) {
  const court = (b) => String(b).slice(0, 40);
  if (c.type === 'nombre') return (b) => { const v = typeof b === 'number' ? b : lireNombre(b); return Number.isFinite(v) ? { v } : { e: T`« ${court(b)} » n’est pas un nombre.` }; };
  if (c.type === 'ouinon') return (b) => (/^(oui|yes|true|vrai|1|x|o|y)$/i.test(b) ? { v: true } : /^(non|no|false|faux|0|n)$/i.test(b) ? { v: false } : { e: T`« ${court(b)} » n’est ni oui ni non.` });
  if (c.type === 'date') { const avant = jourDAbord(colonne.map(String)); return (b) => { const v = lireDate(String(b), avant); return v ? { v } : { e: T`« ${court(b)} » n’est pas une date.` }; }; }
  if (['choix', 'fiche'].includes(c.type)) { const m = new Map(choix.map((x) => [x.trim().toLowerCase(), x])); return (b) => { const v = m.get(String(b).toLowerCase()); return v !== undefined ? { v } : { e: T`« ${court(b)} » ne fait pas partie des choix.` }; }; }
  const max = c.type === 'long' ? 5000 : 300; return (b) => { const v = typeof b === 'boolean' ? (b ? T`Oui` : T`Non`) : String(b).replace(/^(\d{4}-\d\d-\d\d)T/, '$1 '); return v.length > max ? { e: T`Ce texte dépasse ${max} caractères.` } : { v }; };
}

/* ---------- import ---------- */
const PAR_ENVOI = 100, reperable = (c) => ['texte', 'nombre', 'date', 'choix', 'fiche'].includes(c.type), repere = (v) => String(v).trim().toLowerCase();
// ctx : { table, champs, tous, lignes(), choix(c), lieu, prod, traite, poster(corps), modele(), fini(ids, message, erreur) }
export function importer(ctx) {
  const { champs } = ctx, d = dialogue(''); d.classList.add('import-d'); let lu = null, feuille = 0, titres = true, place = [], cle = '', occupe = false, arret = false;
  const titre = `<h2>${T`Importer des lignes dans « ${esc(ctx.table.nom)} »`}</h2>`;
  d.addEventListener('cancel', (ev) => { if (occupe) ev.preventDefault(); });

  function accueillir(faute = '') {
    lu = null;
    d.innerHTML = `${titre}<div class="depot"><input type="file" id="fichier-lignes" accept=".xlsx,.csv,.tsv,.txt"><label for="fichier-lignes">${ic('importer')}<strong>${T`Déposez un fichier Excel ou CSV`}</strong><span class="b fort">${T`Choisir un fichier`}</span></label><p class="etat-import${faute ? ' faute' : ''}" role="status">${esc(faute)}</p></div>
      <p>${T`Vous choisirez où vont les colonnes avant que rien ne soit écrit. 5 000 lignes au plus.`}</p><div class="fin"><button class="b gauche-d" data-modele>${T`Télécharger un modèle Excel`}</button><button class="b" data-fin>${T`Annuler`}</button></div>`;
  }
  async function recevoir(f) {
    if (!f || occupe) return; const z = $('.etat-import', d); if (f.size > 10e6) { accueillir(T`Ce fichier dépasse 10 Mo.`); return; }
    if (z) { z.className = 'etat-import'; z.textContent = T`Lecture de « ${f.name} »…`; }
    try { const { nom, contenu } = await lireFichier(f), r = await api('lire-tableau', { nom, contenu }); if (!d.isConnected) return; lu = r; feuille = 0; titres = true; associer(); montrer(); } catch (e) { if (d.isConnected) accueillir(e instanceof Error ? e.message : T`Ce fichier est illisible.`); }
  }
  const brutes = () => lu.feuilles[feuille].lignes, corps = () => (titres ? brutes().slice(1) : brutes()), largeur = () => Math.max(...brutes().map((l) => l.v.length));
  function associer() {
    const pris = new Set(), tete = brutes()[0].v; cle = '';
    place = Array.from({ length: largeur() }, (_, i) => { const n = simple(tete[i] ?? ''), c = titres ? n && champs.find((x) => !pris.has(x.id) && (simple(x.nom) === n || simple(x.id) === n)) : champs[i]; if (!c) return ''; pris.add(c.id); return c.id; });
  }
  // Tout est recalculé à chaque réglage : ce qui est affiché est exactement ce qui sera écrit.
  function calculer() {
    const cols = place.map((id, i) => ({ i, c: champs.find((x) => x.id === id) })).filter((x) => x.c), rangs = corps(), r = { cols, ajouts: [], maj: [], pareilles: 0, soucis: [], manques: new Map(), double: null };
    if (!cols.length) return r; for (const x of cols) x.lire = convertisseur(x.c, ['choix', 'fiche'].includes(x.c.type) ? ctx.choix(x.c) : [], rangs.map((l) => l.v[x.i] ?? ''));
    const la = new Map(); if (cle) for (const l of ctx.lignes()) if (!vide(l[cle])) { const k = repere(l[cle]); la.set(k, la.has(k) ? null : l); } const vues = new Map();
    for (const l of rangs) {
      const valeurs = {}, fautes = []; for (const { i, c, lire } of cols) { const b = l.v[i] ?? ''; if (b === '') { valeurs[c.id] = c.type === 'ouinon' ? false : null; continue; } const x = lire(b); if (x.e) fautes.push(`${c.nom} : ${x.e}`); else valeurs[c.id] = x.v; }
      if (cols.every(({ i }) => vide(l.v[i]))) continue; let deja;
      if (cle && !fautes.length) {
        const nom = champs.find((c) => c.id === cle).nom, k = vide(valeurs[cle]) ? '' : repere(valeurs[cle]);
        if (!k) fautes.push(T`« ${nom} » est vide : impossible de retrouver la ligne.`); else if (vues.has(k)) fautes.push(T`« ${valeurs[cle]} » est déjà à la ligne ${vues.get(k)} du fichier.`); else if (la.get(k) === null) fautes.push(T`Plusieurs lignes de la table ont « ${valeurs[cle]} ».`); else { vues.set(k, l.n); deja = la.get(k); }
      }
      if (fautes.length) { r.soucis.push([l.n, fautes.join(' ')]); continue; }
      if (deja) { const change = Object.fromEntries(Object.entries(valeurs).filter(([k, v]) => (vide(v) ? !vide(deja[k]) : typeof v === 'boolean' ? v !== !!deja[k] : v !== deja[k]))); if (Object.keys(change).length) r.maj.push({ id: deja.id, valeurs: change }); else r.pareilles++; } else r.ajouts.push(valeurs);
      for (const { c } of cols) if (c.requis && vide(valeurs[c.id])) r.manques.set(c.nom, (r.manques.get(c.nom) || 0) + 1);
    }
    // Un champ qui distingue chaque ligne et dont des valeurs sont déjà dans la table : sans doute les mêmes lignes.
    if (!cle && ctx.lignes().length) for (const { c } of cols.filter((x) => reperable(x.c))) { const t = ctx.lignes().map((l) => l[c.id]).filter((v) => !vide(v)).map(repere), s = new Set(t); if (s.size < t.length || !s.size) continue; const f = r.ajouts.map((v) => v[c.id]).filter((v) => !vide(v)).map(repere); if (new Set(f).size < f.length) continue; const n = f.filter((v) => s.has(v)).length; if (n > (r.double?.n || 0)) r.double = { n, c }; }
    return r;
  }
  const lignesDe = (n) => (n === 1 ? T`1 ligne` : T`${nombre(n)} lignes`);
  function bilan(r) {
    const n = r.ajouts.length + r.maj.length, morceaux = [r.ajouts.length || !n ? T`${lignesDe(r.ajouts.length)} à ajouter` : '', r.maj.length ? T`${lignesDe(r.maj.length)} à mettre à jour` : '', r.pareilles ? T`${lignesDe(r.pareilles)} sans changement` : '', r.soucis.length ? T`${lignesDe(r.soucis.length)} à corriger, non importées` : ''].filter(Boolean);
    return `<p class="total-d" role="status">${r.cols.length ? morceaux.join(', ') : T`Choisissez au moins un champ de destination.`}</p>
      ${r.double ? `<p class="note-d">${r.double.n === 1 ? T`1 ligne du fichier a un « ${esc(r.double.c.nom)} » déjà présent dans la table : elle sera en double.` : T`${nombre(r.double.n)} lignes du fichier ont un « ${esc(r.double.c.nom)} » déjà présent dans la table : elles seront en double.`} <button class="b petit" data-reperer="${esc(r.double.c.id)}">${T`Mettre à jour plutôt`}</button></p>` : ''}
      ${cle ? `<p class="aide">${T`Une case vide du fichier vide aussi la valeur dans la table. Les valeurs remplacées ne pourront pas être retrouvées.`}</p>` : ''}
      ${r.manques.size ? `<p class="aide">${T`Champs obligatoires laissés vides :`} ${[...r.manques].map(([nom, k]) => `${esc(nom)} (${nombre(k)})`).join(', ')}.</p>` : ''}
      ${r.soucis.length ? `<details class="soucis-d"${n ? '' : ' open'}><summary>${T`Voir ce qui est à corriger`}</summary><ul>${r.soucis.slice(0, 50).map(([l, t]) => `<li><b>${T`Ligne ${l}`}</b> ${esc(t)}</li>`).join('')}</ul>${r.soucis.length > 50 ? `<p class="aide">${T`Les 50 premières sont affichées.`}</p>` : ''}</details>` : ''}`;
  }
  const options = (o, v) => o.map(([k, t]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`).join('');
  function montrer() {
    const r = calculer(), tete = brutes()[0].v, n = r.ajouts.length + r.maj.length, exemples = (i) => corps().map((l) => l.v[i] ?? '').filter((x) => x !== '').slice(0, 3).map((x) => (typeof x === 'boolean' ? (x ? T`Oui` : T`Non`) : String(x).slice(0, 40))).join(', '), foyer = document.activeElement, ou = d.contains(foyer) && [...d.querySelectorAll('select, input')].indexOf(foyer), haut = $('.colonnes-d', d)?.scrollTop || 0;
    const sans = ctx.tous.filter((c) => !champs.includes(c)).map((c) => c.nom), reperes = r.cols.filter((x) => reperable(x.c)).map((x) => [x.c.id, T`Mettre à jour celles qui ont le même « ${x.c.nom} »`]);
    d.innerHTML = `${titre}<div class="source-d"><span class="piece">${ic('table')}${esc(lu.nom)}</span>${lu.feuilles.length > 1 ? `<label>${T`Feuille`} <select data-feuille>${options(lu.feuilles.map((f, i) => [String(i), f.nom]), String(feuille))}</select></label>` : ''}<label class="coche"><input type="checkbox" data-titres${titres ? ' checked' : ''}>${T`La première ligne contient les titres`}</label><button class="b petit" data-autre>${T`Changer de fichier`}</button></div>
      <div class="colonnes-d"><table><thead><tr><th>${T`Colonne du fichier`}</th><th>${T`Exemples`}</th><th>${T`Champ de la table`}</th></tr></thead><tbody>${place.map((id, i) => { const nom = titres && !vide(tete[i]) ? String(tete[i]) : T`Colonne ${lettre(i)}`; return `<tr${id ? '' : ' class="hors"'}><th scope="row">${esc(nom.slice(0, 80))}</th><td>${esc(exemples(i))}</td><td><select data-place="${i}" aria-label="${T`Champ pour « ${esc(nom.slice(0, 80))} »`}">${options([['', T`Ne pas importer`], ...champs.map((c) => [c.id, c.nom])], id)}</select></td></tr>`; }).join('')}</tbody></table></div>
      ${reperes.length && ctx.lignes().length ? `<label class="r deja-d"><span>${T`Lignes déjà présentes dans la table`}</span><select data-cle>${options([['', T`Tout ajouter comme de nouvelles lignes`], ...reperes], cle)}</select></label>` : ''}
      <div class="bilan-d">${bilan(r)}</div>
      ${sans.length ? `<p class="aide">${T`Non importables ici : ${esc(sans.join(', '))}. Les documents s’ajoutent ligne par ligne, et un nouveau champ demande une publication.`}</p>` : ''}
      <p class="aide">${T`Les lignes seront écrites tout de suite dans n8n, ${esc(ctx.lieu)}.`}${ctx.traite ? ` ${T`Elles ne lancent pas le processus.`}` : ''}</p>
      <div class="fin"><button class="b" data-fin>${T`Annuler`}</button><button class="b fort" data-ok${n ? '' : ' disabled'}>${n === 1 ? T`Importer 1 ligne` : T`Importer ${nombre(n)} lignes`}</button></div>`;
    $('.colonnes-d', d).scrollTop = haut; if (ou !== false && ou >= 0) d.querySelectorAll('select, input')[ou]?.focus({ preventScroll: true }); else $('[data-place]', d)?.focus({ preventScroll: true });
  }
  async function ecrire() {
    const { ajouts, maj } = calculer(), total = ajouts.length + maj.length, ids = []; let faits = 0, corriges = 0; if (!total || occupe) return; occupe = true; arret = false;
    d.innerHTML = `${titre}<p role="status" class="total-d"></p><progress max="${total}" value="0"></progress><div class="fin"><button class="b" data-arret>${T`Arrêter`}</button></div>`; const avancer = () => { $('.total-d', d).textContent = T`${nombre(faits)} lignes écrites sur ${nombre(total)}…`; $('progress', d).value = faits; }; avancer(); $('[data-arret]', d).focus();
    let faute = '';
    try {
      for (let i = 0; i < ajouts.length && !arret; i += PAR_ENVOI) { const r = await ctx.poster({ action: 'ajouter', lignes: ajouts.slice(i, i + PAR_ENVOI) }); ids.push(...r.lignes.map((l) => l.id)); faits += r.lignes.length; avancer(); }
      for (let i = 0; i < maj.length && !arret; i += PAR_ENVOI) { const r = await ctx.poster({ action: 'modifier', lignes: maj.slice(i, i + PAR_ENVOI) }); corriges += r.lignes.length; faits += r.lignes.length; avancer(); }
    } catch (e) { faute = e.message; }
    occupe = false; d.close(); const fait = [ids.length ? (ids.length === 1 ? T`1 ligne ajoutée` : T`${nombre(ids.length)} lignes ajoutées`) : '', corriges ? (corriges === 1 ? T`1 ligne mise à jour` : T`${nombre(corriges)} lignes mises à jour`) : ''].filter(Boolean).join(', ');
    const suite = faute ? T`L’import s’est arrêté : ${faute} Vérifiez la table avant de recommencer.` : arret && faits < total ? T`L’import a été arrêté avant la fin.` : faits < total ? T`Certaines lignes n’existaient plus dans la table.` : ids.length ? T`Les nouvelles lignes sont cochées : vous pouvez les supprimer si ce n’était pas le bon fichier.` : '';
    ctx.fini(ids, `${fait ? `${fait}. ` : ''}${suite}`.trim(), !!faute);
  }
  d.addEventListener('change', (ev) => {
    const x = ev.target.dataset, v = ev.target.value; if (ev.target.type === 'file') { recevoir(ev.target.files[0]); return; } if (!lu) return;
    if ('feuille' in x) { feuille = Number(v); associer(); } else if ('titres' in x) { titres = ev.target.checked; associer(); } else if ('cle' in x) cle = v; else if (x.place) { if (v) place = place.map((p) => (p === v ? '' : p)); place[x.place] = v; if (!place.includes(cle)) cle = ''; } else return; montrer();
  });
  d.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; const x = b.dataset; if ('modele' in x) ctx.modele(); if ('autre' in x) accueillir(); if (x.reperer) { cle = x.reperer; montrer(); } if ('ok' in x) ecrire(); if ('arret' in x) { arret = true; b.disabled = true; } });
  for (const t of ['dragover', 'dragleave', 'drop']) d.addEventListener(t, (ev) => { ev.preventDefault(); $('.depot', d)?.classList.toggle('vise', t === 'dragover'); if (t === 'drop') { if (ev.dataTransfer.files.length > 1) dire(T`Déposez un seul fichier à la fois.`, true); else recevoir(ev.dataTransfer.files[0]); } });
  accueillir();
}
