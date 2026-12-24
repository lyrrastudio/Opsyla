// Traduit une application en tables et en workflows n8n (nœuds et liens). Aucune IA ici : le même dessin donne toujours le même workflow.
const { traduire } = require('../public/langue.js');
const { processusDirects } = require('./modele'), { noeudAppel } = require('./fournisseurs'), { configurer, codePreparer, codeConclure } = require('./agent');
const TYPE_COLONNE = { nombre: 'number', ouinon: 'boolean' };
const typeDe = (c) => TYPE_COLONNE[c.type] || 'string';
const nomTable = (app, t) => `studio_${app.id}__${t}`;
const cols = (o) => Object.entries(o).map(([name, type]) => ({ name, type }));
const S = 'string';
const avecIA = (app) => app.processus.some((p) => p.noeuds.some((n) => n.type === 'ia'));

const tables = (app) => [
  ...app.tables.map((t) => ({ name: nomTable(app, t.id), columns: [...t.champs.map((c) => ({ name: c.id, type: typeDe(c) })), ...cols({ statut: S, auteur: S })] })),
  { name: nomTable(app, 'taches__'), columns: cols({ dossier_id: 'number', source: S, processus: S, titre: S, role: S, statut: S, commentaire: S, traite_par: S, adresse_reprise: S }) },
  { name: nomTable(app, 'journal__'), columns: cols({ dossier_id: 'number', source: S, acteur: S, action: S, detail: S }) },
  ...(avecIA(app) ? [{ name: nomTable(app, 'ia__'), columns: cols({ dossier_id: 'number', processus: S, fournisseur: S, modele: S, entree: 'number', sortie: 'number', cout: 'number', mois: S, resultat: S }) }] : []),
];

/* ---------- écriture des expressions n8n ---------- */
// Chaîne JavaScript sans accolades : n8n ferme une expression au premier « }} », même entre guillemets.
const js = (s) => JSON.stringify(String(s)).replace(/[{}]/g, (c) => (c === '{' ? '\\u007b' : '\\u007d')).replace(/[\u2028\u2029]/g, ' ');
const ref = (source, champ) => `$('${source}').first().json.${champ}`;
// « Bonjour {{nom}} » devient une concaténation. Seuls les noms de champs sont remplacés, le reste est du texte.
function concat(modele, source, enrober = (x) => `String(${x} ?? '')`) {
  const parts = []; let i = 0;
  for (const m of modele.matchAll(/\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g)) {
    if (m.index > i) parts.push(js(modele.slice(i, m.index)));
    parts.push(enrober(ref(source, m[1]))); i = m.index + m[0].length;
  }
  if (i < modele.length || !parts.length) parts.push(js(modele.slice(i)));
  return parts.join(' + ');
}
const expr = (code) => `={{ ${code} }}`;

/* ---------- nœuds communs ---------- */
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

