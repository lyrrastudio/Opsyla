// Backups of the studio's data folder: one every night, more on demand, and one before each restoration.
// The rows typed in the applications are not here: they live in n8n and are backed up with it.
const { T } = require('./langue');
const fs = require('fs'), path = require('path');
const GARDE = 30 * 24 * 3600e3, MINIMUM = 3, HEURE_NUIT = 2, FORME = /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}(-\d+)?$/, FICHE = 'sauvegarde.json';
// Open sessions are worth nothing later. The others are never brought back: they follow the n8n linked today.
const SANS = new Set(['sessions.json', 'sauvegardes']), RENDUS = ['apps', 'comptes', 'demandes', 'depots', 'fichiers', 'images', 'corbeille', 'dossiers.json', 'groupes.json', 'sources.json', 'equipe.json'];
// These files never change once written: a second name is enough, it takes no room.
const IMMUABLES = new Set(['fichiers', 'images']);
const pause = () => new Promise((s) => setImmediate(s)), deux = (n) => String(n).padStart(2, '0');
const nomDe = (d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}_${deux(d.getHours())}-${deux(d.getMinutes())}-${deux(d.getSeconds())}`;

// File by file, on the main thread: the studio cannot be writing a file while it is being copied.
async function copier(de, vers, lier) {
  const s = fs.lstatSync(de, { throwIfNoEntry: false }); if (!s) return; // removed in the meantime
  if (s.isDirectory()) { fs.mkdirSync(vers, { recursive: true, mode: 0o700 }); for (const n of fs.readdirSync(de)) await copier(path.join(de, n), path.join(vers, n), lier); return; }
  if (!s.isFile() || de.endsWith('.tmp')) return;
  if (lier) try { fs.linkSync(de, vers); return; } catch { /* another disk: copied */ }
  try { fs.copyFileSync(de, vers, fs.constants.COPYFILE_FICLONE); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  await pause();
}

module.exports = function sauvegardes({ donnees, dossier = path.join(donnees, 'sauvegardes'), Erreur, maintenant = () => new Date() }) {
  let occupe = null, souci = '';
  const place = (nom) => { if (!FORME.test(nom) || !fs.existsSync(path.join(dossier, nom, FICHE))) throw new Erreur(404, T`Cette sauvegarde n’existe plus.`); return path.join(dossier, nom); };
  const liste = () => { let l = []; try { l = fs.readdirSync(dossier); } catch { /* none yet */ } return l.filter((n) => FORME.test(n)).flatMap((n) => { try { return [{ ...JSON.parse(fs.readFileSync(path.join(dossier, n, FICHE), 'utf8')), id: n }]; } catch { return []; } }).sort((a, b) => Date.parse(b.le) - Date.parse(a.le)); };
  const seul = async (quoi, fn) => { if (occupe) throw new Erreur(409, T`Une sauvegarde est déjà en cours. Recommencez dans un instant.`); occupe = quoi; try { return await fn(); } finally { occupe = null; } };

  async function copie(motif) {
    const d = maintenant(); fs.mkdirSync(dossier, { recursive: true, mode: 0o700 });
    for (const n of fs.readdirSync(dossier)) if (n.startsWith('.en-cours-')) fs.rmSync(path.join(dossier, n), { recursive: true }); // left by a sudden stop
    const attente = path.join(dossier, `.en-cours-${nomDe(d)}`); fs.mkdirSync(attente, { mode: 0o700 });
    for (const n of fs.readdirSync(donnees)) if (!SANS.has(n) && !n.startsWith('.') && path.join(donnees, n) !== dossier) await copier(path.join(donnees, n), path.join(attente, n), IMMUABLES.has(n));
    const fiche = { le: d.toISOString(), motif, apps: fs.readdirSync(path.join(attente, 'apps')).filter((x) => x.endsWith('.json')).length };
    fs.writeFileSync(path.join(attente, FICHE), JSON.stringify(fiche), { mode: 0o600 });
    // It only takes its name once complete: a half backup is never offered.
    let nom = nomDe(d), k = 2; while (fs.existsSync(path.join(dossier, nom))) nom = `${nomDe(d)}-${k++}`; fs.renameSync(attente, path.join(dossier, nom));
    for (const x of liste().slice(MINIMUM)) if (x.id !== nom && d - Date.parse(x.le) > GARDE) fs.rmSync(path.join(dossier, x.id), { recursive: true });
    souci = ''; return { ...fiche, id: nom };
  }
  const creer = (motif = 'main') => seul('copie', () => copie(motif));

  // The computer may have been asleep at that hour: the night's backup is then made as soon as it wakes up.
  const due = () => { const d = maintenant(), seuil = new Date(d); seuil.setHours(HEURE_NUIT, 0, 0, 0); if (d < seuil) seuil.setDate(seuil.getDate() - 1); return !liste().some((x) => x.motif === 'nuit' && Date.parse(x.le) >= +seuil); };
  async function veiller() { if (occupe || !due()) return; try { await creer('nuit'); } catch (e) { souci = e.message; console.error('backup', e.message); } }

  async function restaurer(nom, apres) {
    const source = place(nom);
    return seul('retour', async () => {
      const avant = await copie('avant'), neuf = (n) => path.join(donnees, `.neuf-${n}`), vieux = (n) => path.join(donnees, `.vieux-${n}`), la = (n) => path.join(donnees, n), faits = [];
      for (const n of RENDUS) for (const p of [neuf(n), vieux(n)]) if (fs.existsSync(p)) fs.rmSync(p, { recursive: true });
      // Everything is laid out beside the current files first: the exchange itself is a series of renames, undone if one fails.
      for (const n of RENDUS) if (fs.existsSync(path.join(source, n))) await copier(path.join(source, n), neuf(n), IMMUABLES.has(n));
      try {
        for (const n of RENDUS) { faits.push(n); if (fs.existsSync(la(n))) fs.renameSync(la(n), vieux(n)); if (fs.existsSync(neuf(n))) fs.renameSync(neuf(n), la(n)); }
        for (const n of ['apps', 'comptes', 'fichiers', 'images', 'depots']) fs.mkdirSync(la(n), { recursive: true, mode: 0o700 });
        apres();
      } catch (e) {
        for (const n of faits.reverse()) if (fs.existsSync(vieux(n))) { if (fs.existsSync(la(n))) fs.rmSync(la(n), { recursive: true }); fs.renameSync(vieux(n), la(n)); }
        try { apres(); } catch { /* the first error is the one to show */ }
        throw e;
      }
      for (const n of RENDUS) if (fs.existsSync(vieux(n))) fs.rmSync(vieux(n), { recursive: true });
      return { avant: avant.id };
    });
  }
  return {
    creer, veiller, restaurer, enRetour: () => occupe === 'retour',
    montrer: () => ({ dossier, liste: liste(), souci }),
    demarrer() { setTimeout(veiller, 60e3).unref(); setInterval(veiller, 600e3).unref(); },
  };
};
