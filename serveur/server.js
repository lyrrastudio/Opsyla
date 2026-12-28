// Opsyla: editor on /, published applications on /app/<id>. Only listens on this computer, except behind an https address.
const { T, langue, avecLangue } = require('./langue');
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { normaliser, verifier, ident, cleDirecte } = require('./modele'), { publier } = require('./publier'), { concevoir, alleger, estimer } = require('./ia'), { avecIA, COMPILATION } = require('./compilateur'), { preparerAgent, conclureAgent, configurer } = require('./agent'), voix = require('./voix'), { NOMS } = require('./fournisseurs'), { traduire } = require('../public/langue.js'), clientN8n = require('./mcp'), { choixFiche } = require('../public/rendu.js');
const { importer, Illisible } = require('./importer');
const { lireClasseur } = require('./classeur');
const { etatRegles, envoiInterdit, remplacer } = require('../public/regles.js');
const { sessions, frein, reconnaitre, compteN8n, situer } = require('./acces'), { modeleVisible, donneesVisibles, contientFichier } = require('./visible');

const zlib = require('zlib'), lectures = require('./lectures')();
const PORT = Number(process.env.PORT || 8090), N8N_PROPOSE = process.env.N8N_URL || 'http://localhost:5678';
const { publique: PUBLIQUE, serveur: SERVEUR, ecoute: ECOUTE } = situer(process.env, PORT);
const DONNEES = process.env.DOSSIER_DONNEES || path.join(__dirname, '..', 'donnees'), APPS = path.join(DONNEES, 'apps'), PUBLIC = path.join(__dirname, '..', 'public');
const FICHIERS = path.join(DONNEES, 'fichiers');
fs.mkdirSync(APPS, { recursive: true });
class Erreur extends Error { constructor(code, m, plus) { super(m); this.code = code; this.plus = plus; } }

/* ---------- linked n8n ---------- */
const FICHE_N8N = path.join(DONNEES, 'studio.json');
let adresse = '';
try { adresse = JSON.parse(fs.readFileSync(FICHE_N8N, 'utf8')).adresse || ''; }
catch { try { if (JSON.parse(fs.readFileSync(path.join(DONNEES, 'n8n.json'), 'utf8')).acces) adresse = N8N_PROPOSE; } catch { /* first use */ } }
const N8N = () => adresse;
const garderAdresse = (a) => { fs.writeFileSync(FICHE_N8N, JSON.stringify({ adresse: a }), { mode: 0o600 }); adresse = a; };
const mcp = clientN8n({ adresse: N8N, retour: `${PUBLIQUE}/n8n/retour`, fichier: path.join(DONNEES, 'n8n.json') });
const ia = require('./ia-reglages')({ fichier: path.join(DONNEES, 'ia.json'), mcp, adresseN8n: N8N });
// The port is in the name: localhost cookies are shared by all ports.
const SESSION = `studio_${PORT}`;
const sess = sessions(path.join(DONNEES, 'sessions.json'), (req) => SERVEUR && req.headers.host === new URL(PUBLIQUE).host), essais = frein(), essaisAdresse = frein(30), comptes = require('./comptes')({ dossier: path.join(DONNEES, 'comptes'), Erreur, groupeDe: (r) => groupes.de(r)?.id });
const courrier = require('./courrier')({ fichier: path.join(DONNEES, 'courrier.json'), Erreur, mcp, adresseN8n: N8N }), dossiers = require('./dossiers')({ fichier: path.join(DONNEES, 'dossiers.json'), Erreur });
const images = require('./images')({ dossier: path.join(DONNEES, 'images'), Erreur });
const lisible = (code) => (e) => { throw e instanceof Erreur ? e : new Erreur(e.code === 401 ? 428 : code, e.message === 'fetch failed' ? T`n8n ne répond pas. Vérifiez qu’il est démarré.` : e.message); };

/* ---------- application records ---------- */
const fichier = (id) => { if (!/^[a-z][a-z0-9_]{0,29}$/.test(id)) throw new Erreur(404, T`Application introuvable.`); return path.join(APPS, `${id}.json`); };
const lire = (id) => { let f_; try { const f = JSON.parse(fs.readFileSync(fichier(id), 'utf8')); f.brouillon = normaliser(f.brouillon, id); if (f.publie) f.publie = normaliser(f.publie, id); f_ = f; } catch { throw new Erreur(404, T`Application introuvable.`); } return sources.accorder(f_); };
const ecrire = (f) => { const c = fichier(f.brouillon.id); fs.writeFileSync(`${c}.tmp`, JSON.stringify(f, null, 1), { mode: 0o600 }); fs.renameSync(`${c}.tmp`, c); };
// The savings calculation changes nothing in n8n: it does not make the publication outdated. Prices and model do.
const comparable = (a) => { const { gain, ...x } = a; return JSON.stringify(avecIA(x) ? x : { ...x, ia: null }); };
// Mode of a branch: "test" allows switching profiles, the other two require an application account.
const modeDe = (f) => (['integration', 'production'].includes(f.mode) ? f.mode : 'test');
const reelDe = (f) => !f.racine || modeDe(f) === 'production' || !!f.reel;
// Published to an n8n the studio is no longer linked to: its identifiers are worthless there.
const ailleurs = (f) => !!f.n8n?.adresse && f.n8n.adresse !== adresse;
const signature = (a) => JSON.stringify(ia.resoudre(a));
const vue = (f) => ({ app: f.brouillon, version: f.version, problemes: [...verifier(f.brouillon), ...sources.problemes(f)], publieLe: f.publieLe || null, depublieLe: f.depublieLe || null, aRepublier: !!f.publie && f.compilation !== COMPILATION, aJour: !!f.publie && f.compilation === COMPILATION && comparable(f.publie) === comparable(f.brouillon) && (!avecIA(f.brouillon) || f.iaPubliee === signature(f.brouillon)) && (!f.racine || reelDe(f) === !!f.publieReel) && sources.memes(f) && !ailleurs(f), mode: modeDe(f), utilisateurs: comptes.liste(f.racine || f.brouillon.id).length, workflows: f.n8n?.workflows || {}, groupe: groupeCourt(f.racine || f.brouillon.id), ...git.resume(f) });
const groupeCourt = (racine) => { const g = groupes.de(racine); return g ? { id: g.id, nom: g.nom } : null; };
// "dans": born inside a group. It uses the sources the group shares, and can give people the profiles they already have elsewhere in it.
function creer(brut, email, dans) {
  const g = dans && groupes.trouver(dans.groupe); if (g && g.apps.length >= groupes.MAX) throw new Erreur(400, T`Un groupe réunit ${groupes.MAX} applications au plus.`);
  const base = ident(brut?.nom, 'application').slice(0, 24).replace(/_$/, ''); let id = base, n = 2;
  while (fs.existsSync(fichier(id)) || rangement.pris(id)) id = `${base}_${n++}`;
  const f = { version: 1, cle: crypto.randomBytes(24).toString('base64url'), brouillon: normaliser({ ...sources.reprendre(brut, g), modele: brut?.modele || 'opsyla', couleur: brut?.couleur || ((brut?.modele || 'opsyla') === 'opsyla' ? '#ff6a00' : '') }, id), n8n: null, publie: null, acces: droits.neuf(email) }; // the official template, unless another one is given
  ecrire(f); if (!g) return f;
  groupes.ajouter(g.id, id); return Object.assign(lire(id), { recus: dans.profils === true ? comptes.reprendre(id, f.brouillon.roles) : 0 });
}

// Removes a test environment: its workflows are archived in n8n, its record disappears. Its tables stay in n8n.
async function retirer(f) {
  const id = f.brouillon.id; if (!f.racine || enTraitement.has(id)) throw new Erreur(409, T`Une publication est déjà en cours.`);
  for (const w of ailleurs(f) ? [] : [...Object.values(f.n8n?.workflows || {}), f.n8n?.grille?.id].filter(Boolean)) {
    try { await mcp.appeler('unpublish_workflow', { workflowId: w }).catch((e) => { if (e.code === 401) throw e; }); await mcp.appeler('archive_workflow', { workflowId: w }); }
    catch (e) { if (!/not found|introuvable|archiv/i.test(e.message)) lisible(502)(e); }
  }
  fs.rmSync(fichier(id)); if (!sources.retenue(id)) fs.rmSync(path.join(FICHIERS, id), { recursive: true, force: true });
}
const fiches = () => fs.readdirSync(APPS).filter((x) => x.endsWith('.json')).map((x) => lire(x.slice(0, -5)));
const git = require('./versions')({ dossier: path.join(DONNEES, 'depots'), Erreur, lire, ecrire, existe: (id) => fs.existsSync(fichier(id)), fiches, retirer, aJour: (f) => vue(f).aJour, modeDe, reelDe });

