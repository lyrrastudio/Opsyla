// Folders of the home page, one inside another. They only organize: moving an application changes neither its address nor its permissions.
const { T } = require('./langue');
const fs = require('fs'), crypto = require('crypto');
const PROFONDEUR = 8, AU_PLUS = 500, plat = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

module.exports = function dossiers({ fichier, Erreur }) {
  let etat; const relire = () => { etat = { dossiers: [], apps: {} }; try { etat = JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; } }; relire();
  const garder = () => { fs.writeFileSync(`${fichier}.tmp`, JSON.stringify(etat, null, 1), { mode: 0o600 }); fs.renameSync(`${fichier}.tmp`, fichier); };
  const trouver = (id) => { const d = etat.dossiers.find((x) => x.id === id); if (!d) throw new Erreur(404, T`Ce dossier n’existe plus.`); return d; };
  const chemin = (id) => { const l = []; for (let d = id && trouver(id); d; d = d.parent && trouver(d.parent)) l.unshift(d.id); return l; };
  const hauteur = (id) => 1 + Math.max(0, ...etat.dossiers.filter((d) => d.parent === id).map((d) => hauteur(d.id)));
  const nomme = (n, parent, sauf) => {
    const v = String(n || '').trim().replace(/\s+/g, ' ').slice(0, 60); if (!v) throw new Erreur(400, T`Donnez un nom à ce dossier.`);
    if (etat.dossiers.some((d) => d.id !== sauf && d.parent === parent && plat(d.nom) === plat(v))) throw new Erreur(409, T`Un dossier « ${v} » existe déjà à cet endroit.`); return v;
  };
  const place = (id) => (id ? trouver(id).id : '');
  return {
    relire,
    // "voit" says whether an application can be seen: a folder that only holds hidden ones does not show.
    lister(voit) {
      const pleins = new Set(), vus = new Set(); for (const [a, d] of Object.entries(etat.apps)) for (const x of chemin(d)) { pleins.add(x); if (voit(a)) vus.add(x); }
      return etat.dossiers.filter((d) => vus.has(d.id) || !pleins.has(d.id));
    },
    de: (app) => etat.apps[app] || '',
    creer(c) {
      const parent = place(c.parent), nom = nomme(c.nom, parent); if (chemin(parent).length >= PROFONDEUR) throw new Erreur(400, T`Les dossiers s’emboîtent sur ${PROFONDEUR} niveaux au plus.`); if (etat.dossiers.length >= AU_PLUS) throw new Erreur(400, T`Il y a trop de dossiers. Supprimez ceux qui ne servent plus.`);
      const d = { id: crypto.randomBytes(6).toString('hex'), nom, parent }; etat.dossiers.push(d); garder(); return { id: d.id };
    },
    regler(id, c) {
      const d = trouver(id), parent = c.parent === undefined ? d.parent : place(c.parent);
      if (chemin(parent).includes(id)) throw new Erreur(400, T`Un dossier ne peut pas être rangé dans lui-même.`); if (chemin(parent).length + hauteur(id) > PROFONDEUR) throw new Erreur(400, T`Les dossiers s’emboîtent sur ${PROFONDEUR} niveaux au plus.`);
      const nom = nomme(c.nom === undefined ? d.nom : c.nom, parent, id); Object.assign(d, { nom, parent }); garder(); return {};
    },
    // What it held moves up one level: no application is ever deleted with a folder.
    supprimer(id) {
      const d = trouver(id), pris = new Set(etat.dossiers.filter((x) => x.parent === d.parent && x.id !== id).map((x) => plat(x.nom)));
      for (const x of etat.dossiers) if (x.parent === id) { let nom = x.nom, n = 2; while (pris.has(plat(nom))) nom = `${x.nom} (${n++})`; pris.add(plat(nom)); Object.assign(x, { nom, parent: d.parent }); }
      for (const [a, x] of Object.entries(etat.apps)) if (x === id) { if (d.parent) etat.apps[a] = d.parent; else delete etat.apps[a]; }
      etat.dossiers = etat.dossiers.filter((x) => x.id !== id); garder(); return {};
    },
    ranger(app, id) { const d = place(id); if (d) etat.apps[app] = d; else delete etat.apps[app]; garder(); return {}; },
  };
};
