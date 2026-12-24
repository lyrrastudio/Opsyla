// Workflows SharePoint Designer : 2010 (.xoml, avec ses conditions dans .rules) et 2013 (.xaml).
const { T } = require('../langue');
const { lireXml, enfant, enfants, contenu, tous, brut, lisible, espacer, Illisible } = require('./outils');
const { Flux, marque, AUTEUR, NUMERO, cleDe } = require('./flux'), { systemeSP } = require('./sharepoint-champs');

const est2010 = (s) => /<([\w-]+:)?(RootWorkflowActivityWithData|SequentialWorkflowActivity|StateMachineWorkflowActivity)[\s>]/.test(s.slice(0, 4000));
const est2013 = (s) => /<Activity[\s>]/.test(s.slice(0, 2000)) && /<([\w-]+:)?(Flowchart|Sequence)[\s>.]/.test(s);
const estRegles = (s) => /<RuleDefinitions[\s>]/.test(s.slice(0, 1000));
const OPS = { Equal: 'egal', NotEqual: 'different', GreaterThan: 'superieur', LessThan: 'inferieur', GreaterThanOrEqual: 'supegal', LessThanOrEqual: 'infegal', Contains: 'contient', NotContains: 'sanscontenir', IsEmpty: 'vide', IsNotEmpty: 'rempli', NotIsEmpty: 'rempli', BeginsWith: 'commence', StartsWith: 'commence', EndsWith: 'finit' };
const opDe = (s) => OPS[String(s || '').replace(/^Is(?!Empty|NotEmpty)|NoCase$|String$|Double$|Int32$|DateTime$/g, '')];
// « 1.00:00:00 » en minutes.
const minutes = (s) => { const m = /^(?:(\d+)\.)?(\d+):(\d+)(?::(\d+))?/.exec(String(s || '').trim()); return m ? (Number(m[1]) || 0) * 1440 + Number(m[2]) * 60 + Number(m[3]) : 0; };
const nomFichier = (x) => lisible(x.split('/').pop().replace(/(\.xoml|\.xaml)?(\.\w+)?$/i, ''));
const colonne = (f, n) => { const k = lisible(n); return /^(Author|Created ?By)$/i.test(k) ? marque(AUTEUR) : /^ID$/i.test(k) ? marque(NUMERO) : f.v(k); };
const enAttente = (f, bouts, titre, champ) => { f.dire('approche', T`Attente « ${titre} »`, T`Le processus attendait une modification dans SharePoint. Une tâche la remplace.`); const t = f.tache(bouts, { titre, cles: [champ] }); return [...t.approuvee, ...t.refusee]; };
const NOTE_LISTE = () => T`Cette étape agit dans SharePoint ou dans un autre système. Un repère la remplace dans le dessin : mettez à la place un appel web, un e-mail ou une tâche.`;

