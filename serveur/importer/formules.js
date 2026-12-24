// Formules des autres systèmes : « ${montant > 1000 && urgent} » (BPMN) et « @greater(item()?['Montant'], 1000) » (Power Automate).
// Rend une condition pour Flux.brancher, ou null quand la formule dépasse ce que le studio sait dire. Rien n'est évalué.
const OPS = { '==': 'egal', '=': 'egal', '!=': 'different', '<>': 'different', '≠': 'different', '>=': 'supegal', '≥': 'supegal', '<=': 'infegal', '≤': 'infegal', '>': 'superieur', '<': 'inferieur', eq: 'egal', ne: 'different', gt: 'superieur', lt: 'inferieur', ge: 'supegal', le: 'infegal' };
const JETON = /\s*(?:("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\d[\d\u00a0\u202f ]*(?:[.,]\d+)?)|(&&|\|\||==|!=|<>|>=|<=|[=<>≥≤≠!()])|([\p{L}_$][\p{L}\p{N}_$.\-]*))/uy;

function lire(texte, ref, { libre = false } = {}) {
  let s = String(texte ?? '').trim().replace(/^[$#]\{([\s\S]*)\}$/, '$1').replace(/^=\s*/, '').trim();
  if (libre) s = s.replace(/\s*\?+\s*$/, '');
  s = s.replace(/[\w.]*getVariable\(\s*["']([^"']+)["']\s*\)/g, '$1').replace(/\b(true|false|null)\b/gi, (x) => `"${x.toLowerCase()}"`);
  if (!s || s.length > 500) return null;
  const j = []; JETON.lastIndex = 0;
  while (JETON.lastIndex < s.length) {
    const p = JETON.lastIndex, m = JETON.exec(s); if (!m) { if (/^[\s€$£%]*$/.test(s.slice(p))) break; return null; }
    if (m[1]) j.push({ t: 'v', x: m[1].slice(1, -1) }); else if (m[2]) j.push({ t: 'v', x: m[2].replace(/[\s\u00a0\u202f]/g, ''), n: true }); else if (m[3]) j.push({ t: 'o', x: m[3] });
    else {
      const mot = m[4], bas = mot.toLowerCase(), avant = j[j.length - 1];
      if (['and', 'et'].includes(bas)) j.push({ t: 'o', x: '&&' }); else if (['or', 'ou'].includes(bas)) j.push({ t: 'o', x: '||' }); else if (bas === 'not') j.push({ t: 'o', x: '!' });
      else if (Object.hasOwn(OPS, bas)) j.push({ t: 'o', x: bas });
      else if (avant?.t === 'i') { if (!libre) return null; avant.x += ` ${mot}`; } else if (avant?.t === 'v') { if (!libre || !avant.n) return null; } else j.push({ t: 'i', x: mot });
    }
  }
  let i = 0, bon = true; const est = (x) => j[i]?.t === 'o' && j[i].x === x;
  const valeur = () => { const k = j[i++]; if (!k || k.t === 'o') { bon = false; return ''; } return k.t === 'i' ? ref(libre ? k.x : k.x.split('.').pop()) : k.x; };
  const atome = () => {
    if (est('!')) { i++; return { non: atome() }; }
    if (est('(')) { i++; const x = ou(); if (!est(')')) bon = false; i++; return x; }
    const nu = j[i]?.t === 'i', g = valeur(), o = j[i]?.t === 'o' && Object.hasOwn(OPS, j[i].x) && OPS[j[i].x];
    if (!o) { if (!nu || libre) bon = false; return { g, o: 'egal', d: 'true' }; }
    i++; return { g, o, d: valeur() };
  };
  const chaine = (op, cle, sous) => () => { const l = [sous()]; while (bon && est(op)) { i++; l.push(sous()); } return l.length > 1 ? { [cle]: l } : l[0]; };
  const et = chaine('&&', 'et', atome), ou = chaine('||', 'ou', et), r = ou();
  return bon && i >= j.length ? r : null;
}

/* ---------- Power Automate ---------- */
// Arbre d'une expression : { f, a, c } pour un appel et ses accès, { v } pour une valeur.
function arbre(s) {
  let i = 0; const mal = () => { throw new Error('formule'); }, blancs = () => { while (/\s/.test(s[i] || '')) i++; };
  const lireUn = (prof) => {
    if (prof > 60) mal(); blancs();
    if (s[i] === "'") { let v = ''; i++; for (;;) { if (i >= s.length) mal(); if (s[i] === "'") { if (s[i + 1] === "'") { v += "'"; i += 2; continue; } i++; break; } v += s[i++]; } return { v }; }
    const n = /^-?\d+(\.\d+)?/.exec(s.slice(i, i + 40)); if (n) { i += n[0].length; return { v: n[0] }; }
    const f = /^[a-z_][\w]*/i.exec(s.slice(i, i + 80)); if (!f) mal(); i += f[0].length; blancs();
    if (s[i] !== '(') { if (/^(true|false)$/i.test(f[0])) return { v: f[0].toLowerCase() }; if (/^null$/i.test(f[0])) return { v: '' }; mal(); }
    i++; const x = { f: f[0].toLowerCase(), a: [], c: [] }; blancs();
    while (s[i] !== ')') { x.a.push(lireUn(prof + 1)); blancs(); if (s[i] === ',') i++; else if (s[i] !== ')') mal(); }
    i++;
    for (;;) { blancs(); if (s[i] === '?') i++; if (s[i] === '[') { i++; const k = lireUn(prof + 1); blancs(); if (s[i] !== ']') mal(); i++; x.c.push(String(k.v ?? '')); } else if (s[i] === '.') { const m = /^\.([\w]+)/.exec(s.slice(i, i + 80)); if (!m) mal(); i += m[0].length; x.c.push(m[1]); } else break; }
    return x;
  };
  try { const r = lireUn(0); blancs(); return i < s.length ? null : r; } catch { return null; }
}
const COMPARER = { equals: 'egal', greater: 'superieur', less: 'inferieur', greaterorequals: 'supegal', lessorequals: 'infegal', contains: 'contient', startswith: 'commence', endswith: 'finit' };
module.exports = { lire, arbre, COMPARER };
