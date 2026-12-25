// Opsyla : éditeur sur /, applications publiées sur /app/<id>. N'écoute que sur cet ordinateur, sauf derrière une adresse https.
const { T, langue, avecLangue } = require('./langue');
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { normaliser, verifier, ident, cleDirecte } = require('./modele'), { publier } = require('./publier'), { concevoir, alleger, estimer } = require('./ia'), { avecIA } = require('./compilateur'), { preparerAgent, conclureAgent, configurer } = require('./agent'), voix = require('./voix'), { NOMS } = require('./fournisseurs'), { traduire } = require('../public/langue.js'), clientN8n = require('./mcp'), { choixFiche } = require('../public/rendu.js');
const { importer, Illisible } = require('./importer');
const { lireClasseur } = require('./classeur');
const { etatRegles, envoiInterdit, remplacer } = require('../public/regles.js');
const { sessions, frein, reconnaitre, compteN8n, situer } = require('./acces'), { modeleVisible, donneesVisibles, contientFichier } = require('./visible');

const PORT = Number(process.env.PORT || 8090), N8N_PROPOSE = process.env.N8N_URL || 'http://localhost:5678';
const { publique: PUBLIQUE, serveur: SERVEUR, ecoute: ECOUTE } = situer(process.env, PORT);
const DONNEES = process.env.DOSSIER_DONNEES || path.join(__dirname, '..', 'donnees'), APPS = path.join(DONNEES, 'apps'), PUBLIC = path.join(__dirname, '..', 'public');
const FICHIERS = path.join(DONNEES, 'fichiers');
fs.mkdirSync(APPS, { recursive: true });
class Erreur extends Error { constructor(code, m, plus) { super(m); this.code = code; this.plus = plus; } }

/* ---------- n8n rattaché ---------- */
const FICHE_N8N = path.join(DONNEES, 'studio.json');
let adresse = '';
try { adresse = JSON.parse(fs.readFileSync(FICHE_N8N, 'utf8')).adresse || ''; }
catch { try { if (JSON.parse(fs.readFileSync(path.join(DONNEES, 'n8n.json'), 'utf8')).acces) adresse = N8N_PROPOSE; } catch { /* première utilisation */ } }
const N8N = () => adresse;
const garderAdresse = (a) => { fs.writeFileSync(FICHE_N8N, JSON.stringify({ adresse: a }), { mode: 0o600 }); adresse = a; };
const mcp = clientN8n({ adresse: N8N, retour: `${PUBLIQUE}/n8n/retour`, fichier: path.join(DONNEES, 'n8n.json') });
const ia = require('./ia-reglages')({ fichier: path.join(DONNEES, 'ia.json'), mcp, adresseN8n: N8N });
// Le port est dans le nom : les cookies de localhost sont communs à tous les ports.
const SESSION = `studio_${PORT}`;
const sess = sessions(path.join(DONNEES, 'sessions.json'), (req) => SERVEUR && req.headers.host === new URL(PUBLIQUE).host), essais = frein(), essaisAdresse = frein(30), comptes = require('./comptes')({ dossier: path.join(DONNEES, 'comptes'), Erreur });
const lisible = (code) => (e) => { throw e instanceof Erreur ? e : new Erreur(e.code === 401 ? 428 : code, e.message === 'fetch failed' ? T`n8n ne répond pas. Vérifiez qu’il est démarré.` : e.message); };

