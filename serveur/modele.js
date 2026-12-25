// Model of an application: tables, screens, processes. Everything coming in (editor or AI) goes through normaliser().
const { disposer } = require('../public/disposition.js');
const { ETATS, COMPARAISONS, PERMIS, saisiesDe, nombre } = require('../public/regles.js');
const { lireFormule, champsFormule, dependants } = require('../public/calculs.js');
const { arrondir, ranger } = require('../public/rangees.js');
const { MODELES } = require('../public/rendu.js'), { T, langue } = require('./langue'), { traduire } = require('../public/langue.js');
const TYPES_CHAMP = ['texte', 'long', 'nombre', 'date', 'choix', 'fiche', 'ouinon', 'fichier', 'lignes'];
const REMPLIS_PAR_IA = ['texte', 'long', 'nombre', 'date', 'choix', 'ouinon'];
const TYPES_BLOC = ['titre', 'texte', 'formulaire', 'liste', 'chiffre', 'graphique', 'taches', 'bouton', 'vide'];
const OPERATEURS = ['egal', 'different', 'superieur', 'inferieur', 'contient', 'vide', 'rempli'];
const SORTIES = { tache: ['approuvee', 'refusee'], condition: ['oui', 'non'], ia: ['suite', 'echec'] };
const TYPES_NOEUD = ['depart', 'tache', 'condition', 'statut', 'modifier', 'journal', 'email', 'http', 'attente', 'ia'];
const RESERVES = ['id', 'createdat', 'updatedat', 'statut', 'auteur'];
const sortiesDe = (type) => SORTIES[type] || ['suite'];

const texte = (v, max = 200) => (v === undefined || v === null ? '' : String(v)).slice(0, max);
const borne = (v, max) => Math.min(Math.max(Number(v) || 0, 0), max);
const ident = (v, defaut) => {
  const s = texte(v, 80).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+/, '').slice(0, 30).replace(/_+$/, '') || defaut;
  return !s || /^[a-z]/.test(s) ? s : `x_${s}`.slice(0, 30);
};
function uniques() {
  const vus = new Set();
  return (id) => { let s = id, n = 2; while (vus.has(s)) s = `${id.slice(0, 26)}_${n++}`; vus.add(s); return s; };
}
const liste = (v, max) => (Array.isArray(v) ? v.slice(0, max).filter((x) => x && typeof x === 'object') : []);
const mots = (v, max, long) => [...new Set((Array.isArray(v) ? v : []).map((r) => texte(r, long).trim()).filter(Boolean))].slice(0, max);

function normaliser(brut, id) {
  const a = brut && typeof brut === 'object' ? brut : {};
  const app = {
    id: id || ident(a.id || a.nom, 'application'), nom: texte(a.nom, 60).trim() || T`Application sans nom`, description: texte(a.description, 300),
    ia: { fournisseur: ['anthropic', 'openai', 'local'].includes(a.ia?.fournisseur) ? a.ia.fournisseur : '', modele: texte(a.ia?.modele, 120), comportement: texte(a.ia?.comportement, 2000), budget: borne(a.ia?.budget, 1e6) },
    gain: { avant: borne(a.gain?.avant, 1e5), apres: borne(a.gain?.apres, 1e5), cout: borne(a.gain?.cout, 1e4), volume: Math.round(borne(a.gain?.volume, 1e6)) }, voix: a.voix === true, langue: ['fr', 'en'].includes(a.langue) ? a.langue : a.id ? 'fr' : langue(),
    couleur: /^#[0-9a-f]{6}$/i.test(a.couleur) ? a.couleur.toLowerCase() : '#2f6f5e', format: a.format === 'web' ? 'web' : 'mobile', modele: Object.hasOwn(MODELES, a.modele) ? a.modele : 'classique', roles: mots(a.roles, 12, 40), ...images(a.images),
  };
  if (!app.roles.length) app.roles = [T`Utilisateur`, T`Responsable`];

  const uTable = uniques();
  app.tables = liste(a.tables, 12).map((t) => {
    const uChamp = uniques();
    return {
      id: uTable(ident(t.id || t.nom, 'table')), nom: texte(t.nom, 60).trim() || T`Table`, ...(/^src_[0-9a-f]{10}$/.test(t.partage) && { partage: t.partage }),
      champs: liste(t.champs, 40).map((c) => {
        let cid = ident(c.id || c.nom, 'champ'); if (RESERVES.includes(cid)) cid += '_saisi';
        const { type, plus } = genre(c), champ = { id: uChamp(cid), nom: texte(c.nom, 60).trim() || T`Champ`, type, requis: !!c.requis && !plus.formule, ...plus };
        if (champ.type === 'choix') champ.options = mots(c.options, 40, 80);
        if (champ.type === 'fiche') champ.source = ident(c.source, '');
        return champ;
      }),
    };
  });

  const uEcran = uniques(), uBloc = uniques();
  app.ecrans = liste(a.ecrans, 20).map((e) => {
    const noms = {}, uRegle = uniques();
    return {
      id: uEcran(ident(e.id || e.nom, 'ecran')), nom: texte(e.nom, 40).trim() || T`Écran`, roles: (Array.isArray(e.roles) ? e.roles : []).filter((r) => app.roles.includes(r)),
      blocs: ranger(liste(e.blocs, 30).filter((b) => TYPES_BLOC.includes(b.type)).map((b) => { const x = bloc(b, uBloc); noms[ident(b.id, b.type)] = x.id; return x; })),
      regles: liste(e.regles, 40).map((r) => regle(r, uRegle, noms)),
    };
  });
  if (!app.ecrans.length) app.ecrans.push({ id: 'accueil', nom: T`Accueil`, roles: [], blocs: [], regles: [] });

  const uProc = uniques();
  app.processus = liste(a.processus, 20).map((p) => processus(p, uProc));
  return app;
}

