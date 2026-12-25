// Organizing applications: duplicate, archive, restore, delete. The n8n tables are never erased.
const { T } = require('./langue');
const fs = require('fs'), path = require('path');

module.exports = function rangement({ quitter, images, donnees, Erreur, lire, ecrire, creer, fiches, ailleurs, enTraitement, appeler, lisible }) {
  const CORBEILLE = path.join(donnees, 'corbeille');
  const principale = (id) => { const f = lire(id); if (f.racine) throw new Erreur(400, T`Ce geste se fait depuis la branche principale.`); return f; };
  // The application and its test branches move together.
  const famille = (id) => [principale(id), ...fiches().filter((f) => f.racine === id)];
  const workflows = (f) => (ailleurs(f) ? [] : [...Object.values(f.n8n?.workflows || {}), f.n8n?.grille?.id].filter(Boolean));
  const absent = (e) => /not found|introuvable|archiv|not (published|active)/i.test(e.message);
  async function chacun(fs_, fn) {
    if (fs_.some((f) => enTraitement.has(f.brouillon.id))) throw new Erreur(409, T`Une publication est déjà en cours.`);
    for (const f of fs_) enTraitement.add(f.brouillon.id);
    try { await fn(); } finally { for (const f of fs_) enTraitement.delete(f.brouillon.id); }
  }
  const arreter = async (f, aussi) => { for (const w of workflows(f)) for (const outil of ['unpublish_workflow', ...(aussi ? [aussi] : [])]) await appeler(outil, { workflowId: w }).catch((e) => { if (!absent(e)) lisible(502)(e); }); };

  return {
    // An identifier already used by a deleted application is not reused: its tables still exist in n8n.
    pris: (id) => fs.existsSync(path.join(CORBEILLE, id)),
    dupliquer(id, email) {
      const { brouillon: b, racine } = lire(id), noms = new Set(fiches().map((f) => f.brouillon.nom)); let nom = T`${b.nom.slice(0, 48)} (copie)`, n = 2;
      while (noms.has(nom)) nom = T`${b.nom.slice(0, 48)} (copie ${n++})`;
      const neuve = creer({ ...b, nom }, email).brouillon.id; if (b.images) images.copier(racine || id, neuve); return { id: neuve, nom };
    },
    // Archived: the application closes and its processes stop, everything can be restored.
    async archiver(id) { const l = famille(id); await chacun(l, async () => { for (const f of l) await arreter(f); const quand = new Date().toISOString(); for (const f of l) ecrire({ ...lire(f.brouillon.id), archivee: quand }); }); return {}; },
    async remettre(id) {
      const l = famille(id);
      await chacun(l, async () => {
        for (const f of l) if (f.publie) for (const w of workflows(f)) await appeler('publish_workflow', { workflowId: w, name: 'Remise en service' }).then((r) => { if (r?.success === false) throw new Error(r.error || r.reason || T`raison inconnue`); }).catch(lisible(502));
        for (const f of l) { const g = lire(f.brouillon.id); delete g.archivee; ecrire(g); }
      });
      return {};
    },
    // A single branch goes offline: its workflows stop, its tables and its draft stay. The grid's workflow is installed again when needed.
    async depublier(id) {
      const f = lire(id); if (!f.publie) throw new Erreur(409, T`Cette branche n’est pas publiée.`);
      await chacun([f], async () => {
        await arreter(f); const g = lire(id); if (g.n8n?.grille) g.n8n.grille = { id: g.n8n.grille.id };
        Object.assign(g, { publie: null, publieLe: null, iaPubliee: null, publieReel: null, publieCommit: null, publieSur: null, publieEnv: null, depublieLe: new Date().toISOString() }); ecrire(g);
      });
    },
    // Deleted: the workflows are archived in n8n, and everything the studio kept goes to the trash.
    async supprimer(id, nom) {
      const l = famille(id), f = l[0]; if (f.publie && !f.archivee) throw new Erreur(409, T`Archivez d’abord cette application.`);
      if (String(nom || '').trim() !== f.brouillon.nom) throw new Erreur(400, T`Le nom saisi n’est pas celui de l’application.`);
      await chacun(l, async () => {
        for (const x of l) await arreter(x, 'archive_workflow');
        quitter(id); const c = path.join(CORBEILLE, id); fs.mkdirSync(c, { recursive: true, mode: 0o700 });
        const bouger = (de, vers) => { const a = path.join(donnees, de); if (!fs.existsSync(a)) return; const b = path.join(c, vers); fs.mkdirSync(path.dirname(b), { recursive: true }); fs.renameSync(a, b); };
        for (const x of [...l].reverse()) { const i = x.brouillon.id; bouger(`fichiers/${i}`, `fichiers/${i}`); bouger(`apps/${i}.json`, `apps/${i}.json`); }
        for (const x of fs.existsSync(path.join(donnees, 'depots')) ? fs.readdirSync(path.join(donnees, 'depots')).filter((n) => n === id || n === `${id}.git`) : []) bouger(`depots/${x}`, `depots/${x}`);
        bouger(`comptes/${id}.json`, `comptes/${id}.json`); bouger(`images/${id}`, `images/${id}`); bouger(`demandes/${id}.json`, `demandes/${id}.json`);
      });
      return {};
    },
  };
};
