// Publishes an application to n8n with the tools of n8n's MCP: tables, folder, workflows. Publishing again updates the same workflows.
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
// A new workflow is born with a single temporary node, then follows the same path as an update.
const amorce = (nom) => `import { workflow, trigger } from '@n8n/workflow-sdk';
const t = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Provisoire' } });
export default workflow('studio', ${JSON.stringify(nom)}).add(t);`;

async function dossierStudio(appeler, dossier) {
  const projet = (await appeler('search_projects', { type: 'personal' })).data[0].id;
  if (dossier) return { projet, dossier };
  // Some n8n instances have no folders: workflows are then placed at the root of the project.
  try {
    const f = ((await appeler('search_folders', { projectId: projet, query: 'Studio' })).data || []).find((d) => d.name === 'Studio');
    return { projet, dossier: f?.id || (await appeler('create_folder', { projectId: projet, name: 'Studio' })).id };
  } catch (e) { if (/Tool \w+_folders? not found/.test(e.message)) return { projet }; throw e; }
}
// Creates or updates a workflow, then activates it. "retenir" receives the identifier upon creation, so that a retry does not make a duplicate.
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

// "n" keeps the application's n8n identifiers. It is completed along the way, so that an interrupted publication resumes without duplicates.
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
  // A process removed from the design is deactivated, never deleted.
  for (const cle of Object.keys(n.workflows)) if (!plan.workflows.some((w) => w.cle === cle)) { await appeler('unpublish_workflow', { workflowId: n.workflows[cle] }); delete n.workflows[cle]; }
  return n;
}
module.exports = { publier, installer, dossierStudio };