/* ---------- published applications ---------- */
// Where a session is valid: in a single application, or on the parent page and in every application of its group.
const porteGroupe = (g) => ({ ref: `groupe.${g.id}`, nom: `groupe_${g.id}`, chemins: ['/app', `/groupe/${g.id}`], groupe: g });
const porteDe = (id, racine) => { const g = groupes.de(racine); return g ? porteGroupe(g) : { ref: racine, nom: `app_${id}`, chemins: `/app/${id}` }; };
// Something has just been written: the next reading asks n8n again, in this application and in those that may share a table with it.
const remuer = (f) => { const r = f.racine || f.brouillon.id, g = groupes.de(r); lectures.remuer(g ? g.apps : [r]); };
async function webhook(f, chemin, corps) {
  try { return await demanderN8n(f, chemin, corps); } finally { if (chemin !== 'lire__') remuer(f); }
}
async function demanderN8n(f, chemin, corps) {
  if (ailleurs(f)) throw new Erreur(409, T`Cette application a été publiée dans un autre n8n. Publiez-la de nouveau.`);
  if (sources.decalee(f)) throw new Erreur(409, T`Cette application a changé d’environnement. Publiez-la de nouveau pour utiliser les données partagées de cet environnement.`);
  let r, j;
  try {
    r = await fetch(`${adresse}/webhook/studio/${f.publie.id}/${chemin}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-studio-cle': f.cle }, body: JSON.stringify(corps || {}), signal: AbortSignal.timeout(20000) });
    j = await r.json();
  } catch { throw new Erreur(502, T`n8n ne répond pas. Vérifiez qu’il est démarré.`); }
  if (!r.ok || !j?.ok) throw new Erreur(502, T`Le processus n8n n’a pas abouti. Consultez l’onglet Exécutions de n8n.`, { statut: r.status });
  return j;
}
const publiee = (id) => { const f = lire(id); if (!f.publie) throw f.depublieLe ? new Erreur(403, T`Cette application est fermée pour le moment. Adressez-vous à la personne qui la gère.`) : new Erreur(404, T`Cette application n’est pas encore publiée.`); if (f.archivee) throw new Erreur(403, T`Cette application est archivée. Adressez-vous à la personne qui la gère.`); return f; };
const roleDe = (f, r, permis = f.publie.roles) => { if (!permis.includes(r)) throw new Erreur(400, T`Profil inconnu.`); return r; };
// Who is opening this application? In test mode, someone signed in to the studio. Otherwise, an application account.
const vitrine = ({ id, nom, description, couleur, modele, langue: l, format, images: i }) => ({ id, nom, description, couleur, modele, langue: l, format, ...(i?.connexion && { images: { connexion: i.connexion } }) });
function entrer(p, q, provisoirePermis) {
  const f = publiee(p.id), racine = f.racine || p.id;
  if (modeDe(f) === 'test') { if (!q.studio) throw new Erreur(401, T`Cette application est en test. Connectez-vous au studio pour l’essayer.`, { studio: true }); droits.exiger(p.id, q.studio, 'consulter'); return { f, racine }; }
  const porte = porteDe(p.id, racine), u = comptes.actuel(racine, sess.lire(q.req, porte.nom)); if (!u) throw new Erreur(401, T`Connectez-vous pour continuer.`, { connexion: vitrine(f.publie) });
  if (u.provisoire && !provisoirePermis) throw new Erreur(401, T`Choisissez votre mot de passe pour continuer.`, { connexion: vitrine(f.publie), provisoire: true });
  const roles = f.publie.roles.filter((r) => u.roles.includes(r));
  if (!roles.length && !provisoirePermis) throw new Erreur(403, porte.groupe ? T`Votre compte n’a pas de profil dans cette application. Adressez-vous à la personne qui la gère.` : T`Votre compte n’a plus de profil dans cette application. Adressez-vous à la personne qui la gère.`, { connexion: vitrine(f.publie), ferme: true, ...(porte.groupe && { parent: `/groupe/${porte.groupe.id}` }) });
  return { f, racine, compte: u, roles, porte };
}
// The same three gestures on an application's sign-in page and on a group's parent page.
const guichet = {
  async entrer(porte, c, q) {
    const cle = `${porte.ref}/${String(c.identifiant || '').trim().toLowerCase().slice(0, 100)}`; freiner(q, cle);
    const u = await comptes.verifier(porte.ref, c.identifiant, c.motDePasse); if (!u) { rate(q, cle); throw new Erreur(401, T`Identifiant ou mot de passe incorrect.`); }
    essais.reussite(cle); sess.ouvrir(q.res, porte.nom, porte.chemins, { compte: u.id, marque: u.marque }); return { provisoire: u.provisoire };
  },
  async changer(porte, compte, c, q) {
    const cle = `${porte.ref}/${compte.identifiant}`; try { essais.verifier(cle); } catch (e) { throw new Erreur(429, e.message); }
    if (!await comptes.verifier(porte.ref, compte.identifiant, c.actuel)) { essais.echec(cle); throw new Erreur(400, T`Le mot de passe actuel n’est pas le bon.`); }
    if (c.nouveau === c.actuel) throw new Erreur(400, T`Choisissez un mot de passe différent de l’actuel.`);
    const u = await comptes.changer(porte.ref, compte.id, c.nouveau); sess.ouvrir(q.res, porte.nom, porte.chemins, { compte: u.id, marque: u.marque }); return {};
  },
  // The answer is the same, and leaves at the same time, whether the account exists or not. Each request counts as an attempt.
  oublier(porte, page, nom, c, q) {
    const identifiant = String(c.identifiant || '').trim().slice(0, 254), cle = `oubli/${porte.ref}/${identifiant.toLowerCase()}`, parLien = courrier.actif(); if (!identifiant) throw new Erreur(400, T`Indiquez votre identifiant.`);
    freiner(q, cle); rate(q, cle);
    setImmediate(() => {
      try {
        const r = comptes.demander(porte.ref, identifiant, parLien); if (!r?.jeton) return;
        courrier.envoyer({ a: r.courriel, objet: T`Nouveau mot de passe pour ${nom}`, texte: [T`Bonjour ${r.nom},`, T`Vous avez demandé un nouveau mot de passe pour ${nom}. Choisissez-le ici :`, `${PUBLIQUE}${page}#nouveau=${r.jeton}`, T`Votre identifiant : ${r.identifiant}`, T`Ce lien sert une seule fois, pendant une heure. Si vous n’avez rien demandé, ignorez ce message : votre mot de passe ne change pas.`].join('\n\n') }).catch((e) => console.error(`Password email not sent: ${e.message}`));
      } catch (e) { console.error(e); }
    });
    return { parLien };
  },
  async remplacer(porte, c, q) {
    const cle = adresseDe(q.req); try { essaisAdresse.verifier(cle); } catch (e) { throw new Erreur(429, e.message); }
    const u = await comptes.changerParLien(porte.ref, String(c.jeton || '').slice(0, 100), c.nouveau).catch((e) => { if (e.plus?.perime) essaisAdresse.echec(cle); throw e; });
    essais.reussite(`${porte.ref}/${u.identifiant}`); sess.ouvrir(q.res, porte.nom, porte.chemins, { compte: u.id, marque: u.marque }); return {};
  },
};
const avecCompte = (p) => { const f = publiee(p.id); if (modeDe(f) === 'test') throw new Erreur(409, T`Rechargez la page.`); return { f, porte: porteDe(p.id, f.racine || p.id) }; };
// Parent page of a group: who is there, and which applications they can open.
function accueillir(p, q, provisoirePermis) {
  const g = groupes.trouver(p.id), porte = porteGroupe(g), u = comptes.actuel(porte.ref, sess.lire(q.req, porte.nom)); if (!u) throw new Erreur(401, T`Connectez-vous pour continuer.`, { connexion: groupes.vitrine(g) });
  if (u.provisoire && !provisoirePermis) throw new Erreur(401, T`Choisissez votre mot de passe pour continuer.`, { connexion: groupes.vitrine(g), provisoire: true });
  return { g, porte, compte: u };
}
const ouvertes = (g, u) => g.apps.map((a) => { try { const f = lire(a); return { f, roles: (f.publie?.roles || []).filter((r) => u.acces[a]?.includes(r)) }; } catch { return { roles: [] }; } }).filter(({ f, roles }) => roles.length && !f.archivee && modeDe(f) !== 'test');
const image = (nom, ou, res) => { const x = images.lire(ou, nom); res.writeHead(200, { 'content-type': x.type, 'cache-control': 'private, max-age=86400' }); return res.end(x.octets); };
// "age": the oldest acceptable reading, in milliseconds; without it, the pace depends on what is going on in the application.
const lectureDe = (f, age) => lectures.lire({ ref: f.publie.id, racine: f.racine || f.brouillon.id, cle: JSON.stringify([adresse, f.publieLe, f.publieSur]), age, charger: async () => (await webhook(f, 'lire__')).tables });
const RECENT = 5000;
async function donneesDe(f, age, lue) {
  if (ailleurs(f) || sources.decalee(f)) await webhook(f, 'lire__'); // refuses, and says why
  const { taches__: taches, journal__: journal, passages__: passages, ia__: usages = [], ...tables } = (lue || await lectureDe(f, age)).donnees;
  return { tables, taches: sources.suivre(f, taches), journal: sources.suivre(f, journal), passages: passages && sources.suivre(f, passages), usages };
}
// A document is recognized by its first bytes, not by the name or type the browser announces.
const SIGNATURES = [['application/pdf', 'pdf', /^%PDF-/], ['image/png', 'png', /^\x89PNG\r\n/], ['image/jpeg', 'jpg', /^\xff\xd8\xff/], ['image/webp', 'webp', /^RIFF[\s\S]{4}WEBP/]];
function document(v, nom) {
  const o = Buffer.from(String(v?.contenu || ''), 'base64'), s = SIGNATURES.find(([, , re]) => re.test(o.subarray(0, 16).toString('latin1')));
  if (!s) throw new Erreur(400, T`« ${nom} » accepte un PDF ou une image (PNG, JPEG, WebP).`);
  if (o.length > 8e6) throw new Erreur(413, T`Le document de « ${nom} » dépasse 8 Mo.`);
  const base = String(v.nom || 'document').replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').trim().slice(0, 80) || 'document';
  return { octets: o, type: s[0], nom: `${base}.${s[1]}`, contenu: o.toString('base64') };
}
function ranger(f, table, d) { const id = sources.coffreDe(f, table), j = `${crypto.randomBytes(18).toString('hex')}.${d.nom.split('.').pop()}`, c = path.join(FICHIERS, id); fs.mkdirSync(c, { recursive: true, mode: 0o700 }); fs.writeFileSync(path.join(c, j), d.octets, { mode: 0o600 }); return `${j}/${d.nom}`; }
const { completer, verifierLignes } = require('../public/calculs.js');
function controler(app, bloc, saisie, tables, documents, regles) {
  const t = app.tables.find((x) => x.id === bloc.table), propre = {};
  for (const c of t.champs.filter((k) => !bloc.champs.length || bloc.champs.includes(k.id))) {
    // A field hidden by the rules is not saved; a field they make required is demanded.
    const ref = `${bloc.id}.${c.id}`; let v = regles.caches.has(ref) ? undefined : saisie?.[c.id]; const mauvais = () => new Erreur(400, T`Vérifiez « ${c.nom} ».`);
    if (c.formule) continue; // computed below, never received
    if (c.type === 'ouinon') { propre[c.id] = v === true; continue; }
    if (c.type === 'lignes') { v = verifierLignes(c, v); if (!v) throw mauvais(); if (!v.length && regles.requis.has(ref)) throw new Erreur(400, T`Remplissez « ${c.nom} ».`); propre[c.id] = v; continue; }
    if (c.type === 'fichier' && v && typeof v === 'object') { documents[c.id] = document(v, c.nom); continue; }
    if (c.type === 'fichier') v = '';
    if (v === undefined || v === null || String(v).trim() === '') { if (regles.requis.has(ref)) throw new Erreur(400, T`Remplissez « ${c.nom} ».`); continue; }
    if (c.type === 'nombre') { v = Number(v); if (!Number.isFinite(v)) throw mauvais(); }
    else if (c.type === 'date') { if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw mauvais(); }
    else if (c.type === 'choix') { if (!c.options.includes(v)) throw mauvais(); }
    else if (c.type === 'fiche') { if (!choixFiche(app, c, tables).includes(v)) throw mauvais(); }
    else v = String(v).trim().slice(0, c.type === 'long' ? 5000 : 300);
    propre[c.id] = v;
  }
  return completer(t.champs, propre, (c) => regles.caches.has(`${bloc.id}.${c.id}`));
}
// One usage per month and the number of records that really went through a process: the basis of the savings calculation.
async function mesurer(f) {
  if (!f.publie) return { publiee: false, dossiers: 0, mois: [], cout: 0, appels: 0 };
  const d = await donneesDe(f, RECENT), suivies = new Set(f.publie.processus.filter((p) => p.noeuds.length > 1).map((p) => p.table)), parMois = {};
  const recues = new Set(f.publie.tables.filter((t) => t.partage).map((t) => t.id)), passes = new Set((d.passages || []).map((x) => `${x.source}/${x.dossier_id}`));
  for (const [t, ls] of Object.entries(d.tables)) if (suivies.has(t)) for (const l of ls) if (!recues.has(t) || passes.has(`${t}/${l.id}`)) { const m = String(l.createdAt).slice(0, 7); parMois[m] = (parMois[m] || 0) + 1; }
  const ce = new Date().toISOString().slice(0, 7);
  return { publiee: true, dossiers: Object.values(parMois).reduce((a, b) => a + b, 0), mois: Object.entries(parMois).sort(), appels: d.usages.length, cout: d.usages.reduce((s, u) => s + (Number(u.cout) || 0), 0), coutDuMois: d.usages.filter((u) => u.mois === ce).reduce((s, u) => s + (Number(u.cout) || 0), 0) };
}
const enTraitement = new Set();
const droits = require('./droits')({ fichier: path.join(DONNEES, 'equipe.json'), Erreur, lire, ecrire });
const groupes = require('./groupes')({ fichier: path.join(DONNEES, 'groupes.json'), corbeille: path.join(DONNEES, 'corbeille'), Erreur, lire, normaliser, ident, comptes: () => comptes, droitDe: (f, c) => droits.droitDe(f, c) });
const sources = require('./sources')({ fichier: path.join(DONNEES, 'sources.json'), Erreur, lire, fiches, modeDe, groupeDe: (r) => groupes.de(r), voit: (f, q) => !!droits.droitDe(f, q.studio) });
const rangement = require('./rangement')({ quitter: (id) => { sources.oublier(id); groupes.retirer(id); dossiers.ranger(id, ''); }, images, donnees: DONNEES, Erreur, lire, ecrire, creer, fiches, ailleurs, enTraitement, lisible, appeler: (...a) => mcp.appeler(...a) });
const sauvegardes = require('./sauvegardes')({ donnees: DONNEES, dossier: process.env.DOSSIER_SAUVEGARDES ? path.resolve(process.env.DOSSIER_SAUVEGARDES) : undefined, Erreur });
// After going back to a backup: what is kept in memory is read again, and every published application asks to be published again.
function relireTout() {
  for (const m of [dossiers, groupes, sources, droits]) m.relire(); lectures.vider();
  for (const f of fiches()) if (f.publie) { delete f.compilation; ecrire(f); }
}
const suivi = require('./suivi')({ Erreur, lire, modeDe, ailleurs, donneesDe, noms: (r) => comptes.noms(r), adresse: N8N });
const grille = require('./grille')({ decalee: sources.decalee, Erreur, lire, ecrire, modeDe, ailleurs, webhook, donneesDe, noms: (r) => comptes.noms(r), document, ranger, enTraitement, appeler: (...a) => mcp.appeler(...a) });

