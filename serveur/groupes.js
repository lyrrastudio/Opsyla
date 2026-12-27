// Groups of applications: common users, a parent page that opens each application, and a single sign-in for all of them.
// A group is managed by those who manage all its applications: its accounts open every one of them.
const { T } = require('./langue');
const fs = require('fs'), path = require('path'), MAX = 60;

module.exports = function groupes({ fichier, corbeille, Erreur, lire, normaliser, ident, comptes, droitDe }) {
  let etat; const relire = () => { etat = { groupes: [] }; try { etat = JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; } }; relire();
  const garder = () => { fs.writeFileSync(`${fichier}.tmp`, JSON.stringify(etat, null, 1), { mode: 0o600 }); fs.renameSync(`${fichier}.tmp`, fichier); };
  const de = (racine) => etat.groupes.find((g) => g.apps.includes(racine));
  const trouver = (id) => { const g = etat.groupes.find((x) => x.id === id); if (!g) throw new Erreur(404, T`Ce groupe n’existe plus.`); return g; };
  const email = (c) => String(c?.email || '').trim().toLowerCase(), droit = (a, c) => { try { return droitDe(lire(a), c); } catch { return ''; } };
  const gere = (g, c) => !!c && (!!c.gestion || (g.apps.length ? g.apps.every((a) => droit(a, c) === 'gerer') : g.proprietaire === email(c)));
  const voit = (g, c) => gere(g, c) || g.apps.some((a) => droit(a, c));
  const exiger = (id, c, niveau) => {
    const g = trouver(id); if (!voit(g, c)) throw new Erreur(404, T`Ce groupe n’existe plus.`);
    if (niveau === 'gerer' && !gere(g, c)) throw new Erreur(403, T`Un groupe se gère avec le droit « Gérer » sur toutes ses applications.`); return g;
  };
  // Same look as an application: the parent page and its sign-in follow a visual template.
  const allure = (c, id) => { const { nom, description, couleur, modele, langue, images } = normaliser({ nom: c.nom, description: c.description, couleur: c.couleur, modele: c.modele, langue: c.langue, images: c.images }, id); return { nom, description, couleur, modele, langue, ...(images && { images }) }; };
  const vitrine = (g) => ({ id: g.id, base: `/groupe/${g.id}`, format: 'web', nom: g.nom, description: g.description, couleur: g.couleur, modele: g.modele, langue: g.langue, ...(g.images && { images: g.images }) });
  const nomme = (n) => { const v = String(n || '').trim().slice(0, 60); if (!v) throw new Erreur(400, T`Donnez un nom à ce groupe.`); return v; };

  function ajouter(id, racine) {
    const g = trouver(id), f = lire(racine); if (f.racine) throw new Erreur(400, T`Ce geste se fait depuis la branche principale.`);
    const autre = de(racine); if (autre) throw new Erreur(409, T`« ${f.brouillon.nom} » fait déjà partie du groupe « ${autre.nom} ».`); if (g.apps.length >= MAX) throw new Erreur(400, T`Un groupe réunit ${MAX} applications au plus.`);
    // The accounts are written before the group: if the studio stops halfway, the application still has its own.
    const r = comptes().joindre(id, racine); g.apps.push(racine); garder(); comptes().apresJoindre(racine); return r;
  }
  function retirer(racine) { const g = de(racine); if (!g) return; comptes().quitter(g.id, racine); g.apps = g.apps.filter((a) => a !== racine); garder(); comptes().apresQuitter(g.id, racine); }
  return {
    MAX, relire, de, trouver, gere, voit, exiger, vitrine, ajouter, retirer, liste: () => etat.groupes,
    creer(c, compte) {
      const nom = nomme(c.nom), base = ident(nom, 'groupe').slice(0, 24).replace(/_$/, ''); let id = base, n = 2;
      while (etat.groupes.some((g) => g.id === id) || fs.existsSync(path.join(corbeille, `groupe.${id}`))) id = `${base}_${n++}`;
      const g = { id, ...allure({ ...c, nom, modele: c.modele || 'opsyla', couleur: c.couleur || '#ff6a00' }, id), apps: [], proprietaire: email(compte), creeLe: new Date().toISOString() }; etat.groupes.push(g); garder(); return g;
    },
    regler(id, c) {
      const g = trouver(id), { images: _i, ...avant } = g;
      if (c.apps !== undefined) { if (!Array.isArray(c.apps) || c.apps.length !== g.apps.length || new Set(c.apps).size !== c.apps.length || !c.apps.every((a) => g.apps.includes(a))) throw new Erreur(409, T`Ce groupe a été modifié ailleurs. Rechargez la page.`); g.apps = [...c.apps]; }
      const suite = { ...avant, apps: g.apps, ...allure({ ...g, ...c, nom: c.nom === undefined ? g.nom : nomme(c.nom) }, id) }; etat.groupes[etat.groupes.indexOf(g)] = suite; garder(); return suite;
    },
    // Each application gets its accounts back, then the group goes to the trash.
    supprimer(id) {
      const g = trouver(id); for (const a of [...g.apps]) retirer(a); const c = path.join(corbeille, `groupe.${id}`), dossier = path.dirname(fichier); fs.mkdirSync(c, { recursive: true, mode: 0o700 });
      fs.writeFileSync(path.join(c, 'groupe.json'), JSON.stringify(g, null, 1), { mode: 0o600 });
      for (const x of [`comptes/groupe.${id}.json`, `images/groupe.${id}`]) if (fs.existsSync(path.join(dossier, x))) fs.renameSync(path.join(dossier, x), path.join(c, x.split('/')[0]));
      etat.groupes = etat.groupes.filter((x) => x.id !== id); garder(); return {};
    },
  };
};
