// Nintex K2 : package de déploiement (.kspx, dessin en JSON) et projet K2 Studio (.kprx, dessin en XML).
const { T } = require('../langue');
const { lireXml, enfant, enfants, contenu, tous, brut, Illisible, SECRET } = require('./outils');
const { Flux, marque, AUTEUR, NUMERO, plat, court } = require('./flux');

const OPS = { equals: 'egal', equal: 'egal', notequals: 'different', notequal: 'different', greaterthan: 'superieur', lessthan: 'inferieur', greaterthanorequals: 'supegal', greaterthanorequal: 'supegal', greaterthanequals: 'supegal', lessthanorequals: 'infegal', lessthanorequal: 'infegal', lessthanequals: 'infegal', contains: 'contient', startswith: 'commence', endswith: 'finit', isempty: 'vide', isblank: 'vide', isnotempty: 'rempli', isnotblank: 'rempli' };
const op = (s) => OPS[String(s || '').toLowerCase().replace(/[^a-z]/g, '')] || 'egal';
const TYPES_SMO = { text: 'texte', memo: 'long', number: 'nombre', decimal: 'nombre', datetime: 'date', date: 'date', yesno: 'ouinon', file: 'fichier', image: 'fichier' };
const reconnait = (s) => /^\s*(<\?xml[^>]*>\s*)?<Process[\s>]/.test(s.slice(0, 1500)) && /SourceCode\.Workflow|ShapesView|<Activities/.test(s);
const estSmartObject = (s) => /<smartobjectroot[\s>]/i.test(s.slice(0, 1500));
const nomComplet = (s) => String(s || '').split('\\').pop();

// Champs d'un SmartObject : ils donnent le formulaire que le dessin du processus ne contient pas.
function smartObject(s) {
  const o = lireXml(s).e[0], nom = (e) => contenu(e, 'metadata', 'display', 'displayname') || e.a.name;
  return { nom: nom(o), systeme: o.a.name, champs: enfants(enfant(o, 'properties'), 'property').filter((p) => TYPES_SMO[p.a.type] && !SECRET.test(p.a.name)).map((p) => ({ cle: nom(p), nom: nom(p), type: TYPES_SMO[p.a.type], requis: p.a.required === 'true' })) };
}

function lireK2(s, fichier, smos = []) {
  const p = lireXml(s).e[0], vue = contenu(p, 'Views', 'ShapesView', 'ViewLayout'), f = new Flux({ nom: nomComplet(contenu(p, 'DisplayName') || contenu(p, 'Name')) || fichier.split('/').pop().replace(/\.[^.]+$/, ''), systeme: 'Nintex K2', description: contenu(p, 'Description') });
  let dessin = null; if (vue) try { dessin = JSON.parse(vue); } catch { dessin = null; }
  if (dessin?.nodes) moderne(f, dessin, smos); else if (enfant(p, 'Activities')) classique(f, p); else throw new Illisible(T`Ce processus Nintex K2 ne contient pas son dessin. Exportez-le de nouveau dans un package de déploiement.`);
  return [f];
}
// Trouve l'objet visé par « root.nodes[{"internalId":3}].configuration.outcomes[{"internalId":2}] ».
const numeros = (r) => [...String(r || '').matchAll(/(\w+)\[\{"internalId":(\d+)\}\]/g)].map((m) => [m[1], Number(m[2])]);
const auteurK2 = (n) => /originator|initiator/i.test(n);

