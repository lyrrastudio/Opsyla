// Nintex Workflow for SharePoint (.nwf): an XML file that contains, escaped, the real process.
const { T } = require('../langue');
const { lireXml, enfant, enfants, contenu, brut, lisible, espacer, Illisible, SECRET } = require('./outils');
const { Flux, marque, cleDe, plat, AUTEUR, NUMERO } = require('./flux');
const { TYPES_SP, systemeSP } = require('./sharepoint-champs');

const reconnait = (s) => /<ExportedWorkflow(WithListMetdata|WithListMetadata)?[\s>]/.test(s.slice(0, 3000));
const TYPES_VAR = { Integer: 'nombre', Number: 'nombre', DateTime: 'date', Boolean: 'ouinon', Text: 'texte' };
const OPS = { Equal: 'egal', NotEqual: 'different', GreaterThan: 'superieur', LessThan: 'inferieur', GreaterThanOrEqual: 'supegal', LessThanOrEqual: 'infegal', Contains: 'contient', ContainsNoCase: 'contient', NotContains: 'sanscontenir', IsEmpty: 'vide', IsNotEmpty: 'rempli', NotIsEmpty: 'rempli', BeginsWith: 'commence', BeginsWithNoCase: 'commence', EndsWith: 'finit', EndsWithNoCase: 'finit' };
// No visible effect in a studio application: lookups, calculations, SharePoint housekeeping.
const SILENCE = /^(NWCommit|NWQueryList|NWCollection|NWCalculateDate|NWParseValue|NWRegularExpression|NWReadXml|NWReadDocument|NWRetrieveData|NWStoreData|SPCheckOutItemWithKey|SPUndoCheckOutItemWithKey|NWCheckInItemWithKey|SPDeleteDrafts|SPDeletePreviousVersions|NWSetItemPermissions|NWTaskReminder|NWCompleteNWTask|NWDelegateNWTask|NWGetMeetingSuggestions|NWWorkflowVariables)$/;
const TACHES = /^(NWMultiOutcome|NWApprover|NWReview|NWCollectData|NWAssignTodoTask)$/;

