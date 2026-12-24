// Diagramme BPMN 2.0 (Camunda, Bizagi, Signavio, bpmn.io, Visio…) : un processus du studio par processus du diagramme.
const { T } = require('../langue');
const { lireXml, enfant, enfants, contenu, tous, brut, Illisible } = require('./outils');
const { Flux, avis, plat, court } = require('./flux'), { lire: formule } = require('./formules');

const reconnait = (s) => /<([\w-]+:)?definitions[\s>]/.test(s.slice(0, 6000)) && /omg\.org\/spec\/BPMN|<([\w-]+:)?process[\s>]/.test(s);
const PASSERELLE = /Gateway$/, EVENEMENT = /Event$/, ACTIVITE = /(Task|^task|subProcess|callActivity|transaction|adHocSubProcess)$/i;
const TYPES = { long: 'nombre', double: 'nombre', integer: 'nombre', number: 'nombre', date: 'date', boolean: 'ouinon', enum: 'choix', string: 'texte' };
// Durée ISO 8601 en minutes : « P2DT4H ».
const minutes = (s) => { const m = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?)?$/.exec(String(s).trim()); if (!m) return 0; const [, a, mo, se, j, h, mi, sec] = m.map((x) => Number(x) || 0); const t = ((a * 365 + mo * 30 + se * 7 + j) * 24 + h) * 60 + mi; return t || (sec ? 1 : 0); };
const ACCORD = /valid|approuv|approv|accord|accept|conform|favorable|autoris|d.?accord|\bok\b/, REJET = /refus|rejet|reject|declin/;

function lireBpmn(texte, fichier) {
  const def = lireXml(texte).e.find((e) => e.n === 'definitions'); if (!def) throw new Illisible(T`Ce fichier n’est pas un diagramme BPMN.`);
  const noms = new Map(tous(def, 'participant').filter((p) => p.a.processRef).map((p) => [p.a.processRef.split(':').pop(), p.a.name]));
  const procs = enfants(def, 'process').filter((p) => p.e.some((e) => ACTIVITE.test(e.n) || PASSERELLE.test(e.n)));
  if (!procs.length) throw new Illisible(T`Ce diagramme ne contient aucune étape.`);
  return procs.map((p, i) => un(p, noms.get(p.a.id) || p.a.name || (procs.length > 1 ? `${fichier.replace(/\.[^.]+$/, '')} ${i + 1}` : fichier.replace(/\.[^.]+$/, '')), procs.length > 1 ? noms.get(p.a.id) : ''));
}

