// Flux Power Automate : la définition JSON, seule, dans un package exporté ou dans une solution.
const { T } = require('../langue');
const { brut, espacer, lisible, Illisible, SECRET } = require('./outils');
const { Flux, marque, marques, AUTEUR, NUMERO, cleDe } = require('./flux'), { arbre, COMPARER } = require('./formules');
const { systemeSP } = require('./sharepoint-champs');

const definitionDe = (j) => [j?.properties?.definition, j?.definition, j?.resource?.definition, j].find((d) => d && typeof d === 'object' && d.actions && typeof d.actions === 'object' && d.triggers);
const reconnait = (j) => !!definitionDe(j);
const TYPES = { string: 'texte', number: 'nombre', integer: 'nombre', boolean: 'ouinon', float: 'nombre' };
const FREQ = { second: 1 / 60, minute: 1, hour: 60, day: 1440, week: 10080, month: 43200 };
const GUID = /^\{?[0-9a-f]{8}-[0-9a-f-]{27}\}?$/i;

function lirePA(j, fichier, connu) {
  const def = definitionDe(j), nom = connu || j.properties?.displayName || j.displayName || j.name && !GUID.test(j.name) && j.name || fichier.split('/').pop().replace(/(-[0-9A-F]{8}-[0-9A-F-]{27})?\.json$/i, '');
  const [cleT, dec] = Object.entries(def.triggers)[0] || ['', {}], hoteT = dec.inputs?.host || {}, pT = dec.inputs?.parameters || {};
  const tableDe = (p, meta) => { const t = p?.table; return !t ? '' : GUID.test(t) ? String(meta?.[t] || meta?.[String(t).replace(/[{}]/g, '')] || '').split('/').pop() : String(t); };
  const f = new Flux({ nom: nom === 'definition' ? T`Flux Power Automate` : nom, systeme: 'Power Automate', description: j.properties?.description || def.description, table: /sharepoint/i.test(`${hoteT.apiId}${hoteT.connectionName}`) ? tableDe(pT, dec.metadata) : '' });

  /* ---------- départ ---------- */
  const props = dec.inputs?.schema?.properties || {};
  for (const [k, p] of Object.entries(props)) if (p && typeof p === 'object') f.champ(p.title || k, { nom: p.title || k, type: p['x-ms-content-hint'] === 'FILE' ? 'fichier' : p.enum ? 'choix' : /date/i.test(`${p.format} ${p['x-ms-content-hint']}`) ? 'date' : TYPES[p.type] || 'texte', options: p.enum, saisie: true, requis: (dec.inputs.schema.required || []).includes(k) });
  const alias = new Map(Object.entries(props).map(([k, p]) => [k, p?.title || k]));
  if (dec.type === 'Recurrence' || (dec.recurrence && !Object.keys(props).length && dec.type === 'Recurrence')) f.dire('complete', T`Démarrage programmé`, T`Le flux démarrait tout seul (horaire). Dans le studio, il démarre quand quelqu’un envoie le formulaire.`);
  else if (!Object.keys(props).length) f.dire('approche', T`Démarrage « ${espacer(cleT)} »`, T`Dans le studio, le processus démarre quand quelqu’un envoie le formulaire.`);

  /* ---------- expressions ---------- */
  const variables = new Map(), taches = new Map();
  const colonne = (chemin) => {
    const c = chemin.flatMap((x) => String(x).split('/')).filter((x) => x && !/^(body|value|outputs|item|headers|queries)$/i.test(x)); if (!c.length) return '';
    const n = lisible(c[0]); if (/^(Author|Created ?By|responder|user)$/i.test(n) || /^x-ms-user/i.test(n)) return marque(AUTEUR); if (/^ID$/i.test(n)) return marque(NUMERO); if (/^\{.*\}$/.test(n) || /^(Editor|Modified|Created)$/i.test(n)) return '';
    return f.v(alias.get(c[0]) || n);
  };
  function texteDe(x) {
    if (!x) return ''; if ('v' in x) return x.v;
    const n = x.a[0]?.v;
    switch (x.f) {
      case 'triggerbody': case 'triggeroutputs': case 'item': case 'items': case 'trigger': return colonne(x.c);
      case 'variables': return f.v(n || 'variable');
      case 'outputs': case 'body': case 'actions': {
        if (taches.has(n)) return /comment/i.test(x.c.join()) ? '' : /outcome|SelectedOption|^response|approve/i.test(x.c.join()) || !x.c.length ? marque(cleDe(`reponse de ${n}`)) : '';
        return x.c.length && colonne(x.c) || (variables.has(n) ? f.v(n) : '');
      }
      case 'concat': return x.a.map(texteDe).join('');
      case 'string': case 'int': case 'float': case 'bool': case 'trim': case 'tolower': case 'toupper': case 'json': case 'encodeuricomponent': case 'first': case 'last': case 'coalesce': case 'formatdatetime': case 'formatnumber': case 'base64': case 'split': case 'replace': case 'decimal': return texteDe(x.a[0]);
      default: return '';
    }
  }
  // Une valeur : « @variables('x') », « Bonjour @{triggerBody()?['Nom']} », ou du texte.
  const valeur = (v) => {
    if (v === null || v === undefined) return ''; if (typeof v === 'object') return Array.isArray(v) ? v.map(valeur).filter(Boolean).join(', ') : ''; const s = String(v);
    if (/^@[^@{]/.test(s)) return texteDe(arbre(s.slice(1)));
    let r = '', i = 0;
    while (i < s.length) {
      const d = s.indexOf('@{', i); if (d < 0) { r += s.slice(i); break; } if (s[d - 1] === '@') { r += s.slice(i, d - 1) + '@{'; i = d + 2; continue; }
      r += s.slice(i, d); let k = d + 2, q = false; for (; k < s.length; k++) { if (s[k] === "'") q = !q; else if (s[k] === '}' && !q) break; } r += texteDe(arbre(s.slice(d + 2, k).trim())); i = k + 1;
    }
    return r.replace(/^@@/, '@');
  };
  const depuisArbre = (x) => {
    if (!x) return null; if (x.v === 'true') return null;
    if (x.f === 'and' || x.f === 'or') { const l = x.a.map(depuisArbre); return l.some((c) => !c) ? null : { [x.f === 'and' ? 'et' : 'ou']: l }; }
    if (x.f === 'not') { const c = depuisArbre(x.a[0]); return c && { non: c }; }
    if (x.f === 'empty') return simple(texteDe(x.a[0]), 'vide', '');
    if (Object.hasOwn(COMPARER, x.f)) { if (x.f === 'equals' && ['empty', 'contains', 'and', 'or', 'not', 'equals', 'greater', 'less'].includes(x.a[0]?.f) && ['true', 'false'].includes(x.a[1]?.v)) { const c = depuisArbre(x.a[0]); return c && (x.a[1].v === 'true' ? c : { non: c }); } return simple(texteDe(x.a[0]), COMPARER[x.f], texteDe(x.a[1])); }
    return null;
  };
  const simple = (g, o, d) => (marques(g).length || marques(d).length ? { g, o, d: String(d) } : null);
  const cond = (e) => {
    if (typeof e === 'string') return depuisArbre(arbre(e.replace(/^@/, '').replace(/^\{([\s\S]*)\}$/, '$1')));
    if (!e || typeof e !== 'object') return null; const [k, v] = Object.entries(e)[0] || [];
    if (k === 'and' || k === 'or') { const l = (Array.isArray(v) ? v : []).filter((x) => x && (typeof x === 'string' || Object.keys(x).length)).map(cond); return !l.length || l.some((c) => !c) ? null : l.length > 1 ? { [k === 'and' ? 'et' : 'ou']: l } : l[0]; }
    if (k === 'not') { const c = cond(v); return c && { non: c }; }
    const op = COMPARER[String(k).toLowerCase()]; if (!op || !Array.isArray(v)) return null;
    if (typeof v[0] === 'string' && /^@(empty|contains|and|or|not|equals|greater|less)/i.test(v[0]) && /^@?(true|false)$/i.test(String(v[1]))) { const c = depuisArbre(arbre(v[0].slice(1))); return c && (/true/i.test(String(v[1])) ? c : { non: c }); }
    return simple(valeur(v[0]), op, valeur(v[1]));
  };

  /* ---------- étapes ---------- */
  const nomDe = (k) => espacer(k);
  function ordonner(actions) {
    const l = Object.entries(actions || {}).filter(([, a]) => a && typeof a === 'object'), faits = new Set(), sortie = [], secours = new Set();
    for (let bouge = true; bouge;) { bouge = false; for (const [k, a] of l) { if (secours.has(k)) continue; const av = Object.entries(a.runAfter || {}); if (av.some(([p, s]) => secours.has(p) || (Array.isArray(s) && s.length && !s.some((x) => /succeeded/i.test(x))))) { secours.add(k); bouge = true; } } }
    for (let bouge = true; bouge;) { bouge = false; for (const [k, a] of l) if (!faits.has(k) && !secours.has(k) && Object.keys(a.runAfter || {}).every((p) => faits.has(p) || !l.some(([x]) => x === p))) { faits.add(k); sortie.push([k, a]); bouge = true; } }
    for (const k of secours) f.dire('approche', T`Secours « ${nomDe(k)} »`, T`Ces étapes servaient en cas d’échec. Elles ne sont pas reprises : n8n garde la trace des échecs et permet de relancer.`);
    return sortie;
  }
  const sequence = (bouts, actions) => { for (const [k, a] of ordonner(actions)) { if (!bouts.length) break; bouts = etape(bouts, k, a); } return bouts; };

  function etape(bouts, k, a) {
    const i = a.inputs || {}, titre = nomDe(k), type = String(a.type || '').toLowerCase();
    if (a.description) f.dire('approche', T`Note sur « ${titre} »`, brut(a.description));
    if (type === 'initializevariable') { for (const v of i.variables || []) { if (SECRET.test(v.name)) continue; f.champ(v.name, { type: TYPES[String(v.type).toLowerCase()] || 'texte' }); if (v.value !== undefined && typeof v.value !== 'object') bouts = f.modifier(bouts, v.name, valeur(v.value)); } return bouts; }
    if (type === 'setvariable') return f.modifier(bouts, i.name, valeur(i.value));
    if (/^(incrementvariable|decrementvariable|appendtostringvariable|appendtoarrayvariable)$/.test(type)) { f.dire('approche', T`Calcul « ${titre} »`, T`Le studio ne fait pas de calcul dans un processus : cette étape n’est pas reprise.`); return bouts; }
    if (type === 'compose') { const v = valeur(i); if (typeof i !== 'object' && v) { variables.set(k, true); return f.modifier(bouts, k, v); } return technique(bouts, titre); }
    if (type === 'scope') return sequence(bouts, a.actions);
    if (type === 'if') { const r = f.brancher(bouts, cond(a.expression) || { texte: titre }); return [...sequence(r.oui, a.actions), ...sequence(r.non, a.else?.actions)]; }
    if (type === 'switch') { const s = valeur(a.expression), l = Object.values(a.cases || {}).map((c) => ({ nom: valeur(c.case), c })); return f.aiguiller(bouts, s, [...l, { nom: '', defaut: true, c: a.default || {} }], (c, b) => sequence(b, c.c.actions)); }
    if (type === 'foreach' || type === 'until') { f.dire('approche', T`Boucle « ${titre} »`, T`Un processus du studio ne tourne pas en boucle : les étapes de la boucle sont faites une seule fois.`); return sequence(bouts, a.actions); }
    if (type === 'terminate') { f.poser(bouts, 'stop'); return []; }
    if (type === 'wait') { const x = i.interval; return f.attente(bouts, x ? (Number(x.count) || 0) * (FREQ[String(x.unit || '').toLowerCase()] || 0) : 0, titre); }
    if (type === 'http') return f.http(bouts, { methode: i.method, url: valeur(i.uri), titre });
    if (/^(query|select|table|parsejson|join|response|expression)$/.test(type)) return technique(bouts, titre);
    if (type === 'workflow') return f.completer(bouts, titre, T`Elle appelle un autre processus, qui n’est pas dans ce fichier. Importez-le à part, ou remplacez cette étape.`);
    if (/apiconnection|^http/.test(type)) return service(bouts, k, a, titre);
    return f.completer(bouts, titre, T`Le studio ne connaît pas ce type d’étape (${a.type || '?'}). Un repère la remplace dans le dessin.`);
  }
  const technique = (bouts, titre) => { f.dire('repris', titre, T`Étape technique (lecture ou mise en forme de données), sans équivalent nécessaire dans le studio.`); return bouts; };

  function service(bouts, k, a, titre) {
    const i = a.inputs || {}, h = i.host || {}, conn = typeof h.connection === 'object' ? `${h.connection.name || ''} ${h.connection.referenceName || ''}` : '', api = `${h.apiId || ''} ${h.connectionName || ''} ${conn}`.toLowerCase(), op = String(h.operationId || i.path || '').toLowerCase(), brutP = { ...(typeof i.body === 'object' ? i.body : {}), ...(i.parameters || {}) };
    const p = (motif) => { const c = Object.keys(brutP).find((x) => motif.test(x)); return c ? valeur(brutP[c]) : ''; }, gens = (m) => f.personnes(p(m));
    if (/approvals/.test(api)) {
      if (/^waitfor/.test(op) || /\/subscriptions/.test(op)) return bouts;
      const rep = Object.entries(brutP).filter(([x]) => /responseOptions|customResponse|approvalOptions/i.test(x)).flatMap(([, v]) => (Array.isArray(v) ? v : String(v).split(/[;,]/))).map(valeur); taches.set(k, true);
      for (const n of attentesDe(k)) taches.set(n, true);
      const t = f.tache(bouts, { titre: p(/title$/i) || titre, qui: gens(/assignedTo$/i), reponses: rep, cles: [`reponse de ${k}`, ...attentesDe(k).map((n) => `reponse de ${n}`)] }); return [[t.id, 'approuvee'], [t.id, 'refusee']];
    }
    if (/office365(?!users|groups)|outlook|sendmail|smtp/.test(api) && /mail|send/.test(op) && !/^(get|list|flag|mark|move|delete|on)/.test(op)) {
      if (/approval|options/.test(op)) { taches.set(k, true); const t = f.tache(bouts, { titre: p(/subject$/i) || titre, qui: gens(/(^|\/)to$/i), reponses: p(/options$/i).split(/[;,]/), cles: [`reponse de ${k}`] }); return [[t.id, 'approuvee'], [t.id, 'refusee']]; }
      return f.email(bouts, { a: [...gens(/(^|\/)to$/i), ...gens(/(^|\/)b?cc$/i)], objet: p(/subject$/i) || titre, message: p(/(body|text)$/i) });
    }
    if (/sharepoint|commondataservice|dataverse|excel/.test(api)) {
      if (/^(get|list|search|find|retrieve)/.test(op) || String(i.method).toLowerCase() === 'get') return technique(bouts, titre);
      const meme = /sharepoint/.test(api) && brutP.table && brutP.table === pT.table && /patch|update/.test(op);
      if (meme) { const vus = new Set(); for (const [c, v] of Object.entries(brutP)) { const m = /^item\/(.+?)(\/(Value|Claims|Id))?$/.exec(c); if (!m || vus.has(m[1]) || systemeSP(m[1]) || SECRET.test(m[1])) continue; vus.add(m[1]); bouts = f.modifier(bouts, lisible(m[1]), brut(valeur(v))); } if (brutP.item && typeof brutP.item === 'object') for (const [c, v] of Object.entries(brutP.item)) if (!systemeSP(c)) bouts = f.modifier(bouts, lisible(c), brut(valeur(v?.Value ?? v))); return bouts; }
      return f.completer(bouts, titre, T`Cette étape écrit dans une autre liste ou un autre fichier. Le studio ne modifie que le dossier en cours.`);
    }
    if (/^(get|list|search)/.test(op)) return technique(bouts, titre);
    if (/teams/.test(api)) return f.completer(bouts, titre, T`Elle écrivait dans Teams. Mettez à la place un e-mail, ou un appel web vers votre canal.`);
    return f.completer(bouts, titre, T`Elle utilise le connecteur « ${espacer((/shared_([a-z0-9]+)/.exec(api) || [])[1] || T`inconnu`)} ». Mettez à la place un appel web, un e-mail ou une tâche.`);
  }
  // « Créer une approbation » et « Attendre une approbation » vont par deux.
  function attentesDe(k) { const l = [], voir = (o) => { for (const [n, a] of Object.entries(o || {})) { if (/waitfor/i.test(a?.inputs?.host?.operationId || '') && JSON.stringify(a.inputs).includes(`'${k}'`)) l.push(n); if (a?.actions) voir(a.actions); if (a?.else?.actions) voir(a.else.actions); } }; voir(def.actions); return l; }

  if (!Object.keys(def.actions).length) throw new Illisible(T`Ce flux Power Automate ne contient aucune étape.`);
  sequence([[f.depart, 'suite']], def.actions);
  return [f];
}
module.exports = { reconnait, lire: lirePA };