// A calculation is a number with a formula, a signature is a drawn document: the rest of the studio does not need to tell them apart.
function genre(c) {
  const formule = texte(c.formule, 300).trim();
  if ((c.type === 'nombre' || c.type === 'calcul') && formule) return { type: 'nombre', plus: { formule } }; if (c.type === 'calcul') return { type: 'nombre', plus: {} };
  if (c.type === 'signature' || (c.type === 'fichier' && c.signature === true)) return { type: 'fichier', plus: { signature: true } };
  if (c.type !== 'lignes') return { type: TYPES_CHAMP.includes(c.type) ? c.type : 'texte', plus: {} };
  const u = uniques(), colonnes = liste(c.colonnes, 10).map((k) => { const g = genre({ type: ['nombre', 'calcul', 'date'].includes(k.type) ? k.type : 'texte', formule: k.formule }); return { id: u(ident(k.id || k.nom, 'colonne')), nom: texte(k.nom, 40).trim() || T`Colonne`, type: g.type, ...g.plus }; });
  const total = ident(c.total, ''); return { type: 'lignes', plus: { colonnes, total: colonnes.some((k) => k.id === total && k.type === 'nombre') ? total : '' } };
}

function processus(p, uProc) {
  const uN = uniques();
  let noeuds = liste(p.noeuds, 150).filter((n) => TYPES_NOEUD.includes(n.type)).map((n) => ({
    id: uN(ident(n.id, n.type)), type: n.type, x: Number.isFinite(n.x) ? Math.round(n.x) : null, y: Number.isFinite(n.y) ? Math.round(n.y) : null, ...parametres(n),
  }));
  let depart = noeuds.find((n) => n.type === 'depart');
  if (!depart) { depart = { id: uN('depart'), type: 'depart', x: null, y: null }; noeuds.unshift(depart); }
  noeuds = noeuds.filter((n) => n.type !== 'depart' || n === depart);
  const parId = Object.fromEntries(noeuds.map((n) => [n.id, n]));
  const vus = new Set();
  const liens = liste(p.liens, 450).map((l) => {
    const de = ident(l.de, ''), possibles = parId[de] ? sortiesDe(parId[de].type) : [];
    return { de, sortie: possibles.includes(l.sortie) ? l.sortie : possibles.length === 1 ? 'suite' : null, vers: ident(l.vers, '') };
  }).filter((l) => {
    const cle = `${l.de}|${l.sortie}|${l.vers}`;
    if (!parId[l.de] || !parId[l.vers] || !l.sortie || l.de === l.vers || parId[l.vers].type === 'depart' || vus.has(cle)) return false;
    vus.add(cle); return true;
  });
  const proc = { id: uProc(ident(p.id || p.nom, 'processus')), nom: texte(p.nom, 60).trim() || T`Processus`, table: ident(p.table, ''), noeuds, liens };
  if (noeuds.some((n) => n.x === null || n.y === null)) disposer(proc);
  return proc;
}

