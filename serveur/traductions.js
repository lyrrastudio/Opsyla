// Contrôle des traductions : node serveur/traductions.js. Liste les textes français sans équivalent anglais, et les traductions qui ne servent plus.
const fs = require('fs'), path = require('path');
const { EN } = require('../public/en.js'), { MODELES } = require('../public/rendu.js');
const dossiers = [path.join(__dirname, '../public'), __dirname], cles = new Set(Object.values(MODELES).flat());

// Avance jusqu'à la fin d'un gabarit et rend sa clé ; les gabarits imbriqués sont lus à leur tour.
function gabarit(s, i) {
  let cle = '', n = 0;
  while (s[i] !== '`') {
    if (s[i] === '\\') { cle += s[i + 1]; i += 2; continue; }
    if (s.startsWith('${', i)) { i = code(s, i + 2); cle += `{${n++}}`; continue; }
    cle += s[i++];
  }
  return [cle, i + 1];
}
function code(s, i) {
  for (let prof = 0; i < s.length;) {
    if (s[i] === "'" || s[i] === '"') { const q = s[i++]; while (s[i] !== q) i += s[i] === '\\' ? 2 : 1; i++; continue; }
    if (s[i] === '`') { i = gabarit(s, i + 1)[1]; continue; }
    if (s[i] === '{') prof++; if (s[i] === '}' && prof-- === 0) return i + 1;
    i++;
  }
  return i;
}
// Les lecteurs d’import ont leur propre dossier.
dossiers.push(path.join(__dirname, "importer"));
for (const d of dossiers) for (const f of fs.readdirSync(d)) {
  if (!f.endsWith('.js') || ['en.js', 'traductions.js', 'langue.js'].includes(f)) continue;
  const s = fs.readFileSync(path.join(d, f), 'utf8');
  for (const m of s.matchAll(/(?:\bT|\btr\(app\)|\btraduire\([\w.]+\))`/g)) cles.add(gabarit(s, m.index + m[0].length)[0]);
}
cles.delete('((?:[^'); // expression régulière d'agent.js, pas un texte
const manquantes = [...cles].filter((k) => !(k in EN)), inutiles = Object.keys(EN).filter((k) => !cles.has(k));
const trous = Object.entries(EN).filter(([k, v]) => String(k.match(/\{\d\}/g)?.sort()) !== String(v.match(/\{\d\}/g)?.sort())).map(([k]) => k);
if (process.argv[2] === '--json') console.log(JSON.stringify(manquantes, null, 0));
else { for (const [t, l] of [['Sans traduction', manquantes], ['Ne sert plus', inutiles], ['Repères {0} différents', trous]]) if (l.length) console.log(`${t} :\n${l.map((x) => `  ${x}`).join('\n')}`); if (!manquantes.length && !trous.length) console.log(`${cles.size} textes, tous traduits.`); }
process.exitCode = manquantes.length || trous.length ? 1 : 0;
