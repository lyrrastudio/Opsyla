// Translates an application into n8n tables and workflows (nodes and links). No AI here: the same design always gives the same workflow.
const { traduire } = require('../public/langue.js');
const { lireFormule, dependants } = require('../public/calculs.js');
const { processusDirects } = require('./modele'), { noeudAppel } = require('./fournisseurs'), { configurer, codePreparer, codeConclure } = require('./agent');
const TYPE_COLONNE = { nombre: 'number', ouinon: 'boolean' };
const typeDe = (c) => TYPE_COLONNE[c.type] || 'string';
// A shared source lives in its own n8n table, chosen by the environment of the branch: "physiques" gives its name.
const nomTable = (app, t) => app.physiques?.[t] || `studio_${app.id}__${t}`;
const marque = (app, t) => (app.physiques?.[t] ? `${t}@${app.physiques[t]}` : t);
const cols = (o) => Object.entries(o).map(([name, type]) => ({ name, type }));
const S = 'string';
const avecIA = (app) => app.processus.some((p) => p.noeuds.some((n) => n.type === 'ia'));

const tables = (app) => [
  ...app.tables.map((t) => ({ name: nomTable(app, t.id), columns: [...t.champs.map((c) => ({ name: c.id, type: typeDe(c) })), ...cols({ statut: S, auteur: S })] })),
  { name: nomTable(app, 'taches__'), columns: cols({ dossier_id: 'number', source: S, processus: S, titre: S, role: S, statut: S, commentaire: S, traite_par: S, adresse_reprise: S, etape: S, echeance: S, relances: 'number' }) },
  { name: nomTable(app, 'passages__'), columns: cols({ dossier_id: 'number', source: S, processus: S, execution: S, etat: S, etape: S, message: S }) },
  { name: nomTable(app, 'journal__'), columns: cols({ dossier_id: 'number', source: S, acteur: S, action: S, detail: S }) },
  ...(avecIA(app) ? [{ name: nomTable(app, 'ia__'), columns: cols({ dossier_id: 'number', processus: S, fournisseur: S, modele: S, entree: 'number', sortie: 'number', cout: 'number', mois: S, resultat: S }) }] : []),
];

/* ---------- writing n8n expressions ---------- */
// JavaScript string without braces: n8n closes an expression at the first "}}", even inside quotes.
const js = (s) => JSON.stringify(String(s)).replace(/[{}]/g, (c) => (c === '{' ? '\\u007b' : '\\u007d')).replace(/[\u2028\u2029]/g, ' ');
const ref = (source, champ) => `$('${source}').first().json.${champ}`;
// "Bonjour {{nom}}" becomes a concatenation. Only field names are replaced, the rest is text.
function concat(modele, source, enrober = (x) => `String(${x} ?? '')`, lignes = new Set()) {
  const parts = []; let i = 0;
  for (const m of modele.matchAll(/\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g)) {
    if (m.index > i) parts.push(js(modele.slice(i, m.index)));
    parts.push(lignes.has(m[1]) ? enLignes(ref(source, m[1])) : enrober(ref(source, m[1]))); i = m.index + m[0].length;
  }
  if (i < modele.length || !parts.length) parts.push(js(modele.slice(i)));
  return parts.join(' + ');
}
// Line items are read one per row in a message or a title.
const enLignes = (x) => `JSON.parse(${x} || '[]').map((l) => Object.values(l).filter((v) => v !== null && v !== '').join(', ')).join(${JSON.stringify('\n')})`;
// A formula becomes an n8n expression: it follows the fields a step has just changed ("neufs": identifier to code).
function enCode(champs, c, source, neufs) {
  const lire = (id) => { const k = champs.find((x) => x.id === id), r = ref(source, id); return neufs[id] ? `(Number(${neufs[id]}) || 0)` : k.formule ? arbre(lireFormule(k.formule)) : k.type === 'lignes' ? `JSON.parse(${r} || '[]').reduce((s, l) => s + (Number(l.${k.total}) || 0), 0)` : `(Number(${r}) || 0)`; };
  const arbre = (x) => (x.champ ? lire(x.champ) : x.op ? `(${arbre(x.a)} ${x.op} ${arbre(x.b)})` : String(x.n));
  return `((v) => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null))(${arbre(lireFormule(c.formule))})`;
}
const expr = (code) => `={{ ${code} }}`;

