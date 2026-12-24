// Réglages d'IA du studio : fournisseur, modèles, accès n8n, et passerelles par lesquelles le studio pose ses propres questions.
const { T } = require('./langue');
const fs = require('fs'), crypto = require('crypto');
const { corpsIA, entetesIA, lireIA, normaliserReglages, resoudre, adresse, NOMS, TYPE_ACCES } = require('./fournisseurs');
const { passerelle } = require('./compilateur'), { dossierStudio, installer } = require('./publier'), claude = require('./claude-code');

module.exports = function reglagesIA({ fichier, mcp, adresseN8n }) {
  let etat; try { etat = JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch { etat = {}; }
  etat = { cle: etat.cle || crypto.randomBytes(24).toString('base64url'), passerelles: etat.passerelles || {}, dossier: etat.dossier, reglages: normaliserReglages(etat.reglages) };
  const garder = () => { fs.writeFileSync(`${fichier}.tmp`, JSON.stringify(etat, null, 1), { mode: 0o600 }); fs.renameSync(`${fichier}.tmp`, fichier); };
  const lire = () => etat.reglages;

  // Les accès enregistrés dans n8n : leur nom et leur identifiant, jamais la clé.
  async function acces() {
    const r = { anthropic: [], openai: [], local: [] }; if (!mcp.connecte()) return r;
    for (const [f, type] of Object.entries(TYPE_ACCES)) r[f] = ((await mcp.appeler('list_credentials', { type })).data || []).filter((c) => c.type === type).map(({ id, name }) => ({ id, name }));
    return r;
  }
  async function accesDe(f) {
    const voulu = etat.reglages.fournisseurs[f].acces, dispo = (await acces())[f], a = dispo.find((c) => c.id === voulu) || (!voulu && f !== 'local' ? dispo[0] : null);
    if (!a && (f !== 'local' || voulu)) throw new Error(T`n8n n’a pas encore d’accès ${NOMS[f]}. Ajoutez-le depuis les réglages de l’IA du studio, puis recommencez.`);
    return a || null;
  }
  // Tout ce qu'il faut pour publier les agents d'une application.
  async function pour(app) {
    const r = resoudre(app.ia, etat.reglages); if (!r.modele) throw new Error(T`Aucun modèle n’est indiqué pour ${NOMS[r.fournisseur]}. Ouvrez les réglages de l’IA.`);
    return { ...r, acces: await accesDe(r.fournisseur) };
  }

  async function preparerPasserelle(f) {
    const a = await accesDe(f), url = adresse(f, etat.reglages), marque = JSON.stringify([url, a?.id || '']), deja = etat.passerelles[f];
    if (deja?.marque === marque) return;
    const { projet, dossier } = await dossierStudio(mcp.appeler, etat.dossier); etat.dossier = dossier;
    const id = await installer(mcp.appeler, passerelle(f, url, a, etat.cle, `Studio - Passerelle ${NOMS[f]}`), { id: deja?.id, projet, dossier, description: 'Transmet les demandes du studio au fournisseur d’IA. La clé reste dans n8n.', retenir: (x) => { etat.passerelles[f] = { id: x }; garder(); } });
    etat.passerelles[f] = { id, marque }; garder();
  }
  async function parPasserelle(f, modele, systeme, texte, documents, schema, max) {
    await preparerPasserelle(f); let j;
    try {
      const r = await fetch(`${adresseN8n()}/webhook/studio/passerelle__/${f}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-studio-cle': etat.cle }, body: JSON.stringify({ corps: corpsIA(f, modele, systeme, texte, documents, schema, max), entetes: entetesIA(f, modele) }), signal: AbortSignal.timeout(295000) });
      j = await r.json(); if (!r.ok || !j.ok) { delete etat.passerelles[f].marque; throw new Error(); }
    } catch { throw new Error(T`La passerelle IA de n8n ne répond pas. Vérifiez que n8n est démarré, puis recommencez.`); }
    return lireIA(f, j.code, j.corps);
  }
  // Pose une question et rend { valeur, entree, sortie } ou lève une erreur lisible.
  async function demander({ fournisseur, modele, systeme, texte, schema, documents = [], max = 8000 }) {
    const f = fournisseur || etat.reglages.studio.fournisseur, m = modele || (fournisseur && fournisseur !== etat.reglages.studio.fournisseur ? etat.reglages.fournisseurs[f]?.modeles[0]?.id : etat.reglages.studio.modele);
    const r = f === 'claude-code' ? await claude.interroger({ systeme, texte, schema, documents }) : m ? await parPasserelle(f, m, systeme, texte, documents, schema, max) : { erreur: T`Aucun modèle n’est indiqué pour ${NOMS[f]}.` };
    if (r.erreur) throw new Error(r.erreur);
    return { ...r, fournisseur: f, modele: m || '' };
  }
  async function modelesLocaux(a) {
    const u = normaliserReglages({ fournisseurs: { local: { adresse: a } } }).fournisseurs.local.adresse;
    try { const j = await (await fetch(`${u}/models`, { signal: AbortSignal.timeout(5000) })).json(); return (j.data || []).map((m) => String(m.id)).slice(0, 30); } catch { throw new Error(T`Aucune IA locale ne répond à ${u}. Démarrez-la, ou corrigez l’adresse.`); }
  }
  const enregistrer = (r) => { etat.reglages = normaliserReglages(r); garder(); return etat.reglages; };
  // Les passerelles et les accès appartiennent à un n8n précis.
  const oublier = () => { etat.passerelles = {}; etat.dossier = undefined; for (const x of Object.values(etat.reglages.fournisseurs)) x.acces = ''; garder(); };
  return { oublier, lire, enregistrer, acces, pour, demander, modelesLocaux, resoudre: (app) => resoudre(app.ia, etat.reglages) };
};