function moderne(f, d, smos) {
  const donnees = new Map((d.configuration?.dataFields || []).map((x) => [x.internalId, x]));
  for (const x of donnees.values()) if (!SECRET.test(x.title)) f.champ(x.title, { type: { 0: 'ouinon', 1: 'date', 2: 'nombre', 3: 'nombre', 4: 'nombre', 5: 'nombre' }[x.type] || 'texte' });
  const champDe = (r) => { const n = numeros(r).find(([k]) => k === 'dataFields'), x = n && donnees.get(n[1]); return x ? x.title : ''; };
  const texte = (v) => {
    if (v === null || v === undefined) return ''; if (typeof v === 'string') return v; if (Array.isArray(v)) return v.map(texte).join(''); if (typeof v !== 'object') return String(v);
    if (typeof v.text === 'string') return v.text; if (v.dataFieldReference) { const c = champDe(v.dataFieldReference); return c ? f.v(c) : ''; }
    if (v.fieldName) return auteurK2(v.fieldName) ? marque(AUTEUR) : /^ProcessInstance(ID|Folio)$/i.test(v.fieldName) ? marque(NUMERO) : '';
    const t = texte(v.smartFields || v.children || v.value || ''); return /^(p|div|li|tr|h\d|br)$/i.test(v.tagName || v.tag || '') ? `${t}\n` : t;
  };
  const gens = (l) => (l || []).flatMap((x) => { const t = texte(x).trim(), libre = (x?.smartFields || []).map((y) => y.title || y.displayName).filter(Boolean).join(' '); return t ? f.personnes(t) : libre && !auteurK2(libre) ? [f.personne(libre)] : []; }).filter(Boolean);
  const noeuds = new Map(d.nodes.map((n) => [n.internalId, n])), entrees = new Map(), sorties = new Map(), taches = new Map();

  function etape(bouts, n, e) {
    const c = e.configuration || {}, titre = brut(e.title || n.title), w = Number(e.wizardId);
    if (w === 3000 || c.destinationSets) {
      const issues = (c.actions || []).map((a) => a.actionTitle || a.title).filter(Boolean), t = f.tache(bouts, { titre, qui: (c.destinationSets || []).filter((x) => x.isRecipient !== false).flatMap((x) => gens(x.destinationItems)), reponses: issues });
      if (c.instruction && brut(texte(c.instruction))) f.dire('approche', T`Consigne de « ${titre} »`, brut(texte(c.instruction)));
      taches.set(n.internalId, t); return [[t.id, 'approuvee'], [t.id, 'refusee']];
    }
    if (w === 3001) return f.email(bouts, { a: [...gens(c.to), ...gens(c.cc), ...gens(c.bcc)], de: texte(c.from), objet: texte(c.subject) || titre, message: texte(c.body) });
    if (w === 3003) { for (const m of c.mappings || []) { const k = champDe(m.dataFieldReference); if (k) bouts = f.modifier(bouts, k, brut(texte(m.value))); } return bouts; }
    if (w === 3002) { f.dire('repris', titre, T`Le studio numérote et nomme lui-même chaque dossier.`); return bouts; }
    if (w === 3175) { f.dire('repris', titre, T`Étape technique (lecture ou mise en forme de données), sans équivalent nécessaire dans le studio.`); return bouts; }
    if (w === 3176 || w === 9000) {
      const v = c.controlValues || {}, titreDe = (x) => brut(x?.value?.smartFields?.[0]?.title || x?.title || ''), meth = titreDe(v.cbbMethods), objet = titreDe(v.spSmartObject);
      if (/^(get|load|read|list|lire|charger)/i.test(meth)) { f.dire('repris', titre, T`Étape technique (lecture ou mise en forme de données), sans équivalent nécessaire dans le studio.`); return bouts; }
      return f.completer(bouts, titre, T`Elle agissait sur le SmartObject « ${[objet, meth].filter(Boolean).join(', ') || '?'} ». Le studio enregistre déjà le dossier dans sa table : gardez cette étape seulement si un autre système doit être prévenu, avec un appel web.`);
    }
    return f.completer(bouts, titre, T`Le studio ne connaît pas ce type d’étape (${e.wizardId || e.ui?.template || '?'}). Un repère la remplace dans le dessin.`);
  }
  for (const n of d.nodes) {
    const id = f.noeud('passage'), modele = n.ui?.template; entrees.set(n.internalId, id); let bouts = [[id, 'suite']];
    if (modele === 'EndStep') { f.lier(id, 'suite', f.noeud('fin')); sorties.set(n.internalId, []); continue; }
    if (modele === 'LoopStep') f.dire('approche', T`Boucle « ${brut(n.title)} »`, T`Un processus du studio ne tourne pas en boucle : les étapes de la boucle sont faites une seule fois.`);
    if (modele === 'TimerStep') { const x = n.configuration?.deadline || {}, v = (k) => Number(brut(texte(x[k]))) || 0; bouts = f.attente(bouts, v('expressDays') * 1440 + v('expressHours') * 60 + v('expressMinutes'), brut(n.title)); }
    const pose = /^\s*(?:set\s+)?statut?s?\s*[=:]\s*(.+)$/i.exec(brut(n.title));
    if (modele === 'PlaceholderStep' && pose) bouts = f.statut(bouts, pose[1]);
    else if (modele === 'PlaceholderStep') bouts = f.completer(bouts, brut(n.title), T`C’était une étape à définir dans le dessin d’origine.`);
    else for (const e of n.children || []) bouts = etape(bouts, n, e);
    sorties.set(n.internalId, bouts);
  }

  const expression = (x) => {
    if (!x) return null;
    if (x.directive === 'k2-group-expression' || Array.isArray(x.expressions)) return groupe(x.expressions, x.logicalOperator);
    if (x.outcomeReference) { const c = reponse(x.outcomeReference); return c && (op(x.logicalOperator) === 'different' ? { non: c } : c); }
    if (x.leftExpression) return { g: texte(x.leftExpression.value), o: op(x.logicalOperator), d: texte(x.rightExpression?.value) };
    return null;
  };
  const groupe = (l, lien) => { const c = (l || []).filter(Boolean).map((x) => [expression(x), x.conjunction || x.joinOperator || x.groupOperator]); if (!c.length || c.some(([x]) => !x)) return null; return c.length === 1 ? c[0][0] : { [/or/i.test(lien || c.map((x) => x[1]).find(Boolean) || '') ? 'ou' : 'et']: c.map((x) => x[0]) }; };
  const reponse = (r) => { const n = numeros(r), t = taches.get(n.find(([k]) => k === 'nodes')?.[1]), i = n.find(([k]) => k === 'outcomes')?.[1], o = noeuds.get(n[0]?.[1])?.configuration?.outcomes?.find((x) => x.internalId === i); return t && o ? { tache: t.id, accord: t.reponse(o.title) === 'approuvee' } : null; };
  // Règle « si… alors sortie 1, sinon si… » : une condition par sortie.
  const regles = (l, liste = []) => { for (const s of l || []) { if (s.IfExpressions) { const c = groupe(s.IfExpressions); for (const r of (s.thenStatements || []).flatMap((x) => x.linkedOutcomeReferences || [])) liste.push([numeros(r).pop()?.[1], c || { texte: '' }]); regles(s.elseStatements, liste); } else for (const r of s.linkedOutcomeReferences || []) liste.push([numeros(r).pop()?.[1], null]); } return liste; };

  for (const n of d.nodes) {
    const bouts = sorties.get(n.internalId), l = (d.links || []).filter((x) => x.fromInternalId === n.internalId && entrees.has(x.toInternalId)); if (!bouts.length) continue;
    const vers = (x, b) => { for (const [de, s] of b) f.lier(de, s, entrees.get(x.toInternalId)); return []; };
    const issues = n.configuration?.outcomes || [], parIssue = l.map((x) => ({ x, i: numeros(x.configuration?.associatedOutcomeReference).pop()?.[1] })), dites = regles(n.configuration?.outcomeRule?.statements);
    if (l.length < 2 || parIssue.every((y) => !y.i)) { for (const x of l) vers(x, bouts); if (!l.length) for (const [de, s] of bouts) f.lier(de, s, f.noeud('fin')); continue; }
    const chemins = parIssue.map(({ x, i }) => {
      const o = issues.find((y) => y.internalId === i), nom = brut(o?.title || x.title), dite = dites.find(([k]) => k === i), propre = taches.get(n.internalId);
      const si = (o?.linkedOutcomeReference && reponse(o.linkedOutcomeReference)) || dite?.[1] || (propre && o ? { tache: propre.id, accord: propre.reponse(nom) === 'approuvee' } : null);
      return { x, nom, si: si && 'texte' in si ? { texte: `${brut(n.title)} : ${nom}` } : si, defaut: !si, rang: dite ? dites.indexOf(dite) : 99 };
    }).sort((a, b) => a.rang - b.rang);
    if (chemins.every((c) => c.defaut)) {
      const cle = `choix ${brut(n.title)}`; f.champ(cle, { nom: brut(n.title), type: 'choix', options: chemins.map((c) => c.nom), saisie: true });
      f.dire('complete', T`Choix « ${brut(n.title)} »`, T`Le diagramme ne dit pas sur quoi repose ce choix. Un champ le demande dans le formulaire : ${chemins.map((c) => c.nom).join(', ')}.`);
      f.aiguiller(bouts, f.v(cle), chemins.map((c, i) => ({ ...c, defaut: i === chemins.length - 1 })), (c, b) => vers(c.x, b)); continue;
    }
    if (chemins.filter((c) => c.defaut).length > 1) for (const c of chemins.filter((x) => x.defaut).slice(1)) f.dire('complete', T`Sortie « ${c.nom} »`, T`Sa règle ne se traduit pas : ce chemin n’est pas repris.`);
    f.aiguiller(bouts, '', chemins, (c, b) => vers(c.x, b));
  }
  const cibles = new Set((d.links || []).map((l) => l.toInternalId)), debut = d.nodes.find((n) => n.ui?.template === 'StartStep') || d.nodes.find((n) => !cibles.has(n.internalId)) || d.nodes[0];
  if (!debut) throw new Illisible(T`Ce processus Nintex K2 ne contient aucune étape.`);
  f.lier(f.depart, 'suite', entrees.get(debut.internalId));

  // Le formulaire vient du SmartObject du package, s'il est seul ou cité par le processus.
  const cite = JSON.stringify(d.externalReferenceDefinitions || []), utiles = smos.length === 1 ? smos : smos.filter((s) => cite.includes(`"${s.systeme}"`)).slice(0, 1);
  for (const s of utiles) { f.table = court(s.nom, 60); for (const c of s.champs) f.champ(c.cle, { nom: c.nom, type: c.type, saisie: true, requis: c.requis }); f.dire('repris', T`Formulaire`, T`Ses champs viennent du SmartObject « ${s.nom} » du package.`); }
}

