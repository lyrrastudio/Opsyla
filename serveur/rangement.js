// Ranger ses applications : dupliquer, archiver, remettre, supprimer. Les tables de n8n ne sont jamais effacées.
const { T } = require('./langue');
const fs = require('fs'), path = require('path');

module.exports = function rangement({ donnees, Erreur, lire, ecrire, creer, fiches, ailleurs, enTraitement, appeler, lisible }) {
  const CORBEILLE = path.join(donnees, 'corbeille');
  const principale = (id) => { const f = lire(id); if (f.racine) throw new Erreur(400, T`Ce geste se fait depuis la branche principale.`); return f; };
  // L'application et ses branches de test avancent ensemble.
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
    // Un identifiant déjà porté par une application supprimée n'est pas repris : ses tables existent encore dans n8n.
    pris: (id) => fs.existsSync(path.join(CORBEILLE, id)),
    dupliquer(id, email) {
      const { brouillon: b } = lire(id), noms = new Set(fiches().map((f) => f.brouillon.nom)); let nom = T`${b.nom.slice(0, 48)} (copie)`, n = 2;
      while (noms.has(nom)) nom = T`${b.nom.slice(0, 48)} (copie ${n++})`;
      return { id: creer({ ...b, nom }, email).brouillon.id, nom };
    },
    // Archivée : l'application se ferme et ses processus s'arrêtent, tout peut être remis.
    async archiver(id) { const l = famille(id); await chacun(l, async () => { for (const f of l) await arreter(f); const quand = new Date().toISOString(); for (const f of l) ecrire({ ...lire(f.brouillon.id), archivee: quand }); }); return {}; },
    async remettre(id) {
      const l = famille(id);
      await chacun(l, async () => {
        for (const f of l) if (f.publie) for (const w of workflows(f)) await appeler('publish_workflow', { workflowId: w, name: 'Remise en service' }).then((r) => { if (r?.success === false) throw new Error(r.error || r.reason || T`raison inconnue`); }).catch(lisible(502));
        for (const f of l) { const g = lire(f.brouillon.id); delete g.archivee; ecrire(g); }
      });
      return {};
    },
    // Supprimée : les workflows sont archivés dans n8n, et tout ce que le studio en gardait part dans la corbeille.
    async supprimer(id, nom) {
      const l = famille(id), f = l[0]; if (f.publie && !f.archivee) throw new Erreur(409, T`Archivez d’abord cette application.`);
      if (String(nom || '').trim() !== f.brouillon.nom) throw new Erreur(400, T`Le nom saisi n’est pas celui de l’application.`);
      await chacun(l, async () => {
        for (const x of l) await arreter(x, 'archive_workflow');
        const c = path.join(CORBEILLE, id); fs.mkdirSync(c, { recursive: true, mode: 0o700 });
        const bouger = (de, vers) => { const a = path.join(donnees, de); if (!fs.existsSync(a)) return; const b = path.join(c, vers); fs.mkdirSync(path.dirname(b), { recursive: true }); fs.renameSync(a, b); };
        for (const x of [...l].reverse()) { const i = x.brouillon.id; bouger(`fichiers/${i}`, `fichiers/${i}`); bouger(`apps/${i}.json`, `apps/${i}.json`); }
        for (const x of fs.existsSync(path.join(donnees, 'depots')) ? fs.readdirSync(path.join(donnees, 'depots')).filter((n) => n === id || n === `${id}.git`) : []) bouger(`depots/${x}`, `depots/${x}`);
        bouger(`comptes/${id}.json`, `comptes/${id}.json`);
      });
      return {};
    },
  };
};