/* ---------- fiches des applications ---------- */
const fichier = (id) => { if (!/^[a-z][a-z0-9_]{0,29}$/.test(id)) throw new Erreur(404, T`Application introuvable.`); return path.join(APPS, `${id}.json`); };
const lire = (id) => { try { const f = JSON.parse(fs.readFileSync(fichier(id), 'utf8')); f.brouillon = normaliser(f.brouillon, id); if (f.publie) f.publie = normaliser(f.publie, id); return f; } catch { throw new Erreur(404, T`Application introuvable.`); } };
const ecrire = (f) => { const c = fichier(f.brouillon.id); fs.writeFileSync(`${c}.tmp`, JSON.stringify(f, null, 1), { mode: 0o600 }); fs.renameSync(`${c}.tmp`, c); };
// Le calcul du gain ne change rien dans n8n : il ne rend pas la publication périmée. Les tarifs et le modèle, si.
const comparable = (a) => { const { gain, ...x } = a; return JSON.stringify(avecIA(x) ? x : { ...x, ia: null }); };
// Mode d'une branche : « test » laisse changer de profil, les deux autres demandent un compte de l'application.
const modeDe = (f) => (['integration', 'production'].includes(f.mode) ? f.mode : 'test');
const reelDe = (f) => !f.racine || modeDe(f) === 'production' || !!f.reel;
// Publiée dans un n8n auquel le studio n'est plus rattaché : ses identifiants n'y valent rien.
const ailleurs = (f) => !!f.n8n?.adresse && f.n8n.adresse !== adresse;
const signature = (a) => JSON.stringify(ia.resoudre(a));
const vue = (f) => ({ app: f.brouillon, version: f.version, problemes: verifier(f.brouillon), publieLe: f.publieLe || null, aJour: !!f.publie && comparable(f.publie) === comparable(f.brouillon) && (!avecIA(f.brouillon) || f.iaPubliee === signature(f.brouillon)) && (!f.racine || reelDe(f) === !!f.publieReel) && !ailleurs(f), mode: modeDe(f), utilisateurs: comptes.liste(f.racine || f.brouillon.id).length, workflows: f.n8n?.workflows || {}, ...git.resume(f) });
function creer(brut, email) {
  const base = ident(brut?.nom, 'application').slice(0, 24).replace(/_$/, ''); let id = base, n = 2;
  while (fs.existsSync(fichier(id)) || rangement.pris(id)) id = `${base}_${n++}`;
  const f = { version: 1, cle: crypto.randomBytes(24).toString('base64url'), brouillon: normaliser(brut, id), n8n: null, publie: null, acces: droits.neuf(email) };
  ecrire(f); return f;
}

// Retire un environnement de test : ses workflows sont archivés dans n8n, sa fiche disparaît. Ses tables restent dans n8n.
async function retirer(f) {
  const id = f.brouillon.id; if (!f.racine || enTraitement.has(id)) throw new Erreur(409, T`Une publication est déjà en cours.`);
  for (const w of ailleurs(f) ? [] : [...Object.values(f.n8n?.workflows || {}), f.n8n?.grille?.id].filter(Boolean)) {
    try { await mcp.appeler('unpublish_workflow', { workflowId: w }).catch((e) => { if (e.code === 401) throw e; }); await mcp.appeler('archive_workflow', { workflowId: w }); }
    catch (e) { if (!/not found|introuvable|archiv/i.test(e.message)) lisible(502)(e); }
  }
  fs.rmSync(fichier(id)); fs.rmSync(path.join(FICHIERS, id), { recursive: true, force: true });
}
const fiches = () => fs.readdirSync(APPS).filter((x) => x.endsWith('.json')).map((x) => lire(x.slice(0, -5)));
const git = require('./versions')({ dossier: path.join(DONNEES, 'depots'), Erreur, lire, ecrire, existe: (id) => fs.existsSync(fichier(id)), fiches, retirer, aJour: (f) => vue(f).aJour, modeDe, reelDe });

