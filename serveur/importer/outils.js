// Lecture des fichiers déposés : octets, XML, ZIP, CAB. Ils viennent d'ailleurs : tout est borné, rien n'est exécuté.
const zlib = require('zlib');
const { T } = require('../langue');
const MAX = 40e6, MAX_FICHIERS = 3000;
class Illisible extends Error {}

// Nintex écrit en UTF-16, d'autres outils réenregistrent en UTF-8 ou en Windows-1252.
function decoder(o) {
  const lire = (e, b, strict) => new TextDecoder(e, { fatal: !!strict }).decode(b).replace(/^\uFEFF/, '');
  if (o[0] === 0xff && o[1] === 0xfe) return lire('utf-16le', o);
  if (o[0] === 0xfe && o[1] === 0xff) return lire('utf-16be', o);
  const tete = o.subarray(0, 200); let pairs = 0, impairs = 0;
  tete.forEach((b, i) => { if (!b) { if (i % 2) impairs++; else pairs++; } });
  if (impairs > tete.length * 0.3) return lire('utf-16le', o);
  if (pairs > tete.length * 0.3) return lire('utf-16be', o);
  try { return lire('utf-8', o, true); } catch { return lire('windows-1252', o); }
}

const NOMMEES = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&', nbsp: ' ' };
const entites = (s) => (s.includes('&') ? s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (tout, h, d, n) => {
  if (n) return NOMMEES[n] ?? tout;
  const c = h ? parseInt(h, 16) : Number(d); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : '';
}) : s);

// Un élément : n (nom sans préfixe), a (attributs sans préfixe), e (enfants), t (texte). Une DTD est ignorée, donc aucune entité externe.
function lireXml(s) {
  const racine = { n: '', a: {}, e: [], t: '' }, pile = [racine];
  const haut = () => pile[pile.length - 1], local = (x) => x.slice(x.indexOf(':') + 1);
  let i = 0, total = 0;
  while (i < s.length) {
    const d = s.indexOf('<', i);
    if (d < 0) { haut().t += entites(s.slice(i)); break; }
    if (d > i) haut().t += entites(s.slice(i, d));
    if (s.startsWith('<!--', d)) { const f = s.indexOf('-->', d + 4); if (f < 0) break; i = f + 3; continue; }
    if (s.startsWith('<![CDATA[', d)) { const f = s.indexOf(']]>', d + 9); haut().t += s.slice(d + 9, f < 0 ? undefined : f); if (f < 0) break; i = f + 3; continue; }
    if (s.startsWith('<?', d)) { const f = s.indexOf('?>', d + 2); if (f < 0) break; i = f + 2; continue; }
    if (s.startsWith('<!', d)) { let p = 0, j = d + 2; for (; j < s.length; j++) { if (s[j] === '[') p++; else if (s[j] === ']') p--; else if (s[j] === '>' && p <= 0) break; } i = j + 1; continue; }
    if (s[d + 1] === '/') {
      const f = s.indexOf('>', d); if (f < 0) break;
      const nom = local(s.slice(d + 2, f).trim());
      if (pile.length < 2 || haut().n !== nom) throw new Illisible(T`Ce fichier n’est pas un document XML complet.`);
      pile.pop(); i = f + 1; continue;
    }
    let j = d + 1; while (j < s.length && !/[\s/>]/.test(s[j])) j++;
    const el = { n: local(s.slice(d + 1, j)), a: {}, e: [], t: '' };
    if (!el.n || ++total > 600000 || pile.length > 1500) throw new Illisible(T`Ce fichier n’est pas un document XML complet.`);
    for (;;) {
      while (/\s/.test(s[j] || '')) j++;
      if (j >= s.length) throw new Illisible(T`Ce fichier n’est pas un document XML complet.`);
      if (s[j] === '>') { haut().e.push(el); pile.push(el); j++; break; }
      if (s[j] === '/') { haut().e.push(el); j = s.indexOf('>', j) + 1; if (!j) j = s.length; break; }
      let k = j; while (k < s.length && !/[\s=>]/.test(s[k])) k++;
      const cle = s.slice(j, k); while (/\s/.test(s[k] || '')) k++;
      if (s[k] !== '=') { j = k === j ? k + 1 : k; continue; }
      k++; while (/\s/.test(s[k] || '')) k++;
      const g = s[k], f = g === '"' || g === "'" ? s.indexOf(g, k + 1) : -1;
      if (f < 0) throw new Illisible(T`Ce fichier n’est pas un document XML complet.`);
      if (!/^xmlns(:|$)/.test(cle)) el.a[local(cle)] = entites(s.slice(k + 1, f));
      j = f + 1;
    }
    i = j;
  }
  if (pile.length > 1) throw new Illisible(T`Ce fichier n’est pas un document XML complet.`);
  return racine;
}
const enfants = (el, ...n) => (el ? el.e.filter((x) => n.includes(x.n)) : []);
const enfant = (el, ...chemin) => chemin.reduce((x, n) => x && x.e.find((y) => y.n === n), el);
const contenu = (el, ...chemin) => (enfant(el, ...chemin)?.t || '').trim();
function tous(el, n, sortie = []) { const pile = el ? [...el.e].reverse() : []; while (pile.length) { const x = pile.pop(); if (x.n === n) sortie.push(x); for (let i = x.e.length - 1; i >= 0; i--) pile.push(x.e[i]); } return sortie; }