/* ---------- shared nodes ---------- */
const colonnes = (valeurs, types = {}) => ({ mappingMode: 'defineBelow', value: valeurs, schema: Object.keys(valeurs).map((k) => ({ id: k, displayName: k, type: types[k] || S, display: true })) });
const filtreId = (code) => ({ matchType: 'allConditions', filters: { conditions: [{ keyName: 'id', condition: 'eq', keyValue: expr(code) }] } });
const table = (operation, nom, reste) => ({ type: 'n8n-nodes-base.dataTable', typeVersion: 1.1, parameters: { resource: 'row', operation, dataTableId: { __rl: true, mode: 'name', value: nom }, ...reste } });
const webhook = (chemin, cle) => ({ type: 'n8n-nodes-base.webhook', typeVersion: 2.3, parameters: { httpMethod: 'POST', path: chemin, authentication: 'none', responseMode: 'responseNode', options: { onlyRunIf: expr(`$json.headers['x-studio-cle'] === ${js(cle)}`) } } });
const repondre = (code) => ({ type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1.5, parameters: { respondWith: 'json', responseBody: expr(code), options: {} } });
const vrai = (code) => ({ type: 'n8n-nodes-base.if', typeVersion: 2.3, parameters: { conditions: { combinator: 'and', options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 }, conditions: [{ id: 'c1', leftValue: expr(code), rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }] }, options: {} } });
const code = (jsCode) => ({ type: 'n8n-nodes-base.code', typeVersion: 2, parameters: { mode: 'runOnceForAllItems', language: 'javaScript', jsCode } });
const attendre = (parameters) => ({ type: 'n8n-nodes-base.wait', typeVersion: 1.3, parameters });

const nombre = (v) => Number(String(v).replace(/\s/g, '').replace(',', '.')) || 0;
const estOui = (v) => ['oui', 'yes', 'true', '1'].includes(String(v).trim().toLowerCase());
function test(n, r, type) {
  const v = n.valeur.trim(), lit = js(v.toLowerCase()), t = `String(${r} ?? '').trim().toLowerCase()`;
  const [g, d] = type === 'number' ? [`Number(${r} ?? 0)`, nombre(v)] : [t, lit];
  const egal = type === 'boolean' ? `Boolean(${r}) === ${estOui(v)}` : `${g} === ${d}`;
  return { superieur: `${g} > ${d}`, inferieur: `${g} < ${d}`, contient: `${t}.includes(${lit})`, vide: `${t} === ''`, rempli: `${t} !== ''`, different: `!(${egal})`, egal }[n.operateur];
}
const convertir = (code, type) => (type === 'number' ? `(Number(String(${code}).replace(',', '.')) || 0)` : type === 'boolean' ? `['oui', 'yes', 'true', '1'].includes(String(${code}).trim().toLowerCase())` : code);