/* ---------- 2010 ---------- */
function lire2010(s, fichier, regles = []) {
  const r = lireXml(s).e[0], f = new Flux({ nom: r.a.Class && !/\.ROOT$/.test(r.a.Class) ? lisible(r.a.Class.split('.').pop()) : nomFichier(fichier), systeme: 'SharePoint Designer 2010', description: r.a.Description || '' }), alias = new Map();
  const v = (n) => (alias.has(n) ? alias.get(n) : /^__/.test(n) ? '' : f.v(n)), propre = (n) => n.split('.')[0];
  for (const c of tous(r, 'WorkflowDataField')) if (c.a.Name && !/^__/.test(c.a.Name)) f.champ(c.a.Name, { type: { 'System.Int32': 'nombre', 'System.Double': 'nombre', 'System.Boolean': 'ouinon', 'System.DateTime': 'date' }[c.a.Type] || 'texte' });
  const val = (x) => { if (x === undefined || x === null || /^\{x:Null\}$/.test(x)) return ''; const m = /^\{ActivityBind\s+(\w+)\s*,\s*Path=([\w.]+)\}$/.exec(String(x).trim()); return m ? v(propre(m[2])) : String(x).replace(/^\{\}/, '').replace(/\[%[^%\]]*?:?([\w ]+)%\]/g, (_, n) => (/current user|initiator|utilisateur/i.test(n) ? marque(AUTEUR) : colonne(f, n))); };
  // Une propriété écrite en attribut, ou dans un élément « XxxActivity.Propriete ».
  const prop = (a, n) => { if (a.a[n] !== undefined) return val(a.a[n]); const e = a.e.find((x) => x.n === `${a.n}.${n}`); return e ? valeurs(e).join('; ') : ''; };
  const valeurs = (e) => [...(e.t.trim() ? [val(e.t.trim())] : []), ...e.e.flatMap((x) => (x.n === 'ActivityBind' ? [v(propre(x.a.Path || ''))] : valeurs(x)))].filter(Boolean);

  const conditions = new Map(regles.flatMap((x) => tous(lireXml(x), 'RuleExpressionCondition')).map((c) => [c.a.Name, c]));
  const primaire = (e) => { const x = e && (e.n === 'CodePrimitiveExpression' ? e : null); return x ? tous(x, 'CodePrimitiveExpression.Value').flatMap((y) => y.e.map((z) => z.t.trim())).join('') : null; };
  const operande = (e) => { if (!e) return ''; const p = primaire(e); if (p !== null) return p; if (e.n === 'CodeFieldReferenceExpression' || e.n === 'CodePropertyReferenceExpression') return v(e.a.FieldName || e.a.PropertyName || ''); if (e.n === 'CodeMethodInvokeExpression') { const n = tous(e, 'CodePrimitiveExpression').map(primaire).filter((x) => x && !/^\{?[0-9a-f-]{36}\}?$|^System\.|^(true|false|\d+)$/i.test(x)); return n.length ? colonne(f, n.pop()) : ''; } return e.e.length === 1 ? operande(e.e[0]) : ''; };
  const code = (e) => {
    if (!e) return null;
    if (e.n === 'CodeBinaryOperatorExpression') {
      const g = enfant(e, 'CodeBinaryOperatorExpression.Left')?.e[0], d = enfant(e, 'CodeBinaryOperatorExpression.Right')?.e[0], o = e.a.Operator, b = primaire(d);
      if (/^Boolean(And|Or)$|^Bitwise(And|Or)$/.test(o)) { const l = [code(g), code(d)]; return l.some((x) => !x) ? null : { [/And/.test(o) ? 'et' : 'ou']: l }; }
      if (b !== null && /^(true|false)$/i.test(b)) { const c = code(g); return c && (/true/i.test(b) === (o !== 'IdentityInequality') ? c : { non: c }); }
      const k = { ValueEquality: 'egal', IdentityEquality: 'egal', IdentityInequality: 'different', GreaterThan: 'superieur', LessThan: 'inferieur', GreaterThanOrEqual: 'supegal', LessThanOrEqual: 'infegal' }[o]; return k ? { g: operande(g), o: k, d: operande(d) } : null;
    }
    if (e.n === 'CodeMethodInvokeExpression') { const P = enfant(e, 'CodeMethodInvokeExpression.Parameters')?.e || [], i = P.findIndex((x) => opDe(primaire(x))); return i < 0 ? null : { g: operande(P[i + 1]), o: opDe(primaire(P[i])), d: operande(P[i + 2]) }; }
    return null;
  };
  const condition = (b) => { const e = b.e.find((x) => /\.Condition$/.test(x.n)), n = tous(e, 'RuleConditionReference')[0]?.a.ConditionName; if (!e) return null; const c = conditions.get(n); return (c && code(enfant(c, 'RuleExpressionCondition.Expression')?.e[0])) || { texte: b.a.Description || espacer(b.a.Name || n || '') }; };
  const etats = new Map(tous(r, 'StateActivity').map((e) => [e.a.Name, { e, id: f.noeud('passage') }]));
  const sequence = (bouts, l) => { for (const a of l) { if (!bouts.length) break; if (!a.n.includes('.')) bouts = etape(bouts, a); } return bouts; };

  function etape(bouts, a) {
    const n = a.n, titre = brut(a.a.Description || '') || espacer(/^ID\d+$/.test(a.a.Name || '') ? n.replace(/Activity$/, '') : a.a.Name || n.replace(/Activity$/, ''));
    if (a.a.Enabled === 'False') { f.dire('approche', T`Étape « ${titre} »`, T`Elle était désactivée : elle n’est pas reprise.`); return bouts; }
    if (n === 'IfElseActivity') { let reste = bouts; const fin = []; for (const b of enfants(a, 'IfElseBranchActivity')) { const c = condition(b); if (!c) { fin.push(...sequence(reste, b.e)); reste = []; break; } const x = f.brancher(reste, c); fin.push(...sequence(x.oui, b.e)); reste = x.non; } return [...fin, ...reste]; }
    if (n === 'ParallelActivity') { f.dire('approche', T`Étapes menées en parallèle`, T`Dans le studio, elles se font l’une après l’autre, dans l’ordre du dessin.`); return sequence(bouts, a.e); }
    if (/^(While|Replicator|ConditionedActivityGroup)/.test(n)) { f.dire('approche', T`Boucle « ${titre} »`, T`Un processus du studio ne tourne pas en boucle : les étapes de la boucle sont faites une seule fois.`); return sequence(bouts, a.e); }
    if (n === 'SetStateActivity') { const b = etats.get(a.a.TargetStateName); if (b) for (const [de, s] of bouts) f.lier(de, s, b.id); return []; }
    if (n === 'EmailActivity') return f.email(bouts, { a: [...f.personnes(prop(a, 'To')), ...f.personnes(prop(a, 'CC')), ...f.personnes(prop(a, 'BCC'))], objet: prop(a, 'Subject') || titre, message: prop(a, 'Body') });
    if (n === 'SetFieldActivity') return f.modifier(bouts, lisible(a.a.FieldName || ''), brut(prop(a, 'Value')));
    if (n === 'UpdateItemActivity') { for (const d of tous(a, 'DictionaryEntry')) { const k = d.a.Key || contenu(d, 'DictionaryEntry.Key') || valeurs(d.e.find((x) => x.n === 'DictionaryEntry.Key') || { t: '', e: [] })[0], e = d.e.find((x) => x.n === 'DictionaryEntry.Value'); if (k && !systemeSP(k)) bouts = f.modifier(bouts, lisible(k), brut(d.a.Value !== undefined ? val(d.a.Value) : e ? valeurs(e).join('') : '')); } return bouts; }
    if (n === 'LogToHistoryListActivity') { const m = brut(prop(a, 'HistoryDescription')); if (!m) return bouts; return f.suite(bouts, 'journal', { message: m }); }
    if (n === 'SetVariableActivity' || n === 'SetWorkflowVariableActivity') { const m = /Path=([\w.]+)/.exec(a.a.Variable || a.a.ReturnValue || ''); if (!m) return bouts; const x = brut(prop(a, 'Value')); alias.delete(propre(m[1])); return f.modifier(bouts, propre(m[1]), x); }
    if (n === 'LookupActivity') { const m = /Path=([\w.]+)/.exec(a.a.ReturnValue || ''); if (m && a.a.FieldName) { const c = f.resultats.has(cleDe(lisible(a.a.FieldName))) ? marque(cleDe(lisible(a.a.FieldName))) : colonne(f, a.a.FieldName); alias.set(propre(m[1]), c); } return bouts; }
    if (n === 'DelayForActivity') { const x = (k) => Number(prop(a, k)) || 0; return f.attente(bouts, x('Days') * 1440 + x('Hours') * 60 + x('Minutes'), titre); }
    if (n === 'DelayActivity') return f.attente(bouts, minutes(a.a.TimeoutDuration), titre); if (n === 'DelayUntilActivity') return f.attente(bouts, 0, titre);
    if (n === 'WaitForActivity') return enAttente(f, bouts, a.a.Description ? titre : espacer(a.a.FieldName || titre), lisible(a.a.FieldName || ''));
    if (/^(TaskProcess|OfficeTask|TodoItemTask|GroupAssignedTask|CollectDataTask|ApprovalTask|CreateTask|CreateTaskWithContentType)Activity$|^(CreateTask|ApprovalProcess)$/.test(n)) { const m = /Path=([\w.]+)/.exec(a.a.Outcome || a.a.TaskOutcome || a.a.ReturnValue || ''), t = f.tache(bouts, { titre: brut(prop(a, 'Title') || prop(a, 'TaskTitle')) || titre, qui: f.personnes(prop(a, 'AssignedTo')), cles: [m && propre(m[1])] }); if (m) alias.delete(propre(m[1])); return [...t.approuvee, ...t.refusee]; }
    if (n === 'SetModerationStatusActivity') return f.statut(bouts, brut(prop(a, 'ModerationStatus')) || titre);
    if (/^(Stop|Terminate|SetWorkflowStatus)/.test(n)) { if (/^SetWorkflowStatus/.test(n)) return f.statut(bouts, brut(prop(a, 'Status'))); f.poser(bouts, 'stop'); return []; }
    if (/^(OnWorkflowActivated|ApplyActivation|HandleExternalEventActivity|FindActivity|MathActivity|BuildStringActivity|DateTime\w*|AddTimeToDateActivity|CheckInItemActivity|CheckOutItemActivity|UndoCheckOutItemActivity|LookupUser\w*|ParameterBinding|ActivityBind|WorkflowDataField|OnTaskCreated|OnTaskChanged|CompleteTask|FaultHandlersActivity|CancellationHandlerActivity)$/.test(n)) { if (/^(Math|BuildString)/.test(n)) f.dire('approche', T`Calcul « ${titre} »`, T`Le studio ne fait pas de calcul dans un processus : cette étape n’est pas reprise.`); return bouts; }
    if (/^(Sequence|StateInitialization|EventDriven|TransactionScope|SynchronizationScope|IfElseBranch)Activity$/.test(n)) return sequence(bouts, a.e);
    return f.completer(bouts, titre, n === 'CodeActivity' ? T`Elle contenait du code, qui n’est jamais repris. Mettez à la place un appel web ou une modification.` : NOTE_LISTE());
  }
  if (!etats.size) { sequence([[f.depart, 'suite']], r.e); return [f]; }

  // Machine à états : ce que l'état attend devient une tâche, dont la réponse choisit la suite.
  for (const { e, id } of etats.values()) {
    let bouts = sequence([[id, 'suite']], enfants(e, 'StateInitializationActivity')); const cas = [];
    for (const x of enfants(e, 'EventDrivenActivity')) { const h = tous(x, 'HandleExternalEventActivity')[0]; if (!h && tous(x, 'DelayActivity').length) { f.dire('complete', T`Délai de « ${espacer(e.a.Name)} »`, T`Passé ce délai, le dossier changeait d’étape tout seul. Ce chemin n’est pas repris.`); continue; } cas.push({ x, nom: h?.a.EventName || x.a.Name }); }
    if (!cas.length) { if (r.a.CompletedStateName === e.a.Name) f.statut(bouts, espacer(e.a.Name)); continue; }
    const t = f.tache(bouts, { titre: espacer(e.a.Name), reponses: cas.map((c) => espacer(c.nom)) }), faits = new Set();
    for (const c of cas) { const s = cas.length === 1 ? 'approuvee' : t.reponse(espacer(c.nom)); if (faits.has(s)) { f.dire('complete', T`Réponse « ${espacer(c.nom)} »`, T`Une autre réponse occupe déjà cette sortie. Les étapes de cette réponse ne sont pas reprises.`); continue; } faits.add(s); sequence(t[s], c.x.e); }
  }
  const debut = etats.get(r.a.InitialStateName) || [...etats.values()][0]; f.lier(f.depart, 'suite', debut.id); return [f];
}