/* ---------- applications publiées ---------- */
async function webhook(f, chemin, corps) {
  if (ailleurs(f)) throw new Erreur(409, T`Cette application a été publiée dans un autre n8n. Publiez-la de nouveau.`);
  let r, j;
  try {
    r = await fetch(`${adresse}/webhook/studio/${f.publie.id}/${chemin}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-studio-cle': f.cle }, body: JSON.stringify(corps || {}), signal: AbortSignal.timeout(20000) });
    j = await r.json();
  } catch { throw new Erreur(502, T`n8n ne répond pas. Vérifiez qu’il est démarré.`); }
  if (!r.ok || !j?.ok) throw new Erreur(502, T`Le processus n8n n’a pas abouti. Consultez l’onglet Exécutions de n8n.`, { statut: r.status });
  return j;
}
const publiee = (id) => { const f = lire(id); if (!f.publie) throw new Erreur(404, T`Cette application n’est pas encore publiée.`); if (f.archivee) throw new Erreur(403, T`Cette application est archivée. Adressez-vous à la personne qui la gère.`); return f; };
const roleDe = (f, r, permis = f.publie.roles) => { if (!permis.includes(r)) throw new Erreur(400, T`Profil inconnu.`); return r; };
// Qui ouvre cette application ? En test, une personne connectée au studio. Sinon, un compte de l'application.
const vitrine = ({ nom, description, couleur, modele, langue: l, format }) => ({ nom, description, couleur, modele, langue: l, format });
function entrer(p, q, provisoirePermis) {
  const f = publiee(p.id), racine = f.racine || p.id;
  if (modeDe(f) === 'test') { if (!q.studio) throw new Erreur(401, T`Cette application est en test. Connectez-vous au studio pour l’essayer.`, { studio: true }); droits.exiger(p.id, q.studio, 'consulter'); return { f, racine }; }
  const u = comptes.actuel(racine, sess.lire(q.req, `app_${p.id}`)); if (!u) throw new Erreur(401, T`Connectez-vous pour continuer.`, { connexion: vitrine(f.publie) });
  if (u.provisoire && !provisoirePermis) throw new Erreur(401, T`Choisissez votre mot de passe pour continuer.`, { connexion: vitrine(f.publie), provisoire: true });
  const roles = f.publie.roles.filter((r) => u.roles.includes(r));
  if (!roles.length && !provisoirePermis) throw new Erreur(403, T`Votre compte n’a plus de profil dans cette application. Adressez-vous à la personne qui la gère.`, { connexion: vitrine(f.publie), ferme: true });
  return { f, racine, compte: u, roles };
}
async function donneesDe(f) {
  const { taches__: taches, journal__: journal, passages__: passages, ia__: usages = [], ...tables } = (await webhook(f, 'lire__')).tables;
  return { tables, taches, journal, passages, usages };
}
// Un document est reconnu à ses premiers octets, pas au nom ou au type annoncés par le navigateur.
const SIGNATURES = [['application/pdf', 'pdf', /^%PDF-/], ['image/png', 'png', /^\x89PNG\r\n/], ['image/jpeg', 'jpg', /^\xff\xd8\xff/], ['image/webp', 'webp', /^RIFF[\s\S]{4}WEBP/]];
function document(v, nom) {
  const o = Buffer.from(String(v?.contenu || ''), 'base64'), s = SIGNATURES.find(([, , re]) => re.test(o.subarray(0, 16).toString('latin1')));
  if (!s) throw new Erreur(400, T`« ${nom} » accepte un PDF ou une image (PNG, JPEG, WebP).`);
  if (o.length > 8e6) throw new Erreur(413, T`Le document de « ${nom} » dépasse 8 Mo.`);
  const base = String(v.nom || 'document').replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').trim().slice(0, 80) || 'document';
  return { octets: o, type: s[0], nom: `${base}.${s[1]}`, contenu: o.toString('base64') };
}
function ranger(id, d) { const j = `${crypto.randomBytes(18).toString('hex')}.${d.nom.split('.').pop()}`, c = path.join(FICHIERS, id); fs.mkdirSync(c, { recursive: true, mode: 0o700 }); fs.writeFileSync(path.join(c, j), d.octets, { mode: 0o600 }); return `${j}/${d.nom}`; }
const { completer, verifierLignes } = require('../public/calculs.js');
function controler(app, bloc, saisie, tables, documents, regles) {
  const t = app.tables.find((x) => x.id === bloc.table), propre = {};
  for (const c of t.champs.filter((k) => !bloc.champs.length || bloc.champs.includes(k.id))) {
    // Un champ que les règles masquent n'est pas enregistré ; un champ qu'elles rendent obligatoire est exigé.
    const ref = `${bloc.id}.${c.id}`; let v = regles.caches.has(ref) ? undefined : saisie?.[c.id]; const mauvais = () => new Erreur(400, T`Vérifiez « ${c.nom} ».`);
    if (c.formule) continue; // calculé plus bas, jamais reçu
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
// Un usage par mois et le nombre de dossiers réellement passés par un processus : la base du calcul du gain.
async function mesurer(f) {
  if (!f.publie) return { publiee: false, dossiers: 0, mois: [], cout: 0, appels: 0 };
  const d = await donneesDe(f), suivies = new Set(f.publie.processus.filter((p) => p.noeuds.length > 1).map((p) => p.table)), parMois = {};
  for (const [t, ls] of Object.entries(d.tables)) if (suivies.has(t)) for (const l of ls) { const m = String(l.createdAt).slice(0, 7); parMois[m] = (parMois[m] || 0) + 1; }
  const ce = new Date().toISOString().slice(0, 7);
  return { publiee: true, dossiers: Object.values(parMois).reduce((a, b) => a + b, 0), mois: Object.entries(parMois).sort(), appels: d.usages.length, cout: d.usages.reduce((s, u) => s + (Number(u.cout) || 0), 0), coutDuMois: d.usages.filter((u) => u.mois === ce).reduce((s, u) => s + (Number(u.cout) || 0), 0) };
}
const enTraitement = new Set();
const droits = require('./droits')({ fichier: path.join(DONNEES, 'equipe.json'), Erreur, lire, ecrire });
const rangement = require('./rangement')({ donnees: DONNEES, Erreur, lire, ecrire, creer, fiches, ailleurs, enTraitement, lisible, appeler: (...a) => mcp.appeler(...a) });
const suivi = require('./suivi')({ Erreur, lire, modeDe, ailleurs, donneesDe, noms: (r) => comptes.noms(r), adresse: N8N });
const grille = require('./grille')({ Erreur, lire, ecrire, modeDe, ailleurs, webhook, donneesDe, noms: (r) => comptes.noms(r), document, ranger, enTraitement, appeler: (...a) => mcp.appeler(...a) });

function resumeListe(f, toutes, compte) {
  const b = f.brouillon, { ia: _ia, gain: _gain, processus: _p, ...apercu } = b;
  return { id: b.id, nom: b.nom, description: b.description, couleur: b.couleur, publiee: !!f.publie, archivee: f.archivee || null, droit: droits.droitDe(f, compte), mode: modeDe(f), apercu, ecrans: b.ecrans.length, processus: b.processus.length, branches: toutes.filter((x) => x.racine === b.id).length, maj: fs.statSync(fichier(b.id)).mtimeMs };
}
// Une étape ajoutée par l'IA : tout le schéma est rangé. Sinon, chacune garde sa place.
function garderPlaces(neuve, ancienne) {
  for (const p of neuve.processus) {
    const a = ancienne.processus?.find((x) => x.id === p.id);
    if (a && p.noeuds.every((n) => a.noeuds.some((k) => k.id === n.id))) for (const n of p.noeuds) { const k = a.noeuds.find((q) => q.id === n.id); n.x = k.x; n.y = k.y; }
  }
  return neuve;
}
const rattachable = (q) => { if (!q.studio?.gestion) throw new Erreur(403, T`Seul un propriétaire ou un administrateur de n8n peut faire ce changement.`); };
const permisDe = (f) => [...new Set([...f.brouillon.roles, ...(f.publie?.roles || [])])];
const travaux = require('./travaux')({
  fichier: path.join(DONNEES, 'travaux.json'), Erreur, lire, ecrire, creer, vue, concevoir: (demande, app) => concevoir(ia, demande, app),
  normaliser: (app, base, id) => (base ? garderPlaces(normaliser({ ...app, ia: base.ia, gain: base.gain, voix: base.voix, langue: app.langue || base.langue }, base.id), base) : normaliser(app, id)),
});
// Une adresse qui se trompe trop souvent attend, quel que soit le compte essayé. Derrière le relais https, il donne la vraie adresse.
const adresseDe = (req) => (SERVEUR && String(req.headers['x-forwarded-for'] || '').split(',').pop().trim()) || req.socket.remoteAddress || '';
const freiner = (q, cle) => { try { essais.verifier(cle); essaisAdresse.verifier(adresseDe(q.req)); } catch (e) { throw new Erreur(429, e.message); } };
const rate = (q, cle) => { essais.echec(cle); essaisAdresse.echec(adresseDe(q.req)); };
// Sur un serveur, le premier venu ne choisit pas le n8n : c'est celui du démarrage.
const n8nVoulu = (c) => (SERVEUR ? N8N_PROPOSE : String(c.adresse || '').trim());
// Une demande à l'IA suit les droits du moment, même s'ils ont changé depuis.
const surTravail = (p, q) => { const a = travaux.cible(q.studio.email, p.id); if (a) droits.exiger(a, q.studio, 'modifier'); return q.studio.email; };
const personnes = (id) => { const f = lire(id); return { f, racine: f.racine || id }; };
// Ouvertes sans connexion : tout le reste de /api demande une session du studio.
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
  // Détacher ne supprime rien dans n8n : rattacher le même n8n retrouve les applications publiées.
  'POST /api/n8n/detacher': (_, __, q) => { rattachable(q); for (const f of fiches()) if (f.n8n && !f.n8n.adresse) { f.n8n.adresse = adresse; ecrire(f); } mcp.oublier(); ia.oublier(); garderAdresse(''); sess.fermerTout(SESSION); return {}; },
  'GET /api/apps/:id/utilisateurs': (p) => { const { f, racine } = personnes(p.id); return { nom: f.brouillon.nom, roles: f.brouillon.roles, utilisateurs: comptes.liste(racine), ...git.resume(f), mode: modeDe(f) }; },
  'POST /api/apps/:id/utilisateurs': (p, c) => { const { f, racine } = personnes(p.id); return comptes.creer(racine, c, permisDe(f)); },
  'PUT /api/apps/:id/utilisateurs/:u': (p, c) => { const { f, racine } = personnes(p.id); return comptes.modifier(racine, p.u, c, permisDe(f)); },
  'POST /api/apps/:id/utilisateurs/:u/motdepasse': (p) => comptes.reinitialiser(personnes(p.id).racine, p.u),
  'POST /api/apps/:id/utilisateurs/:u/supprimer': (p) => comptes.supprimer(personnes(p.id).racine, p.u),
  'POST /api/apps/:id/mode': (p, c) => {
    const { f, racine } = personnes(p.id); if (!['test', 'integration', 'production'].includes(c.mode)) throw new Erreur(400, T`Mode inconnu.`);
    if (c.mode !== 'test' && !comptes.liste(racine).some((u) => u.actif)) throw new Erreur(400, T`Ajoutez d’abord un utilisateur : dans ce mode, il faut un compte pour ouvrir l’application.`, { utilisateurs: true });
    f.mode = c.mode; ecrire(f); return { mode: f.mode, aJour: vue(f).aJour };
  },
  'GET /api/apps/:id/droits': (p) => droits.montrer(p.id),
  'POST /api/apps/:id/droits': (p, c, q) => droits.regler(p.id, c, q.studio),
  'GET /api/etat': (_, __, q) => ({ ia: ia.lire(), n8n: mcp.connecte(), n8nUrl: adresse, apps: fiches().map((f, _i, l) => (f.racine || !droits.droitDe(f, q.studio) ? null : resumeListe(f, l, q.studio))).filter(Boolean).sort((a, b) => b.maj - a.maj) }),
  'POST /api/apps': (_, c, q) => ({ ...vue(creer(c.app, q.studio.email)), droit: 'gerer' }),
  'POST /api/apps/:id/dupliquer': (p, _, q) => rangement.dupliquer(p.id, q.studio.email),
  'POST /api/apps/:id/archiver': (p) => rangement.archiver(p.id),
  'POST /api/apps/:id/remettre': (p) => rangement.remettre(p.id),
  'POST /api/apps/:id/supprimer': (p, c) => rangement.supprimer(p.id, c.nom),
  // Lit les fichiers d'un autre système et rend une proposition. Rien n'est enregistré : l'application naît avec POST /api/apps.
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
  // « version » évite qu'un onglet resté ouvert écrase un travail plus récent.
  'PUT /api/apps/:id': (p, c) => {
    const f = lire(p.id); if (c.version !== f.version) throw new Erreur(409, T`Cette application a été modifiée ailleurs. Rechargez la page.`);
    f.brouillon = normaliser(c.app, p.id); f.version++; ecrire(f); return vue(f);
  },
  // Les demandes à l'IA continuent sans la page qui les a envoyées.
  'GET /api/ia/travaux': (_, __, q) => ({ travaux: travaux.lister(q.studio.email) }),
  'POST /api/ia/travaux': (_, c, q) => { if (c.app) droits.exiger(String(c.app), q.studio, 'modifier'); return travaux.commencer(q.studio.email, c); },
  'POST /api/ia/travaux/:id/appliquer': (p, _, q) => ({ ...travaux.appliquer(surTravail(p, q), p.id), droit: droits.droitDe(lire(travaux.cible(q.studio.email, p.id)), q.studio) }),
  'GET /api/ia/travaux/:id/proposition': (p, _, q) => travaux.proposition(surTravail(p, q), p.id),
  'POST /api/ia/travaux/:id/refuser': (p, _, q) => travaux.refuser(q.studio.email, p.id),
  'POST /api/ia/travaux/:id/annuler': (p, _, q) => travaux.annuler(surTravail(p, q), p.id),
  'POST /api/ia/travaux/:id/relancer': (p, _, q) => travaux.relancer(surTravail(p, q), p.id),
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
  // Essai d'un agent sur un dossier inventé : même demande que dans n8n, rien n'est enregistré.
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
  'GET /api/apps/:id/mesures': (p) => mesurer(lire(p.id)),
  'GET /api/voix': async () => ({ voix: await voix.voix().catch(() => []) }),
  'POST /api/voix': (_, c) => voix.clip(c).catch(lisible(400)),
  'POST /api/apps/:id/publier': async (p, _, q) => {
    const f = lire(p.id); if (modeDe(f) !== 'test') droits.exiger(p.id, q.studio, 'gerer'); // en test, « modifier » suffit
    if (enTraitement.has(p.id)) throw new Erreur(409, T`Une publication est déjà en cours.`);
    if (f.archivee || (f.racine && lire(f.racine).archivee)) throw new Erreur(409, T`Cette application est archivée. Remettez-la en service depuis l’accueil, puis publiez.`);
    enTraitement.add(p.id);
    const app = f.brouillon, n8n = f.n8n && !ailleurs(f) ? f.n8n : { workflows: {} }; n8n.adresse = adresse;
    const memoriser = (x) => { const g = lire(p.id); g.n8n = n8n; Object.assign(g, x); ecrire(g); return g; };
    try { const commit = await git.tracer(p.id); await publier(git.pourPublier(f), n8n, { appeler: mcp.appeler, cle: f.cle, ia: ia.pour, destinataires: comptes.destinataires(f.racine || p.id), lien: `${PUBLIQUE}/app/${p.id}` }); const g = memoriser({ publie: app, iaPubliee: signature(app), publieLe: new Date().toISOString(), publieReel: reelDe(f), publieCommit: commit });
      return { ...vue(g), exclus: modeDe(g) === 'test' ? [] : comptes.liste(g.racine || p.id).filter((u) => u.actif && !u.roles.some((r) => app.roles.includes(r))).map((u) => u.nom) }; }
    catch (e) { memoriser({}); throw new Erreur(e.code === 401 ? 428 : 502, e.message === 'fetch failed' ? T`n8n ne répond pas. Vérifiez qu’il est démarré.` : e.message); }
    finally { enTraitement.delete(p.id); }
  },
  'POST /api/n8n/connecter': async (_, __, q) => (rattachable(q), { adresse: await mcp.commencer().catch((e) => { throw new Erreur(502, e.message.startsWith('n8n') ? e.message : T`n8n ne répond pas. Vérifiez qu’il est démarré.`); }) }),
  'GET /app/:id/api/modele': (p, _, q) => {
    const { f, compte, roles } = entrer(p, q), mode = modeDe(f), publie = compte ? modeleVisible(f.publie, roles) : f.publie;
    return { mode, branche: f.racine ? f.branche : null, reel: !f.racine || !!f.publieReel, compte: compte && { nom: compte.nom, identifiant: compte.identifiant }, app: { ...publie, ia: undefined, gain: undefined, processus: publie.processus.map(({ id, nom, table }) => ({ id, nom, table })) } };
  },
  'POST /app/:id/api/connexion': async (p, c, q) => {
    const f = publiee(p.id), racine = f.racine || p.id, cle = `${racine}/${String(c.identifiant || '').trim().toLowerCase().slice(0, 100)}`; if (modeDe(f) === 'test') throw new Erreur(409, T`Rechargez la page.`);
    freiner(q, cle);
    const u = await comptes.verifier(racine, c.identifiant, c.motDePasse); if (!u) { rate(q, cle); throw new Erreur(401, T`Identifiant ou mot de passe incorrect.`); }
    essais.reussite(cle); sess.ouvrir(q.res, `app_${p.id}`, `/app/${p.id}`, { compte: u.id, marque: u.marque }); return { provisoire: u.provisoire };
  },
  'POST /app/:id/api/motdepasse': async (p, c, q) => {
    const { racine, compte } = entrer(p, q, true); if (!compte) throw new Erreur(409, T`Rechargez la page.`); const cle = `${racine}/${compte.identifiant}`;
    try { essais.verifier(cle); } catch (e) { throw new Erreur(429, e.message); }
    if (!await comptes.verifier(racine, compte.identifiant, c.actuel)) { essais.echec(cle); throw new Erreur(400, T`Le mot de passe actuel n’est pas le bon.`); }
    if (c.nouveau === c.actuel) throw new Erreur(400, T`Choisissez un mot de passe différent de l’actuel.`);
    const u = await comptes.changer(racine, compte.id, c.nouveau); sess.ouvrir(q.res, `app_${p.id}`, `/app/${p.id}`, { compte: u.id, marque: u.marque }); return {};
  },
  'POST /app/:id/api/deconnexion': (p, _, q) => { sess.fermer(q.req, q.res, `app_${p.id}`, `/app/${p.id}`); return {}; },
  'GET /app/:id/api/donnees': async (p, _, q) => {
    const { f, racine, compte, roles } = entrer(p, q), { usages, passages, ...tout } = await donneesDe(f), d = compte ? donneesVisibles(f.publie, tout, roles, compte.identifiant) : tout;
    const cites = new Set([...Object.values(d.tables).flat().map((l) => l.auteur), ...d.journal.map((j) => j.acteur)]), noms = Object.fromEntries(Object.entries(comptes.noms(racine)).filter(([k]) => cites.has(k)));
    return { ...d, noms, taches: d.taches.map(({ adresse_reprise, etape, ...t }) => t) };
  },
  'POST /app/:id/api/envoyer': async (p, c, q) => {
    const { f, compte, roles } = entrer(p, q), role = roleDe(f, c.role, roles);
    const est = (x) => x.type === 'formulaire' && x.id === c.bloc, ecran = f.publie.ecrans.find((e) => (!e.roles.length || e.roles.includes(role)) && e.blocs.some(est)), b = ecran?.blocs.find(est);
    if (!b) throw new Erreur(404, T`Ce formulaire n’existe pas.`);
    const vu = { saisies: { [b.id]: c.donnees && typeof c.donnees === 'object' ? c.donnees : {} }, role }, regles = etatRegles(f.publie, ecran, vu, b.id), interdit = envoiInterdit(f.publie, ecran, vu, b.id);
    if (interdit) throw new Erreur(400, remplacer(interdit.texte, () => '…') || T`Cet envoi n’est pas possible.`);
    const parFiche = f.publie.tables.find((t) => t.id === b.table).champs.some((k) => k.type === 'fiche'), { tables } = parFiche ? await donneesDe(f) : {};
    const documents = {}, donnees = controler(f.publie, b, c.donnees, tables, documents, regles);
    for (const [k, d] of Object.entries(documents)) donnees[k] = ranger(f.publie.id, d);
    // Le contenu des documents ne part vers n8n que si un agent du processus doit les lire.
    const etapes = f.publie.processus.find((x) => x.id === b.processus)?.noeuds || [], lus = etapes.some((n) => n.type === 'ia' && n.documents);
    // Les adresses à prévenir sont celles du moment, pas celles de la publication.
    const prevenus = etapes.some((n) => n.prevenir) ? { destinataires: comptes.destinataires(f.racine || p.id) } : {};
    return { id: (await webhook(f, b.processus || cleDirecte(b.table), { donnees, auteur: compte?.identifiant || role, ...prevenus, ...(lus ? { fichiers: Object.fromEntries(Object.entries(documents).map(([k, { nom, type, contenu }]) => [k, { nom, type, contenu }])) } : {}) })).id };
  },
  'POST /app/:id/api/decider': async (p, c, q) => {
    const { f, compte, roles } = entrer(p, q), role = roleDe(f, c.role, roles), cle = `${p.id}/${Number(c.tache)}`;
    if (!['approuvee', 'refusee'].includes(c.decision)) throw new Erreur(400, T`Décision inconnue.`);
    if (enTraitement.has(cle)) throw new Erreur(409, T`Cette tâche est déjà en cours de traitement.`);
    enTraitement.add(cle); let fait = false;
    try {
      const t = (await donneesDe(f)).taches.find((x) => x.id === Number(c.tache));
      if (!t || t.statut !== 'a_traiter') throw new Erreur(409, T`Cette tâche a déjà été traitée.`);
      if (t.role !== role) throw new Erreur(403, T`Cette tâche est attribuée à un autre profil.`);
      const u = new URL(t.adresse_reprise), base = new URL(adresse); u.protocol = base.protocol; u.host = base.host;
      // Deux réponses au même instant pour un même dossier : n8n termine la première, la seconde réessaie.
      let r = null; for (let essai = 0; essai < 6 && !r?.ok; essai++) { if (essai) { if (!t.etape || !r) break; await new Promise((s) => setTimeout(s, 600)); } r = await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tache: t.id, decision: c.decision, commentaire: String(c.commentaire || '').slice(0, 1000), par: compte?.identifiant || role }), signal: AbortSignal.timeout(20000) }).catch(() => null); }
      if (!r?.ok) throw new Erreur(502, T`n8n n’a pas pu reprendre ce processus. Consultez l’onglet Exécutions de n8n.`);
      fait = true; return {};
    } finally { if (fait) setTimeout(() => enTraitement.delete(cle), 3000); else enTraitement.delete(cle); } // laisse à n8n le temps de noter la décision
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
const langueDe = (req) => { const m = /^\/app\/([a-z][a-z0-9_]{0,29})(\/|$)/.exec(req.url); try { if (m) return lire(m[1]).publie.langue || 'fr'; } catch { /* langue du studio */ } return /(?:^|;\s*)langue=en\b/.exec(req.headers.cookie || '') ? 'en' : 'fr'; };
const service = http.createServer((req, res) => avecLangue(langueDe(req), async () => {
  const json = (code, o) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
  res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'same-origin');
  if (SERVEUR) res.setHeader('strict-transport-security', 'max-age=31536000');
  res.setHeader('content-security-policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  try {
    if (req.method === 'GET' && req.url === '/sante') return json(200, { ok: true }); // pour la surveillance du serveur, ne dit rien d'autre
    // Un autre site ouvert dans le navigateur ne doit pas pouvoir piloter le studio.
    if (!HOTES.has(req.headers.host)) throw new Erreur(403, T`Adresse refusée.`);
    if (req.method !== 'GET' && ((req.headers.origin && !ORIGINES.has(req.headers.origin)) || !/^application\/json/.test(req.headers['content-type'] || ''))) throw new Erreur(403, T`Demande refusée.`);
    // Une seule adresse, celle où n8n renvoie après l'autorisation : la connexion n'est pas perdue en route.
    if (req.method === 'GET' && req.headers.host === `127.0.0.1:${PORT}` && !req.url.includes('/api/')) { res.writeHead(302, { location: `http://localhost:${PORT}${req.url.replace(/^\/+/, '/')}` }); return res.end(); }
    const u = new URL(req.url, 'http://localhost'), s = sess.lire(req, SESSION), q = { req, res, studio: s && adresse && s.adresse === adresse ? s : null };
    if (q.studio?.prolonger) q.studio.prolonger(res, '/');
    if (u.pathname === '/n8n/retour') {
      let suite = 'ok'; try { rattachable(q); await mcp.terminer(u.searchParams); } catch (e) { suite = e.message; }
      res.writeHead(302, { location: `/?n8n=${encodeURIComponent(suite)}` }); return res.end();
    }
    for (const r of table) { const m = r.m === req.method && r.re.exec(u.pathname); if (!m) continue;
      if (u.pathname.startsWith('/api/') && !q.studio && !LIBRES.has(`${req.method} ${u.pathname}`)) throw new Erreur(401, T`Votre session est terminée. Rechargez la page pour vous reconnecter.`);
      // Les droits sont vérifiés ici, une seule fois, pour toutes les adresses d'une application.
      const app = /^\/api\/apps\/([^/]+)(.*)$/.exec(u.pathname), droit = app && droits.exiger(app[1], q.studio, droits.demande(req.method, app[2]));
      const x = await r.fn(m.groups || {}, req.method === 'GET' ? {} : await corps(req, /\/(envoyer|essai|importer|lire-tableau)$|\/donnees\//.test(u.pathname) ? 24e6 : 2e6), q);
      return json(200, droit ? { ...x, droit } : x);
    }
    if (req.method !== 'GET') throw new Erreur(404, T`Page introuvable.`);
    const doc = /^\/app\/([a-z][a-z0-9_]{0,29})\/fichier\/([0-9a-f]{36}\.(pdf|png|jpg|webp))$/.exec(u.pathname);
    if (doc) {
      const { f, compte, roles } = entrer({ id: doc[1] }, q); if (compte && !contientFichier(f.publie, donneesVisibles(f.publie, await donneesDe(f), roles, compte.identifiant), doc[2])) throw new Erreur(404, T`Ce document n’existe plus.`);
      const c = path.join(FICHIERS, doc[1], doc[2]); if (!fs.existsSync(c)) throw new Erreur(404, T`Ce document n’existe plus.`);
      res.writeHead(200, { 'content-type': SIGNATURES.find((s) => s[1] === doc[3])[0], 'content-disposition': 'inline', 'cache-control': 'private, no-store' }); return res.end(fs.readFileSync(c));
    }
    const f = u.pathname === '/' ? 'studio.html' : /^\/app\/[a-z0-9_]+\/?$/.test(u.pathname) ? 'app.html' : /^\/polices\/[A-Za-z-]+\.(ttf|woff2)$/.test(u.pathname) ? u.pathname.slice(1) : path.basename(u.pathname);
    const c = path.join(PUBLIC, f); if (!MIME[path.extname(c)] || !fs.existsSync(c)) throw new Erreur(404, T`Page introuvable.`);
    res.writeHead(200, { 'content-type': MIME[path.extname(c)], 'cache-control': f.startsWith('polices/') ? 'public, max-age=2592000' : 'no-cache' }); res.end(fs.readFileSync(c));
  } catch (e) { if (!(e instanceof Erreur)) console.error(e); if (!res.headersSent) json(e instanceof Erreur ? e.code : 500, { erreur: e instanceof Erreur ? e.message : T`Erreur interne du studio.`, ...(e instanceof Erreur ? e.plus : {}) }); }
}));
service.listen(PORT, ECOUTE, () => console.log(`Opsyla : ${PUBLIQUE}`));
// Un arrêt demandé laisse finir les réponses en cours.
process.once('SIGTERM', () => { service.close(() => process.exit(0)); service.closeIdleConnections(); setTimeout(() => process.exit(0), 8000).unref(); });
