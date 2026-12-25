// An application's data seen from the editor: read the rows of its tables, add, correct and delete them.
// Each branch has its own tables. The small n8n workflow that writes is only installed on the first change.
const { T } = require('./langue');
const { grille, typeDe } = require('./compilateur'), { installer, dossierStudio } = require('./publier');
const { completer, dependants, verifierLignes } = require('../public/calculs.js');
const { choixFiche } = require('../public/rendu.js'), { traduire } = require('../public/langue.js');

const VERSION = 2, PAR_ENVOI = 200; // 2: several rows per request
// The workflow holds the names of the shared tables: it is installed again when they change.
const lieux = (f) => (Object.keys(f.publieSur || {}).length ? JSON.stringify(f.publieSur) : '');
module.exports = ({ decalee, Erreur, lire, ecrire, modeDe, ailleurs, webhook, donneesDe, noms, document, ranger, enTraitement, appeler }) => {
  // In test mode, the whole studio sees these rows. Elsewhere they are real data: n8n administration rights are required.
  const entrer = (id, q) => {
    const f = lire(id), mode = modeDe(f);
    if (mode !== 'test' && !q.studio.gestion) throw new Erreur(403, T`Seul un propriétaire ou un administrateur de n8n peut voir les données de cette branche.`);
    return { f, mode, prete: !!f.publie && !ailleurs(f) };
  };
  async function montrer(id, q) {
    const { f, mode, prete } = entrer(id, q); if (!prete || decalee(f)) return { publiee: false, decalee: prete, mode, champs: {}, tables: {}, noms: {} };
    return { publiee: true, mode, champs: Object.fromEntries(f.publie.tables.map((t) => [t.id, Object.fromEntries(t.champs.map((c) => [c.id, c.type]))])), tables: (await donneesDe(f, 0)).tables, noms: noms(f.racine || id) };
  }

  const poses = new Map(); // one installation at a time per application
  function preparer(id, refaire) {
    const posee = lire(id); if (!refaire && posee.n8n.grille?.version === VERSION && (posee.n8n.grille.sur || '') === lieux(posee)) return null;
    if (poses.has(id)) return poses.get(id);
    if (enTraitement.has(id)) throw new Erreur(409, T`Une publication est en cours. Recommencez dans un instant.`);
    enTraitement.add(id);
    const garder = (x) => { const f = lire(id); f.n8n.grille = x; ecrire(f); };
    const pose = (async () => {
      const f = lire(id), { projet, dossier } = await dossierStudio(appeler, f.n8n.dossier);
      const w = await installer(appeler, grille({ ...f.publie, physiques: f.publieSur }, f.cle), { id: f.n8n.grille?.id, projet, dossier, description: T`Enregistre les lignes modifiées dans l’éditeur du studio.`, retenir: (x) => garder({ id: x }) });
      garder({ id: w, version: VERSION, ...(lieux(f) && { sur: lieux(f) }) });
    })().catch((e) => { throw new Erreur(e.code === 401 ? 428 : 502, e.message === 'fetch failed' ? T`n8n ne répond pas. Vérifiez qu’il est démarré.` : e.message); }).finally(() => { poses.delete(id); enTraitement.delete(id); });
    poses.set(id, pose); return pose;
  }
  async function envoyer(id, corps) {
    await preparer(id);
    // Workflow disabled or deleted by hand in n8n: nothing was written, so it is put back and the write is retried.
    try { return await webhook(lire(id), 'grille__', corps); } catch (e) { if (e.plus?.statut !== 404) throw e; await preparer(id, true); return webhook(lire(id), 'grille__', corps); }
  }

  // The field's description comes from the draft (choices added just now), but the column must already exist in n8n.
  async function verifier(f, t, valeurs, lire = async () => (await donneesDe(f, 0)).tables) {
    const publiee = f.publie.tables.find((x) => x.id === t.id), propre = {};
    for (const [k, brut] of Object.entries(valeurs && typeof valeurs === 'object' ? valeurs : {})) {
      const c = t.champs.find((x) => x.id === k), p = publiee.champs.find((x) => x.id === k); if (!c) throw new Erreur(404, T`Ce champ n’existe plus.`);
      if (!p || typeDe(p) !== typeDe(c)) throw new Erreur(409, T`Publiez l’application pour remplir « ${c.nom} ».`);
      const mauvais = () => new Erreur(400, T`Vérifiez « ${c.nom} ».`); let v = brut;
      if (c.formule) throw new Erreur(400, T`« ${c.nom} » se calcule tout seul.`); if (c.type === 'ouinon') { propre[k] = v === true; continue; }
      if (c.type === 'lignes') { v = verifierLignes(c, v); if (!v) throw mauvais(); propre[k] = v.length ? JSON.stringify(v) : null; continue; }
      if (v === null || v === undefined || String(v).trim() === '') { propre[k] = null; continue; }
      if (c.type === 'nombre') { v = Number(v); if (!Number.isFinite(v)) throw mauvais(); }
      else if (c.type === 'date') { if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw mauvais(); }
      else if (c.type === 'choix') { if (!c.options.includes(v)) throw mauvais(); }
      else if (c.type === 'fiche') { if (!choixFiche(f.brouillon, c, await lire()).includes(v)) throw mauvais(); }
      else if (c.type === 'fichier') { if (typeof v !== 'object') throw mauvais(); v = ranger(f, t.id, document(v, c.nom)); }
      else v = String(v).trim().slice(0, c.type === 'long' ? 5000 : 300);
      propre[k] = v;
    }
    return propre;
  }
  // Calculations that depend on the values received are redone, if their column already exists in n8n.
  async function recalculer(f, t, valeurs, ligne) {
    const publies = f.publie.tables.find((x) => x.id === t.id).champs, touches = dependants(t.champs, Object.keys(valeurs)).filter((c) => publies.some((p) => p.id === c.id && p.type === 'nombre')); if (!touches.length) return valeurs;
    const tout = completer(t.champs, { ...await ligne(), ...valeurs }); return { ...valeurs, ...Object.fromEntries(touches.map((c) => [c.id, tout[c.id] ?? null])) };
  }
  async function modifier(id, idTable, c, q) {
    const { f, mode, prete } = entrer(id, q), t = f.brouillon.tables.find((x) => x.id === idTable);
    if (!t) throw new Erreur(404, T`Cette table n’existe plus.`);
    if (!prete || !f.publie.tables.some((x) => x.id === t.id)) throw new Erreur(409, T`Publiez l’application pour saisir des lignes dans cette table.`);
    if (mode === 'production' && c.production !== true) throw new Erreur(409, T`Ces données sont en production. Autorisez d’abord leur modification.`);
    const entier = (x) => { if (!Number.isInteger(x) || x < 1) throw new Erreur(400, T`Ligne inconnue.`); return x; };
    if (c.action === 'supprimer') {
      const ids = [...new Set(Array.isArray(c.ids) ? c.ids : [])].map(entier); if (!ids.length || ids.length > 500) throw new Erreur(400, T`Choisissez entre 1 et 500 lignes.`);
      await envoyer(id, { action: 'supprimer', table: t.id, ids }); return { ids };
    }
    // An import sends several rows: all are checked before a single one is written.
    const plusieurs = c.lignes !== undefined, recues = plusieurs ? c.lignes : [c.action === 'ajouter' ? c.valeurs : { id: c.id, valeurs: c.valeurs }];
    if (!['ajouter', 'modifier'].includes(c.action)) throw new Erreur(400, T`Modification inconnue.`);
    if (!Array.isArray(recues) || !recues.length || recues.length > PAR_ENVOI) throw new Erreur(400, T`Envoyez entre 1 et 200 lignes à la fois.`);
    let lues; const tables = () => (lues ||= donneesDe(f, 0).then((d) => d.tables)), rendre = async (lignes) => { const r = (await envoyer(id, { action: c.action, table: t.id, lignes })).lignes; return plusieurs ? { lignes: r } : { ligne: r[0] }; };
    if (c.action === 'ajouter') {
      const base = { ...Object.fromEntries(t.champs.filter((x) => x.type === 'ouinon' && f.publie.tables.find((y) => y.id === t.id).champs.some((y) => y.id === x.id && y.type === 'ouinon')).map((x) => [x.id, false])), statut: traduire(f.publie.langue)`Enregistré`, auteur: 'Studio' };
      const lignes = []; for (const v of recues) lignes.push({ ...base, ...await recalculer(f, t, await verifier(f, t, v, tables), () => ({})), statut: base.statut, auteur: base.auteur }); return rendre(lignes);
    }
    const lignes = []; for (const x of recues) { const valeurs = await verifier(f, t, x?.valeurs, tables); if (!Object.keys(valeurs).length) throw new Erreur(400, T`Modification inconnue.`); const n = entier(x.id); lignes.push({ id: n, valeurs: await recalculer(f, t, valeurs, async () => (await tables())[t.id]?.find((l) => l.id === n)) }); }
    const r = await rendre(lignes); if (!plusieurs && !r.ligne) throw new Erreur(404, T`Cette ligne n’existe plus. Actualisez la table.`);
    return r;
  }
  return { montrer, modifier };
};