// Archive ZIP : lecture par le répertoire central, sans rien écrire sur le disque.
function lireZip(o) {
  const mal = () => new Illisible(T`Cette archive est abîmée ou protégée par un mot de passe.`);
  let f = -1; for (let i = o.length - 22; i >= Math.max(0, o.length - 65600); i--) if (o.readUInt32LE(i) === 0x06054b50) { f = i; break; }
  if (f < 0) throw mal();
  const n = o.readUInt16LE(f + 10), sortie = []; let p = o.readUInt32LE(f + 16), total = 0;
  if (n > MAX_FICHIERS) throw new Illisible(T`Cette archive est trop grande.`);
  for (let i = 0; i < n; i++) {
    if (p + 46 > o.length || o.readUInt32LE(p) !== 0x02014b50) throw mal();
    const drapeau = o.readUInt16LE(p + 8), mode = o.readUInt16LE(p + 10), serre = o.readUInt32LE(p + 20), long = o.readUInt16LE(p + 28), debut = o.readUInt32LE(p + 42);
    const nom = o.toString('utf8', p + 46, p + 46 + long); p += 46 + long + o.readUInt16LE(p + 30) + o.readUInt16LE(p + 32);
    if (nom.endsWith('/')) continue;
    if (drapeau & 1) throw mal();
    if (debut + 30 > o.length || o.readUInt32LE(debut) !== 0x04034b50) throw mal();
    const d = debut + 30 + o.readUInt16LE(debut + 26) + o.readUInt16LE(debut + 28), brut = o.subarray(d, d + serre);
    let octets; const reste = MAX - total;
    if (reste <= 0) throw new Illisible(T`Cette archive est trop grande.`);
    try { octets = mode === 0 ? brut : mode === 8 ? zlib.inflateRawSync(brut, { maxOutputLength: reste }) : null; } catch (e) { throw e.code === 'ERR_BUFFER_TOO_LARGE' ? new Illisible(T`Cette archive est trop grande.`) : mal(); }
    if (!octets) continue;
    total += octets.length; sortie.push({ nom, octets });
  }
  return sortie;
}

// Archive CAB : le format des modèles InfoPath (.xsn).
function lireCab(o) {
  const mal = () => new Illisible(T`Cette archive est abîmée ou protégée par un mot de passe.`);
  try {
    const debutFichiers = o.readUInt32LE(16), dossiers = o.readUInt16LE(26), fichiers = o.readUInt16LE(28), drapeaux = o.readUInt16LE(30);
    let p = 36, rDossier = 0, rBloc = 0;
    if (drapeaux & 4) { const r = o.readUInt16LE(36); rDossier = o[38]; rBloc = o[39]; p = 40 + r; }
    if (drapeaux & 3 || dossiers > 50 || fichiers > MAX_FICHIERS) throw mal();
    let total = 0; const flots = [];
    for (let i = 0; i < dossiers; i++, p += 8 + rDossier) {
      let q = o.readUInt32LE(p); const blocs = o.readUInt16LE(p + 4), genre = o.readUInt16LE(p + 6) & 15, morceaux = [];
      if (genre > 1) throw new Illisible(T`Ce modèle InfoPath est compressé dans un format que le studio ne sait pas lire. Ouvrez-le dans InfoPath, choisissez « Exporter les fichiers source », puis déposez ces fichiers dans une archive ZIP.`);
      let avant = Buffer.alloc(0);
      for (let b = 0; b < blocs; b++) {
        const serre = o.readUInt16LE(q + 4), long = o.readUInt16LE(q + 6), brut = o.subarray(q + 8 + rBloc, q + 8 + rBloc + serre); q += 8 + rBloc + serre;
        const clair = genre === 0 ? brut : zlib.inflateRawSync(brut.subarray(2), { dictionary: avant, maxOutputLength: 65536 });
        total += long; if (total > MAX) throw new Illisible(T`Cette archive est trop grande.`);
        morceaux.push(clair); avant = clair.subarray(-32768);
      }
      flots.push(Buffer.concat(morceaux));
    }
    const sortie = []; let q = debutFichiers;
    for (let i = 0; i < fichiers; i++) {
      const taille = o.readUInt32LE(q), debut = o.readUInt32LE(q + 4), d = o.readUInt16LE(q + 8), f = o.indexOf(0, q + 16);
      sortie.push({ nom: o.toString('latin1', q + 16, f), octets: (flots[d] || Buffer.alloc(0)).subarray(debut, debut + taille) }); q = f + 1;
    }
    return sortie;
  } catch (e) { throw e instanceof Illisible ? e : mal(); }
}

// Un message mis en forme devient un texte lisible.
const brut = (h) => { const s = String(h ?? ''); return entites((/<[a-z!/][^>]*>/i.test(s) ? s.replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, '').replace(/\s*\n\s*/g, ' ').replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n').replace(/<[^>]*>/g, '') : s)).replace(/[\u200b\ufeff\r]/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim(); };
// Noms internes de SharePoint : « Order_x0020_Number ».
const lisible = (v) => String(v ?? '').replace(/_x([0-9a-f]{4})_/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).trim();
const espacer = (v) => { const s = lisible(v).replace(/[_]+/g, ' ').replace(/([a-zà-ÿ0-9])([A-ZÀ-Þ])/g, '$1 $2').replace(/\s+/g, ' ').trim(); return s && s[0].toUpperCase() + s.slice(1); };
const SECRET = /pass(word|wd)?\b|mot.?de.?passe|secret|token|jeton|api.?key|client.?key|credential|authorization|connection.?string/i;

module.exports = { Illisible, decoder, lireXml, lireZip, lireCab, enfant, enfants, contenu, tous, brut, lisible, espacer, SECRET };
