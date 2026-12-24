// Clips audio avec les voix françaises et anglaises du Mac : rien ne sort de l'ordinateur, aucun coût.
const { T } = require('./langue');
const { execFile } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const lancer = (cmd, args) => new Promise((ok, non) => { execFile(cmd, args, { timeout: 60000, maxBuffer: 5e6 }, (e, out) => (e ? non(e) : ok(out))); });
// Le Mac propose aussi des voix fantaisie en anglais : on ne garde que les voix naturelles.
const ANGLAISES = /^(Daniel|Kate|Samantha|Eddy|Flo|Reed|Sandy|Shelley)\b/;
let connues;
async function voix() {
  if (process.platform !== 'darwin') return [];
  connues ||= (await lancer('say', ['-v', '?'])).split('\n').map((l) => /^(.+?)\s+(fr_FR|fr_CA|en_GB|en_US)\s+#/.exec(l)).filter((m) => m && (m[2].startsWith('fr') || ANGLAISES.test(m[1]))).map(([, id, langue]) => ({ id: id.trim(), nom: `${id.replace(/\s*\(.*$/, '').trim()}${{ fr_CA: ' (Canada)', en_US: ' (US)', en_GB: ' (UK)' }[langue] || ''}`, langue: langue.slice(0, 2) }));
  return connues;
}
async function clip({ texte, voix: v, vitesse }) {
  const t = String(texte || '').trim().slice(0, 5000); if (!t) throw new Error(T`Écrivez le texte à lire.`);
  if (!(await voix()).some((x) => x.id === v)) throw new Error(T`Cette voix n’existe pas sur ce Mac.`);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'voix-'));
  try {
    fs.writeFileSync(path.join(d, 't.txt'), t);
    await lancer('say', ['-v', v, '-r', String({ lente: 140, normale: 175, rapide: 215 }[vitesse] || 175), '-f', path.join(d, 't.txt'), '-o', path.join(d, 's.aiff')]);
    await lancer('afconvert', ['-f', 'm4af', '-d', 'aac', path.join(d, 's.aiff'), path.join(d, 's.m4a')]);
    return { audio: fs.readFileSync(path.join(d, 's.m4a')).toString('base64'), type: 'audio/mp4' };
  } catch { throw new Error(T`Le Mac n’a pas pu créer ce clip audio.`); } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
module.exports = { voix, clip };
