// Runs the trials one after the other: `npm test`, or `npm test -- grille pages` for some of them.
// Each trial starts its own studio with an empty folder, a simulated n8n and a simulated AI. Your data is never read.
// A trial that fails is run a second time, because it drives a real browser; the summary says when that was needed.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const S = import.meta.dirname, DELAI = 6 * 60000, voulus = process.argv.slice(2);
const tous = fs.readdirSync(S).filter((x) => x.endsWith('.essai.mjs')).map((x) => x.slice(0, -10)).sort();
const inconnus = voulus.filter((x) => !tous.includes(x)); if (inconnus.length) { console.error(`Unknown: ${inconnus.join(', ')}. Available: ${tous.join(', ')}`); process.exit(2); }
fs.mkdirSync(path.join(S, 'sortie', 'vues'), { recursive: true });
for (const port of [8097, 8099, 5699, 8443, 9336]) if (await fetch(`http://127.0.0.1:${port}/`).then(() => true, (e) => e.cause?.code !== 'ECONNREFUSED')) { console.error(`Port ${port} is in use. Stop the program that uses it, then start again.`); process.exit(2); }

let enCours = null; const arreter = (p = enCours) => { try { if (p) process.kill(-p.pid, 'SIGKILL'); } catch { /* already gone */ } };
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { arreter(); process.exit(130); });
const lancer = (args) => new Promise((fin) => {
  // Its own process group, so that the studio and the browser it started stop with it.
  const p = enCours = spawn(process.execPath, args, { cwd: S, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }); let texte = ''; const t = setTimeout(() => { texte += '\nSTOPPED too long'; arreter(p); }, DELAI);
  for (const f of [p.stdout, p.stderr]) f.on('data', (d) => { texte += d; });
  p.on('exit', () => setTimeout(() => arreter(p), 100)); p.on('close', (code) => { clearTimeout(t); enCours = null; fin({ bon: code === 0 && !/^(FAIL|STOPPED|ERROR)\b/m.test(texte), texte, nombre: (texte.match(/^ok\b/gm) || []).length }); });
});
const soucis = [], repris = []; let total = 0;
for (const nom of voulus.length ? voulus : tous) {
  const t0 = Date.now(), f = path.join(S, `${nom}.essai.mjs`); let r = await lancer([f]);
  if (!r.bon) { console.log(`--- ${nom}: first run\n${r.texte.split('\n').filter((l) => !/^ok\b/.test(l)).join('\n').slice(0, 6000)}`); r = await lancer([f]); if (r.bon) repris.push(nom); }
  total += r.nombre; console.log(`${r.bon ? 'ok  ' : 'FAIL'} ${nom}: ${r.nombre} checks, ${Math.round((Date.now() - t0) / 1000)} s`);
  if (!r.bon) { soucis.push(nom); console.log(r.texte.split('\n').filter((l) => !/^ok\b/.test(l)).join('\n').slice(0, 6000)); }
}
if (repris.length) console.log(`Passed on the second run only: ${repris.join(', ')}`);
console.log(soucis.length ? `Failed: ${soucis.join(', ')}` : `All good: ${total} checks`); process.exit(soucis.length ? 1 : 0);
