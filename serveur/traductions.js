// Translation check: node serveur/traductions.js. Lists the French texts without an English counterpart, and the translations no longer used.
const fs = require('fs'), path = require('path');
const { EN } = require('../public/en.js'), { MODELES } = require('../public/rendu.js');
const dossiers = [path.join(__dirname, '../public'), __dirname], cles = new Set(Object.values(MODELES).flat());

// Moves to the end of a template literal and returns its key; nested templates are read in turn.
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
// The import readers have their own folder.
dossiers.push(path.join(__dirname, "importer"));
for (const d of dossiers) for (const f of fs.readdirSync(d)) {
  if (!f.endsWith('.js') || ['en.js', 'traductions.js', 'langue.js'].includes(f)) continue;
  const s = fs.readFileSync(path.join(d, f), 'utf8');
  for (const m of s.matchAll(/(?:\bT|\btr\(app\)|\btraduire\([\w.]+\))`/g)) cles.add(gabarit(s, m.index + m[0].length)[0]);
}
cles.delete('((?:[^'); // regular expression from agent.js, not a text
const manquantes = [...cles].filter((k) => !(k in EN)), inutiles = Object.keys(EN).filter((k) => !cles.has(k));
const trous = Object.entries(EN).filter(([k, v]) => String(k.match(/\{\d\}/g)?.sort()) !== String(v.match(/\{\d\}/g)?.sort())).map(([k]) => k);
if (process.argv[2] === '--json') console.log(JSON.stringify(manquantes, null, 0));
else { for (const [t, l] of [['Without a translation', manquantes], ['No longer used', inutiles], ['Different {0} placeholders', trous]]) if (l.length) console.log(`${t}:\n${l.map((x) => `  ${x}`).join('\n')}`); if (!manquantes.length && !trous.length) console.log(`${cles.size} texts, all translated.`); }
process.exitCode = manquantes.length || trous.length ? 1 : 0;