// Position in a row. Nothing is written when nothing is chosen: an existing application keeps exactly the same design.
const PLACES_IMAGE = ['accueil', 'connexion', 'cartes'];
const images = (x) => { const r = {}; for (const k of PLACES_IMAGE) { const v = x?.[k]; if (v && /^[0-9a-f]{36}\.(png|jpg|webp)$/.test(v.fichier)) r[k] = { fichier: v.fichier, ...(['haut', 'bas'].includes(v.cadrage) && { cadrage: v.cadrage }) }; } return Object.keys(r).length ? { images: r } : {}; };
const place = (x) => { const rang = ident(x.rang, ''), largeur = arrondir(x.largeur); return { ...(rang && { rang }), ...(rang && largeur && { largeur }) }; };
function bloc(b, u) {
  const r = { id: u(ident(b.id, b.type)), type: b.type, texte: texte(b.texte, b.type === 'texte' ? 1000 : 120) };
  if (['formulaire', 'liste', 'chiffre', 'graphique'].includes(b.type)) r.table = ident(b.table, '');
  if (b.type === 'formulaire') { r.processus = ident(b.processus, ''); r.action = texte(b.action, 40) || T`Envoyer`; }
  if (['formulaire', 'liste'].includes(b.type)) r.champs = mots(b.champs, 40, 40).map((c) => ident(c, '')).filter((c) => c && !RESERVES.includes(c));
  if (b.type === 'liste') { r.vue = ['tableau', 'colonnes', 'calendrier'].includes(b.vue) ? b.vue : 'cartes'; r.miens = !!b.miens; if (r.vue === 'calendrier') r.date = ident(b.date, ''); if (ident(b.photo, '')) r.photo = ident(b.photo, ''); }
  if (['liste', 'chiffre', 'graphique'].includes(b.type)) r.filtre = texte(b.filtre, 60);
  if (b.type === 'graphique') { r.vue = ['barres', 'parts', 'courbe'].includes(b.vue) ? b.vue : 'barres'; r.groupe = ident(b.groupe, '') || 'statut'; }
  if (['chiffre', 'graphique'].includes(b.type)) { r.calcul = ['nombre', 'somme', 'moyenne'].includes(b.calcul) ? b.calcul : 'nombre'; r.champ = ident(b.champ, ''); r.unite = texte(b.unite, 10); }
  if (b.type === 'bouton') r.vers = ident(b.vers, '');
  if (b.type === 'formulaire') { const vus = new Set(), d = ranger(liste(b.dispo, 40).map((x) => ({ id: ident(x.id, ''), ...place(x) })).filter((x) => x.id && !vus.has(x.id) && vus.add(x.id))); if (d.length) r.dispo = d; }
  return Object.assign(r, place(b));
}

// Rule of a screen: when, if, then, else. "noms" follows blocks renamed because their identifier was already taken.
function regle(r, u, noms) {
  const ref = (v) => { const [b, c] = texte(v, 70).split('.'), i = ident(b, ''); return i ? [noms[i] || i, ...(c ? [ident(c, '')] : [])].join('.') : ''; };
  const action = (a) => {
    const type = [...ETATS, 'remplir', 'message', 'confirmer', 'arreter', 'naviguer'].includes(a.type) ? a.type : 'afficher';
    if (type === 'naviguer') return { type, ecran: ident(a.ecran, '') };
    if (['message', 'confirmer', 'arreter'].includes(type)) return { type, texte: texte(a.texte, 600) };
    return type === 'remplir' ? { type, cible: ref(a.cible), valeur: texte(a.valeur, 500), depuis: ref(a.depuis) } : { type, cible: ref(a.cible) };
  };
  return {
    id: u(ident(r.id, 'regle')), nom: texte(r.nom, 80).trim(), active: r.active !== false,
    quand: { type: Object.hasOwn(PERMIS, r.quand?.type) ? r.quand.type : 'change', element: r.quand?.type === 'ouverture' ? '' : ref(r.quand?.element) }, logique: r.logique === 'une' ? 'une' : 'toutes',
    si: liste(r.si, 12).map((c) => ({ sujet: c.sujet === 'profil' ? 'profil' : ref(c.sujet), operateur: COMPARAISONS.includes(c.operateur) ? c.operateur : 'egal', valeur: texte(c.valeur, 200), autre: ref(c.autre) })),
    alors: liste(r.alors, 12).map(action), sinon: liste(r.sinon, 12).map(action),
  };
}

