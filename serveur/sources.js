// Data sources shared inside a group: one n8n table per environment (test, integration, production), used by several applications.
// Nothing is copied or moved. The table of the application that shares becomes the source of its environment;
// the other environments get their own table, empty, on the first publication that needs it.
const { T } = require('./langue');
const fs = require('fs'), crypto = require('crypto');
const ENVIRONNEMENTS = ['test', 'integration', 'production'];

module.exports = function sources({ fichier, Erreur, lire, fiches, modeDe, groupeDe, voit }) {
  let liste; const relire = () => { liste = []; try { liste = JSON.parse(fs.readFileSync(fichier, 'utf8')).sources; } catch (e) { if (e.code !== 'ENOENT') throw e; } }; relire();
  const garder = () => { fs.writeFileSync(`${fichier}.tmp`, JSON.stringify({ sources: liste }, null, 1), { mode: 0o600 }); fs.renameSync(`${fichier}.tmp`, fichier); };
  const racineDe = (f) => f.racine || f.brouillon.id, brancheDe = (f) => f.branche || f.git?.principale || 'main', propre = (id, t) => `studio_${id}__${t}`;
  const physique = (s, env) => s.tables[env] || `partage_${s.id}__${env}`;
  const mienne = (racine, table) => liste.find((s) => s.app === racine && s.table === table);
  const sourceDe = (f, t) => (t.partage ? liste.find((s) => s.id === t.partage) : mienne(racineDe(f), t.id));
  // Open to this application: shared by another application of the same group.
  const ouverte = (id, racine) => { const s = liste.find((x) => x.id === id), g = s?.ouverte && s.app !== racine && groupeDe(racine); return g && g.apps.includes(s.app) ? s : null; };
  const famille = (racine, toutes = fiches()) => toutes.filter((f) => racineDe(f) === racine).sort((a, b) => !!a.racine - !!b.racine);
  const contient = (f, table) => !!f.publie?.tables.some((t) => t.id === table && !t.partage);

  // The structure is decided by the application that shares. A link to one of its tables that is not here becomes plain text.
  function champsPour(s, env, app) {
    return structuredClone(s.champs[env] || s.champs[s.env]).map((c) => {
      if (c.type !== 'fiche') return c; const cible = mienne(s.app, c.source), ici = c.source === s.table ? app.tables.find((t) => t.partage === s.id) : cible && app.tables.find((t) => t.partage === cible.id);
      return ici ? { ...c, source: ici.id } : { id: c.id, nom: c.nom, type: 'texte', requis: c.requis };
    });
  }
  function accorder(f) {
    for (const t of f.brouillon.tables) { const s = t.partage && ouverte(t.partage, racineDe(f)); if (s) { t.nom = s.nom; t.champs = champsPour(s, modeDe(f), f.brouillon); } }
    return f;
  }
  // Tables whose rows are not in the application's own n8n table, for the environment of this branch.
  const carte = (f, app = f.brouillon) => Object.fromEntries(app.tables.flatMap((t) => { const s = sourceDe(f, t), p = s && physique(s, modeDe(f)); return !p || p === propre(f.brouillon.id, t.id) ? [] : [[t.id, p]]; }));
  const memes = (f, app) => JSON.stringify(carte(f, app)) === JSON.stringify(f.publieSur || {});
  // The branch has moved to another environment: until it is published again, its workflows still point to the previous one.
  const decalee = (f) => !!f.publie && !!f.publieEnv && f.publieEnv !== modeDe(f) && !memes(f, f.publie);
  // Tasks and history say which n8n table a record belongs to: record 5 in test is not record 5 in production.
  const suivre = (f, lignes) => lignes.flatMap((l) => { const [t, ou = ''] = String(l.source).split('@'); return ou !== (f.publieSur?.[t] || '') ? [] : ou ? [{ ...l, source: t }] : [l]; });
  // Documents are kept with the table that cites them, so that every application of the group finds them.
  const coffre = (nom) => /^studio_(.+?)__/.exec(nom)?.[1] || nom;
  const coffreDe = (f, table) => (f.publieSur?.[table] ? coffre(f.publieSur[table]) : f.publie.id), coffres = (f) => [...new Set(Object.values(f.publieSur || {}).map(coffre))];

  const utilise = (f, s) => [f.brouillon, f.publie].some((a) => a?.tables.some((t) => t.partage === s.id));
  const utilisateurs = (s, toutes = fiches()) => [...new Set(toutes.filter((f) => racineDe(f) !== s.app && utilise(f, s)).map(racineDe))];
  const nomDe = (racine, q) => { try { const f = lire(racine); return voit(f, q) ? f.brouillon.nom : T`une autre application`; } catch { return racine; } };
  const noms = (l, q) => [...new Set(l.map((a) => nomDe(a, q)))].join(', ');

  // Which rows each environment starts from. The branch on screen comes first, then the main one.
  function plan(f, table, toutes = fiches()) {
    const l = famille(racineDe(f), toutes);
    return Object.fromEntries(ENVIRONNEMENTS.map((env) => {
      const ici = l.filter((x) => modeDe(x) === env && (x.brouillon.id === f.brouillon.id || contient(x, table))), choisie = ici.find((x) => x.brouillon.id === f.brouillon.id) || ici[0];
      return [env, { id: choisie?.brouillon.id || null, branche: choisie ? brancheDe(choisie) : null, autres: ici.filter((x) => x !== choisie).map(brancheDe) }];
    }));
  }
  // Fields of an environment: those published there by the application that shares, all its branches together.
  function relever(s, env, defaut) {
    const l = famille(s.app).filter((f) => modeDe(f) === env && contient(f, s.table)).map((f) => f.publie.tables.find((t) => t.id === s.table)), champs = [];
    for (const t of l.length ? l : defaut ? [defaut] : []) for (const c of t.champs) if (!champs.some((x) => x.id === c.id)) champs.push(c);
    if (champs.length) { s.champs[env] = structuredClone(champs); s.env = env; }
  }

  function montrerUne(s, q, toutes = fiches()) {
    const membres = toutes.filter((f) => racineDe(f) === s.app || utilise(f, s));
    return { id: s.id, nom: s.nom, table: s.table, app: s.app, de: nomDe(s.app, q), ouverte: s.ouverte, utilisee: utilisateurs(s, toutes).map((a) => nomDe(a, q)),
      environnements: Object.fromEntries(ENVIRONNEMENTS.map((env) => [env, membres.filter((f) => modeDe(f) === env && voit(f, q)).map((f) => ({ app: lire(racineDe(f)).brouillon.nom, branche: brancheDe(f), publiee: !!f.publie && !decalee(f) && memes(f, f.publie) }))])) };
  }
  return {
    // A new application starts with its own data, or with the open sources of the group it is born in.
    reprendre(brut, g) {
      if (!Array.isArray(brut?.tables)) return brut; const app = { ...brut, tables: brut.tables.filter((t) => t && typeof t === 'object').map((t) => ({ ...t })) }, pris = new Set();
      for (const t of app.tables) { if (g && !pris.has(t.partage) && liste.some((s) => s.id === t.partage && s.ouverte && g.apps.includes(s.app))) pris.add(t.partage); else delete t.partage; }
      for (const t of app.tables) if (t.partage) { const s = liste.find((x) => x.id === t.partage); t.nom = s.nom; t.champs = champsPour(s, 'test', app); }
      return app;
    },
    pourIA: (g) => liste.filter((s) => s.ouverte && g.apps.includes(s.app)).map((s) => ({ partage: s.id, nom: s.nom, application: lire(s.app).brouillon.nom, champs: (s.champs.test || s.champs[s.env]).map((c) => (c.type === 'fiche' ? { ...c, source: mienne(s.app, c.source)?.id || '' } : c)) })),
    relire, accorder, carte, memes, decalee, suivre, coffreDe, coffres,
    // What the editor needs: the sources of this application, and those the group offers.
    montrer(id, q) {
      const f = lire(id), racine = racineDe(f), g = groupeDe(racine), toutes = fiches(), siennes = liste.filter((s) => s.app === racine), offertes = g ? liste.filter((s) => ouverte(s.id, racine)) : [];
      return {
        groupe: g ? { id: g.id, nom: g.nom } : null, mode: modeDe(f), siennes: siennes.map((s) => montrerUne(s, q, toutes)), offertes: offertes.map((s) => ({ ...montrerUne(s, q, toutes), champs: champsPour(s, modeDe(f), f.brouillon) })),
        plans: Object.fromEntries(f.brouillon.tables.filter((t) => !t.partage && !mienne(racine, t.id)).map((t) => [t.id, plan(f, t.id, toutes)])),
      };
    },
    duGroupe(g, q) { const toutes = fiches(); return liste.filter((s) => s.ouverte && g.apps.includes(s.app) && voit(lire(s.app), q)).map((s) => montrerUne(s, q, toutes)); },
    problemes(f) { return f.brouillon.tables.filter((t) => t.partage && !ouverte(t.partage, racineDe(f))).map((t) => ({ ou: t.nom, table: t.id, quoi: T`Cette source n’est plus partagée avec cette application. Retirez-la, ou partagez-la de nouveau depuis son application.` })); },
    partager(id, table) {
      const f = lire(id), racine = racineDe(f), t = f.brouillon.tables.find((x) => x.id === table); if (!t) throw new Erreur(404, T`Cette table n’existe plus.`);
      if (t.partage) throw new Erreur(400, T`Cette source vient d’une autre application du groupe.`);
      if (!groupeDe(racine)) throw new Erreur(409, T`Ajoutez d’abord cette application à un groupe.`);
      let s = mienne(racine, table);
      if (s) s.ouverte = true;
      else {
        const p = plan(f, table); s = { id: `src_${crypto.randomBytes(5).toString('hex')}`, app: racine, table, nom: t.nom, ouverte: true, tables: {}, champs: {}, env: modeDe(f) };
        for (const env of ENVIRONNEMENTS) if (p[env].id) { s.tables[env] = propre(p[env].id, table); relever(s, env, env === modeDe(f) && t); }
        s.env = modeDe(f); liste.push(s);
      }
      garder();
    },
    // The application keeps the same rows: only the others stop seeing the source.
    arreter(id, table, q) {
      const s = mienne(racineDe(lire(id)), table); if (!s) return; const l = utilisateurs(s);
      if (l.length) throw new Erreur(409, T`« ${s.nom} » est utilisée par : ${noms(l, q)}. Retirez-la d’abord de ces applications et publiez-les de nouveau.`);
      s.ouverte = false; garder();
    },
    // After a publication, the other applications learn about the new fields.
    apresPublication(f) { let n = 0; for (const t of f.publie.tables) { const s = !t.partage && mienne(racineDe(f), t.id); if (s) { s.nom = t.nom; relever(s, modeDe(f)); n++; } } if (n) garder(); },
    // Before an application leaves its group or is deleted: nobody must lose data they rely on.
    exigerLibre(racine, q, { partir = true } = {}) {
      const toutes = fiches();
      for (const s of liste.filter((x) => x.app === racine)) { const l = utilisateurs(s, toutes); if (l.length) throw new Erreur(409, T`« ${s.nom} » est utilisée par : ${noms(l, q)}. Retirez-la d’abord de ces applications et publiez-les de nouveau.`); }
      const recues = partir ? liste.filter((s) => s.app !== racine && toutes.some((f) => racineDe(f) === racine && utilise(f, s))) : [];
      if (recues.length) throw new Erreur(409, T`Cette application utilise des sources du groupe : ${recues.map((s) => s.nom).join(', ')}. Retirez-les d’abord de toutes ses branches et publiez-les de nouveau.`);
    },
    // In another group, the application decides again what it shares.
    quitter(racine) { let n = 0; for (const s of liste) if (s.app === racine && s.ouverte) { s.ouverte = false; n++; } if (n) garder(); },
    oublier(racine) { const n = liste.length; liste = liste.filter((s) => s.app !== racine); if (liste.length !== n) garder(); },
    // The files of a deleted branch stay when its table is still the source of an environment.
    retenue: (id) => liste.some((s) => Object.values(s.tables).some((x) => coffre(x) === id)),
  };
};
