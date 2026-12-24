// Un processus lu dans un autre système, avant de devenir un processus du studio.
// Les lecteurs posent des étapes et des liens ; finir() retire ce que le studio ne sait pas faire (boucles, chemins parallèles) et le dit dans le bilan.
const { T } = require('../langue'), { ident } = require('../modele');
const { brut, espacer, SECRET } = require('./outils');
const [OUV, FER] = ['\u0001', '\u0002'], MARQUE = /\u0001([^\u0002]*)\u0002/g;
const AUTEUR = '@auteur', NUMERO = '@id';
const marque = (cle) => `${OUV}${cle}${FER}`;
const marques = (s) => [...String(s ?? '').matchAll(MARQUE)].map((m) => m[1]);
const seule = (s) => { const m = /^\s*\u0001([^\u0002]*)\u0002\s*$/.exec(s ?? ''); return m && m[1]; };
const plat = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const cleDe = (s) => (String(s).startsWith('@') ? String(s) : plat(s).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'champ');
const court = (s, n) => { const x = String(s ?? '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n - 1).trim()}…` : x; };
const MAIL = /[^\s<>;,"'()\u0001\u0002|\\:]+@[^\s<>;,"'()\u0001\u0002|\\]+\.[a-z]{2,}/i;

const OUI = /^(oui|yes|ok|true|vrai|1)$|approuv|approv|accept|accord|^valid|visa|favorable|sign(e|ed)?$|complete|termin|submit|soumettre/, NON = /^(no|non|false|faux|0)$|refus|reject|rejet|declin|deni|deny|defavorable|desapprouv|disapprov|annul|cancel|retour|return|rework|modif|correct|invalid|not? /;
const avis = (s) => { const p = plat(s); return NON.test(p) ? 'refusee' : OUI.test(p) ? 'approuvee' : ''; };
const STATUT = /^(statut|status|workflow_status|statut_du_flux|etat_du_flux|_moderationstatus|moderation_status|approval_status)$/;
const TYPES_NUMERIQUES = ['superieur', 'inferieur'];

class Flux {
  constructor({ nom, systeme, description = '', table = '' }) {
    Object.assign(this, { nom: court(nom, 60) || T`Processus importé`, systeme, description: court(brut(description), 300), table: court(table, 60) });
    this.noeuds = new Map(); this.liens = []; this.champs = new Map(); this.bilan = []; this.compte = {}; this.resultats = new Map(); this.demandes = []; this.n = 0; this.muet = 0;
    this.depart = this.noeud('depart');
  }

  /* ---------- bilan ---------- */
  dire(etat, quoi, detail = '') { if (this.muet) return; quoi = this.clair(quoi); detail = this.clair(detail); if (!this.bilan.some((b) => b.quoi === quoi && b.detail === detail)) this.bilan.push({ etat, quoi, detail }); }
  clair(s) { return court(String(s ?? '').replace(MARQUE, (_, c) => this.libelle(c)), 400); }
  libelle(c) { return c === AUTEUR ? T`la personne qui fait la demande` : c === NUMERO ? T`le numéro du dossier` : this.champs.get(cleDe(c))?.nom || espacer(c); }

  /* ---------- données ---------- */
  champ(cle, o = {}) {
    const k = cleDe(cle); let c = this.champs.get(k);
    if (!c) this.champs.set(k, c = { cle: k, nom: '', type: '', options: [], valeurs: [], saisie: false, requis: false });
    if (o.nom && !c.nom) c.nom = court(espacer(o.nom), 60);
    if (!c.nom) c.nom = court(espacer(cle), 60);
    if (o.type && !c.type) c.type = o.type;
    if (o.options) c.options.push(...o.options.map((x) => court(x, 80)).filter(Boolean));
    if (o.saisie) c.saisie = true; if (o.requis) c.requis = true; if (o.manuel) c.manuel = true;
    return c;
  }
  v(cle, o) { this.champ(cle, o); return marque(cleDe(cle)); }

  /* ---------- étapes et liens ---------- */
  noeud(type, o = {}) { const id = `n${++this.n}`; this.noeuds.set(id, { id, type, ...o }); return id; }
  lier(de, sortie, vers) { this.liens.push({ de, sortie, vers }); }
  // « bouts » : les sorties encore libres, [étape, sortie]. Poser une étape les relie toutes à elle.
  poser(bouts, type, o) { const id = this.noeud(type, o); for (const [de, s] of bouts) this.lier(de, s, id); return id; }
  suite(bouts, type, o) { return bouts.length ? [[this.poser(bouts, type, o), 'suite']] : []; }
  completer(bouts, quoi, detail) { if (!bouts.length) return bouts; this.dire('complete', quoi, detail); return this.suite(bouts, 'journal', { message: T`À compléter : ${court(this.clair(quoi), 300)}`, vide: true }); }

  statut(bouts, valeur) { return this.suite(bouts, 'statut', { valeur: court(valeur, 200) || T`Traité` }); }
  modifier(bouts, cle, valeur) {
    if (SECRET.test(String(cle)) || !bouts.length) return bouts;
    if (STATUT.test(cleDe(cle))) return this.statut(bouts, valeur);
    this.champ(cle); return this.suite(bouts, 'modifier', { champ: cleDe(cle), valeur: String(valeur ?? '') });
  }
  attente(bouts, minutes, quoi) {
    if (!bouts.length) return bouts;
    if (!(minutes > 0)) return this.completer(bouts, quoi || T`Attente`, T`La durée est calculée dans le fichier d’origine. Ajoutez une étape « Attendre ».`);
    const [duree, unite] = minutes % 1440 === 0 ? [minutes / 1440, 'days'] : minutes % 60 === 0 && minutes / 60 <= 365 ? [minutes / 60, 'hours'] : minutes <= 365 ? [Math.max(1, Math.round(minutes)), 'minutes'] : minutes / 60 <= 365 ? [Math.round(minutes / 60), 'hours'] : [Math.round(minutes / 1440), 'days'];
    if (duree > 365) this.dire('approche', quoi || T`Attente`, T`La durée est ramenée à 365 jours, le maximum du studio.`);
    return this.suite(bouts, 'attente', { duree: Math.min(365, Math.max(1, duree)), unite });
  }

  // Une personne : l'auteur, un champ, une adresse, ou un nom de groupe ou de compte.
  personne(s) {
    let t = brut(s).trim(); if (!t) return null;
    const k = seule(t); if (k === AUTEUR) return { auteur: true }; if (k && k !== NUMERO) return { champ: k };
    t = t.replace(/^K2:/i, '').replace(/^.*\|/, ''); const m = MAIL.exec(t); if (m) return { mail: m[0] };
    if (marques(t).length) { const c = marques(t)[0]; return c === AUTEUR ? { auteur: true } : { champ: c }; }
    if (/^(process )?(initiator|originator|author|created ?by|auteur|demandeur|requester|requestor)('s)?( e-?mail)?$/i.test(t)) return { auteur: true };
    return { nom: court(espacer(t.replace(/^.*\\/, '').replace(/[.]+/g, ' ')), 40) };
  }
  personnes(v) { return (Array.isArray(v) ? v : String(v ?? '').split(/[;,]/)).map((x) => this.personne(x)).filter(Boolean); }
  role(p) {
    if (!p) return T`Responsable`; if (p.auteur) return T`Demandeur`;
    const n = p.champ ? this.libelle(p.champ) : p.mail ? espacer(p.mail.split('@')[0].replace(/[.\-_]+/g, ' ')) : p.nom;
    return court(n.replace(/\s*\([^)]*\)\s*$/, '').replace(/^(variable|data ?field)\s+/i, '').replace(/\s+(e-?mail|fqn|display ?name|login)$/i, ''), 40) || T`Responsable`;
  }

  tache(bouts, { titre, qui = [], reponses = [], cles = [], profil }) {
    if (!bouts.length) return { id: '', reponse: () => 'approuvee', approuvee: [], refusee: [] };
    const nom = court(brut(titre), 120) || T`Valider la demande`, role = profil || this.role(qui[0]);
    if (!qui.length && !profil) this.dire('approche', T`Tâche « ${nom} »`, T`Le fichier ne dit pas qui la traite : elle est confiée au profil « ${role} ».`);
    if (qui.length > 1) this.dire('approche', T`Tâche « ${nom} »`, T`Elle avait plusieurs destinataires. Elle est confiée au profil « ${role} » : donnez ce profil à toutes les personnes concernées, la première réponse compte.`);
    const noms = [...new Set(reponses.map((r) => court(r, 60)).filter(Boolean))], sens = new Map(noms.map((r) => [plat(r), avis(r)]));
    if (noms.length && ![...sens.values()].includes('approuvee')) sens.set(plat(noms.find((r) => !sens.get(plat(r))) || noms[0]), 'approuvee');
    for (const [r, a] of sens) if (!a) sens.set(r, 'refusee');
    if (noms.length > 2 || noms.some((r) => !avis(r))) this.dire('approche', T`Tâche « ${nom} »`, T`Dans le studio, une tâche se conclut par un accord ou un refus. Accord : ${noms.filter((r) => sens.get(plat(r)) === 'approuvee').join(', ')}. Refus : ${noms.filter((r) => sens.get(plat(r)) === 'refusee').join(', ') || T`aucune réponse`}.`);
    const id = this.poser(bouts, 'tache', { titre: nom, role }), reponse = (r) => sens.get(plat(r)) || avis(r) || 'refusee';
    for (const c of cles.filter(Boolean)) this.resultats.set(cleDe(c), { id, reponse });
    return { id, reponse, approuvee: [[id, 'approuvee']], refusee: [[id, 'refusee']] };
  }
  email(bouts, { a = [], objet = '', message = '', de = '' }) {
    if (!bouts.length) return bouts;
    const texteDe = (s) => brut(s).replace(/^[ \t]*(cliquez ici|click here)[ \t]*$/gim, '').trim();
    return this.suite(bouts, 'email', { qui: a, objet: court(texteDe(objet), 200) || this.nom, message: texteDe(message).slice(0, 5000), expediteur: MAIL.exec(de)?.[0] || '' });
  }
  http(bouts, { methode = 'GET', url = '', champ = '', titre }) {
    if (!bouts.length) return bouts;
    let u = String(url).trim(), cache = false;
    u = u.replace(/([?&])([^=&#]+)=([^&#]*)/g, (tout, s, k) => (SECRET.test(k) || /^(sig|code|key|sv|sp|se|subscription-key)$/i.test(k) ? (cache = true, s) : tout)).replace(/[?&]+$/, '').replace(/([?&])&+/g, '$1').replace(/^(https?:\/\/)[^/@]*@/i, (_, p) => (cache = true, p));
    if (!/^https?:\/\/[^\s{}/\u0001]+/.test(u)) return this.completer(bouts, titre || T`Appel d’un service web`, T`Son adresse est calculée dans le fichier d’origine. Ajoutez une étape « Appel web » avec l’adresse complète.`);
    if (champ) this.champ(champ, { type: 'long' });
    this.dire('complete', titre || T`Appel d’un service web`, cache ? T`L’adresse contenait une clé d’accès, qui n’a pas été reprise. Vérifiez ce que le service attend.` : T`Vérifiez ce que le service attend : les en-têtes et les accès ne sont jamais repris.`);
    return this.suite(bouts, 'http', { methode: String(methode).toUpperCase(), url: u, champ: champ ? cleDe(champ) : '' });
  }

  /* ---------- conditions ---------- */
  // { et: [] }, { ou: [] }, { non }, { g, o, d }, { tache, accord } ou { texte } quand la formule ne se traduit pas.
  brancher(bouts, c) {
    if (!bouts.length) return { oui: [], non: [] };
    if (c?.et || c?.ou) {
      const [suit, sort] = c.et ? ['oui', 'non'] : ['non', 'oui'], fini = []; let reste = bouts;
      for (const x of c.et || c.ou) { const r = this.brancher(reste, x); reste = r[suit]; fini.push(...r[sort]); }
      return { [suit]: reste, [sort]: fini };
    }
    if (c?.non) { const r = this.brancher(bouts, c.non); return { oui: r.non, non: r.oui }; }
    const poser = (type, o, inverse) => { const id = this.poser(bouts, type, o); return { oui: [[id, inverse ? 'non' : 'oui']], non: [[id, inverse ? 'oui' : 'non']] }; };
    if (c?.tache) { return poser('resultat', { tache: c.tache }, !c.accord); }
    const texteDe = () => court(c?.texte || [c?.g, c?.o && this.operateur(c.o), c?.d].filter(Boolean).join(' '), 200) || T`Condition`;
    if (c && 'g' in c) {
      let { g, o, d } = c; let k = seule(g);
      if (!k && seule(d) && ['egal', 'different'].includes(o)) { [g, d] = [d, g]; k = seule(g); }
      const inverse = { supegal: 'inferieur', infegal: 'superieur', sanscontenir: 'contient' }[o]; if (inverse) o = inverse;
      if (o === 'commence' || o === 'finit') { o = 'contient'; this.dire('approche', T`Condition « ${texteDe()} »`, T`« Commence par » et « finit par » deviennent « contient ».`); }
      const r = k && this.resultats.get(cleDe(k)), val = brut(d).replace(/^["']|["']$/g, '');
      if (k && ['egal', 'different', 'superieur', 'inferieur', 'contient'].includes(o) && !val) o = o === 'different' ? 'rempli' : 'vide';
      if (r && ['egal', 'different', 'contient'].includes(o)) { return poser('resultat', { tache: r.id }, (r.reponse(val) !== 'approuvee') !== (o === 'different')); }
      if (k && k !== NUMERO && !marques(val).length && ['egal', 'different', 'superieur', 'inferieur', 'contient', 'vide', 'rempli'].includes(o)) {
        if (k === AUTEUR) return poser('manuel', { texte: texteDe() });
        const f = this.champ(k); if (['egal', 'different'].includes(o)) f.valeurs.push(val);
        if (TYPES_NUMERIQUES.includes(o) && /^-?[\d\s]+([.,]\d+)?$/.test(val)) f.compare = true;
        return poser('condition', { champ: cleDe(k), operateur: o, valeur: val }, !!inverse);
      }
    }
    return poser('manuel', { texte: texteDe() });
  }
  operateur(o) { return { egal: '=', different: '≠', superieur: '>', inferieur: '<', supegal: '≥', infegal: '≤', contient: T`contient`, vide: T`est vide`, rempli: T`est rempli` }[o] || o; }
  // Plusieurs chemins nommés : une condition par chemin, le dernier prend le reste.
  aiguiller(bouts, sujet, chemins, chemin) {
    let reste = bouts; const pris = new Set(), fin = [], defaut = chemins.filter((c) => c.defaut), cas = chemins.filter((c) => !c.defaut);
    for (const c of cas) {
      // Deux réponses rangées du même côté (« Refuser » et « Renvoyer ») : la première garde la sortie de la tâche.
      const t = !c.si && this.resultats.get(cleDe(seule(sujet) || '')), sens = c.si?.tache ? `${c.si.tache} ${!!c.si.accord}` : t && `${t.id} ${t.reponse(c.nom) === 'approuvee'}`;
      if (sens && pris.has(sens)) { this.dire('complete', T`Réponse « ${c.nom} »`, T`Une autre réponse occupe déjà cette sortie. Les étapes de cette réponse ne sont pas reprises.`); continue; } pris.add(sens);
      const r = this.brancher(reste, c.si || { g: sujet, o: 'egal', d: c.nom }); fin.push(...chemin(c, r.oui)); reste = r.non;
    }
    for (const c of defaut) { fin.push(...chemin(c, reste)); reste = []; }
    return [...fin, ...reste];
  }

  /* ---------- mise au propre ---------- */
  de(id, s) { return this.liens.filter((l) => l.de === id && (s === undefined || l.sortie === s)); }
  sorties(n) { return n.type === 'tache' ? ['approuvee', 'refusee'] : ['condition', 'resultat', 'manuel'].includes(n.type) ? ['oui', 'non'] : ['fin', 'stop'].includes(n.type) ? [] : ['suite']; }
  contourner(id) {
    const suite = this.de(id).map((l) => l.vers).filter((v) => v !== id);
    this.liens = this.liens.flatMap((l) => (l.de === id ? [] : l.vers === id ? suite.map((vers) => ({ ...l, vers })) : [l])); this.noeuds.delete(id);
  }
  nettoyer() {
    const vus = new Set(), pile = [this.depart], cles = new Set();
    while (pile.length) { const id = pile.pop(); if (vus.has(id)) continue; vus.add(id); for (const l of this.de(id)) pile.push(l.vers); }
    for (const id of [...this.noeuds.keys()]) if (!vus.has(id)) this.noeuds.delete(id);
    this.liens = this.liens.filter((l) => { const k = `${l.de}|${l.sortie}|${l.vers}`; return this.noeuds.has(l.de) && this.noeuds.has(l.vers) && !cles.has(k) && cles.add(k); });
  }
  titre(n) { return n.titre || n.objet || n.valeur || n.message || n.texte || (n.champ && this.libelle(n.champ)) || ''; }
  couperRetours() {
    const etat = new Map(), retours = [], pile = [[this.depart, 0]]; etat.set(this.depart, 1);
    while (pile.length) {
      const h = pile[pile.length - 1], l = this.de(h[0])[h[1]++];
      if (!l) { etat.set(h[0], 2); pile.pop(); } else if (etat.get(l.vers) === 1) retours.push(l); else if (!etat.has(l.vers)) { etat.set(l.vers, 1); pile.push([l.vers, 0]); }
    }
    const faits = new Map();
    for (const l of retours) {
      const but = this.noeuds.get(l.vers), t = this.clair(this.titre(but)) || T`début`;
      if (!faits.has(l.vers)) { faits.set(l.vers, this.noeud('statut', { valeur: T`À reprendre` })); this.dire('approche', T`Retour à l’étape « ${t} »`, T`Un processus du studio ne revient pas en arrière. Le dossier prend le statut « À reprendre » et s’arrête : la personne refait une demande.`); }
      l.vers = faits.get(l.vers);
    }
  }
  // La réponse d'une tâche testée juste après elle devient ses deux sorties. Plus loin, elle est gardée dans un champ.
  plierReponses() {
    for (let bouge = true; bouge;) {
      bouge = false;
      for (const l of [...this.liens]) {
        const n = this.noeuds.get(l.vers), avant = this.noeuds.get(l.de); if (n?.type !== 'resultat' || l.de === l.vers || !(n.tache === l.de || (avant?.type === 'resultat' && avant.tache === n.tache))) continue;
        this.liens.splice(this.liens.indexOf(l), 1, ...this.de(n.id, ['approuvee', 'oui'].includes(l.sortie) ? 'oui' : 'non').map((x) => ({ ...l, vers: x.vers }))); bouge = true;
      }
    }
    this.nettoyer();
    const reste = [...this.noeuds.values()].filter((n) => n.type === 'resultat');
    for (const id of new Set(reste.map((n) => n.tache))) {
      const t = this.noeuds.get(id), k = cleDe(`reponse ${id}`);
      this.champ(k, { nom: T`Réponse : ${t ? this.clair(t.titre) : T`étape`}`, type: 'texte' }); this.champs.get(k).interne = true;
      if (t) for (const s of ['approuvee', 'refusee']) { const m = this.noeud('modifier', { champ: k, valeur: s === 'approuvee' ? T`Accord` : T`Refus` }); for (const l of this.de(id, s)) l.de = m, l.sortie = 'suite'; this.lier(id, s, m); }
      for (const n of reste.filter((x) => x.tache === id)) Object.assign(n, { type: 'condition', champ: k, operateur: 'egal', valeur: T`Accord` });
    }
  }
  atteints(id) { const vus = new Set(), pile = [id]; while (pile.length) { const x = pile.pop(); if (vus.has(x)) continue; vus.add(x); for (const l of this.de(x)) pile.push(l.vers); } return vus; }
  ordre() { const vus = new Set(), o = [], visite = (id) => { vus.add(id); for (const l of this.de(id)) if (!vus.has(l.vers)) visite(l.vers); o.unshift(id); }; visite(this.depart); return new Map(o.map((id, i) => [id, i])); }
  // Des chemins parallèles se suivent, puis rejoignent la suite commune. Sinon la suite serait faite une fois par chemin.
  aligner() {
    for (let tour = 0; tour < 300; tour++) {
      const rang = this.ordre(); let f = null;
      for (const id of rang.keys()) for (const s of this.sorties(this.noeuds.get(id))) if (this.de(id, s).length > 1) f = [id, s];
      if (!f) return;
      this.dire('approche', T`Étapes menées en parallèle`, T`Dans le studio, elles se font l’une après l’autre, dans l’ordre du dessin.`);
      const buts = this.de(...f).map((l) => l.vers), portees = buts.map((b) => this.atteints(b));
      const communs = [...portees[0]].filter((x) => portees.every((p) => p.has(x))).sort((a, b) => rang.get(a) - rang.get(b)), J = communs[0], apres = J ? this.atteints(J) : new Set(), vus = new Set();
      const regions = []; buts.forEach((b, i) => { if (b === J || vus.has(b)) return; const z = [...portees[i]].filter((x) => !apres.has(x) && !vus.has(x)); z.forEach((x) => vus.add(x)); regions.push([b, new Set(z)]); });
      regions.forEach(([, zone], i) => {
        const but = regions[i + 1]?.[0] || J; if (!but) return;
        for (const l of this.liens) if (zone.has(l.de) && (l.vers === J || this.noeuds.get(l.vers).type === 'fin')) l.vers = but;
        for (const id of zone) for (const s of this.sorties(this.noeuds.get(id))) if (!this.de(id, s).length) this.lier(id, s, but);
      });
      const premier = regions[0]?.[0] || J; this.liens = this.liens.filter((l) => !(l.de === f[0] && l.sortie === f[1] && l.vers !== premier));
      this.nettoyer(); this.couperRetours(); this.nettoyer();
    }
  }

  // Rend le processus, ses champs, ses profils et ce que la personne doit préciser.
  finir(max) {
    for (const l of [...this.liens]) { const n = this.noeuds.get(l.de), s = n && this.sorties(n); if (s?.length === 2 && l.sortie === 'suite') this.liens.splice(this.liens.indexOf(l), 1, ...s.map((x) => ({ ...l, sortie: x }))); }
    for (const n of [...this.noeuds.values()]) if (n.type === 'passage') this.contourner(n.id);
    this.nettoyer(); this.couperRetours(); this.nettoyer(); this.plierReponses(); this.nettoyer(); this.aligner();
    for (const n of [...this.noeuds.values()]) if (n.type === 'fin' || n.type === 'stop') this.contourner(n.id);
    this.nettoyer(); this.alleger();
    for (const n of this.noeuds.values()) if (n.type === 'manuel') {
      const nom = court(this.clair(n.texte), 60), k = cleDe(`choix ${nom}`);
      this.champ(k, { nom, type: 'ouinon', saisie: true, manuel: true }); Object.assign(n, { type: 'condition', champ: k, operateur: 'egal', valeur: 'oui' });
      this.dire('complete', T`Condition « ${nom} »`, T`Sa formule ne se traduit pas. Un champ Oui ou Non la remplace dans le formulaire : gardez-le, ou refaites la condition.`);
    }
    if (this.noeuds.size > max) {
      const garde = new Set([...this.ordre().keys()].slice(0, max)), ote = this.noeuds.size - garde.size; for (const id of [...this.noeuds.keys()]) if (!garde.has(id)) this.noeuds.delete(id);
      this.nettoyer(); this.dire('complete', T`Fin du processus`, T`Le processus est trop long pour un seul dessin : ${ote} étapes n’ont pas été reprises. Importez-le en plusieurs parties, ou créez un second processus.`);
    }
    this.alleger(); this.compte = {};
    for (const n of this.noeuds.values()) if (n.type !== 'depart') { const k = n.vide ? 'vide' : n.type; this.compte[k] = (this.compte[k] || 0) + 1; }
    return this.lus();
  }
  lus() {
    const textes = (n) => [n.valeur, n.message, n.objet, n.url, n.titre, ...(n.qui || []).map((p) => p.champ && marque(p.champ))];
    return new Set([...this.noeuds.values()].flatMap((n) => [...(n.type === 'condition' ? [n.champ] : []), ...textes(n).flatMap(marques).map(cleDe)]));
  }
  // Ôte ce qui ne sert plus : une valeur que personne ne relit, une condition dont les deux réponses mènent au même endroit.
  alleger() {
    const otes = new Set();
    for (let bouge = true; bouge;) {
      bouge = false; const l = this.lus();
      for (const n of [...this.noeuds.values()]) {
        const inutile = n.type === 'modifier' ? !l.has(n.champ) && !this.champs.get(n.champ)?.saisie : ['condition', 'manuel'].includes(n.type) && new Set(['oui', 'non'].map((s) => this.de(n.id, s).map((x) => x.vers).sort().join())).size === 1;
        if (!inutile) continue; if (n.type === 'modifier') otes.add(this.libelle(n.champ)); else this.sansEffet = true;
        this.contourner(n.id); bouge = true;
      }
      this.nettoyer();
    }
    if (otes.size) this.dire('repris', T`Variables de travail`, T`Aucune étape reprise ne les lit, elles ne sont donc pas gardées : ${[...otes].join(', ')}.`);
    if (this.sansEffet) this.dire('repris', T`Conditions sans effet`, T`Certaines conditions menaient à la même suite dans les deux cas, une fois les calculs ôtés. Elles ne sont pas gardées.`);
  }
}

// Une même remarque sur plusieurs étapes ne se lit qu'une fois.
const grouper = (l) => [...l.reduce((m, { etat, quoi, detail }) => { const k = `${etat}|${detail}`, p = m.get(k); if (p) p.quoi.push(quoi); else m.set(k, { etat, quoi: [quoi], detail }); return m; }, new Map()).values()];

// Assemble un ou plusieurs processus en une application : une table et un formulaire par processus, un suivi et une page de décisions.
const RESERVES = ['id', 'createdat', 'updatedat', 'statut', 'auteur', 'champ'];
function assembler(flux, { nom, langue, max = 150 }) {
  const tables = new Map(), ecrans = [], processus = [], roles = new Set([T`Demandeur`]), questions = [], suivis = [], bilans = [];
  for (const f of flux) {
    const lus = f.finir(max), tNom = f.table || f.nom;
    let t = tables.get(plat(tNom)); if (!t) tables.set(plat(tNom), t = { id: '', nom: tNom, champs: [], ids: new Map() });
    if (!t.id) { let id = ident(tNom, 'demandes'), i = 2; while ([...tables.values()].some((x) => x !== t && x.id === id)) id = `${ident(tNom, 'demandes').slice(0, 26)}_${i++}`; t.id = id; }
    const ecrits = new Set([...f.noeuds.values()].filter((n) => n.type === 'modifier').map((n) => n.champ)), saisis = [];
    // Champs : ceux que le processus utilise d'abord, puis ceux du formulaire ou de la liste d'origine.
    const voulus = [...f.champs.values()].filter((c) => !c.cle.startsWith('@') && !STATUT.test(c.cle) && (lus.has(c.cle) || c.saisie || ecrits.has(c.cle)));
    voulus.sort((a, b) => (lus.has(b.cle) || ecrits.has(b.cle)) - (lus.has(a.cle) || ecrits.has(a.cle)));
    const gardes = new Set(voulus.slice(0, Math.max(0, 39 - t.champs.length)).map((c) => c.cle)); if (voulus.length > gardes.size) f.dire('complete', T`Champs`, T`Une table du studio a 40 champs au plus : ${voulus.length - gardes.size} champs n’ont pas été repris.`);
    const ajouter = (c) => {
      let e = t.ids.get(c.cle);
      if (!e) {
        let id = ident(c.nom, 'champ'), i = 2; if (RESERVES.includes(id)) id = `${id}_saisi`.slice(0, 30); const base = id; while (t.champs.some((x) => x.id === id)) id = `${base.slice(0, 26)}_${i++}`;
        const options = [...new Map([...c.options, ...(c.type === 'choix' ? c.valeurs : [])].filter(Boolean).map((x) => [plat(x), x])).values()].slice(0, 40);
        const ouiNon = !c.type && c.valeurs.length && c.valeurs.every((v) => /^(true|false|oui|non|yes|no)$/i.test(v)), type = ouiNon ? 'ouinon' : c.type === 'choix' && !options.length ? 'texte' : c.compare && !['nombre', 'date'].includes(c.type) ? 'nombre' : c.type || 'texte';
        if (c.type === 'choix' && !c.options.length) f.dire('complete', T`Champ « ${c.nom} »`, options.length ? T`Le fichier ne donne pas la liste des choix. Seuls ceux que le processus utilise sont repris : ${options.join(', ')}.` : T`Le fichier ne donne pas la liste des choix : c’est un champ de texte pour l’instant.`);
        e = { id, nom: c.nom, type, requis: c.requis, ...(type === 'choix' ? { options } : {}) }; t.champs.push(e); t.ids.set(c.cle, e);
      }
      return e;
    };
    for (const c of f.champs.values()) if (gardes.has(c.cle)) {
      const e = ajouter(c); if (c.interne || (ecrits.has(c.cle) && !c.requis)) continue;
      saisis.push(e.id); if (!c.saisie) f.dire('approche', T`Champ « ${c.nom} »`, T`Le processus lit cette valeur sans que le fichier dise d’où elle vient. Elle est demandée dans le formulaire.`);
    }
    const adresse = () => { const e = ajouter({ cle: 'email_du_demandeur', nom: T`Votre adresse e-mail`, type: 'texte', requis: true, options: [], valeurs: [] }); if (!saisis.includes(e.id)) saisis.push(e.id); return e.id; };
    const ecrire = (s) => String(s ?? '').replace(MARQUE, (_, c) => (c === AUTEUR ? '{{auteur}}' : c === NUMERO ? '{{id}}' : STATUT.test(cleDe(c)) ? '{{statut}}' : t.ids.has(cleDe(c)) ? `{{${t.ids.get(cleDe(c)).id}}}` : '')).trim();
    const idChamp = (c) => (STATUT.test(c) ? 'statut' : t.ids.get(c)?.id || '');
    const noeuds = [...f.noeuds.values()].map((n) => {
      const x = { id: n.id, type: n.type };
      if (n.type === 'tache') { roles.add(n.role); return { ...x, titre: ecrire(n.titre) || T`Valider la demande`, role: n.role }; }
      const ouiNon = (v) => (t.ids.get(n.champ)?.type !== 'ouinon' ? v : /^(true|1|yes|vrai|oui)$/i.test(v) ? 'oui' : /^(false|0|no|faux|non)$/i.test(v) ? 'non' : v);
      if (n.type === 'condition') return { ...x, champ: idChamp(n.champ), operateur: n.operateur, valeur: ouiNon(ecrire(n.valeur)) };
      if (n.type === 'modifier') return { ...x, champ: idChamp(n.champ), valeur: ouiNon(ecrire(n.valeur)) };
      if (n.type === 'statut') return { ...x, valeur: ecrire(n.valeur) || T`Traité` };
      if (n.type === 'journal') return { ...x, message: ecrire(n.message) };
      if (n.type === 'http') return { ...x, methode: n.methode, url: ecrire(n.url), champ: idChamp(n.champ) };
      if (n.type === 'email') {
        const a = [], sans = [];
        for (const p of n.qui) { const v = p.mail || (p.auteur ? `{{${adresse()}}}` : p.champ && t.ids.has(cleDe(p.champ)) ? `{{${idChamp(cleDe(p.champ))}}}` : ''); if (v) a.push(v); else sans.push(f.role(p)); if (p.champ && v) f.dire('approche', T`E-mail « ${n.objet} »`, T`Il part vers le champ « ${f.libelle(p.champ)} », qui doit contenir une adresse e-mail.`); }
        if (!n.expediteur) questions.push({ genre: 'expediteur', cle: 'expediteur', processus: processus.length, noeud: n.id });
        for (const s of sans.length ? sans : a.length ? [] : ['']) questions.push({ genre: 'destinataire', cle: `a:${s || n.id}`, nom: s, objet: f.clair(n.objet), processus: processus.length, noeud: n.id });
        return { ...x, expediteur: n.expediteur, a: [...new Set(a)].join(', '), objet: ecrire(n.objet), message: ecrire(n.message) };
      }
      return { ...x, ...(n.type === 'attente' ? { duree: n.duree, unite: n.unite } : {}) };
    });
    if (!t.champs.length) { const e = ajouter({ cle: 'objet', nom: T`Objet`, type: 'texte', requis: true, options: [], valeurs: [] }); saisis.push(e.id); f.dire('complete', T`Formulaire`, T`Le fichier ne décrit aucun champ. Le formulaire demande seulement un objet : ajoutez les vôtres dans « Données ».`); }
    else if (!saisis.length) { const e = ajouter({ cle: 'objet', nom: T`Objet`, type: 'texte', requis: true, options: [], valeurs: [] }); saisis.push(e.id); }
    const seulForm = f.formulaire;
    processus.push(seulForm ? null : { id: ident(f.nom, 'processus'), nom: f.nom, table: t.id, noeuds, liens: f.liens });
    ecrans.push({ nom: court(f.nom, 40), blocs: [{ type: 'titre', texte: f.nom }, ...(f.description ? [{ type: 'texte', texte: f.description }] : []), { type: 'formulaire', table: t.id, processus: '', lie: processus.length - 1, champs: saisis, action: T`Envoyer` }] });
    if (!suivis.some((s) => s.id === t.id)) suivis.push(t);
    bilans.push({ nom: f.nom, systeme: f.systeme, compte: f.compte, champs: saisis.length, points: grouper(f.bilan) });
  }
  // Identifiants définitifs des processus, pour les relier à leur formulaire.
  const pris = new Set(), places = processus.map((p) => { if (!p) return -1; let id = p.id, i = 2; while (pris.has(id)) id = `${p.id.slice(0, 26)}_${i++}`; pris.add(id); p.id = id; return id; });
  for (const e of ecrans) for (const b of e.blocs) if ('lie' in b) { if (places[b.lie] !== -1) b.processus = places[b.lie]; delete b.lie; }
  const metiers = new Set(processus.filter(Boolean).flatMap((p) => p.noeuds.filter((n) => n.type === 'tache').map((n) => n.role))), profils = [...roles];
  if (profils.length > 12) {
    const garde = profils.slice(0, 11), autre = T`Responsable`; if (!garde.includes(autre)) garde.push(autre);
    for (const p of processus.filter(Boolean)) for (const n of p.noeuds) if (n.type === 'tache' && !garde.includes(n.role)) n.role = autre;
    bilans[0].points.push({ etat: 'approche', quoi: [T`Profils`], detail: T`Une application a 12 profils au plus. Les tâches des autres sont confiées au profil « ${autre} ».` }); profils.splice(0, profils.length, ...garde);
  }
  if (metiers.size) ecrans.push({ nom: T`À traiter`, roles: profils.filter((r) => processus.some((p) => p?.noeuds.some((n) => n.role === r))), blocs: [{ type: 'titre', texte: T`Décisions à prendre` }, { type: 'taches', texte: T`Vos tâches` }] });
  ecrans.push({ nom: T`Suivi`, blocs: suivis.flatMap((t) => [{ type: 'titre', texte: suivis.length > 1 ? t.nom : T`Suivi des demandes` }, { type: 'liste', table: t.id, vue: 'tableau', champs: t.champs.slice(0, 5).map((c) => c.id) }]).slice(0, 30) });
  const app = { nom: nom || flux[0].nom, description: flux[0].description, langue, format: 'web', modele: 'cockpit', roles: profils, tables: [...tables.values()].map(({ ids, ...t }) => t), ecrans, processus: processus.filter(Boolean) };
  return { app, bilans, questions: questions.filter((q) => processus[q.processus]).map((q) => ({ ...q, processus: places[q.processus] })) };
}

module.exports = { Flux, assembler, marque, marques, seule, cleDe, plat, court, avis, AUTEUR, NUMERO, STATUT };