function parametres(n) {
  switch (n.type) {
    case 'depart': return horaire(n);
    case 'tache': return { titre: texte(n.titre, 120) || T`Valider la demande`, role: texte(n.role, 40), ...suiviDe(n) };
    case 'condition': return { champ: ident(n.champ, ''), operateur: OPERATEURS.includes(n.operateur) ? n.operateur : 'egal', valeur: texte(n.valeur, 200) };
    case 'statut': return { valeur: texte(n.valeur, 60) || T`Traité` };
    case 'modifier': return { champ: ident(n.champ, ''), valeur: texte(n.valeur, 1000) };
    case 'journal': return { message: texte(n.message, 500) };
    case 'email': return { expediteur: texte(n.expediteur, 200).trim(), a: texte(n.a, 200).trim(), objet: texte(n.objet, 200), message: texte(n.message, 5000) };
    case 'http': return { methode: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(n.methode) ? n.methode : 'POST', url: texte(n.url, 500).trim(), champ: ident(n.champ, '') };
    case 'attente': return { duree: Math.min(Math.max(Number(n.duree) || 1, 1), 365), unite: ['minutes', 'hours', 'days'].includes(n.unite) ? n.unite : 'days' };
    case 'ia': return { consigne: texte(n.consigne, 4000), champs: mots(Array.isArray(n.champs) ? n.champs : [n.champ], 12, 40).map((c) => ident(c, '')).filter(Boolean), documents: n.documents === true, tables: mots(n.tables, 4, 40).map((c) => ident(c, '')).filter(Boolean) };
    default: return {};
  }
}

// A scheduled start: when, and on what. Without "chaque", the process starts when a form is submitted.
function horaire(n) {
  if (!['jour', 'semaine', 'mois'].includes(n.chaque)) return {}; const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(n.heure || '');
  const r = { chaque: n.chaque, heure: m ? `${m[1].padStart(2, '0')}:${m[2]}` : '08:00' };
  if (n.chaque === 'semaine') { r.jours = [...new Set((Array.isArray(n.jours) ? n.jours : []).map(Number))].filter((x) => x >= 1 && x <= 7 && Number.isInteger(x)).sort(); if (!r.jours.length) r.jours = [1]; }
  if (n.chaque === 'mois') r.jour = Math.min(Math.max(Math.round(Number(n.jour)) || 1, 1), 28);
  r.sur = n.sur === 'nouveau' ? 'nouveau' : 'dossiers'; if (r.sur === 'dossiers') r.filtre = texte(n.filtre, 60).trim();
  if (n.fuseau) try { r.fuseau = new Intl.DateTimeFormat('fr', { timeZone: texte(n.fuseau, 60) }).resolvedOptions().timeZone; } catch { /* unknown time zone: use the studio's */ }
  return r;
}

// Optional settings of a task. Unused ones are not written: an existing application keeps exactly the same design.
function suiviDe(n) {
  const r = {}, delai = Math.round(borne(n.delai, 365)), autres = mots(n.autres, 8, 40).filter((x) => x !== n.role), remplacant = texte(n.remplacant, 40);
  if (autres.length) { r.autres = autres; if (n.accord === 'un') r.accord = 'un'; }
  if (delai) { r.delai = delai; r.unite = ['minutes', 'hours', 'days'].includes(n.unite) ? n.unite : 'days'; const f = Math.round(borne(n.relances, 10)); if (f) r.relances = f; if (remplacant) r.remplacant = remplacant; }
  if (n.prevenir === true) { r.prevenir = true; r.expediteur = texte(n.expediteur, 200).trim(); }
  return r;
}

const reperes = (s) => [...String(s || '').matchAll(/\{\{\s*([^{}]*?)\s*\}\}/g)].map((m) => m[1]);