function lireNintex(texte, fichier) {
  const ext = lireXml(texte).e[0], dedans = contenu(ext, 'ExportedWorkflowSeralized') || contenu(ext, 'ExportedWorkflowSerialized');
  const w = dedans ? lireXml(dedans.replace(/^\uFEFF/, '')).e[0] : ext;
  const actions = enfants(enfant(w, 'Configurations', 'ActionConfigs'), 'NWActionConfig');
  if (!actions.length) throw new Illisible(T`Ce fichier Nintex ne contient aucune étape.`);
  const typeDe = (a) => contenu(a, 'Type').split('.').pop().replace(/Adapter$/, '');
  const params = (a) => Object.fromEntries(enfants(enfant(a, 'Parameters'), 'Parameter').map((p) => [p.a.Name, p]));
  const reglages = actions.find((a) => typeDe(a) === 'NWWorkflowVariables'), R = reglages ? params(reglages) : {};
  const listes = enfants(enfant(ext, 'ListReferences'), 'ListReference'), source = listes.find((l) => contenu(l, 'IsSourceList') === 'true') || (listes.length === 1 ? listes[0] : null);
  const nom = contenu(w, 'Title') || R.WorkflowName && enfant(R.WorkflowName, 'PrimitiveValue')?.a.Value || fichier.replace(/\.[^.]+$/, '');
  const f = new Flux({ nom: lisible(nom), systeme: 'Nintex for SharePoint', description: contenu(w, 'Description'), table: source ? lisible(contenu(source, 'ListName')) : '' });

  for (const c of enfants(enfant(source, 'Fields'), 'FieldReference')) {
    const interne = contenu(c, 'InternalName'), type = TYPES_SP[contenu(c, 'FieldType')]; if (!interne || !type || systemeSP(interne)) continue;
    f.champ(lisible(interne), { nom: contenu(c, 'DisplayName') || lisible(interne), type, saisie: true, requis: interne === 'Title' });
  }
  for (const v of enfants(enfant(reglages, 'WorkflowVariables'), 'Variable')) if (v.a.Name && !SECRET.test(v.a.Name) && TYPES_VAR[v.a.Type]) f.champ(v.a.Name, { type: TYPES_VAR[v.a.Type], saisie: v.a.Initiate === 'true' });

  const colonne = (n) => { const k = lisible(n); if (/^(Author|CreatedBy|Created By|Créé par)$/i.test(k)) return marque(AUTEUR); if (/^ID$/i.test(k)) return marque(NUMERO); return f.v(k); };
  // "{ItemProperty:Montant}" becomes a placeholder. Links to SharePoint no longer make sense here.
  const jetons = (s) => String(s ?? '').replace(/\{(ItemProperty|WorkflowVariable|Common|List|Task|Control|WorkflowConstant|Credential)[:.]([^{}]*)\}/g, (_, g, n) => {
    if (g === 'ItemProperty') return colonne(n); if (g === 'WorkflowVariable') return f.v(n);
    if (g === 'Common') return /^Initiator/i.test(n) ? marque(AUTEUR) : /^ContextItemDisplayName$/i.test(n) ? T`dossier n° ${marque(NUMERO)}` : '';
    return '';
  }).replace(/fn-FormatDate\(([^(),]*),[^()]*\)/g, '$1').replace(/fn-\w+\(([^()]*)\)/g, '$1').replace(/fn-\w+\(([^()]*)\)/g, '$1').replace(/\{TextConstant:(\w+)\}/g, (_, c) => (/^(NewLine|CRLF)$/i.test(c) ? '\n' : ' '));
  const valeur = (p) => {
    if (!p) return ''; const pv = enfant(p, 'PrimitiveValue'), v = enfant(p, 'Variable'), l = enfant(p, 'ListLookup', 'Field') || enfant(p, 'ListLookup', 'field');
    if (pv) return SECRET.test(p.a.Name || '') ? '' : jetons(pv.a.Value); if (v?.a.Name) return f.v(v.a.Name); if (l) return colonne(l.a.Name || l.a.InternalName || ''); const n = enfant(p, 'Field') || enfant(p, 'ItemProperty'); return n?.a.Name ? colonne(n.a.Name) : '';
  };
  const variable = (p) => enfant(p, 'Variable')?.a.Name || '';

  function condition(c) {
    if (!c) return null; const g = enfant(c, 'Left'), d = enfant(c, 'Right');
    const lie = (l, op) => { const x = l.map(condition).filter(Boolean); return x.length > 1 ? { [/or|ou/i.test(op || 'And') ? 'ou' : 'et']: x } : x[0] || null; };
    if (g && d) return lie([g, d], c.a.Operator);
    const sous = [...enfants(c, 'Condition', 'NWConditionConfig'), ...enfants(enfant(c, 'Conditions'), 'Condition', 'NWConditionConfig')], P = Object.fromEntries(enfants(enfant(c, 'Params'), 'Param').map((p) => [p.a.Name, p]));
    const op = enfant(P.operator, 'PrimitiveValue')?.a.Value, propre = P.left || P.right ? { g: valeur(P.left), o: OPS[op] || 'egal', d: valeur(P.right) } : null;
    if (sous.length) return lie([...(propre ? [{ ...c, e: c.e.filter((x) => x.n === 'Params') }] : []), ...sous], c.a.Join || c.a.Operator || c.a.AndOr);
    return propre || (c.a.Name ? { texte: c.a.Name } : null);
  }
  const etiquette = (a) => jetons(contenu(a, 'TLabel')) || espacer(typeDe(a).replace(/^(NW|SP|WF)/, ''));
  const petits = (a) => enfants(enfant(a, 'ChildActivities'), 'NWActionConfig');
  const messageDe = (m) => ({ objet: jetons(contenu(m, 'Subject')), message: jetons(contenu(m, 'Body')) });
  const gens = (a) => enfants(enfant(a, 'Approvers'), 'Approver').flatMap((p) => f.personnes(jetons(p.a.User || p.a.DisplayName || '')));
  const machines = [];

  // A state change waits for the state's steps to end: the destination travels with the loose end, in third position.
  function sequence(bouts, liste) {
    for (let i = 0; i < liste.length && bouts.length; i++) {
      const groupes = new Map(); for (const b of bouts) { const k = b[2] ? `${b[2].machine}|${b[2].etat}` : ''; groupes.set(k, [...(groupes.get(k) || []), b]); }
      if (groupes.size > 1 && liste.slice(i).some((a) => typeDe(a) !== 'NWCommit')) {
        const l = [...groupes.values()], r = sequence(l[0], liste.slice(i)); f.muet++; const s = l.slice(1).flatMap((g) => sequence(g, liste.slice(i))); f.muet--; return [...r, ...s];
      }
      const avant = bouts[0][2]; bouts = action(bouts, liste[i]).map((b) => (b[2] || !avant ? b : [b[0], b[1], avant]));
    }
    return bouts;
  }

  function action(bouts, a) {
    const type = typeDe(a), P = params(a), titre = etiquette(a), enf = petits(a);
    if (contenu(a, 'Enabled') === 'false') { f.dire('approche', T`Étape « ${titre} »`, T`Elle était désactivée : elle n’est pas reprise.`); return bouts; }
    const note = brut(contenu(a, 'CustomComments')); if (note) f.dire('approche', T`Note sur « ${titre} »`, note);
    if (type === 'WFSequence' || type === 'NWBusinessProcess' || type === 'NWState2' || type === 'NWSwitchBranch' || type === 'WFIfElseBranch') return sequence(bouts, enf);
    if (TACHES.test(type)) return tache(bouts, a, type, P, titre, enf);
    if (type === 'WFIfElse' || type === 'NWRunIf2' || type === 'NWFilter') {
      const c = condition(enfant(a, 'Condition')) || condition(enf.map((e) => enfant(e, 'Condition')).find(Boolean)) || { texte: titre }, r = f.brancher(bouts, c);
      if (type === 'NWFilter') return r.oui; if (type === 'NWRunIf2') return [...sequence(r.oui, enf), ...r.non];
      return [...(enf[0] ? sequence(r.oui, petits(enf[0])) : r.oui), ...(enf[1] ? sequence(r.non, petits(enf[1])) : r.non)];
    }
    if (type === 'NWSwitch') { const s = valeur(P.SwitchVariable); return f.aiguiller(bouts, s, enf.map((e) => { const n = valeur(params(e).Value); return { nom: n, e, defaut: /^(other|autre|default)$/i.test(n) }; }), (c, b) => sequence(b, petits(c.e))); }
    if (type === 'WFParallel') { f.dire('approche', T`Étapes menées en parallèle`, T`Dans le studio, elles se font l’une après l’autre, dans l’ordre du dessin.`); for (const e of enf) bouts = action(bouts, e); return bouts; }
    if (type === 'NWForEachLoop' || type === 'NWLoop') { f.dire('approche', T`Boucle « ${titre} »`, T`Un processus du studio ne tourne pas en boucle : les étapes de la boucle sont faites une seule fois.`); return sequence(bouts, enf); }
    if (type === 'NWStateMachine2') return machine(bouts, P, enf);
    if (type === 'NWStateChange') return bouts.map((b) => [b[0], b[1], { machine: cleDe(variable(P.VariableName) || machines.at(-1) || ''), etat: enfant(P.State, 'PrimitiveValue')?.a.Value || '' }]);
    if (type === 'NWSendMessage' || type === 'NWExchangeCreateAppointment') {
      const m = enfant(a, 'Message'), cc = [...enfants(enfant(m, 'CcList'), 'string', 'Approver', 'Email'), ...enfants(enfant(m, 'BccList'), 'string', 'Approver', 'Email')].flatMap((x) => f.personnes(jetons(x.a.User || x.t)));
      return f.email(bouts, { a: [...gens(a), ...cc], de: jetons(enfant(m, 'From')?.a.User || ''), ...messageDe(m) });
    }
    if (type === 'NWWriteToHistoryList') { const m = brut(valeur(P.Message)); if (!m) return bouts; return f.suite(bouts, 'journal', { message: m }); }
    if (type === 'SPSetFieldWithKey') return f.modifier(bouts, lisible(valeur(P.LookupField) || enfant(P.LookupField, 'PrimitiveValue')?.a.Value || ''), brut(valeur(P.LookupFieldValue)));
    if (type === 'NWSetModerationStatus' || type === 'SPSetCustomWorkflowStatus') return f.statut(bouts, brut(valeur(P.Status) || valeur(P.StatusValue) || valeur(P.CustomStatus) || valeur(P.ModerationStatus)) || titre);
    if (type === 'SPUpdateItemWithKey') {
      const cet = /true/i.test(valeur(P.ThisItem)) || !P.ListId; if (!cet) return f.completer(bouts, titre, T`Cette étape modifie un élément d’une autre liste SharePoint. Le studio ne modifie que le dossier en cours.`);
      for (const c of enfants(enfant(a, 'FieldReferences'), 'FieldReference')) { const n = c.a.Name || contenu(c, 'InternalName'); if (n && !systemeSP(n)) bouts = f.modifier(bouts, lisible(n), brut(valeur(c))); }
      return bouts;
    }
    if (type === 'SPSetVariable' || type === 'NWBuildString') { const v = type === 'SPSetVariable' ? variable(P.VariableName) : variable(P.Output), t = brut(valeur(type === 'SPSetVariable' ? P.Value : P.Input)); return v ? f.modifier(bouts, v, t) : bouts; }
    if (type === 'SPMath') { const v = variable(P.VariableName); f.dire('complete', T`Calcul « ${titre} »`, T`Le studio ne fait pas de calcul dans un processus. Le champ « ${f.libelle(v)} » est à remplir autrement.`); return bouts; }
    if (type === 'NWDelayFor') { const n = (k) => Number(valeur(P[k])) || 0; return f.attente(bouts, n('Months') * 43200 + n('Days') * 1440 + n('Hours') * 60 + n('Minutes'), titre); }
    if (type === 'SPDelayUntil') return f.attente(bouts, 0, titre);
    if (/^(SPWaitForWithKey|SPWaitForDocumentStatus)$/.test(type)) { f.dire('approche', T`Attente « ${titre} »`, T`Le processus attendait une modification dans SharePoint. Une tâche la remplace.`); const t = f.tache(bouts, { titre }); return [...t.approuvee, ...t.refusee]; }
    if (type === 'WFTerminate' || type === 'NWCancelWorkflow') { f.poser(bouts, 'stop'); return []; }
    if (type === 'NWWebRequest' || type === 'NWCallWebService') return f.http(bouts, { methode: valeur(P.Operation) || valeur(P.Method) || 'GET', url: valeur(P.Url) || valeur(P.URL), champ: variable(P.ResultOutput || P.Output), titre });
    if (SILENCE.test(type)) {
      f.dire('repris', titre, T`Étape technique propre à SharePoint, sans équivalent nécessaire dans le studio.`);
      return enf.length ? sequence(bouts, enf) : bouts;
    }
    bouts = f.completer(bouts, titre, T`Cette étape agit dans SharePoint ou dans un autre système. Un repère la remplace dans le dessin : mettez à la place un appel web, un e-mail ou une tâche.`);
    return enf.length ? sequence(bouts, enf) : bouts;
  }

  function tache(bouts, a, type, P, titre, enf) {
    const qui = gens(a), m = enfant(enfants(enfant(a, 'Approvers'), 'Approver')[0], 'ApprovalRequiredMsg'), rep = enfants(enfant(a, 'Outcomes'), 'Outcome').map((o) => o.a.Name).filter(Boolean);
    const defauts = /^(Assign Flexi task|Request approval|Request review|Request data|Assign to-do task|Workflow task|Affecter une tâche Flexi)$/i, nomTache = brut(valeur(P.TaskName)), objet = brut(jetons(contenu(m, 'Subject')));
    const t = f.tache(bouts, { titre: !defauts.test(titre) ? titre : nomTache && !defauts.test(nomTache) ? nomTache : objet || titre, qui, reponses: rep, cles: [variable(P.OutcomeVariable), variable(P.OutcomeAchieved), variable(P.Outcome)] });
    if (['DaysReminder', 'HoursReminder', 'RemindersRequired'].some((k) => Number(valeur(P[k])) > 0) || (valeur(P.EscalationType) && !/^none$/i.test(valeur(P.EscalationType)))) f.dire('complete', T`Relances de « ${f.clair(titre)} »`, T`Les relances et l’escalade ne sont pas reprises : le studio ne relance pas une tâche.`);
    if (enf.length && enf.every((e) => typeDe(e) === 'NWSwitchBranch')) {
      const fait = { approuvee: false, refusee: false }, fin = [];
      for (const e of enf) { const s = t.reponse(valeur(params(e).Value)); if (fait[s]) { if (petits(e).length) f.dire('complete', T`Réponse « ${valeur(params(e).Value)} »`, T`Une autre réponse occupe déjà cette sortie. Les étapes de cette réponse ne sont pas reprises.`); continue; } fait[s] = true; fin.push(...sequence(t[s], petits(e))); }
      return [...fin, ...['approuvee', 'refusee'].filter((s) => !fait[s]).flatMap((s) => t[s])];
    }
    if (enf.length === 2 && type === 'NWApprover') return [...sequence(t.approuvee, [enf[0]]), ...sequence(t.refusee, [enf[1]])];
    return sequence([...t.approuvee, ...t.refusee], enf);
  }

  function machine(bouts, P, enf) {
    const cle = cleDe(variable(P.VariableName) || `machine ${machines.length}`), etats = new Map(), sortie = [], initial = valeur(P.InitialState);
    machines.push(cle);
    for (const e of enf) etats.set(plat(valeur(params(e).State)), { e, id: f.noeud('passage') });
    const debut = etats.get(plat(initial)) || [...etats.values()][0]; if (!debut) return bouts;
    for (const [de, s] of bouts) f.lier(de, s, debut.id);
    for (const { e, id } of etats.values()) for (const b of sequence([[id, 'suite']], petits(e))) {
      const but = b[2]?.machine === cle ? etats.get(plat(b[2].etat)) : null;
      if (but) f.lier(b[0], b[1], but.id); else sortie.push(b[2]?.machine === cle ? [b[0], b[1]] : b);
    }
    machines.pop(); return sortie;
  }

  sequence([[f.depart, 'suite']], actions.filter((a) => a !== reglages));
  return [f];
}
module.exports = { reconnait, lire: lireNintex };
