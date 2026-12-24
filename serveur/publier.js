// Publie une application dans n8n avec les outils du MCP de n8n : tables, dossier, workflows. Republier met à jour les mêmes workflows.
const { T } = require('./langue');
const { compiler, avecIA } = require('./compilateur');
const { verifier } = require('./modele');

const operations = (w, existants) => [
  ...existants.map((nodeName) => ({ type: 'removeNode', nodeName })),
  ...w.noeuds.map(({ settings, ...node }) => ({ type: 'addNode', node })),
  ...w.noeuds.filter((n) => n.settings).map((n) => ({ type: 'setNodeSettings', nodeName: n.name, settings: n.settings })),
  ...w.liens.map((l) => ({ type: 'addConnection', source: l.source, sourceIndex: l.sourceIndex, target: l.target, targetIndex: 0 })),
  { type: 'setWorkflowMetadata', name: w.nom },
  ...(w.reglages ? [{ type: 'setWorkflowSettings', settings: w.reglages }] : []),
  { type: 'setNodeGroups', nodeGroups: w.groupes || [] },
];
// Un workflow neuf naît avec un seul nœud provisoire, puis suit le même chemin qu'une mise à jour.
const amorce = (nom) => `import { workflow, trigger } from '@n8n/workflow-sdk';
const t = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Provisoire' } });
export default workflow('studio', ${JSON.stringify(nom)}).add(t);`;

async function dossierStudio(appeler, dossier) {
  const projet = (await appeler('search_projects', { type: 'personal' })).data[0].id;
  if (dossier) return { projet, dossier };
  // Certains n8n n'ont pas de dossiers : les workflows sont alors rangés à la racine du projet.
  try {
    const f = ((await appeler('search_folders', { projectId: projet, query: 'Studio' })).data || []).find((d) => d.name === 'Studio');
    return { projet, dossier: f?.id || (await appeler('create_folder', { projectId: projet, name: 'Studio' })).id };
  } catch (e) { if (/Tool \w+_folders? not found/.test(e.message)) return { projet }; throw e; }
}
// Crée ou met à jour un workflow, puis l'active. « retenir » reçoit l'identifiant dès la création, pour qu'une reprise ne fasse pas de doublon.
async function installer(appeler, w, { id, projet, dossier, description, retenir }) {
  let existants = null;
  if (id) {
    try { const d = (await appeler('get_workflow_details', { workflowId: id })).workflow; if (!d.isArchived) existants = d.nodes.map((k) => k.name); } catch (e) { if (e.code === 401 || !/not found|introuvable|archiv/i.test(e.message)) throw e; }
  }
  if (!existants) {
    const r = await appeler('create_workflow_from_code', { code: amorce(w.nom), name: w.nom, projectId: projet, ...(dossier ? { folderId: dossier } : {}), description, versionName: 'Création' });
    id = r.workflowId || r.id; retenir(id); existants = ['Provisoire'];
  }
  const ops = operations(w, existants);
  for (let i = 0; i < ops.length; i += 100) await appeler('update_workflow', { workflowId: id, operations: ops.slice(i, i + 100), versionName: 'Publication du studio', versionDescription: `Processus dessiné dans le studio, ${w.noeuds.length} nœuds.` });
  const p = await appeler('publish_workflow', { workflowId: id, name: 'Publication du studio' });
  if (p.success === false) throw new Error(T`n8n a refusé de publier « ${w.nom} » : ${p.error || p.reason || T`raison inconnue`}`);
  return id;
}

async function accesDisponibles(app, appeler) {
  const types = new Set(app.processus.flatMap((p) => p.noeuds.map((n) => (n.prevenir ? 'email' : n.type))));
  const acces = {};
  for (const [noeud, type, quoi] of [['email', 'smtp', T`l’envoi d’e-mails (SMTP)`]]) {
    if (!types.has(noeud)) continue;
    const trouve = (await appeler('list_credentials', { type })).data?.find((c) => c.type === type);
    if (!trouve) throw new Error(T`Une étape utilise ${quoi}, mais n8n n’a pas encore cet accès. Ajoutez-le dans n8n, menu Credentials, puis publiez de nouveau.`);
    acces[type] = { id: trouve.id, name: trouve.name };
  }
  return acces;
}

// « n » garde les identifiants n8n de l'application. Il est complété au fil de l'eau, pour qu'une publication interrompue reprenne sans doublon.
async function publier(app, n, { appeler, cle, ia, destinataires, lien }) {
  const pb = verifier(app);
  if (pb.length) throw new Error(T`${pb[0].ou} : ${pb[0].quoi}`);
  const acces = await accesDisponibles(app, appeler);
  const plan = compiler(app, { cle, acces, destinataires, lien, ia: avecIA(app) ? await ia(app) : null });

  const { projet, dossier } = await dossierStudio(appeler, n.dossier); n.dossier = dossier;

  for (const t of plan.tables) {
    const ex = ((await appeler('search_data_tables', { projectId: projet, query: t.name })).data || []).find((d) => d.name === t.name);
    if (!ex) { await appeler('create_data_table', { projectId: projet, name: t.name, columns: t.columns }); continue; }
    for (const c of t.columns) {
      const deja = (ex.columns || []).find((k) => k.name === c.name);
      if (!deja) await appeler('add_data_table_column', { dataTableId: ex.id, projectId: projet, name: c.name, type: c.type });
      else if (deja.type !== c.type) throw new Error(T`Le champ « ${c.name} » a changé de type alors que sa table existe déjà dans n8n. Créez plutôt un nouveau champ.`);
    }
  }

  for (const w of plan.workflows) {
    n.workflows[w.cle] = await installer(appeler, w, { id: n.workflows[w.cle], projet, dossier, description: `Créé par le studio pour l’application « ${app.nom} ».`, retenir: (id) => { n.workflows[w.cle] = id; } });
  }
  // Un processus retiré du dessin est désactivé, jamais supprimé.
  for (const cle of Object.keys(n.workflows)) if (!plan.workflows.some((w) => w.cle === cle)) { await appeler('unpublish_workflow', { workflowId: n.workflows[cle] }); delete n.workflows[cle]; }
  return n;
}
module.exports = { publier, installer, dossierStudio };