function classique(f, p) {
  const cle = (g) => String(g || '').replace(/[^0-9a-f]/gi, '').toLowerCase(), items = new Map(tous(p, 'ExecutableItem').map((x) => [cle(contenu(x, 'Guid')), x]));
  for (const c of enfants(enfant(p, 'DataFields'), 'DataField')) { const n = contenu(c, 'Name'), t = contenu(c, 'ValueType'); if (n && !SECRET.test(n)) f.champ(n, { type: /Int|Decimal|Double|Single/.test(t) ? 'nombre' : /DateTime/.test(t) ? 'date' : /Boolean/.test(t) ? 'ouinon' : 'texte' }); }
  const type = (e) => String(e?.a.Type || '').split('.').pop();
  // Une valeur : du texte, un champ, l'auteur, ou plusieurs morceaux à la suite.
  const texte = (e) => {
    if (!e) return ''; const t = type(e), n = contenu(e, 'Name') || contenu(e, 'FieldName') || contenu(e, 'DataFieldName');
    if (/DataField/.test(t) && n) return f.v(n); if (/ProcessOriginator|Originator/.test(t)) return marque(AUTEUR); if (/ProcessInstance/.test(t)) return /originator/i.test(n) ? marque(AUTEUR) : marque(NUMERO);
    const v = enfant(e, 'Value'); if (v) return v.e.length ? texte(v) : v.t.trim(); const parts = tous(e, 'Part'); if (parts.length) return parts.map(texte).join(''); return e.e.length ? e.e.map(texte).join('') : e.t.trim();
  };
  const entrees = new Map(), sorties = new Map(), taches = new Map(), activites = enfants(enfant(p, 'Activities'), 'Activity'), lignes = enfants(enfant(p, 'Lines'), 'Line'), depart = contenu(p, 'StartActivity', 'Name') || contenu(p, 'StartActivity') || 'Start';
  for (const a of activites) {
    const nom = contenu(a, 'Name'), id = f.noeud('passage'); entrees.set(nom, id); let bouts = [[id, 'suite']];
    const dest = items.get(cle(contenu(a, 'DestinationRuleGuid')));
    for (const e of enfants(enfant(a, 'Events'), 'Event')) {
      const it = items.get(cle(contenu(e, 'EventItemGuid'))), t = type(it), titre = contenu(e, 'DisplayName') || contenu(e, 'Name') || nom;
      if (/ClientEvent/.test(type(e)) || /ClientEvent/.test(t)) {
        const qui = tous(enfant(dest, 'Destinations'), 'Destination').flatMap((x) => f.personnes(texte(x))), r = f.tache(bouts, { titre: nom || titre, qui, reponses: enfants(enfant(it, 'Actions'), 'Action').map((x) => contenu(x, 'Name')) });
        taches.set(nom, r); bouts = [[r.id, 'approuvee'], [r.id, 'refusee']];
      } else if (/Mail/.test(t)) bouts = f.email(bouts, { a: f.personnes(texte(enfant(it, 'To'))), de: texte(enfant(it, 'From')), objet: texte(enfant(it, 'Subject')) || titre, message: texte(enfant(it, 'Body')) });
      else if (/SmartObject/.test(t)) bouts = f.completer(bouts, titre, T`Elle agissait sur le SmartObject « ${[contenu(it, 'SmartObjectName'), contenu(it, 'MethodName')].filter(Boolean).join(', ') || '?'} ». Le studio enregistre déjà le dossier dans sa table : gardez cette étape seulement si un autre système doit être prévenu, avec un appel web.`);
      else bouts = f.completer(bouts, titre, T`Elle contenait du code, qui n’est jamais repris. Mettez à la place un appel web ou une modification.`);
    }
    if (enfants(enfant(a, 'Escalations'), 'Escalation').length) f.dire('complete', T`Relances de « ${nom} »`, T`Les relances et l’escalade ne sont pas reprises : le studio ne relance pas une tâche.`);
    sorties.set(nom, bouts);
  }
  if (!activites.length) throw new Illisible(T`Ce processus Nintex K2 ne contient aucune étape.`);
  const regle = (l, tache) => {
    const it = items.get(cle(contenu(l, 'LineRuleGuid'))); if (!it) return null;
    const c = tous(it, 'Expression').map((x) => { const g = enfant(x, 'Left'), d = brut(texte(enfant(x, 'Right'))), o = op(contenu(x, 'Operator')); if (/ActionResult|Outcome/.test(type(g))) return tache ? { tache: tache.id, accord: (tache.reponse(d) === 'approuvee') !== (o === 'different') } : null; return { g: texte(g), o, d }; });
    return !c.length ? null : c.some((x) => !x) ? { texte: contenu(l, 'DisplayName') } : c.length > 1 ? { et: c } : c[0];
  };
  for (const a of activites) {
    const nom = contenu(a, 'Name'), bouts = sorties.get(nom), l = lignes.filter((x) => contenu(x, 'StartActivity') === nom && entrees.has(contenu(x, 'FinishActivity'))), vers = (x, b) => { for (const [de, s] of b) f.lier(de, s, entrees.get(contenu(x, 'FinishActivity'))); return []; };
    const avec = l.map((x) => ({ x, nom: contenu(x, 'DisplayName'), si: regle(x, taches.get(nom)) }));
    if (avec.every((c) => !c.si)) for (const c of avec) vers(c.x, bouts); else f.aiguiller(bouts, '', avec.map((c) => ({ ...c, defaut: !c.si })), (c, b) => vers(c.x, b));
  }
  const premiers = lignes.filter((x) => plat(contenu(x, 'StartActivity')) === plat(depart)).map((x) => entrees.get(contenu(x, 'FinishActivity'))).filter(Boolean);
  for (const id of premiers.length ? premiers : [[...entrees.values()][0]]) f.lier(f.depart, 'suite', id);
}
module.exports = { reconnait, estSmartObject, smartObject, lire: lireK2 };