function resumeListe(f, toutes, compte) {
  const b = f.brouillon, { ia: _ia, gain: _gain, processus: _p, ...apercu } = b;
  return { id: b.id, nom: b.nom, description: b.description, couleur: b.couleur, publiee: !!f.publie, archivee: f.archivee || null, droit: droits.droitDe(f, compte), mode: modeDe(f), apercu, ecrans: b.ecrans.length, processus: b.processus.length, branches: toutes.filter((x) => x.racine === b.id).length, dossier: dossiers.de(b.id), groupe: groupeCourt(b.id), maj: fs.statSync(fichier(b.id)).mtimeMs };
}
// A step added by the AI: the whole diagram is tidied up. Otherwise, each step keeps its position.
function garderPlaces(neuve, ancienne) {
  for (const p of neuve.processus) {
    const a = ancienne.processus?.find((x) => x.id === p.id);
    if (a && p.noeuds.every((n) => a.noeuds.some((k) => k.id === n.id))) for (const n of p.noeuds) { const k = a.noeuds.find((q) => q.id === n.id); n.x = k.x; n.y = k.y; }
  }
  return neuve;
}
const rattachable = (q) => { if (!q.studio?.gestion) throw new Erreur(403, T`Seul un propriétaire ou un administrateur de n8n peut faire ce changement.`); };
const permisDe = (f) => [...new Set([...f.brouillon.roles, ...(f.publie?.roles || [])])];
const demandes = require('./demandes')({ dossier: path.join(DONNEES, 'demandes'), racineDe: (id) => lire(id).racine || id });
const travaux = require('./travaux')({
  noter: demandes.noter,
  fichier: path.join(DONNEES, 'travaux.json'), Erreur, lire, ecrire, creer, vue, concevoir: (demande, app, groupe, modele) => concevoir(ia, demande, app, groupe && contexteGroupe(groupe), modele), groupeVivant: (id) => groupes.liste().some((g) => g.id === id && g.apps.length < groupes.MAX),
  normaliser: (app, base, id) => (base ? garderPlaces(normaliser({ ...app, tables: (app.tables || []).map((t) => { const s = base.tables.find((x) => x.partage && x.id === t.id); return s ? structuredClone(s) : { ...t, partage: undefined }; }), ia: base.ia, gain: base.gain, voix: base.voix, images: base.images, langue: app.langue || base.langue }, base.id), base) : normaliser(app, id)),
});
// An address that fails too often has to wait, whichever account is tried. Behind the https proxy, the proxy gives the real address.
const adresseDe = (req) => (SERVEUR && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim()) || req.socket.remoteAddress || '';
const freiner = (q, cle) => { try { essais.verifier(cle); essaisAdresse.verifier(adresseDe(q.req)); } catch (e) { throw new Erreur(429, e.message); } };
const rate = (q, cle) => { essais.echec(cle); essaisAdresse.echec(adresseDe(q.req)); };
// On a server, the first visitor does not choose the n8n: it is the one set at startup.
const n8nVoulu = (c) => (SERVEUR ? N8N_PROPOSE : String(c.adresse || '').trim());
// A request to the AI follows the permissions of the moment, even if they have changed since.
const surTravail = (p, q) => { const a = travaux.cible(q.studio.email, p.id); if (a) droits.exiger(a, q.studio, 'modifier'); return q.studio.email; };
const personnes = (id) => { const f = lire(id); return { f, racine: f.racine || id }; };
// The accounts of a group open all its applications: whoever manages only one of them gives profiles in it, and nothing more.
const comptesDe = (id, q) => { const x = personnes(id), g = groupes.de(x.racine); if (g && !groupes.gere(g, q.studio)) throw new Erreur(403, T`Ces comptes sont ceux du groupe « ${g.nom} ». Il se gère avec le droit « Gérer » sur toutes ses applications.`); return x; };
const permisGroupe = (g) => Object.fromEntries(g.apps.map((a) => [a, permisDe(lire(a))]));
// What the AI learns about a group: its applications, their profiles and the shared tables. No person and no record.
const contexteGroupe = (id) => { const g = groupes.trouver(id); return { nom: g.nom, applications: g.apps.map((a) => { const { nom, description, roles } = lire(a).brouillon; return { nom, description, profils: roles }; }), sources: sources.pourIA(g) }; };
const dansGroupe = (c, q) => (c.groupe ? { groupe: groupes.exiger(String(c.groupe), q.studio, 'gerer').id, profils: c.profils === true } : null);
const vueGroupe = (g, q) => {
  const gere = groupes.gere(g, q.studio), apps = g.apps.map((a) => { const f = lire(a), droit = droits.droitDe(f, q.studio); return { id: a, droit, ...(droit ? { nom: f.brouillon.nom, couleur: f.brouillon.couleur, publiee: !!f.publie, archivee: !!f.archivee, mode: modeDe(f), roles: f.brouillon.roles, utilisateurs: comptes.liste(a).length } : {}) }; });
  const { proprietaire: _p, creeLe: _c, apps: _a, ...reste } = g; return { ...reste, base: `/groupe/${g.id}`, gere, apps: apps.filter((a) => a.droit), cachees: apps.filter((a) => !a.droit).length, sources: sources.duGroupe(g, q), utilisateurs: gere ? comptes.liste(`groupe.${g.id}`).length : null };
};
// Open without signing in: the rest of /api requires a studio session.
const LIBRES = new Set(['GET /api/session', 'POST /api/n8n/reconnaitre', 'POST /api/connexion', 'POST /api/deconnexion']);
const routes = {
  'GET /api/session': (_, __, q) => ({ n8n: adresse, propose: adresse ? '' : N8N_PROPOSE, relie: !!adresse && mcp.connecte(), compte: q.studio && { prenom: q.studio.prenom, email: q.studio.email, gestion: q.studio.gestion } }),
  'POST /api/n8n/reconnaitre': async (_, c) => { if (adresse) throw new Erreur(409, T`Ce studio est déjà rattaché à un n8n.`); return { adresse: await reconnaitre(n8nVoulu(c)).catch(lisible(400)) }; },
  'POST /api/connexion': async (_, c, q) => {
    const email = String(c.email || '').trim().slice(0, 255), cle = `studio/${email.toLowerCase()}`; if (!email || !c.motDePasse) throw new Erreur(400, T`Indiquez votre adresse e-mail et votre mot de passe.`);
    freiner(q, cle);
    const cible = adresse || await reconnaitre(n8nVoulu(c)).catch(lisible(400));
    const u = await compteN8n(cible, { email, motDePasse: String(c.motDePasse).slice(0, 500), code: String(c.code || '').trim().slice(0, 60) }).catch((e) => { if (e.code === 401 && (!e.double || c.code)) rate(q, cle); throw new Erreur(e.code || 502, e.message, e.double ? { double: true } : undefined); });
    essais.reussite(cle);
    if (!adresse) { if (!u.gestion) throw new Erreur(403, T`Le premier rattachement doit être fait par le propriétaire ou un administrateur de ce n8n.`); garderAdresse(cible); }
    else if (adresse !== cible) throw new Erreur(409, T`Ce studio est déjà rattaché à un n8n.`);
    droits.noter(u); sess.ouvrir(q.res, SESSION, '/', { ...u, adresse: cible }); return { relie: mcp.connecte() };
  },
  'POST /api/deconnexion': (_, __, q) => { sess.fermer(q.req, q.res, SESSION, '/'); return {}; },
  // Unlinking deletes nothing in n8n: linking the same n8n again finds the published applications.
  'POST /api/n8n/detacher': (_, __, q) => { rattachable(q); for (const f of fiches()) if (f.n8n && !f.n8n.adresse) { f.n8n.adresse = adresse; ecrire(f); } mcp.oublier(); ia.oublier(); courrier.oublier(); garderAdresse(''); sess.fermerTout(SESSION); return {}; },
  'GET /api/apps/:id/utilisateurs': async (p, _, q) => { const { f, racine } = personnes(p.id), g = groupes.de(racine); return { nom: f.brouillon.nom, roles: f.brouillon.roles, utilisateurs: comptes.liste(racine), ...git.resume(f), mode: modeDe(f), groupe: g ? { id: g.id, nom: g.nom, gere: groupes.gere(g, q.studio), autres: comptes.autres(racine) } : null, courrier: await courrier.lire(), gestion: !!q.studio.gestion }; },
  'POST /api/apps/:id/utilisateurs': (p, c, q) => { const { f, racine } = comptesDe(p.id, q); return comptes.creer(racine, c, permisDe(f)); },
  'PUT /api/apps/:id/utilisateurs/:u': (p, c, q) => { const { f, racine } = personnes(p.id), g = groupes.de(racine); return g && !groupes.gere(g, q.studio) ? comptes.donner(racine, p.u, c.roles, permisDe(f)) : comptes.modifier(racine, p.u, c, permisDe(f)); },
  'POST /api/apps/:id/utilisateurs/:u/profils': (p, c) => { const { f, racine } = personnes(p.id); if (!groupes.de(racine)) throw new Erreur(409, T`Rechargez la page.`); return comptes.donner(racine, p.u, c.roles, permisDe(f)); },
  'POST /api/apps/:id/utilisateurs/:u/motdepasse': (p, _, q) => comptes.reinitialiser(comptesDe(p.id, q).racine, p.u),
  'POST /api/apps/:id/utilisateurs/:u/ecarter': (p, _, q) => comptes.ecarter(comptesDe(p.id, q).racine, p.u),
  // In a group, the account stays: only its profiles in this application go.
  'POST /api/apps/:id/utilisateurs/:u/supprimer': (p) => { const { racine } = personnes(p.id); if (groupes.de(racine)) { comptes.donner(racine, p.u, [], []); return {}; } return comptes.supprimer(racine, p.u); },
  'POST /api/apps/:id/groupe': (p, c, q) => {
    const { racine } = personnes(p.id); if (racine !== p.id) throw new Erreur(400, T`Ce geste se fait depuis la branche principale.`); if (!c.groupe) { sources.exigerLibre(racine, q); sources.quitter(racine); groupes.retirer(racine); return {}; }
    groupes.exiger(String(c.groupe), q.studio, 'gerer'); return groupes.ajouter(String(c.groupe), racine);
  },
  'POST /api/apps/:id/dossier': (p, c) => dossiers.ranger(personnes(p.id).racine, String(c.dossier || '')),
  'POST /api/dossiers': (_, c) => dossiers.creer(c),
  'PUT /api/dossiers/:d': (p, c) => dossiers.regler(p.d, c),
  'POST /api/dossiers/:d/supprimer': (p) => dossiers.supprimer(p.d),
  'GET /api/groupes': (_, __, q) => ({ groupes: groupes.liste().filter((g) => groupes.voit(g, q.studio)).map((g) => vueGroupe(g, q)) }),
  'POST /api/groupes': (_, c, q) => vueGroupe(groupes.creer({ ...c, images: undefined }, q.studio), q),
  'GET /api/groupes/:g': (p, _, q) => vueGroupe(groupes.trouver(p.g), q),
  'PUT /api/groupes/:g': (p, c, q) => vueGroupe(groupes.regler(p.g, c), q),
  'POST /api/groupes/:g/image': (p, c) => images.recevoir(`groupe.${p.g}`, c),
  'POST /api/groupes/:g/supprimer': (p, _, q) => { const { apps } = groupes.trouver(p.g); for (const a of apps) sources.exigerLibre(a, q); for (const a of apps) sources.quitter(a); return groupes.supprimer(p.g); },
  'GET /api/groupes/:g/utilisateurs': async (p, _, q) => { const g = groupes.trouver(p.g); return { nom: g.nom, apps: vueGroupe(g, q).apps, utilisateurs: comptes.liste(`groupe.${g.id}`), courrier: await courrier.lire(), gestion: !!q.studio.gestion }; },
  'POST /api/groupes/:g/utilisateurs': (p, c) => comptes.creer(`groupe.${p.g}`, c, permisGroupe(groupes.trouver(p.g))),
  'PUT /api/groupes/:g/utilisateurs/:u': (p, c) => comptes.modifier(`groupe.${p.g}`, p.u, c, permisGroupe(groupes.trouver(p.g))),
  'POST /api/groupes/:g/utilisateurs/:u/motdepasse': (p) => comptes.reinitialiser(`groupe.${p.g}`, p.u),
  'POST /api/groupes/:g/utilisateurs/:u/ecarter': (p) => comptes.ecarter(`groupe.${p.g}`, p.u),
  'POST /api/groupes/:g/utilisateurs/:u/supprimer': (p) => comptes.supprimer(`groupe.${p.g}`, p.u),
  'GET /api/sauvegardes': (_, __, q) => (rattachable(q), sauvegardes.montrer()),
  'POST /api/sauvegardes': (_, __, q) => (rattachable(q), sauvegardes.creer()),
  'POST /api/sauvegardes/:s/restaurer': (p, _, q) => {
    rattachable(q); if (enTraitement.size) throw new Erreur(409, T`Une publication est en cours. Recommencez dans un instant.`); if (travaux.occupes()) throw new Erreur(409, T`Une demande à l’IA est en cours. Attendez sa fin, puis recommencez.`);
    return sauvegardes.restaurer(p.s, relireTout);
  },
  'GET /api/courrier': () => courrier.lire(),
  'POST /api/courrier': (_, c, q) => (rattachable(q), courrier.activer(c)),
  'POST /api/courrier/essai': async (_, __, q) => { rattachable(q); if (!courrier.actif()) throw new Erreur(409, T`Rechargez la page.`); await courrier.envoyer({ a: q.studio.email, objet: T`Essai d’envoi du studio`, texte: T`Ce message confirme que les e-mails de mot de passe partent bien.` }); return { a: q.studio.email }; },
  'POST /api/courrier/couper': (_, __, q) => (rattachable(q), courrier.couper()),
  'POST /api/apps/:id/mode': (p, c) => {
    const { f, racine } = personnes(p.id); if (!['test', 'integration', 'production'].includes(c.mode)) throw new Erreur(400, T`Mode inconnu.`);
    if (c.mode !== 'test' && !comptes.liste(racine).some((u) => u.actif)) throw new Erreur(400, T`Ajoutez d’abord un utilisateur : dans ce mode, il faut un compte pour ouvrir l’application.`, { utilisateurs: true });
    if (f.publie) f.publieEnv ||= modeDe(f); f.mode = c.mode; ecrire(f); return { mode: f.mode, aJour: vue(lire(p.id)).aJour, decalee: sources.decalee(f) };
  },
  'GET /api/apps/:id/droits': (p) => droits.montrer(p.id),
  'POST /api/apps/:id/droits': (p, c, q) => droits.regler(p.id, c, q.studio),
  'GET /api/etat': (_, __, q) => ({ dossiers: dossiers.lister((a) => { try { return !!droits.droitDe(lire(a), q.studio); } catch { return false; } }), groupes: groupes.liste().filter((g) => groupes.voit(g, q.studio)).map((g) => ({ id: g.id, nom: g.nom, couleur: g.couleur, gere: groupes.gere(g, q.studio) })), ia: ia.lire(), n8n: mcp.connecte(), n8nUrl: adresse, apps: fiches().map((f, _i, l) => (f.racine || !droits.droitDe(f, q.studio) ? null : resumeListe(f, l, q.studio))).filter(Boolean).sort((a, b) => b.maj - a.maj) }),
  'POST /api/apps': (_, c, q) => { const f = creer(c.app, q.studio.email, dansGroupe(c, q)); return { ...vue(f), droit: 'gerer', recus: f.recus || 0 }; },
  'POST /api/apps/:id/dupliquer': (p, _, q) => { const r = rangement.dupliquer(p.id, q.studio.email), d = dossiers.de(personnes(p.id).racine); if (d) dossiers.ranger(r.id, d); return r; },
  'POST /api/apps/:id/archiver': (p) => rangement.archiver(p.id),
  'POST /api/apps/:id/remettre': (p) => rangement.remettre(p.id),
  'POST /api/apps/:id/supprimer': (p, c, q) => { sources.exigerLibre(p.id, q, { partir: false }); return rangement.supprimer(p.id, c.nom); },
  // Data shared with the other applications of the group: the same rows, one table per environment.
  'GET /api/apps/:id/sources': (p, _, q) => sources.montrer(p.id, q),
  'POST /api/apps/:id/sources/:table': (p, c, q) => { if (c.partager === true) sources.partager(p.id, p.table); else sources.arreter(p.id, p.table, q); return sources.montrer(p.id, q); },
  // Reads files from another system and returns a suggestion. Nothing is saved: the application is created with POST /api/apps.
  'POST /api/importer': (_, c) => { try { const r = importer(c), app = normaliser(r.app); return { ...r, app, points: verifier(app) }; } catch (e) { throw e instanceof Illisible ? new Erreur(400, e.message) : e; } },
  'GET /api/apps/:id': (p) => vue(lire(p.id)),
  'GET /api/apps/:id/git': (p) => git.etat(p.id).catch(lisible(409)),
  'POST /api/apps/:id/git/version': (p, c) => git.enregistrer(p.id, c.message).catch(lisible(409)),
  'POST /api/apps/:id/git/branche': (p, c) => git.creerBranche(p.id, c.nom).catch(lisible(409)),
  'POST /api/apps/:id/git/ouvrir': (p, c) => git.ouvrir(p.id, String(c.nom || '')).catch(lisible(409)),
  'POST /api/apps/:id/git/supprimer': (p, c) => git.supprimer(p.id, String(c.nom || ''), c.sur === true).catch(lisible(409)),
  'POST /api/apps/:id/git/fusionner': (p, c) => git.fusion(p.id, String(c.de || ''), c.choix || {}).catch(lisible(409)),
  'POST /api/apps/:id/git/revenir': (p, c) => git.revenir(p.id, String(c.commit || '')).catch(lisible(409)),
  'POST /api/apps/:id/git/depot': (p, c) => git.regler(p.id, c.url).catch(lisible(502)),
  'POST /api/apps/:id/git/synchroniser': (p, c) => git.synchroniser(p.id, c.choix || {}).catch(lisible(502)),
  'POST /api/apps/:id/git/reel': (p, c) => { const f = lire(p.id); if (!f.racine) throw new Erreur(400, T`La branche principale envoie toujours les e-mails.`); f.reel = c.reel === true; ecrire(f); return { reel: f.reel }; },
  // "version" prevents a tab left open from overwriting more recent work.
  'PUT /api/apps/:id': (p, c) => {
    const f = lire(p.id); if (c.version !== f.version) throw new Erreur(409, T`Cette application a été modifiée ailleurs. Rechargez la page.`);
    f.brouillon = normaliser(c.app, p.id); sources.accorder(f); f.version++; ecrire(f); return vue(f);
  },
  // The picture is kept at once; it is the application's record that says where it is shown.
  'POST /api/apps/:id/image': (p, c) => { const f = lire(p.id); return images.recevoir(f.racine || p.id, c); },
  // Requests to the AI continue without the page that sent them.
  'GET /api/ia/travaux': (_, __, q) => ({ travaux: travaux.lister(q.studio.email) }),
  'POST /api/ia/travaux': (_, c, q) => { if (c.app) droits.exiger(String(c.app), q.studio, 'modifier'); return travaux.commencer(q.studio.email, { ...c, dans: c.app ? null : dansGroupe(c, q) }, q.studio.prenom); },
  'POST /api/ia/travaux/:id/appliquer': (p, _, q) => ({ ...travaux.appliquer(surTravail(p, q), p.id), droit: droits.droitDe(lire(travaux.cible(q.studio.email, p.id)), q.studio) }),
  'GET /api/ia/travaux/:id/proposition': (p, _, q) => travaux.proposition(surTravail(p, q), p.id),
  'POST /api/ia/travaux/:id/refuser': (p, _, q) => travaux.refuser(q.studio.email, p.id),
  'POST /api/ia/travaux/:id/annuler': (p, _, q) => travaux.annuler(surTravail(p, q), p.id),
  'POST /api/ia/travaux/:id/relancer': (p, _, q) => { const g = travaux.groupe(q.studio.email, p.id); if (g && groupes.liste().some((x) => x.id === g)) groupes.exiger(g, q.studio, 'gerer'); return travaux.relancer(surTravail(p, q), p.id); },
  'POST /api/ia/travaux/:id/fermer': (p, _, q) => travaux.fermer(q.studio.email, p.id),
  'GET /api/ia/reglages': async () => ({ reglages: ia.lire(), acces: await ia.acces().catch(() => null), noms: NOMS, n8n: mcp.connecte(), n8nUrl: adresse }),
  'PUT /api/ia/reglages': (_, c, q) => (rattachable(q), { reglages: ia.enregistrer(c.reglages) }),
  'POST /api/ia/tester': async (_, c) => {
    if (!NOMS[c.fournisseur]) throw new Erreur(400, T`Fournisseur inconnu.`);
    const t = Date.now(), r = await ia.demander({ fournisseur: c.fournisseur, modele: String(c.modele || ''), systeme: `Réponds en ${langue() === 'en' ? 'anglais' : 'français'}.`, texte: 'Dis bonjour en cinq mots au plus.', schema: { type: 'object', properties: { bonjour: { type: 'string' } }, required: ['bonjour'], additionalProperties: false }, max: 2000 }).catch(lisible(502));
    return { texte: String(r.valeur.bonjour).slice(0, 200), secondes: Math.round((Date.now() - t) / 100) / 10 };
  },
  'POST /api/ia/modeles-locaux': async (_, c, q) => (rattachable(q), { modeles: await ia.modelesLocaux(c.adresse).catch(lisible(502)) }),
  'POST /api/ia/alleger': async (_, c) => { const t = String(c.texte || '').trim().slice(0, 20000); if (!t) throw new Erreur(400, T`Écrivez d’abord un texte.`); return alleger(ia, t).catch(lisible(502)); },
  // Trial of an agent on an invented record: same request as in n8n, nothing is saved.
  'POST /api/ia/essai': async (_, c) => {
    const app = normaliser(c.app, ident(c.app?.id, 'application')), p = app.processus.find((x) => x.id === c.processus), n = p?.noeuds.find((x) => x.id === c.noeud && x.type === 'ia'), t = app.tables.find((x) => x.id === p?.table);
    if (!n || !t) throw new Erreur(404, T`Cet agent n’existe pas.`);
    if (!n.consigne) throw new Erreur(400, T`Écrivez d’abord la consigne de l’agent.`);
    const pb = verifier(app).find((x) => x.processus === p.id && x.noeud === n.id && !/relais/.test(x.quoi)); if (pb) throw new Erreur(400, pb.quoi);
    const dossier = { statut: traduire(app.langue)`Nouveau`, auteur: app.roles[0] }, docs = {};
    for (const k of t.champs) { const v = c.dossier?.[k.id]; if (k.type === 'fichier' && v && typeof v === 'object') { docs[k.id] = document(v, k.nom); dossier[k.id] = `x/${docs[k.id].nom}`; } else if (v !== undefined && typeof v !== 'object') dossier[k.id] = typeof v === 'string' ? v.slice(0, 5000) : v; }
    const reglage = ia.resoudre(app), C = configurer(app, t, n, reglage), direct = c.avec === 'studio';
    const q = preparerAgent({ ...C, budget: 0, fournisseur: direct ? 'anthropic' : C.fournisseur }, dossier, docs, {}, 0); if (!q.autorise) throw new Erreur(400, q.raison);
    const r = await ia.demander({ ...(direct ? {} : { fournisseur: C.fournisseur, modele: C.modele }), systeme: q.systeme, texte: q.texte, schema: q.schema, documents: q.docs, max: C.max }).catch(lisible(502));
    const { champs, lus, explication, entree, sortie, cout } = conclureAgent(C, dossier, r);
    return { reponses: lus.map((id) => ({ nom: t.champs.find((k) => k.id === id).nom, valeur: champs[id] })), explication, entree, sortie, cout: direct ? null : cout, avec: NOMS[r.fournisseur] };
  },
  'POST /api/apps/:id/estimer': async (p) => estimer(ia, lire(p.id).brouillon).catch(lisible(502)),
  'GET /api/apps/:id/donnees': (p, _, q) => grille.montrer(p.id, q),
  'POST /api/apps/:id/donnees/:table': (p, c, q) => grille.modifier(p.id, p.table, c, q),
  'POST /api/lire-tableau': (_, c) => { try { return lireClasseur(c); } catch (e) { if (e instanceof Illisible) throw new Erreur(400, e.message); throw e; } },
  'GET /api/apps/:id/suivi': (p, _, q) => suivi(p.id, q),
  // The other members' addresses stay on the server: their name is enough.
  'GET /api/apps/:id/demandes': (p, _, q) => {
    const { racine } = personnes(p.id), branches = Object.fromEntries(fiches().filter((f) => f.racine === racine).map((f) => [f.brouillon.id, f.branche]));
    return { demandes: demandes.lister(racine).map(({ qui, app, auteur, ...x }) => ({ ...x, moi: qui === q.studio.email, auteur: String(auteur).split('@')[0], ...(app !== p.id && { branche: app === racine ? 'main' : branches[app] || app }) })) };
  },
  'GET /api/apps/:id/mesures': (p) => mesurer(lire(p.id)),
  'GET /api/voix': async () => ({ voix: await voix.voix().catch(() => []) }),
  'POST /api/voix': (_, c) => voix.clip(c).catch(lisible(400)),
  'POST /api/apps/:id/publier': async (p, _, q) => {
    const f = lire(p.id); if (modeDe(f) !== 'test') droits.exiger(p.id, q.studio, 'gerer'); // in test mode, "modifier" is enough
    if (enTraitement.has(p.id)) throw new Erreur(409, T`Une publication est déjà en cours.`);
    if (f.archivee || (f.racine && lire(f.racine).archivee)) throw new Erreur(409, T`Cette application est archivée. Remettez-la en service depuis l’accueil, puis publiez.`);
    const manque = sources.problemes(f)[0]; if (manque) throw new Erreur(409, T`${manque.ou} : ${manque.quoi}`);
    enTraitement.add(p.id);
    const physiques = sources.carte(f), env = modeDe(f), app = f.brouillon, n8n = f.n8n && !ailleurs(f) ? f.n8n : { workflows: {} }; n8n.adresse = adresse;
    const memoriser = (x) => { const g = lire(p.id); g.n8n = n8n; Object.assign(g, x); ecrire(g); return g; };
    try { const commit = await git.tracer(p.id); await publier({ ...git.pourPublier(f), physiques }, n8n, { appeler: mcp.appeler, cle: f.cle, ia: ia.pour, destinataires: comptes.destinataires(f.racine || p.id), lien: `${PUBLIQUE}/app/${p.id}` }); const g = memoriser({ publie: app, iaPubliee: signature(app), publieLe: new Date().toISOString(), publieReel: reelDe(f), publieCommit: commit, publieSur: physiques, publieEnv: env, depublieLe: null, compilation: COMPILATION }); sources.apresPublication(g);
      return { ...vue(g), exclus: modeDe(g) === 'test' ? [] : comptes.liste(g.racine || p.id).filter((u) => u.actif && !u.roles.some((r) => app.roles.includes(r))).map((u) => u.nom) }; }
    catch (e) { memoriser({}); throw new Erreur(e.code === 401 ? 428 : 502, e.message === 'fetch failed' ? T`n8n ne répond pas. Vérifiez qu’il est démarré.` : e.message); }
    finally { enTraitement.delete(p.id); }
  },
  // One branch at a time: the others stay online. Same permissions as publishing.
  'POST /api/apps/:id/depublier': async (p, _, q) => {
    if (modeDe(lire(p.id)) !== 'test') droits.exiger(p.id, q.studio, 'gerer');
    const autreN8n = ailleurs(lire(p.id)); await rangement.depublier(p.id); return { ...vue(lire(p.id)), autreN8n };
  },
  'POST /api/n8n/connecter': async (_, __, q) => (rattachable(q), { adresse: await mcp.commencer().catch((e) => { throw new Erreur(502, e.message.startsWith('n8n') ? e.message : T`n8n ne répond pas. Vérifiez qu’il est démarré.`); }) }),
  'GET /app/:id/api/modele': (p, _, q) => {
    const { f, compte, roles, porte } = entrer(p, q), mode = modeDe(f), publie = compte ? modeleVisible(f.publie, roles) : f.publie;
    return { mode, branche: f.racine ? f.branche : null, reel: !f.racine || !!f.publieReel, compte: compte && { nom: compte.nom, identifiant: compte.identifiant }, parent: porte?.groupe ? { nom: porte.groupe.nom, adresse: `/groupe/${porte.groupe.id}` } : null, app: { ...publie, ia: undefined, gain: undefined, processus: publie.processus.map(({ id, nom, table }) => ({ id, nom, table })) } };
  },
  'POST /app/:id/api/connexion': (p, c, q) => guichet.entrer(avecCompte(p).porte, c, q),
  'POST /app/:id/api/motdepasse': (p, c, q) => { const { compte, porte } = entrer(p, q, true); if (!compte) throw new Erreur(409, T`Rechargez la page.`); return guichet.changer(porte, compte, c, q); },
  'POST /app/:id/api/oubli': (p, c, q) => { const { f, porte } = avecCompte(p); return guichet.oublier(porte, `/app/${p.id}`, f.publie.nom, c, q); },
  'POST /app/:id/api/nouveau': (p, c, q) => guichet.remplacer(avecCompte(p).porte, c, q),
  'POST /app/:id/api/deconnexion': (p, _, q) => { const x = porteDe(p.id, publiee(p.id).racine || p.id); sess.fermer(q.req, q.res, x.nom, x.chemins); return {}; },
  'GET /groupe/:id/api/modele': (p, _, q) => {
    const { g, compte } = accueillir(p, q);
    return { groupe: groupes.vitrine(g), compte: { nom: compte.nom, identifiant: compte.identifiant }, apps: ouvertes(g, compte).map(({ f }) => { const { id, nom, description, couleur, modele, images: i } = f.publie; return { id, nom, description, couleur, modele, ...(i && { images: i }) }; }) };
  },
  // Decisions waiting in each application. One that does not answer does not hold back the others.
  'GET /groupe/:id/api/attente': async (p, _, q) => {
    const { g, compte } = accueillir(p, q), l = ouvertes(g, compte).filter(({ f }) => f.publie.processus.some((x) => x.noeuds.some((n) => n.type === 'tache')));
    const n = await Promise.all(l.map(({ f, roles }) => donneesDe(f).then((d) => d.taches.filter((t) => t.statut === 'a_traiter' && roles.includes(t.role)).length, () => null)));
    return { attente: Object.fromEntries(l.map(({ f }, i) => [f.publie.id, n[i]])) };
  },
  'POST /groupe/:id/api/connexion': (p, c, q) => guichet.entrer(porteGroupe(groupes.trouver(p.id)), c, q),
  'POST /groupe/:id/api/motdepasse': (p, c, q) => { const { compte, porte } = accueillir(p, q, true); return guichet.changer(porte, compte, c, q); },
  'POST /groupe/:id/api/oubli': (p, c, q) => { const g = groupes.trouver(p.id); return guichet.oublier(porteGroupe(g), `/groupe/${g.id}`, g.nom, c, q); },
  'POST /groupe/:id/api/nouveau': (p, c, q) => guichet.remplacer(porteGroupe(groupes.trouver(p.id)), c, q),
  'POST /groupe/:id/api/deconnexion': (p, _, q) => { const x = porteGroupe(groupes.trouver(p.id)); sess.fermer(q.req, q.res, x.nom, x.chemins); return {}; },
  'GET /app/:id/api/donnees': async (p, _, q) => {
    const { f, racine, compte, roles } = entrer(p, q), x = new URL(q.req.url, 'http://localhost').searchParams, noms_ = comptes.noms(racine);
    if (ailleurs(f) || sources.decalee(f)) await donneesDe(f);
    // The page says what it already shows: if nothing has changed for this person, nothing is sent again.
    const lue = await lectureDe(f, x.has('ouvre') ? RECENT : undefined), etiquette = crypto.createHash('sha256').update(JSON.stringify([lue.etiquette, f.publieLe, compte?.identifiant || '', roles, noms_])).digest('base64url').slice(0, 22);
    if (x.get('vu') === etiquette) return { inchange: true };
    const { usages, passages, ...tout } = await donneesDe(f, undefined, lue), d = compte ? donneesVisibles(f.publie, tout, roles, compte.identifiant) : tout;
    const cites = new Set([...Object.values(d.tables).flat().map((l) => l.auteur), ...d.journal.map((j) => j.acteur)]), noms = Object.fromEntries(Object.entries(noms_).filter(([k]) => cites.has(k)));
    return { ...d, etiquette, noms, taches: d.taches.map(({ adresse_reprise, etape, ...t }) => t) };
  },
  'POST /app/:id/api/envoyer': async (p, c, q) => {
    const { f, compte, roles } = entrer(p, q), role = roleDe(f, c.role, roles);
    const est = (x) => x.type === 'formulaire' && x.id === c.bloc, ecran = f.publie.ecrans.find((e) => (!e.roles.length || e.roles.includes(role)) && e.blocs.some(est)), b = ecran?.blocs.find(est);
    if (!b) throw new Erreur(404, T`Ce formulaire n’existe pas.`);
    const vu = { saisies: { [b.id]: c.donnees && typeof c.donnees === 'object' ? c.donnees : {} }, role }, regles = etatRegles(f.publie, ecran, vu, b.id), interdit = envoiInterdit(f.publie, ecran, vu, b.id);
    if (interdit) throw new Erreur(400, remplacer(interdit.texte, () => '…') || T`Cet envoi n’est pas possible.`);
    const parFiche = f.publie.tables.find((t) => t.id === b.table).champs.some((k) => k.type === 'fiche'), { tables } = parFiche ? await donneesDe(f, RECENT) : {};
    const documents = {}, donnees = controler(f.publie, b, c.donnees, tables, documents, regles);
    for (const [k, d] of Object.entries(documents)) donnees[k] = ranger(f, b.table, d);
    // The content of documents only goes to n8n if an agent of the process has to read them.
    const etapes = f.publie.processus.find((x) => x.id === b.processus)?.noeuds || [], lus = etapes.some((n) => n.type === 'ia' && n.documents);
    // The addresses to notify are those of the moment, not those of the publication.
    const prevenus = etapes.some((n) => n.prevenir) ? { destinataires: comptes.destinataires(f.racine || p.id) } : {};
    return { id: (await webhook(f, b.processus || cleDirecte(b.table), { donnees, auteur: compte?.identifiant || role, ...prevenus, ...(lus ? { fichiers: Object.fromEntries(Object.entries(documents).map(([k, { nom, type, contenu }]) => [k, { nom, type, contenu }])) } : {}) })).id };
  },
  'POST /app/:id/api/decider': async (p, c, q) => {
    const { f, compte, roles } = entrer(p, q), role = roleDe(f, c.role, roles), cle = `${p.id}/${Number(c.tache)}`;
    if (!['approuvee', 'refusee'].includes(c.decision)) throw new Erreur(400, T`Décision inconnue.`);
    if (enTraitement.has(cle)) throw new Erreur(409, T`Cette tâche est déjà en cours de traitement.`);
    enTraitement.add(cle); let fait = false;
    try {
      const t = (await donneesDe(f, 0)).taches.find((x) => x.id === Number(c.tache));
      if (!t || t.statut !== 'a_traiter') throw new Erreur(409, T`Cette tâche a déjà été traitée.`);
      if (t.role !== role) throw new Erreur(403, T`Cette tâche est attribuée à un autre profil.`);
      const u = new URL(t.adresse_reprise), base = new URL(adresse); u.protocol = base.protocol; u.host = base.host;
      // Two answers at the same instant for the same record: n8n finishes the first, the second tries again.
      let r = null; for (let essai = 0; essai < 6 && !r?.ok; essai++) { if (essai) { if (!t.etape || !r) break; await new Promise((s) => setTimeout(s, 600)); } r = await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tache: t.id, decision: c.decision, commentaire: String(c.commentaire || '').slice(0, 1000), par: compte?.identifiant || role }), signal: AbortSignal.timeout(20000) }).catch(() => null); }
      remuer(f); if (!r?.ok) throw new Erreur(502, T`n8n n’a pas pu reprendre ce processus. Consultez l’onglet Exécutions de n8n.`);
      fait = true; return {};
    } finally { if (fait) setTimeout(() => enTraitement.delete(cle), 3000); else enTraitement.delete(cle); } // gives n8n time to record the decision
  },
};
const table = Object.entries(routes).map(([k, fn]) => { const [m, c] = k.split(' '); return { m, fn, re: new RegExp(`^${c.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`) }; });