/* ---------- 2013 ---------- */
function lire2013(s, fichier) {
  const r = lireXml(s).e[0], f = new Flux({ nom: /\.MTW$/.test(r.a.Class || '') ? espacer(lisible(r.a.Class.replace(/\.MTW$/, ''))) : nomFichier(fichier), systeme: 'SharePoint Designer 2013' }), alias = new Map();
  for (const p of enfants(enfant(r, 'Members'), 'Property')) if (/^InArgument/.test(p.a.Type || '')) f.champ(p.a.Name, { type: /Int|Double/.test(p.a.Type) ? 'nombre' : /Boolean/.test(p.a.Type) ? 'ouinon' : /DateTime/.test(p.a.Type) ? 'date' : 'texte', saisie: true });
  for (const x of tous(r, 'Variable')) if (x.a.Name && !/^(__|stage$)/i.test(x.a.Name) && !/DynamicValue|Guid|Collection/.test(x.a.TypeArguments || '')) f.champ(x.a.Name, { type: /Int|Double/.test(x.a.TypeArguments) ? 'nombre' : /Boolean/.test(x.a.TypeArguments) ? 'ouinon' : /DateTime/.test(x.a.TypeArguments) ? 'date' : 'texte' });
  const nu = (x) => /^\[\s*([\p{L}_]\w*)\s*\]$/u.exec(String(x || '').trim())?.[1] || '';
  const val = (x) => { const t = String(x ?? '').trim(); if (/^\{x:Null\}$/.test(t)) return ''; const n = nu(t); if (n) return alias.has(n) ? alias.get(n) : /^(initiator|author)$/i.test(n) ? marque(AUTEUR) : /^__/.test(n) ? '' : f.v(n); const c = /^\[\s*(?:"([^"]*)"|(-?[\d.]+))\s*\]$/.exec(t); return c ? c[1] ?? c[2] : /^\[.*\]$/s.test(t) ? '' : t.replace(/^\{\}/, ''); };
  const arg = (e) => { if (!e) return ''; if (e.n === 'FormatString') return String(e.a.Format || '').replace(/\{(\d+)\}/g, (_, i) => arg(e.e.find((x) => x.n === 'FormatString.Arguments')?.e[Number(i)])); return e.t.trim() ? val(e.t) : e.e.map(arg).filter(Boolean).join('; '); };
  const prop = (a, n) => (a.a[n] !== undefined ? val(a.a[n]) : arg(a.e.find((x) => x.n === `${a.n}.${n}`)));
  const refs = new Map(); (function voir(e) { if (/^Flow(Step|Switch|Decision)$/.test(e.n) && e.a.Name) refs.set(e.a.Name, e); e.e.forEach(voir); })(r);
  const suivre = (x) => (!x ? null : typeof x === 'string' ? refs.get(/Reference\s+(\w+)/.exec(x)?.[1]) : x.n === 'Reference' ? refs.get(x.t.trim()) : x), poses = new Map();

  const condition = (e) => {
    if (!e) return null; const n = e.n;
    if (/^(In|Out)Argument$|\.(Condition|Expression|Left|Right|Operand)$/.test(n)) return e.e.length ? condition(e.e[0]) : null;
    if (/^(And|AndAlso|Or|OrElse)$/.test(n)) { const l = ['Left', 'Right'].map((k) => condition(e.e.find((x) => x.n === `${n}.${k}`))); return l.some((x) => !x) ? null : { [/^And/.test(n) ? 'et' : 'ou']: l }; }
    if (n === 'Not') { const c = condition(e.e[0]); return c && { non: c }; }
    const o = opDe(n); return o ? { g: prop(e, 'Left') || prop(e, 'Value') || prop(e, 'String') || prop(e, 'InputString'), o, d: prop(e, 'Right') || prop(e, 'SearchString') || prop(e, 'ValueToCompare') } : null;
  };
  const proprietes = (a) => tous(a, 'BuildDynamicValue.Properties').flatMap((x) => x.e).filter((x) => x.a.Key);
  const sequence = (bouts, l) => { for (const a of l) { if (!bouts.length) break; if (a.n.includes('.') ? /\.Activities$/.test(a.n) : true) bouts = a.n.includes('.') ? sequence(bouts, a.e) : etape(bouts, a); } return bouts; };
  const corps = (a, n) => a.e.find((x) => x.n === `${a.n}.${n}`)?.e || [];

  function etape(bouts, a) {
    const n = a.n, titre = brut(a.a.DisplayName || '') || espacer(n);
    if (/^(Sequence|SPDesignerXPSSequence|TryCatch|TryCatch\.Try|Scope|AppOnlySequence)$/.test(n)) return sequence(bouts, a.e);
    if (n === 'If') { const x = f.brancher(bouts, condition(a.e.find((y) => y.n === 'If.Condition')) || { texte: a.a.DisplayName || a.a.Condition || '' }); return [...sequence(x.oui, corps(a, 'Then')), ...sequence(x.non, corps(a, 'Else'))]; }
    if (n === 'Flowchart') { const d = suivre(a.a.StartNode || corps(a, 'StartNode')[0]) || a.e.find((x) => x.n === 'FlowStep'); if (!d) return bouts; const fin = f.noeud('passage'); aller(bouts, d, fin); return [[fin, 'suite']]; }
    if (n === 'Assign') { const k = nu(a.a.To || arg(a.e.find((x) => x.n === 'Assign.To'))) || /([\p{L}_]\w*)/u.exec(a.e.find((x) => x.n === 'Assign.To')?.e[0]?.t || '')?.[1] || ''; const v = prop(a, 'Value'); if (/^stage$/i.test(k)) return bouts.map((b) => [b[0], b[1], v]); if (!v) return bouts; alias.delete(k); return k ? f.modifier(bouts, k, brut(v)) : bouts; }
    if (n === 'SingleTask' || n === 'CompositeTask') { const t = f.tache(bouts, { titre: brut(prop(a, 'TaskTitle') || prop(a, 'Title')) || titre, qui: f.personnes(prop(a, 'AssignedTo')), cles: [nu(a.a.TaskOutcome || a.a.Outcome)] }); alias.delete(nu(a.a.TaskOutcome || a.a.Outcome)); return [...t.approuvee, ...t.refusee]; }
    if (n === 'Email') return f.email(bouts, { a: [...f.personnes(prop(a, 'To')), ...f.personnes(prop(a, 'CC')), ...f.personnes(prop(a, 'BCC'))], objet: prop(a, 'Subject') || titre, message: prop(a, 'Body') });
    if (n === 'SetWorkflowStatus') return f.statut(bouts, brut(prop(a, 'Status'))); if (n === 'SetField') return f.modifier(bouts, lisible(a.a.FieldName || ''), brut(prop(a, 'FieldValue')));
    if (n === 'UpdateListItem') { if (/__currentItemId|^$/.test(a.a.ListItemId || a.a.ItemId || '')) { for (const x of proprietes(a)) if (!systemeSP(x.a.Key)) bouts = f.modifier(bouts, lisible(x.a.Key), brut(arg(x))); return bouts; } return f.completer(bouts, titre, T`Cette étape modifie un élément d’une autre liste SharePoint. Le studio ne modifie que le dossier en cours.`); }
    if (n === 'WriteToHistory') { const m = brut(prop(a, 'Message')); if (!m) return bouts; return f.suite(bouts, 'journal', { message: m }); }
    if (n === 'DelayFor') return f.attente(bouts, minutes(a.a.Duration) || (Number(prop(a, 'Days')) || 0) * 1440 + (Number(prop(a, 'Hours')) || 0) * 60 + (Number(prop(a, 'Minutes')) || 0), titre); if (n === 'DelayUntil') return f.attente(bouts, 0, titre);
    if (n === 'HttpSend' || n === 'CallHTTPWebService') return f.http(bouts, { methode: a.a.Method || 'GET', url: prop(a, 'Uri') || prop(a, 'RequestUri'), titre });
    if (/^(LoopNTimes|While|DoWhile|ForEach)$/.test(n)) { f.dire('approche', T`Boucle « ${titre} »`, T`Un processus du studio ne tourne pas en boucle : les étapes de la boucle sont faites une seule fois.`); return sequence(bouts, [...a.e, ...corps(a, 'Body')]); }
    if (n === 'Parallel') { f.dire('approche', T`Étapes menées en parallèle`, T`Dans le studio, elles se font l’une après l’autre, dans l’ordre du dessin.`); return sequence(bouts, a.e); }
    if (/^LookupSPListItem\w*Property$/.test(n)) { const k = nu(a.a.Result), c = a.a.PropertyName; if (k && c && /__currentItemId/.test(a.a.ItemId || '__currentItemId')) alias.set(k, colonne(f, c)); return bouts; }
    if (n === 'LookupWorkflowContextProperty') { const k = nu(a.a.Result); if (k) alias.set(k, /initiator/i.test(a.a.PropertyName || '') ? marque(AUTEUR) : ''); return bouts; }
    if (/^(WaitForFieldChange|WaitForItemEvent|WaitForCustomEvent)$/.test(n)) return enAttente(f, bouts, a.a.DisplayName ? titre : espacer(a.a.FieldName || titre), lisible(a.a.FieldName || ''));
    if (/^(TerminateWorkflow|Throw|Exit)$/.test(n)) { f.poser(bouts, 'stop'); return []; }
    if (/^(Calc|Calculate|AddToDate|ExtractSubstring\w*|ReplaceString|TrimString)$/.test(n)) { f.dire('approche', T`Calcul « ${titre} »`, T`Le studio ne fait pas de calcul dans un processus : cette étape n’est pas reprise.`); return bouts; }
    if (/^(SetUserStatus|BuildDynamicValue|GetDynamicValueProperty|\w*DynamicValue\w*|ParseDynamicValue|Lookup\w*|Get\w+|Persist|Comment|CountDynamicValueItems|CopyDynamicValue|Variable|InArgument|ExpandGroup\w*|FormatString)$/.test(n)) return bouts;
    return f.completer(bouts, titre, NOTE_LISTE());
  }
  // Étapes « Stage » : la suivante est choisie par la valeur donnée à « stage », portée par chaque bout.
  function aller(bouts, d, fin) {
    if (!bouts.length) return; if (!d) { for (const [de, s] of bouts) f.lier(de, s, fin); return; }
    if (d.n === 'FlowSwitch') {
      const cas = new Map(d.e.filter((x) => x.a.Key).map((x) => [x.a.Key, suivre(x)])), defaut = suivre(d.a.Default || corps(d, 'Default')[0]);
      if (/stage/i.test(d.a.Expression || '')) { for (const b of bouts) aller([[b[0], b[1]]], b[2] !== undefined ? cas.get(b[2]) || (b[2] === 'end' ? null : defaut) : defaut || [...cas.values()][0], fin); return; }
      const reste = f.aiguiller(bouts, val(d.a.Expression), [...cas].map(([nom, x]) => ({ nom, x })), (c, b) => { aller(b, c.x, fin); return []; }); aller(reste, defaut, fin); return;
    }
    if (poses.has(d)) { for (const [de, s] of bouts) f.lier(de, s, poses.get(d)); return; }
    const id = f.noeud('passage'); poses.set(d, id); for (const [de, s] of bouts) f.lier(de, s, id);
    if (d.n === 'FlowDecision') { const x = f.brancher([[id, 'suite']], condition(d.e.find((y) => /\.Condition$/.test(y.n))) || { texte: d.a.DisplayName || d.a.Condition || '' }); aller(x.oui, suivre(d.a.True || corps(d, 'True')[0]), fin); aller(x.non, suivre(d.a.False || corps(d, 'False')[0]), fin); return; }
    aller(sequence([[id, 'suite']], d.e), suivre(d.a.Next || corps(d, 'Next')[0]), fin);
  }
  const racine = r.e.filter((x) => !x.n.includes('.') && x.n !== 'Members'); if (!racine.length) throw new Illisible(T`Ce workflow SharePoint ne contient aucune étape.`);
  sequence([[f.depart, 'suite']], racine); return [f];
}
module.exports = { est2010, est2013, estRegles, lire2010, lire2013 };