/* ---------- one drawn process = one workflow ---------- */
const PAS = 220;
function processus(app, p, ctx) {
  const T = traduire(app.langue), DOSSIER = p.noeuds.some((n) => n.chaque && n.sur === 'dossiers') ? T`Lire le dossier` : T`Enregistrer le dossier`, t = app.tables.find((x) => x.id === p.table);
  const nomT = nomTable(app, t.id), nomTaches = nomTable(app, 'taches__'), nomJournal = nomTable(app, 'journal__');
  const types = { ...Object.fromEntries(t.champs.map((c) => [c.id, typeDe(c)])), dossier_id: 'number' };
  const noeuds = [], liens = [], noms = new Set(), groupes = [];
  const poser = (nom, y, def) => {
    const b = nom.replace(/\{\{.*?\}\}/g, '…').replace(/['"\\{}$`\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70); let name = b, i = 2;
    while (noms.has(name)) name = `${b} (${i++})`;
    noms.add(name); noeuds.push({ name, position: [0, Math.round(y)], ...def }); return name;
  };
  // "retour": a link going back up (reminders, several expected answers). It does not count in the layout.
  const lier = (source, target, sourceIndex = 0, retour = false) => liens.push({ source, target, sourceIndex, ...(retour ? { retour } : {}) });
  const idDossier = ref(DOSSIER, 'id');
  const journal = (acteur, action, detail) => table('insert', nomJournal, { columns: colonnes({ dossier_id: expr(idDossier), source: marque(app, t.id), acteur: expr(acteur), action: expr(action), detail: expr(detail) }, types) });

  // Start: the application's form, saving, acknowledgment.
  const dep = p.noeuds.find((n) => n.type === 'depart'), fixe = !!dep.chaque, recu = fixe ? null : poser(T`Formulaire reçu`, 0, webhook(`studio/${app.id}/${p.id}`, ctx.cle));
  const valeurs = Object.fromEntries(t.champs.map((c) => [c.id, expr(`$json.body.donnees.${c.id} ?? null`)]));
  const enr = fixe ? departFixe({ T, t, dep, nomT, poser, lier, DOSSIER, types }) : poser(DOSSIER, 0, table('insert', nomT, { columns: colonnes({ ...valeurs, statut: p.direct ? T`Enregistré` : T`Nouveau`, auteur: expr("$json.body.auteur || ''") }, types) }));
  let acc = enr; if (!fixe) { acc = poser(T`Accuser réception`, 0, repondre('JSON.stringify({ ok: true, id: $json.id })')); lier(recu, enr); lier(enr, acc); }
  // Each pass is recorded. If a step fails, n8n itself runs the bottom branch, which says which one and why.
  const nomPassages = nomTable(app, 'passages__'), bas = Math.max(...p.noeuds.map((n) => (n.y - dep.y) * 1.6)) + 600;
  const debut = poser(T`Noter le passage`, 0, table('insert', nomPassages, { columns: colonnes({ dossier_id: expr(idDossier), source: marque(app, t.id), processus: p.nom, execution: expr('String($execution.id)'), etat: '', etape: '', message: '' }, types) })); lier(acc, debut);
  const echec = poser(T`Une étape a échoué`, bas, { type: 'n8n-nodes-base.errorTrigger', typeVersion: 1, parameters: {} });
  lier(echec, poser(T`Noter l’échec`, bas, table('update', nomPassages, { matchType: 'allConditions', filters: { conditions: [{ keyName: 'execution', condition: 'eq', keyValue: expr("String($json.execution?.id || '')") }] }, columns: colonnes({ etat: 'echec', etape: expr("String($json.execution?.lastNodeExecuted || '')"), message: expr("String($json.execution?.error?.message || '').slice(0, 500)") }) })));
  groupes.push({ name: T`Départ`, nodeNames: [...new Set([enr, acc, debut])] });

  // A step reading the record after a change reads it again first, otherwise it would see the starting values.
  const parId = Object.fromEntries(p.noeuds.map((n) => [n.id, n])), depart = p.noeuds.find((n) => n.type === 'depart');
  const amont = (id, vus = new Set()) => { for (const l of p.liens) if (l.vers === id && !vus.has(l.de)) { vus.add(l.de); amont(l.de, vus); } return vus; };
  const modifie = (n) => ['statut', 'modifier'].includes(n.type) || (n.type === 'ia' && n.champs.length) || (n.type === 'http' && n.champ);
  const lies = (ids) => dependants(t.champs, ids), multiples = new Set(t.champs.filter((k) => k.type === 'lignes').map((k) => k.id));
  const lit = (n) => ['condition', 'http', 'ia'].includes(n.type) || (n.type === 'modifier' && lies([n.champ]).length > 0) || [n.titre, n.valeur, n.message, n.a, n.objet].some((s) => /\{\{/.test(s || ''));

  const ports = { [depart.id]: { sorties: { suite: [debut, 0] } } };
  for (const n of p.noeuds) {
    const avant = amont(n.id); if (n === depart || !avant.has(depart.id)) continue;
    let source = DOSSIER, entree = null, dernier = null;
    const y = (n.y - depart.y) * 1.6, sorties = {}, etape = [];
    const chainer = (nom, def) => { const r = poser(nom, y, def); if (dernier) lier(dernier, r); else entree = r; dernier = r; etape.push(r); return r; };
    // Calculated fields follow the values a step has just written.
    const suivants = (neufs) => ({ ...neufs, ...Object.fromEntries(lies(Object.keys(neufs)).map((k) => [k.id, enCode(t.champs, k, source, neufs)])) });
    const maj = (nom, champ, code) => chainer(nom, table('update', nomT, { ...filtreId(idDossier), columns: colonnes(Object.fromEntries(Object.entries(suivants({ [champ]: code })).map(([k, x]) => [k, expr(x)])), types) }));
    if (lit(n) && [...avant].some((id) => modifie(parId[id]))) source = chainer(T`Relire le dossier`, table('get', nomT, { ...filtreId(idDossier), returnAll: false, limit: 1 }));
    const c = (s) => concat(s, source, undefined, multiples);

    if (n.type === 'tache' && (n.delai || n.autres || n.prevenir)) {
      const issue = tacheSuivie({ T, n, t, source: marque(app, t.id), p, c, ctx, chainer, poser: (nom, dy, def) => { const r = poser(nom, y + dy, def); etape.push(r); return r; }, lier, types, nomTaches, nomJournal, idDossier, recu, journal });
      sorties.approuvee = [issue, 0]; sorties.refusee = [issue, 1];
    } else if (n.type === 'tache') {
      const cree = chainer(T`Tâche humaine : ${n.titre}`, table('insert', nomTaches, { columns: colonnes({
        dossier_id: expr(idDossier), source: marque(app, t.id), processus: p.nom, titre: expr(c(n.titre)), role: n.role, statut: 'a_traiter', commentaire: '', traite_par: '', adresse_reprise: expr('$execution.resumeUrl'),
      }, types) }));
      const att = chainer(T`Attendre la décision`, attendre({ resume: 'webhook', httpMethod: 'POST', responseMode: 'onReceived', options: {} }));
      const dec = (k) => `String(${ref(att, 'body')}.${k} || '')`;
      chainer(T`Enregistrer la décision`, table('update', nomTaches, { ...filtreId(ref(cree, 'id')), columns: colonnes({ statut: expr(dec('decision')), commentaire: expr(dec('commentaire')), traite_par: expr(dec('par')) }, types) }));
      chainer(T`Noter la décision`, journal(dec('par'), `${ref(cree, 'titre')} + (${dec('decision')} === 'approuvee' ? ${js(T` : accord`)} : ${js(T` : refus`)})`, dec('commentaire')));
      const si = chainer(T`Accord ?`, vrai(`${dec('decision')} === 'approuvee'`));
      sorties.approuvee = [si, 0]; sorties.refusee = [si, 1];
    } else if (n.type === 'condition') {
      const si = chainer(T`Condition : ${n.champ}`, vrai(test(n, ref(source, n.champ), types[n.champ])));
      sorties.oui = [si, 0]; sorties.non = [si, 1];
    } else if (n.type === 'ia') {
      const C = configurer(app, t, n, ctx.ia), consultes = [];
      const toujours = { settings: { alwaysOutputData: true, executeOnce: true } };
      for (const x of C.tables) consultes.push([x.id, chainer(T`Consulter ${x.nom}`, { ...table('get', nomTable(app, x.id), { returnAll: true }), ...toujours })]);
      const depense = chainer(T`Dépense du mois`, { ...table('get', nomTable(app, 'ia__'), { matchType: 'allConditions', filters: { conditions: [{ keyName: 'mois', condition: 'eq', keyValue: expr("$now.toFormat('yyyy-MM')") }] }, returnAll: true }), ...toujours });
      const prep = chainer(T`Préparer la demande`, { ...code(codePreparer(C, source, consultes, depense, recu)), settings: { executeOnce: true } });
      const permis = chainer(T`Budget respecté ?`, vrai('$json.autorise'));
      const appel = chainer(T`Demander à l’IA`, noeudAppel(C.fournisseur, ctx.ia.url, ctx.ia.acces, expr('JSON.stringify($json.corps)'), expr('JSON.stringify($json.entetes)')));
      const lu = chainer(T`Lire la réponse`, code(codeConclure(C, source, prep, appel))); lier(permis, lu, 1);
      const de = (k) => ref(lu, k);
      chainer(T`Compter la dépense`, table('insert', nomTable(app, 'ia__'), { columns: colonnes({ dossier_id: expr(idDossier), processus: p.nom, fournisseur: C.fournisseur, modele: C.modele, entree: expr(de('entree')), sortie: expr(de('sortie')), cout: expr(de('cout')), mois: expr("$now.toFormat('yyyy-MM')"), resultat: expr(`${de('ok')} ? 'ok' : 'echec'`) }, { ...types, entree: 'number', sortie: 'number', cout: 'number' }) }));
      chainer(T`Noter la proposition`, journal(js(T`IA`), `${de('ok')} ? ${js(T`Proposition de l’IA`)} : ${js(T`L’IA n’a pas pu répondre`)}`, de('explication')));
      const si = chainer(T`Réponse obtenue ?`, vrai(de('ok')));
      sorties.suite = [si, 0]; sorties.echec = [si, 1];
      if (n.champs.length) sorties.suite = [chainer(T`Remplir le dossier`, table('update', nomT, { ...filtreId(idDossier), columns: colonnes(Object.fromEntries(Object.entries(suivants(Object.fromEntries(n.champs.map((k) => [k, de(`champs.${k}`)])))).map(([k, x]) => [k, expr(x)])), types) })), 0];
    } else {
      if (n.type === 'statut') { maj(T`Statut : ${n.valeur}`, 'statut', c(n.valeur)); chainer(T`Noter le statut`, journal(js(T`Processus`), `${js(T`Statut : ${''}`)} + ${c(n.valeur)}`, "''")); }
      if (n.type === 'modifier') maj(T`Modifier : ${n.champ}`, n.champ, convertir(c(n.valeur), types[n.champ]));
      if (n.type === 'journal') chainer(T`Ajouter au suivi`, journal(js(T`Processus`), c(n.message), "''"));
      if (n.type === 'attente') chainer(T`Attendre`, attendre({ resume: 'timeInterval', amount: n.duree, unit: n.unite }));
      if (n.type === 'email') {
        chainer(T`Envoyer un e-mail`, { type: 'n8n-nodes-base.emailSend', typeVersion: 2.1, credentials: { smtp: ctx.acces.smtp },
          parameters: { resource: 'email', operation: 'send', fromEmail: n.expediteur, toEmail: expr(c(n.a)), subject: expr(c(n.objet)), emailFormat: 'text', text: expr(c(n.message)), options: { appendAttribution: false } } });
      }
      if (n.type === 'http') {
        const envoi = ['GET', 'DELETE'].includes(n.methode) ? {} : { sendBody: true, contentType: 'json', specifyBody: 'json', jsonBody: expr(`JSON.stringify($('${source}').first().json)`) };
        const h = chainer(T`Appeler un service web`, { type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, parameters: { method: n.methode, url: expr(concat(n.url, source, (r) => `encodeURIComponent(${r} ?? '')`)), ...envoi, options: { timeout: 30000, response: { response: { responseFormat: 'text', outputPropertyName: 'reponse' } } } } });
        if (n.champ) maj(T`Garder la réponse : ${n.champ}`, n.champ, `String(${ref(h, 'reponse')} ?? '').slice(0, 5000)`);
      }
      sorties.suite = [dernier, 0];
    }
    if (etape.length > 1) groupes.push({ name: etape.find((e) => !e.startsWith(T`Relire le dossier`)), nodeNames: etape });
    ports[n.id] = { entree, sorties };
  }
  for (const l of p.liens) if (ports[l.de] && ports[l.vers]?.entree) { const [s, i] = ports[l.de].sorties[l.sortie]; lier(s, ports[l.vers].entree, i); }
  ranger(noeuds, liens);
  return { cle: p.id, nom: `${app.nom} - ${p.nom}`, noeuds, liens, groupes, ...(fixe ? { reglages: { timezone: dep.fuseau || Intl.DateTimeFormat().resolvedOptions().timeZone } } : {}) };
}

// Scheduled start: a new record, or one run for each record already saved. Each run is a separate
// execution (the workflow calls itself), so that a wait or a failure on one record does not stop the others.
function departFixe({ T, t, dep, nomT, poser, lier, DOSSIER, types }) {
  const [h, m] = dep.heure.split(':').map(Number), regle = { field: { jour: 'days', semaine: 'weeks', mois: 'months' }[dep.chaque], triggerAtHour: h, triggerAtMinute: m, ...(dep.jours ? { triggerAtDay: dep.jours.map((x) => x % 7) } : {}), ...(dep.jour ? { triggerAtDayOfMonth: dep.jour } : {}) };
  const heure = poser(T`À heure fixe`, 0, { type: 'n8n-nodes-base.scheduleTrigger', typeVersion: 1.4, parameters: { rule: { interval: [regle] } } });
  if (dep.sur === 'nouveau') { const n = poser(DOSSIER, 0, table('insert', nomT, { columns: colonnes({ ...Object.fromEntries(t.champs.filter((c) => c.type === 'ouinon').map((c) => [c.id, expr('false')])), statut: T`Nouveau`, auteur: T`Processus` }, types) })); lier(heure, n); return n; }
  const lus = poser(T`Chercher les dossiers`, 0, table('get', nomT, { ...(dep.filtre ? { matchType: 'allConditions', filters: { conditions: [{ keyName: 'statut', condition: 'eq', keyValue: dep.filtre }] } } : {}), returnAll: true })); lier(heure, lus);
  lier(lus, poser(T`Un passage par dossier`, 0, { type: 'n8n-nodes-base.executeWorkflow', typeVersion: 1.2, parameters: { source: 'database', workflowId: { __rl: true, mode: 'id', value: expr('$workflow.id') }, mode: 'each', options: { waitForSubWorkflow: false } } }));
  const un = poser(T`Dossier à suivre`, 200, { type: 'n8n-nodes-base.executeWorkflowTrigger', typeVersion: 1.1, parameters: { inputSource: 'passthrough' } }), n = poser(DOSSIER, 200, table('get', nomT, { ...filtreId('$json.id'), returnAll: false, limit: 1 })); lier(un, n); return n;
}

// Task with a due date, reminders, substitute, email or several expected answers. One row per profile asked,
// then a single wait, resumed at each answer and each due date, until the decision is settled.
function tacheSuivie({ T, n, t, source, p, c, ctx, chainer, poser, lier, types, nomTaches, nomJournal, idDossier, recu, journal }) {
  const etape = expr(`$execution.id + ${js(`/${n.id}`)}`), roles = [n.role, ...(n.autres || [])], str = JSON.stringify;
  const deCetteEtape = (...plus) => ({ matchType: 'allConditions', filters: { conditions: [{ keyName: 'etape', condition: 'eq', keyValue: etape }, ...plus] } });
  const suite = n.delai ? `$now.plus({ ${n.unite}: ${n.delai} }).toUTC().toISO()` : "''";
  // An email refused by the server does not stop the record: the history says so, and the task stays visible in the application.
  const avertir = (suffixe, objet, suivant, lignes) => {
    const qui = suivant(T`Personnes à prévenir${suffixe}`, code(`const recus = ${recu ? `$('${recu}').first().json.body?.destinataires || ` : ''}${str(ctx.destinataires || {})};\nreturn ${lignes ? `$('${lignes}').all()` : '$input.all()'}.map((l) => ({ json: { titre: l.json.titre, role: l.json.role, a: (recus[l.json.role] || []).join(', ') } }));`));
    const texte = `${js(T`Une décision vous attend :`)} + ' ' + $json.titre${ctx.lien ? ` + ${js(`\n\n${ctx.lien}`)}` : ''}`, ligne = `$('${qui}').all()[$itemIndex].json`;
    suivant(T`Prévenir par e-mail${suffixe}`, { type: 'n8n-nodes-base.emailSend', typeVersion: 2.1, credentials: { smtp: ctx.acces.smtp }, settings: { onError: 'continueRegularOutput' },
      parameters: { resource: 'email', operation: 'send', fromEmail: n.expediteur, toEmail: expr('$json.a'), subject: expr(`${js(objet)} + $json.titre`), emailFormat: 'text', text: expr(texte), options: { appendAttribution: false } } });
    return suivant(T`Noter l’envoi${suffixe}`, journal(js(T`Processus`), `${ligne}.role + (!${ligne}.a ? ${js(T` : aucune adresse e-mail à prévenir`)} : $json.error ? ${js(T` : l’e-mail n’a pas pu partir`)} : ${js(T` : prévenu par e-mail`)})`, "''"));
  };

  chainer(T`À qui demander`, code(`return ${str(roles)}.map((role) => ({ json: { role } }));`));
  chainer(T`Tâche humaine : ${n.titre}`, table('insert', nomTaches, { columns: colonnes({
    dossier_id: expr(idDossier), source, processus: p.nom, titre: expr(c(n.titre)), role: expr('$json.role'), statut: 'a_traiter', commentaire: '', traite_par: '', adresse_reprise: expr('$execution.resumeUrl'), etape, echeance: expr(suite), relances: expr('0'),
  }, { ...types, relances: 'number' }) }));
  if (n.prevenir) avertir('', T`À décider : `, chainer);
  const etat = chainer(T`Réponses reçues`, { ...table('get', nomTaches, { ...deCetteEtape(), returnAll: true }), settings: { executeOnce: true } }), acquis = n.accord === 'un' ? 'oui > 0' : 'non > 0';
  const point = chainer(T`Faire le point`, code(`const l = $input.all().map((i) => i.json), nb = (s) => l.filter((x) => x.statut === s).length, oui = nb('approuvee'), non = nb('refusee'), reste = l.filter((x) => x.statut === 'a_traiter');
return [{ json: { fini: !reste.length || ${acquis}, accord: ${n.accord === 'un' ? 'oui > 0' : 'non === 0'}, prochaine: reste.map((x) => x.echeance).filter(Boolean).sort()[0] || '2099-01-01T00:00:00.000Z' } }];`));
  const fini = chainer(T`Décision acquise ?`, vrai('$json.fini'));

  // Waiting: an answer, or the due date.
  let attente = poser(T`Attendre la décision`, 200, attendre({ resume: 'webhook', httpMethod: 'POST', responseMode: 'onReceived', ...(n.delai ? { limitWaitTime: true, limitType: 'atSpecifiedTime', maxDateAndTime: expr('$json.prochaine') } : {}), options: {} })); lier(fini, attente, 1);
  if (n.delai) { const si = poser(T`Réponse reçue ?`, 200, vrai('Boolean($json.body)')); lier(attente, si); attente = si; }
  const branche = (de, port, dy) => { let d = de, i = port; const suivant = (nom, def) => { const r = poser(nom, dy, def); lier(d, r, i); d = r; i = 0; return r; }; suivant.fin = () => lier(d, etat, 0, true); return suivant; };
  const reponse = branche(attente, 0, 200);
  reponse(T`Enregistrer la décision`, table('update', nomTaches, { ...deCetteEtape({ keyName: 'id', condition: 'eq', keyValue: expr('Number($json.body.tache)') }), columns: colonnes({ statut: expr("String($json.body.decision || '')"), commentaire: expr("String($json.body.commentaire || '')"), traite_par: expr("String($json.body.par || '')") }) }));
  reponse(T`Noter la décision`, journal('$json.traite_par', `$json.titre + ($json.statut === 'approuvee' ? ${js(T` : accord`)} : ${js(T` : refus`)})`, '$json.commentaire')); reponse.fin();
  if (n.delai) {
    const retard = branche(attente, 1, 400);
    const du = retard(T`Échéance dépassée`, code(`const suite = ${suite}, limite = new Date(Date.now() + 60000).toISOString(), l = $('${etat}').all().map((i) => i.json).filter((x) => x.statut === 'a_traiter' && x.echeance), dus = l.filter((x) => x.echeance <= limite), remplacant = ${str(n.remplacant || '')};
return (dus.length ? dus : l).map((x) => {
  const n = Number(x.relances) || 0, r = { id: x.id, titre: x.titre, role: x.role, relances: n, echeance: suite };
  if (n < ${n.relances || 0}) return { json: { ...r, relances: n + 1, action: x.role + ${str(T` : relance`)} } };
  if (remplacant && x.role !== remplacant) return { json: { ...r, role: remplacant, relances: 0, action: ${str(T`Sans réponse, la tâche passe à : `)} + remplacant } };
  return { json: { ...r, echeance: '', action: x.role + ${str(T` : toujours sans réponse, plus de relance prévue`)} } };
});`));
    retard(T`Mettre la tâche à jour`, table('update', nomTaches, { ...filtreId('$json.id'), columns: colonnes({ role: expr('$json.role'), relances: expr('$json.relances'), echeance: expr('$json.echeance') }, { relances: 'number' }) }));
    retard(T`Noter la relance`, journal(js(T`Processus`), `$('${du}').all()[$itemIndex].json.action`, "''"));
    if (n.prevenir) avertir(T` (relance)`, T`Rappel, à décider : `, retard, du);
    retard.fin();
  }
  // Answers no longer needed are removed from the lists.
  if (n.autres) chainer(T`Retirer les tâches restantes`, { ...table('update', nomTaches, { ...deCetteEtape({ keyName: 'statut', condition: 'eq', keyValue: 'a_traiter' }), columns: colonnes({ statut: 'sans_objet' }) }), settings: { alwaysOutputData: true, executeOnce: true } });
  return chainer(T`Accord ?`, vrai(`$('${point}').first().json.accord`));
}

// Column = longest path from the start. Two nodes never overlap.
function ranger(noeuds, liens) {
  const rang = Object.fromEntries(noeuds.map((n) => [n.name, 0])), pris = new Set();
  for (let bouge = true, tour = 0; bouge && tour < noeuds.length; tour++) {
    bouge = false;
    for (const l of liens) if (!l.retour && rang[l.target] <= rang[l.source]) { rang[l.target] = rang[l.source] + 1; bouge = true; }
  }
  for (const n of noeuds) {
    const col = rang[n.name], place = (y) => `${col}|${Math.round(y / 200)}`; let y = n.position[1];
    while (pris.has(place(y))) y += 200;
    pris.add(place(y)); n.position = [col * PAS, y];
  }
}

// One read workflow per application: the application never accesses n8n's database directly.
function lecture(app, ctx) {
  const T = traduire(app.langue);
  const noeuds = [{ name: T`Lecture demandée`, position: [0, 0], ...webhook(`studio/${app.id}/lire__`, ctx.cle) }], morceaux = [];
  for (const id of [...app.tables.map((t) => t.id), 'taches__', 'journal__', 'passages__', ...(avecIA(app) ? ['ia__'] : [])]) {
    const name = T`Lire ${id}`;
    noeuds.push({ name, position: [noeuds.length * PAS, 0], ...table('get', nomTable(app, id), { returnAll: true }), settings: { alwaysOutputData: true, executeOnce: true } });
    morceaux.push(`${id}: $('${name}').all().map(i => i.json).filter(r => r.id)`);
  }
  noeuds.push({ name: T`Renvoyer les données`, position: [noeuds.length * PAS, 0], ...repondre(`JSON.stringify( { ok: true, tables: { ${morceaux.join(', ')} } } )`), settings: { executeOnce: true } });
  // A successful reading is not kept in n8n's history: it would fill it up with copies of the rows. A failed one stays, to be understood.
  return { cle: 'lire__', nom: T`${app.nom} - Données`, noeuds, liens: noeuds.slice(1).map((n, i) => ({ source: noeuds[i].name, target: n.name, sourceIndex: 0 })), reglages: { saveDataSuccessExecution: 'none', saveDataErrorExecution: 'all', saveExecutionProgress: false } };
}
const compiler = (app, ctx) => ({ tables: tables(app), workflows: [lecture(app, ctx), ...[...app.processus, ...processusDirects(app)].map((p) => processus(app, p, ctx))] });
// Gateway: the studio sends its own requests through it, so that keys stay in n8n.
function passerelle(f, url, acces, cle, nom) {
  const noeuds = [{ name: 'Demande du studio', position: [0, 0], ...webhook(`studio/passerelle__/${f}`, cle) },
    { name: 'Demander à l’IA', position: [PAS, 0], ...noeudAppel(f, url, acces, expr('JSON.stringify($json.body.corps)'), expr('JSON.stringify($json.body.entetes)')) },
    { name: 'Rendre la réponse', position: [2 * PAS, 0], ...repondre('JSON.stringify({ ok: true, code: $json.statusCode || 0, corps: $json.body || null })') }];
  return { cle: f, nom, noeuds, liens: [{ source: noeuds[0].name, target: noeuds[1].name, sourceIndex: 0 }, { source: noeuds[1].name, target: noeuds[2].name, sourceIndex: 0 }] };
}
// Writing from the editor's grid: a single workflow per application, installed on the first change. The table and the values arrive already checked by the studio.
function grille(app, cle) {
  const T = traduire(app.langue), RECU = T`Modification demandée`, corps = `$('${RECU}').first().json.body`, noeuds = [{ name: RECU, position: [0, 0], ...webhook(`studio/${app.id}/grille__`, cle) }], liens = [];
  const propre = `'studio_${app.id}__' + String(${corps}.table).replace(/[^a-z0-9_]/g, '')`, nom = expr(Object.keys(app.physiques || {}).length ? `(${JSON.stringify(app.physiques)})[${corps}.table] || (${propre})` : propre), auto = { columns: { mappingMode: 'autoMapInputData', value: {}, schema: [] } };
  const poser = (name, col, rang, def, de, sortie = 0) => { noeuds.push({ name, position: [col * PAS, rang * 200], ...def }); if (de) liens.push({ source: de, target: name, sourceIndex: sortie }); return name; };
  const lignes = (x) => code(`const c = ${corps};\nreturn ${x};`), tout = { settings: { alwaysOutputData: true } };
  const fin = (x) => ({ ...repondre(x), settings: { executeOnce: true } });
  const sup = poser(T`Supprimer ?`, 1, 0, vrai(`${corps}.action === 'supprimer'`), RECU), ids = poser(T`Lignes à supprimer`, 2, 0, lignes('c.ids.map((ligne) => ({ json: { ligne } }))'), sup);
  poser(T`Confirmer la suppression`, 4, 0, fin('JSON.stringify({ ok: true })'), poser(T`Supprimer les lignes`, 3, 0, { ...table('deleteRows', nom, filtreId('$json.ligne')), ...tout }, ids));
  const aj = poser(T`Ajouter ?`, 2, 1, vrai(`${corps}.action === 'ajouter'`), sup, 1), rendre = (n) => fin(`JSON.stringify({ ok: true, lignes: $('${n}').all().map((l) => l.json).filter((l) => l.id) })`);
  const ajout = poser(T`Ajouter les lignes`, 4, 1, { ...table('insert', nom, auto), ...tout }, poser(T`Lignes à ajouter`, 3, 1, lignes('c.lignes.map((json) => ({ json }))'), aj)); poser(T`Rendre les lignes ajoutées`, 5, 1, rendre(ajout), ajout);
  const modif = poser(T`Modifier les lignes`, 4, 2, { ...table('update', nom, { ...filtreId(`${corps}.lignes[$itemIndex].id`), ...auto }), ...tout }, poser(T`Valeurs à modifier`, 3, 2, lignes('c.lignes.map((l) => ({ json: l.valeurs }))'), aj, 1)); poser(T`Rendre les lignes modifiées`, 5, 2, rendre(modif), modif);
  return { cle: 'grille__', nom: T`${app.nom} - Modifier les données`, noeuds, liens };
}
// Emails of the studio itself. Their content is not kept in n8n's executions: it may hold a link that opens an account.
function courrier(cle, smtp, expediteur) {
  const noeuds = [{ name: 'E-mail demandé', position: [0, 0], ...webhook('studio/courrier__', cle) },
    { name: 'Envoyer l’e-mail', position: [PAS, 0], type: 'n8n-nodes-base.emailSend', typeVersion: 2.1, credentials: { smtp }, parameters: { resource: 'email', operation: 'send', fromEmail: expediteur, toEmail: expr('$json.body.a'), subject: expr('$json.body.objet'), emailFormat: 'text', text: expr('$json.body.texte'), options: { appendAttribution: false } } },
    { name: 'Confirmer l’envoi', position: [2 * PAS, 0], ...repondre('JSON.stringify({ ok: true })') }];
  return { cle: 'courrier__', nom: 'Studio - E-mails des comptes', noeuds, liens: [0, 1].map((i) => ({ source: noeuds[i].name, target: noeuds[i + 1].name, sourceIndex: 0 })), reglages: { saveDataSuccessExecution: 'none', saveDataErrorExecution: 'none', saveExecutionProgress: false } };
}
// Raised when published workflows must be installed again to benefit from a change made here.
const COMPILATION = 2;
module.exports = { COMPILATION, compiler, courrier, passerelle, avecIA, grille, typeDe };