// List of what prevents publication. Empty = publishable.
function verifier(app) {
  const pb = []; const dire = (ou, quoi, cible) => pb.push({ ou, quoi, ...cible });
  const table = (id) => app.tables.find((t) => t.id === id);
  if (!app.tables.length) dire(T`Données`, T`Ajoutez au moins une table.`, { onglet: 'donnees' });
  for (const t of app.tables) {
    if (!t.champs.length) dire(t.nom, T`Cette table n’a aucun champ.`, { table: t.id });
    for (const c of t.champs) if (c.type === 'choix' && !c.options.length) dire(t.nom, T`Le champ « ${c.nom} » n’a aucun choix.`, { table: t.id });
    for (const c of t.champs) {
      if (c.formule) verifierFormule(t.champs, c, (quoi) => dire(t.nom, quoi, { table: t.id })); if (c.type !== 'lignes') continue;
      if (!c.colonnes.length) dire(t.nom, T`Le champ « ${c.nom} » n’a aucune colonne.`, { table: t.id }); for (const k of c.colonnes) if (k.formule) verifierFormule(c.colonnes, k, (quoi) => dire(t.nom, quoi, { table: t.id }));
    }
    for (const c of t.champs) if (c.type === 'fiche' && !table(c.source)?.champs.length) dire(t.nom, T`Le champ « ${c.nom} » doit indiquer la table où prendre ses choix.`, { table: t.id });
  }
  for (const e of app.ecrans) for (const b of e.blocs) {
    const cible = { ecran: e.id, bloc: b.id }, nom = b.texte || b.type;
    if ('table' in b && !table(b.table)) { dire(e.nom, T`Le bloc « ${nom} » n’est relié à aucune table.`, cible); continue; }
    if (b.champs?.some((c) => !table(b.table).champs.some((x) => x.id === c))) dire(e.nom, T`Le bloc « ${nom} » utilise un champ supprimé.`, cible);
    if (b.type === 'formulaire') {
      const p = app.processus.find((x) => x.id === b.processus);
      // Without a process, a form simply saves its answer: see processusDirects.
      if (!p) { if (b.processus) dire(e.nom, T`Le formulaire « ${nom} » lance un processus supprimé. Choisissez-en un autre, ou « Enregistrer seulement ».`, cible); }
      else if (p.noeuds.some((n) => n.chaque)) dire(e.nom, T`Le formulaire « ${nom} » est relié à un processus qui part à heure fixe. Choisissez-en un autre, ou « Enregistrer seulement ».`, cible);
      else if (p.table !== b.table) dire(e.nom, T`Le formulaire « ${nom} » et son processus n’utilisent pas la même table.`, cible);
    }
    if (b.type === 'bouton' && !app.ecrans.some((x) => x.id === b.vers) && (b.vers || !e.regles.some((r) => r.active && r.quand.type === 'clic' && r.quand.element === b.id))) dire(e.nom, T`Le bouton « ${nom} » ne mène à aucun écran.`, cible);
    if (b.vue === 'calendrier' && table(b.table).champs.find((c) => c.id === b.date)?.type !== 'date') dire(e.nom, T`Le calendrier « ${nom} » doit indiquer le champ qui donne la date.`, cible);
    if (b.type === 'graphique' && b.vue !== 'courbe' && b.groupe !== 'statut' && !table(b.table).champs.some((c) => c.id === b.groupe)) dire(e.nom, T`Le graphique « ${nom} » doit indiquer comment regrouper les dossiers.`, cible);
    if (b.type === 'graphique' && b.calcul !== 'nombre' && table(b.table).champs.find((c) => c.id === b.champ)?.type !== 'nombre') dire(e.nom, T`Le graphique « ${nom} » doit porter sur un champ de type nombre.`, cible);
    if (b.type === 'chiffre' && b.calcul !== 'nombre' && table(b.table).champs.find((c) => c.id === b.champ)?.type !== 'nombre') dire(e.nom, T`Le chiffre « ${nom} » doit porter sur un champ de type nombre.`, cible);
  }
  for (const e of app.ecrans) for (const r of e.regles) if (r.active) verifierRegle(app, e, r, (quoi) => dire(T`${e.nom}, règles`, quoi, { ecran: e.id, regle: r.id }));
  for (const p of app.processus) {
    const t = table(p.table);
    if (!t) { dire(p.nom, T`Ce processus n’est relié à aucune table.`, { processus: p.id }); continue; }
    const champ = (id) => t.champs.find((c) => c.id === id), connus = [...t.champs.map((c) => c.id), 'statut', 'auteur', 'id'];
    if (boucle(p)) dire(p.nom, T`Le processus tourne en boucle. Retirez un lien.`, { processus: p.id });
    for (const n of p.noeuds) {
      const cible = { processus: p.id, noeud: n.id };
      if (n.type !== 'depart' && !p.liens.some((l) => l.vers === n.id)) dire(p.nom, T`Une étape n’est reliée à rien.`, cible);
      for (const s of [n.titre, n.valeur, n.message, n.a, n.objet, n.url, n.consigne]) for (const r of reperes(s)) if (!connus.includes(r)) dire(p.nom, T`« {{${r}}} » ne correspond à aucun champ.`, cible);
      if (n.type === 'tache' && !app.roles.includes(n.role)) dire(p.nom, T`La tâche « ${n.titre} » n’est attribuée à aucun profil.`, cible);
      if (n.type === 'tache' && [...(n.autres || []), ...(n.remplacant ? [n.remplacant] : [])].some((r) => !app.roles.includes(r))) dire(p.nom, T`La tâche « ${n.titre} » cite un profil supprimé.`, cible);
      if (n.type === 'tache' && n.prevenir && !/^[^\s@]+@[^\s@]+$/.test(n.expediteur)) dire(p.nom, T`Indiquez l’adresse qui envoie l’e-mail de la tâche « ${n.titre} ».`, cible);
      if (n.type === 'condition' && !champ(n.champ) && n.champ !== 'statut') dire(p.nom, T`Une condition ne porte sur aucun champ.`, cible);
      if (n.type === 'modifier' && !champ(n.champ)) dire(p.nom, T`Une modification ne vise aucun champ.`, cible);
      if (n.type === 'modifier' && (champ(n.champ)?.formule || champ(n.champ)?.type === 'lignes')) dire(p.nom, T`« ${champ(n.champ).nom} » ne peut pas être modifié par une étape.`, cible);
      if (n.type === 'email' && (!n.a || !/@/.test(n.expediteur))) dire(p.nom, T`Un e-mail n’a pas d’expéditeur ou de destinataire.`, cible);
      if (n.type === 'http' && !/^https?:\/\/[^\s{}/]+/.test(n.url)) dire(p.nom, T`Un appel web n’a pas d’adresse valable (http ou https).`, cible);
      if (n.type === 'ia' && !n.consigne) dire(p.nom, T`Un agent IA n’a pas de consigne.`, cible);
      if (n.type === 'ia') {
        if (n.champs.some((c) => !REMPLIS_PAR_IA.includes(champ(c)?.type) || champ(c).formule)) dire(p.nom, T`L’agent IA doit remplir un champ qui n’existe plus ou qu’il ne sait pas remplir.`, cible);
        if (n.tables.some((x) => !table(x))) dire(p.nom, T`L’agent IA consulte une table supprimée.`, cible);
        if (n.documents && !t.champs.some((c) => c.type === 'fichier')) dire(p.nom, T`L’agent IA doit lire des documents, mais la table n’a aucun champ « Document ».`, cible);
        if (n.documents && p.noeuds.some((x) => x.chaque)) dire(p.nom, T`Un processus à heure fixe ne peut pas lire les documents joints.`, cible);
        if (!p.liens.some((l) => l.de === n.id && l.sortie === 'echec')) dire(p.nom, T`Choisissez l’étape qui prend le relais si l’agent IA ne répond pas, par exemple une tâche humaine.`, cible);
      }
      if (n.type === 'http' && n.champ && !['texte', 'long', 'choix'].includes(champ(n.champ)?.type)) dire(p.nom, T`La réponse d’une étape doit aller dans un champ de texte.`, cible);
    }
  }
  return pb;
}
function verifierFormule(champs, c, dire) {
  const x = lireFormule(c.formule); if (!x) { dire(T`Le calcul de « ${c.nom} » est mal écrit. Utilisez des nombres, des champs, + - * / et des parenthèses.`); return; }
  for (const id of new Set(champsFormule(x))) {
    const k = champs.find((y) => y.id === id); if (!k) dire(T`Le calcul de « ${c.nom} » utilise un champ qui n’existe pas.`);
    else if (k.type === 'lignes' ? !k.total : k.type !== 'nombre') dire(k.type === 'lignes' ? T`Choisissez la colonne à additionner dans « ${k.nom} » : le calcul de « ${c.nom} » s’en sert.` : T`Le calcul de « ${c.nom} » utilise « ${k.nom} », qui n’est pas un nombre.`);
    else if (k === c || (k.formule && dependants(champs, [c.id]).includes(k))) dire(T`Le calcul de « ${c.nom} » tourne en rond.`);
  }
}
function verifierRegle(app, e, r, dire) {
  const champs = saisiesDe(app, e), bloc = (id) => e.blocs.find((b) => b.id === id), perdu = () => dire(T`Une règle utilise un élément qui n’est pas sur cet écran.`), q = r.quand;
  if (!r.alors.length && !r.sinon.length) { dire(T`Une règle ne fait rien. Ajoutez une action.`); return; }
  if (q.type === 'clic' && bloc(q.element)?.type !== 'bouton') dire(T`Choisissez le bouton qui déclenche la règle.`);
  if (q.type === 'change' && q.element && !champs[q.element]) perdu();
  if (['envoi', 'enregistre'].includes(q.type) && q.element && bloc(q.element)?.type !== 'formulaire') perdu();
  for (const c of r.si) {
    if (!c.sujet) { dire(T`Une condition ne porte sur aucun élément.`); continue; }
    if (c.sujet === 'profil') { if (!app.roles.includes(c.valeur)) dire(T`Choisissez le profil de la condition.`); continue; }
    const s = champs[c.sujet]; if (!s || (c.autre && !champs[c.autre])) { perdu(); continue; }
    if (['vide', 'rempli'].includes(c.operateur) || c.autre) continue;
    if (!c.valeur.trim()) dire(T`Indiquez la valeur à comparer avec « ${s.champ.nom} ».`);
    else if (s.champ.type === 'choix' && c.operateur !== 'contient' && !s.champ.options.some((o) => o.toLowerCase() === c.valeur.trim().toLowerCase())) dire(T`« ${c.valeur} » ne fait pas partie des choix de « ${s.champ.nom} ».`);
    else if (s.champ.type === 'nombre' && Number.isNaN(nombre(c.valeur))) dire(T`« ${s.champ.nom} » se compare à un nombre.`);
  }
  const noms = new Set(Object.values(champs).map((x) => x.champ.id));
  for (const a of [...r.alors, ...r.sinon]) {
    if (!PERMIS[q.type].includes(a.type)) { dire(T`Une action ne convient pas à ce déclencheur.`); continue; }
    if (a.type === 'naviguer') { if (!app.ecrans.some((x) => x.id === a.ecran)) dire(T`Choisissez l’écran à ouvrir.`); continue; }
    if ('texte' in a) { if (!a.texte.trim() && !(a.type === 'arreter' && q.type === 'clic')) dire(T`Écrivez le message à montrer.`); for (const x of reperes(a.texte)) if (!noms.has(x)) dire(T`« {{${x}}} » ne correspond à aucun champ.`); continue; }
    if (!a.cible) { dire(T`Choisissez l’élément sur lequel agit la règle.`); continue; }
    if (!champs[a.cible] && (!bloc(a.cible) || !['afficher', 'masquer'].includes(a.type))) perdu(); else if (a.depuis && !champs[a.depuis]) perdu();
  }
}
function boucle(p) {
  const etat = {};
  const visite = (id) => {
    if (etat[id]) return etat[id] === 1;
    etat[id] = 1; const b = p.liens.filter((l) => l.de === id).some((l) => visite(l.vers)); etat[id] = 2; return b;
  };
  return p.noeuds.some((n) => visite(n.id));
}
// A form without a process still goes through n8n: one workflow per table saves the answer, with no other step.
const cleDirecte = (table) => `enregistrer__${table}`;
function processusDirects(app) {
  const ids = new Set(app.ecrans.flatMap((e) => e.blocs).filter((b) => b.type === 'formulaire' && !b.processus).map((b) => b.table));
  return app.tables.filter((t) => ids.has(t.id)).map((t) => ({ id: cleDirecte(t.id), nom: traduire(app.langue)`Enregistrer (${t.nom})`, table: t.id, direct: true, noeuds: [{ id: 'depart', type: 'depart', x: 40, y: 40 }], liens: [] }));
}
module.exports = { images, cleDirecte, processusDirects, normaliser, verifier, sortiesDe, ident };