/* ---------- HTTP ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const LOCALES = [`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`], ORIGINES = new Set([...LOCALES, PUBLIQUE]), HOTES = new Set([...ORIGINES].map((o) => new URL(o).host));
const corps = (req, max) => new Promise((ok, non) => {
  let t = ''; req.setEncoding('utf8');
  req.on('data', (d) => { t += d; if (t.length > max) { non(new Erreur(413, T`Envoi trop volumineux.`)); req.destroy(); } });
  req.on('end', () => { try { ok(t ? JSON.parse(t) : {}); } catch { non(new Erreur(400, T`Envoi illisible.`)); } });
});
const langueDe = (req) => { const m = /^\/app\/([a-z][a-z0-9_]{0,29})(\/|$)/.exec(req.url); const k = /^\/groupe\/([a-z][a-z0-9_]{0,29})(\/|$)/.exec(req.url); try { if (m) return lire(m[1]).publie.langue || 'fr'; if (k) return groupes.trouver(k[1]).langue; } catch { /* studio language */ } return /(?:^|;\s*)langue=en\b/.exec(req.headers.cookie || '') ? 'en' : 'fr'; };
const service = http.createServer((req, res) => avecLangue(langueDe(req), async () => {
  const json = (code, o) => {
    const t = JSON.stringify(o), serre = t.length > 2000 && /\bgzip\b/.test(req.headers['accept-encoding'] || ''), tete = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', vary: 'accept-encoding' };
    if (!serre) { res.writeHead(code, tete); res.end(t); return; }
    zlib.gzip(t, { level: 5 }, (e, b) => { res.writeHead(code, e ? tete : { ...tete, 'content-encoding': 'gzip' }); res.end(e ? t : b); });
  };
  res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'same-origin');
  if (SERVEUR) res.setHeader('strict-transport-security', 'max-age=31536000');
  res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  try {
    if (req.method === 'GET' && req.url === '/sante') return json(200, { ok: true }); // for server monitoring, reveals nothing else
    // Another site open in the browser must not be able to drive the studio.
    if (!HOTES.has(req.headers.host)) throw new Erreur(403, T`Adresse refusée.`);
    if (req.method !== 'GET' && ((req.headers.origin && !ORIGINES.has(req.headers.origin)) || !/^application\/json/.test(req.headers['content-type'] || ''))) throw new Erreur(403, T`Demande refusée.`);
    if (req.method !== 'GET' && sauvegardes.enRetour()) throw new Erreur(503, T`Le studio revient à une sauvegarde. Recommencez dans un instant.`);
    // A single address, the one n8n returns to after authorization: the session is not lost along the way.
    if (req.method === 'GET' && req.headers.host === `127.0.0.1:${PORT}` && !req.url.includes('/api/')) { res.writeHead(302, { location: `http://localhost:${PORT}${req.url.replace(/^\/+/, '/')}` }); return res.end(); }
    const u = new URL(req.url, 'http://localhost'), s = sess.lire(req, SESSION), q = { req, res, studio: s && adresse && s.adresse === adresse ? s : null };
    if (q.studio?.prolonger) q.studio.prolonger(res, '/');
    if (u.pathname === '/n8n/retour') {
      let suite = 'ok'; try { rattachable(q); await mcp.terminer(u.searchParams); } catch (e) { suite = e.message; }
      res.writeHead(302, { location: `/studio?n8n=${encodeURIComponent(suite)}` }); return res.end();
    }
    for (const r of table) { const m = r.m === req.method && r.re.exec(u.pathname); if (!m) continue;
      if (u.pathname.startsWith('/api/') && !q.studio && !LIBRES.has(`${req.method} ${u.pathname}`)) throw new Erreur(401, T`Votre session est terminée. Rechargez la page pour vous reconnecter.`);
      // Permissions are checked here, once, for all the addresses of an application.
      const app = /^\/api\/apps\/([^/]+)(.*)$/.exec(u.pathname), droit = app && droits.exiger(app[1], q.studio, droits.demande(req.method, app[2]));
      const gr = /^\/api\/groupes\/([^/]+)(.*)$/.exec(u.pathname); if (gr) groupes.exiger(gr[1], q.studio, req.method === 'GET' && !gr[2] ? 'consulter' : 'gerer');
      const x = await r.fn(m.groups || {}, req.method === 'GET' ? {} : await corps(req, /\/(envoyer|essai|importer|lire-tableau|image)$|\/donnees\//.test(u.pathname) ? 24e6 : 2e6), q);
      return json(200, droit ? { ...x, droit } : x);
    }
    if (req.method !== 'GET') throw new Erreur(404, T`Page introuvable.`);
    const doc = /^\/app\/([a-z][a-z0-9_]{0,29})\/fichier\/([0-9a-f]{36}\.(pdf|png|jpg|webp))$/.exec(u.pathname);
    if (doc) {
      const { f, compte, roles } = entrer({ id: doc[1] }, q); const ici = fs.existsSync(path.join(FICHIERS, doc[1], doc[2]));
      // A document of a shared source is kept with the source: it only opens if one of the rows this application reads cites it.
      if (compte || !ici) { const cite = async (age) => { const d = await donneesDe(f, age); return contientFichier(f.publie, compte ? donneesVisibles(f.publie, d, roles, compte.identifiant) : d, doc[2]); }; if (!await cite() && !await cite(RECENT)) throw new Erreur(404, T`Ce document n’existe plus.`); }
      const c = [doc[1], ...sources.coffres(f)].map((x) => path.join(FICHIERS, x, doc[2])).find((x) => fs.existsSync(x)); if (!c) throw new Erreur(404, T`Ce document n’existe plus.`);
      res.writeHead(200, { 'content-type': SIGNATURES.find((s) => s[1] === doc[3])[0], 'content-disposition': 'inline', 'cache-control': 'private, no-store' }); return res.end(fs.readFileSync(c));
    }
    const img = /^\/app\/([a-z][a-z0-9_]{0,29})\/image\/([0-9a-f]{36}\.(?:png|jpg|webp))$/.exec(u.pathname);
    if (img) {
      const f = lire(img[1]); // The sign-in picture is seen before signing in; the others are for the people of the application or of the studio.
      const ouverte = f.publie && !f.archivee && f.publie.images?.connexion?.fichier === img[2]; if (!ouverte && !(q.studio && droits.droitDe(f, q.studio))) entrer({ id: img[1] }, q);
      return image(img[2], f.racine || img[1], res);
    }
    const ig = /^\/groupe\/([a-z][a-z0-9_]{0,29})\/image\/([0-9a-f]{36}\.(?:png|jpg|webp))$/.exec(u.pathname);
    if (ig) { const g = groupes.trouver(ig[1]); if (g.images?.connexion?.fichier !== ig[2] && !(q.studio && groupes.voit(g, q.studio))) accueillir({ id: g.id }, q); return image(ig[2], `groupe.${g.id}`, res); }
    if (u.pathname === '/' && (u.searchParams.has('suite') || u.searchParams.has('n8n'))) { res.writeHead(302, { location: `/studio${u.search}` }); return res.end(); }
    const f = u.pathname === '/' ? 'presentation.html' : /^\/studio\/?$/.test(u.pathname) ? 'studio.html' : /^\/app\/[a-z0-9_]+\/?$/.test(u.pathname) ? 'app.html' : /^\/groupe\/[a-z0-9_]+\/?$/.test(u.pathname) ? 'groupe.html' : /^\/polices\/[A-Za-z-]+\.(ttf|woff2)$/.test(u.pathname) ? u.pathname.slice(1) : path.basename(u.pathname);
    const c = path.join(PUBLIC, f); if (!MIME[path.extname(c)] || !fs.existsSync(c)) throw new Erreur(404, T`Page introuvable.`);
    res.writeHead(200, { 'content-type': MIME[path.extname(c)], 'cache-control': f.startsWith('polices/') ? 'public, max-age=2592000' : 'no-cache' }); res.end(fs.readFileSync(c));
  } catch (e) { if (!(e instanceof Erreur)) console.error(e); if (!res.headersSent) json(e instanceof Erreur ? e.code : 500, { erreur: e instanceof Erreur ? e.message : T`Erreur interne du studio.`, ...(e instanceof Erreur ? e.plus : {}) }); }
}));
service.listen(PORT, ECOUTE, () => console.log(`Opsyla : ${PUBLIQUE}`)); sauvegardes.demarrer();
// A requested stop lets the responses in progress finish.
process.once('SIGTERM', () => { service.close(() => process.exit(0)); service.closeIdleConnections(); setTimeout(() => process.exit(0), 8000).unref(); });