/* ---------- un processus dessiné = un workflow ---------- */
const PAS = 220;
function processus(app, p, ctx) {
  const T = traduire(app.langue), DOSSIER = T`Enregistrer le dossier`, t = app.tables.find((x) => x.id === p.table);
  const nomT = nomTable(app, t.id), nomTaches = nomTable(app, 'taches__'), nomJournal = nomTable(app, 'journal__');
  const types = { ...Object.fromEntries(t.champs.map((c) => [c.id, typeDe(c)])), dossier_id: 'number' };
  const noeuds = [], liens = [], noms = new Set(), groupes = [];
  const poser = (nom, y, def) => {
    const b = nom.replace(/\{\{.*?\}\}/g, '…').replace(/['"\\{}$`\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70); let name = b, i = 2;
    while (noms.has(name)) name = `${b} (${i++})`;
    noms.add(name); noeuds.push({ name, position: [0, Math.round(y)], ...def }); return name;
  };
  const lier = (source, target, sourceIndex = 0) => liens.push({ source, target, sourceIndex });
  const idDossier = ref(DOSSIER, 'id');
  const journal = (acteur, action, detail) => table('insert', nomJournal, { columns: colonnes({ dossier_id: expr(idDossier), source: t.id, acteur: expr(acteur), action: expr(action), detail: expr(detail) }, types) });

  // Départ : formulaire de l'application, enregistrement, accusé de réception.
  const recu = poser(T`Formulaire reçu`, 0, webhook(`studio/${app.id}/${p.id}`, ctx.cle));
  const valeurs = Object.fromEntries(t.champs.map((c) => [c.id, expr(`$json.body.donnees.${c.id} ?? null`)]));
  const enr = poser(DOSSIER, 0, table('insert', nomT, { columns: colonnes({ ...valeurs, statut: p.direct ? T`Enregistré` : T`Nouveau`, auteur: expr("$json.body.auteur || ''") }, types) }));
  const acc = poser(T`Accuser réception`, 0, repondre('JSON.stringify({ ok: true, id: $json.id })'));
  lier(recu, enr); lier(enr, acc); groupes.push({ name: T`Départ`, nodeNames: [enr, acc] });

  // Une étape qui lit le dossier après une modification le relit d'abord, sinon elle verrait les valeurs de départ.
  const parId = Object.fromEntries(p.noeuds.map((n) => [n.id, n])), depart = p.noeuds.find((n) => n.type === 'depart');
  const amont = (id, vus = new Set()) => { for (const l of p.liens) if (l.vers === id && !vus.has(l.de)) { vus.add(l.de); amont(l.de, vus); } return vus; };
  const modifie = (n) => ['statut', 'modifier'].includes(n.type) || (n.type === 'ia' && n.champs.length) || (n.type === 'http' && n.champ);
  const lit = (n) => ['condition', 'http', 'ia'].includes(n.type) || [n.titre, n.valeur, n.message, n.a, n.objet].some((s) => /\{\{/.test(s || ''));

  const ports = { [depart.id]: { sorties: { suite: [acc, 0] } } };
  for (const n of p.noeuds) {
    const avant = amont(n.id); if (n === depart || !avant.has(depart.id)) continue;
    let source = DOSSIER, entree = null, dernier = null;
    const y = (n.y - depart.y) * 1.6, sorties = {}, etape = [];
    const chainer = (nom, def) => { const r = poser(nom, y, def); if (dernier) lier(dernier, r); else entree = r; dernier = r; etape.push(r); return r; };
    const maj = (nom, champ, code) => chainer(nom, table('update', nomT, { ...filtreId(idDossier), columns: colonnes({ [champ]: expr(code) }, types) }));
    if (lit(n) && [...avant].some((id) => modifie(parId[id]))) source = chainer(T`Relire le dossier`, table('get', nomT, { ...filtreId(idDossier), returnAll: false, limit: 1 }));
    const c = (s) => concat(s, source);

    if (n.type === 'tache') {
      const cree = chainer(T`Tâche humaine : ${n.titre}`, table('insert', nomTaches, { columns: colonnes({
        dossier_id: expr(idDossier), source: t.id, processus: p.nom, titre: expr(c(n.titre)), role: n.role, statut: 'a_traiter', commentaire: '', traite_par: '', adresse_reprise: expr('$execution.resumeUrl'),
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
      if (n.champs.length) sorties.suite = [chainer(T`Remplir le dossier`, table('update', nomT, { ...filtreId(idDossier), columns: colonnes(Object.fromEntries(n.champs.map((k) => [k, expr(de(`champs.${k}`))])), types) })), 0];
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
  return { cle: p.id, nom: `${app.nom} - ${p.nom}`, noeuds, liens, groupes };
}

// Colonne = plus long chemin depuis le départ. Deux nœuds ne se recouvrent jamais.
function ranger(noeuds, liens) {
  const rang = Object.fromEntries(noeuds.map((n) => [n.name, 0])), pris = new Set();
  for (let bouge = true, tour = 0; bouge && tour < noeuds.length; tour++) {
    bouge = false;
    for (const l of liens) if (rang[l.target] <= rang[l.source]) { rang[l.target] = rang[l.source] + 1; bouge = true; }
  }
  for (const n of noeuds) {
    const col = rang[n.name], place = (y) => `${col}|${Math.round(y / 200)}`; let y = n.position[1];
    while (pris.has(place(y))) y += 200;
    pris.add(place(y)); n.position = [col * PAS, y];
  }
}

// Un workflow de lecture par application : l'application n'accède jamais directement à la base de n8n.
function lecture(app, ctx) {
  const T = traduire(app.langue);
  const noeuds = [{ name: T`Lecture demandée`, position: [0, 0], ...webhook(`studio/${app.id}/lire__`, ctx.cle) }], morceaux = [];
  for (const id of [...app.tables.map((t) => t.id), 'taches__', 'journal__', ...(avecIA(app) ? ['ia__'] : [])]) {
    const name = T`Lire ${id}`;
    noeuds.push({ name, position: [noeuds.length * PAS, 0], ...table('get', nomTable(app, id), { returnAll: true }), settings: { alwaysOutputData: true, executeOnce: true } });
    morceaux.push(`${id}: $('${name}').all().map(i => i.json).filter(r => r.id)`);
  }
  noeuds.push({ name: T`Renvoyer les données`, position: [noeuds.length * PAS, 0], ...repondre(`JSON.stringify( { ok: true, tables: { ${morceaux.join(', ')} } } )`), settings: { executeOnce: true } });
  return { cle: 'lire__', nom: T`${app.nom} - Données`, noeuds, liens: noeuds.slice(1).map((n, i) => ({ source: noeuds[i].name, target: n.name, sourceIndex: 0 })) };
}
const compiler = (app, ctx) => ({ tables: tables(app), workflows: [lecture(app, ctx), ...[...app.processus, ...processusDirects(app)].map((p) => processus(app, p, ctx))] });
// Passerelle : le studio y fait passer ses propres demandes, pour que les clés restent dans n8n.
function passerelle(f, url, acces, cle, nom) {
  const noeuds = [{ name: 'Demande du studio', position: [0, 0], ...webhook(`studio/passerelle__/${f}`, cle) },
    { name: 'Demander à l’IA', position: [PAS, 0], ...noeudAppel(f, url, acces, expr('JSON.stringify($json.body.corps)'), expr('JSON.stringify($json.body.entetes)')) },
    { name: 'Rendre la réponse', position: [2 * PAS, 0], ...repondre('JSON.stringify({ ok: true, code: $json.statusCode || 0, corps: $json.body || null })') }];
  return { cle: f, nom, noeuds, liens: [{ source: noeuds[0].name, target: noeuds[1].name, sourceIndex: 0 }, { source: noeuds[1].name, target: noeuds[2].name, sourceIndex: 0 }] };
}
// Écriture depuis la grille de l'éditeur : un seul workflow par application, installé à la première modification. La table et les valeurs arrivent déjà vérifiées par le studio.
function grille(app, cle) {
  const T = traduire(app.langue), RECU = T`Modification demandée`, corps = `$('${RECU}').first().json.body`, noeuds = [{ name: RECU, position: [0, 0], ...webhook(`studio/${app.id}/grille__`, cle) }], liens = [];
  const nom = expr(`'studio_${app.id}__' + String(${corps}.table).replace(/[^a-z0-9_]/g, '')`), auto = { columns: { mappingMode: 'autoMapInputData', value: {}, schema: [] } };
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
module.exports = { compiler, passerelle, avecIA, grille, typeDe };