function un(proc, nom, participant) {
  const f = new Flux({ nom: brut(nom), systeme: 'BPMN 2.0', description: contenu(proc, 'documentation') });
  const couloirs = new Map(); for (const l of tous(proc, 'lane')) if (l.a.name) for (const r of enfants(l, 'flowNodeRef')) couloirs.set(r.t.trim(), brut(l.a.name));
  for (const c of tous(proc, 'formField')) f.champ(c.a.id || c.a.label, { nom: c.a.label || c.a.id, type: TYPES[c.a.type] || 'texte', saisie: true, requis: tous(c, 'constraint').some((x) => x.a.name === 'required'), options: enfants(c, 'value').map((v) => v.a.name || v.a.id) });
  for (const c of tous(proc, 'formProperty')) f.champ(c.a.id || c.a.name, { nom: c.a.name || c.a.id, type: TYPES[c.a.type] || 'texte', saisie: true, requis: c.a.required === 'true' });

  function contenant(boite) {
    const els = boite.e.filter((e) => ACTIVITE.test(e.n) || PASSERELLE.test(e.n) || EVENEMENT.test(e.n)), parId = new Map(els.map((e) => [e.a.id, e])), flux = enfants(boite, 'sequenceFlow').filter((l) => parId.has(l.a.sourceRef) && parId.has(l.a.targetRef));
    const sortants = (id) => { const l = flux.filter((x) => x.a.sourceRef === id); return [...l].sort((a, b) => (a.a.id === parId.get(id).a.default) - (b.a.id === parId.get(id).a.default)); };
    const entree = new Map(), sorties = new Map(), taches = new Map(), fin = f.noeud(boite === proc ? 'fin' : 'passage');
    const titre = (e) => brut(e.a.name) || contenu(e, 'documentation').slice(0, 80);

    for (const e of els) {
      const id = f.noeud('passage'), t = titre(e); entree.set(e.a.id, id); let bouts = [[id, 'suite']];
      if (e.n === 'boundaryEvent') { f.dire('complete', T`Exception « ${t || T`sans nom`} »`, T`Elle interrompait une étape (délai, erreur, message). Ce chemin n’est pas repris.`); continue; }
      if (['multiInstanceLoopCharacteristics', 'standardLoopCharacteristics'].some((x) => enfant(e, x))) f.dire('approche', T`Étape répétée « ${t} »`, T`Un processus du studio ne tourne pas en boucle : elle est faite une seule fois.`);
      if (e.n === 'subProcess' || e.n === 'transaction' || e.n === 'adHocSubProcess') {
        if (e.a.triggeredByEvent === 'true') { f.dire('complete', T`Sous-processus « ${t} »`, T`Il démarrait sur un événement. Il n’est pas repris.`); continue; }
        const s = contenant(e); f.lier(id, 'suite', s.debut); bouts = [[s.fin, 'suite']];
      } else if (['userTask', 'manualTask', 'task', 'receiveTask'].includes(e.n)) {
        if (e.n === 'receiveTask') f.dire('approche', T`Attente « ${t} »`, T`Le processus attendait un message extérieur. Une tâche la remplace : la personne confirme l’arrivée.`);
        const qui = [e.a.assignee, e.a.candidateGroups, e.a.candidateUsers].find(Boolean) || tous(enfant(e, 'potentialOwner'), 'formalExpression')[0]?.t || '', couloir = couloirs.get(e.a.id);
        const r = f.tache(bouts, { titre: t, qui: couloir ? [] : f.personnes(qui.replace(/[$#]\{\s*(\w+)\s*\}/g, (_, v) => f.v(v))), profil: couloir ? court(couloir, 40) : qui ? undefined : participant ? court(brut(participant), 40) : undefined });
        taches.set(e.a.id, r.id); bouts = [[r.id, 'suite']];
      } else if (e.n === 'sendTask' || (EVENEMENT.test(e.n) && e.n.match(/Throw|end/) && enfant(e, 'messageEventDefinition'))) bouts = f.email(bouts, { objet: t || T`Information`, message: contenu(e, 'documentation') || t });
      else if (ACTIVITE.test(e.n)) bouts = f.completer(bouts, t || T`Étape automatique`, e.n === 'callActivity' ? T`Elle appelle un autre processus, qui n’est pas dans ce fichier. Importez-le à part, ou remplacez cette étape.` : T`Le diagramme nomme cette étape automatique sans dire ce qu’elle fait. Mettez à la place un appel web, une modification ou un agent IA.`);
      else if (e.n === 'intermediateCatchEvent') {
        const m = enfant(e, 'timerEventDefinition');
        if (m) bouts = f.attente(bouts, minutes(contenu(m, 'timeDuration')), t || T`Attente`);
        else if (!enfant(e, 'linkEventDefinition')) { f.dire('approche', T`Attente « ${t} »`, T`Le processus attendait un message extérieur. Une tâche la remplace : la personne confirme l’arrivée.`); bouts = [[f.tache(bouts, { titre: t || T`Confirmer l’arrivée du message` }).id, 'suite']]; }
      } else if (e.n === 'startEvent' && e.e.some((x) => /EventDefinition$/.test(x.n))) f.dire('complete', T`Démarrage « ${t || T`automatique`} »`, T`Le processus démarrait tout seul (horaire ou message). Dans le studio, il démarre quand quelqu’un envoie le formulaire.`);
      else if (e.n === 'intermediateThrowEvent' && t && !enfant(e, 'linkEventDefinition')) { bouts = f.suite(bouts, 'journal', { message: t }); }
      if (e.n === 'endEvent') { if (t && !enfant(e, 'messageEventDefinition')) bouts = f.statut(bouts, t); const but = enfant(e, 'terminateEventDefinition') ? f.noeud('stop') : fin; for (const [de, s] of bouts) f.lier(de, s, but); bouts = []; }
      sorties.set(e.a.id, bouts);
    }
    // Événements de lien : une sortie nommée rejoint l'entrée du même nom.
    for (const e of els) if (e.n === 'intermediateThrowEvent' && enfant(e, 'linkEventDefinition')) { const k = enfant(e, 'linkEventDefinition').a.name || e.a.name, c = els.find((x) => x.n === 'intermediateCatchEvent' && enfant(x, 'linkEventDefinition') && (enfant(x, 'linkEventDefinition').a.name || x.a.name) === k); if (c) { for (const [de, s] of sorties.get(e.a.id)) f.lier(de, s, entree.get(c.a.id)); sorties.set(e.a.id, []); } }

    for (const e of els) {
      const bouts = sorties.get(e.a.id), l = sortants(e.a.id); if (!bouts?.length) continue;
      if (!l.length) { for (const [de, s] of bouts) f.lier(de, s, fin); continue; }
      const choix = l.length > 1 && ((PASSERELLE.test(e.n) && e.n !== 'parallelGateway') || l.some((x) => enfant(x, 'conditionExpression')));
      if (!choix) { for (const x of l) for (const [de, s] of bouts) f.lier(de, s, entree.get(x.a.targetRef)); continue; }
      if (e.n === 'inclusiveGateway') f.dire('approche', T`Choix « ${titre(e) || T`sans nom`} »`, T`Plusieurs chemins pouvaient être suivis à la fois. Dans le studio, un seul est suivi : le premier dont la condition est vraie.`);
      aiguiller(e, l, bouts, (x, b) => { for (const [de, s] of b) f.lier(de, s, entree.get(x.a.targetRef)); return []; });
    }
    function aiguiller(e, l, bouts, vers) {
      const nomC = titre(e), avant = flux.filter((x) => x.a.targetRef === e.a.id).map((x) => x.a.sourceRef), t = taches.get(e.a.id) || (avant.length === 1 && taches.get(avant[0]));
      const sensDe = (x) => { const n = plat(x.a.name), ex = plat(brut(contenu(x, 'conditionExpression'))); return avis(n) || (/==?\s*("|')?(true|approuv|approv|accept|accord|oui|yes|valid)/.test(ex) ? 'approuvee' : /==?\s*("|')?(false|refus|reject|rejet|no)/.test(ex) ? 'refusee' : ''); };
      // Juste après une tâche, « Validée ? Oui / Non » est la réponse de cette tâche.
      if (t && l.length === 2) {
        let [a, b] = l.map(sensDe); if (!a && b) a = b === 'approuvee' ? 'refusee' : 'approuvee'; if (!b && a) b = a === 'approuvee' ? 'refusee' : 'approuvee';
        const ouiNon = l.every((x) => !x.a.name || /^(oui|non|yes|no)$/.test(plat(x.a.name))), sujet = plat(nomC), exs = l.map((x) => plat(brut(contenu(x, 'conditionExpression')))).join(' ');
        const parle = !ouiNon || ACCORD.test(sujet) || REJET.test(sujet) || (!/[<>]/.test(exs + sujet) && (ACCORD.test(exs) || (!sujet && !exs)));
        if (a && b && a !== b && parle) { const inverse = ouiNon && REJET.test(sujet) && !ACCORD.test(sujet), r = f.brancher(bouts, { tache: t, accord: true }), pour = (s) => ((s === 'approuvee') !== inverse ? r.oui : r.non); vers(l[0], pour(a)); vers(l[1], pour(b)); return; }
      }
      const ref = (n) => f.v(n), defaut = l.find((x) => x.a.id === e.a.default), si = l.map((x) => formule(brut(contenu(x, 'conditionExpression')), ref));
      if (l.every((x, i) => si[i] || x === defaut || (i === l.length - 1 && !contenu(x, 'conditionExpression')))) { f.aiguiller(bouts, '', l.map((x, i) => ({ x, si: si[i], defaut: i === l.length - 1 })), (c, b) => vers(c.x, b)); return; }
      const question = l.length === 2 && l.some((x) => /^(oui|yes|non|no)$/.test(plat(x.a.name)));
      if (question) { const c = formule(nomC, ref, { libre: true }) || { texte: nomC || T`Condition` }, r = f.brancher(bouts, c), oui = l.findIndex((x) => /^(oui|yes)$/.test(plat(x.a.name))), i = oui >= 0 ? oui : 1 - l.findIndex((x) => /^(non|no)$/.test(plat(x.a.name))); vers(l[i], r.oui); vers(l[1 - i], r.non); return; }
      // Rien à calculer : la personne choisit elle-même le chemin, par son nom.
      const options = l.map((x, i) => court(brut(x.a.name) || brut(parId.get(x.a.targetRef)?.a.name) || T`Chemin ${i + 1}`, 60)), cle = `choix ${nomC || options.join(' ')}`;
      f.champ(cle, { nom: nomC.replace(/\s*\?+\s*$/, '') || T`Suite à donner`, type: 'choix', options, saisie: true });
      f.dire('complete', T`Choix « ${nomC || options.join(' / ')} »`, T`Le diagramme ne dit pas sur quoi repose ce choix. Un champ le demande dans le formulaire : ${options.join(', ')}.`);
      f.aiguiller(bouts, f.v(cle), l.map((x, i) => ({ x, nom: options[i], defaut: i === l.length - 1 })), (c, b) => vers(c.x, b));
    }
    const debuts = els.filter((e) => e.n === 'startEvent').length ? els.filter((e) => e.n === 'startEvent') : els.filter((e) => e.n !== 'boundaryEvent' && !flux.some((l) => l.a.targetRef === e.a.id));
    if (debuts.length > 1) f.dire('approche', T`Plusieurs départs`, T`Le diagramme a ${debuts.length} départs. Le formulaire suit le premier.`);
    return { debut: entree.get(debuts[0]?.a.id) || f.noeud('passage'), fin };
  }
  const { debut } = contenant(proc); f.lier(f.depart, 'suite', debut);
  return f;
}
module.exports = { reconnait, lire: lireBpmn };
