// Full trial of sign-in, accounts and modes: a separate studio (8099), simulated n8n (5699), empty folder.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const S = import.meta.dirname, R = path.join(S, '..'), D = path.join(S, 'sortie', 'd98'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(path.join(D, 'apps'), { recursive: true });
const env = { ...process.env, PORT: '8099', DOSSIER_DONNEES: D, N8N_URL: 'http://localhost:5699', FAUX: '5699' }, faux = spawn('node', [path.join(S, 'fauxn8n.mjs')], { env, stdio: 'inherit' });
let st; const lancer = async () => { st = spawn('node', ['serveur/server.js'], { cwd: R, env, stdio: 'inherit' }); await new Promise((s) => setTimeout(s, 900)); };
await lancer();
let ko = 0; const v = (q, ok, x) => { if (!ok) ko++; console.log(ok ? 'ok   ' : 'FAIL ', q, ok ? '' : JSON.stringify(x)); };
function client() { const jar = {}; const f = async (m, c, b) => { const chemin = c.startsWith('/') ? c : `/api/${c}`, r = await fetch(`http://localhost:8099${chemin}`, { method: m, redirect: 'manual', headers: { ...(m === 'GET' ? {} : { 'content-type': 'application/json' }), cookie: Object.entries(jar).filter(([, x]) => chemin.startsWith(x.p)).map(([k, x]) => `${k}=${x.v}`).join('; ') }, body: m === 'GET' ? undefined : JSON.stringify(b || {}) });
  for (const s of r.headers.getSetCookie()) { const [, k, val] = /^([^=]+)=([^;]*)/.exec(s); if (/Max-Age=0/.test(s)) delete jar[k]; else jar[k] = { v: val, p: /Path=([^;]+)/.exec(s)[1], brut: s }; }
  const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* page */ } return { code: r.status, loc: r.headers.get('location'), ...j }; }; f.jar = jar; return f; }
const chef = client(), A = { email: 'chef@example.test', motDePasse: 'Essai-chef-1', adresse: 'localhost:5699' }; let r;
try {
  r = await chef('GET', 'session'); v('at first, no n8n', r.n8n === '' && !r.compte && r.propose, r);
  for (const [m, c] of [['GET', 'etat'], ['POST', 'apps'], ['GET', 'apps/x'], ['POST', 'n8n/connecter'], ['POST', 'n8n/detacher'], ['PUT', 'ia/reglages'], ['GET', 'apps/x/utilisateurs'], ['POST', 'ia/travaux'], ['GET', 'ia/travaux'], ['GET', 'apps/x/donnees']]) { r = await chef(m, c); v(`without signing in, ${m} ${c} refused`, r.code === 401, r); }
  r = await chef('POST', 'n8n/reconnaitre', { adresse: 'localhost:8099' }); v('an address that is not n8n is refused', r.code === 400, r);
  r = await chef('POST', 'n8n/reconnaitre', { adresse: 'localhost:5699/home/workflows' }); v('address recognized and cleaned', r.adresse === 'http://localhost:5699', r);
  r = await chef('POST', 'connexion', { ...A, motDePasse: 'faux' }); v('wrong password refused', r.code === 401 && !chef.jar.studio_8099, r);
  r = await chef('POST', 'connexion', { ...A, email: 'membre@example.test', motDePasse: 'Essai-membre-1' }); v('a plain member cannot link', r.code === 403, r);
  r = await chef('POST', 'connexion', A); v('the owner links and enters', r.code === 200 && r.relie === false, r);
  v('protected cookie', /HttpOnly; SameSite=Lax/.test(chef.jar.studio_8099.brut), chef.jar);
  r = await chef('POST', 'n8n/connecter'); r = await fetch(r.adresse, { redirect: 'manual' }); r = await chef('GET', r.headers.get('location').replace('http://localhost:8099', '')); v('authorization given', r.loc === '/studio?n8n=ok', r);
  r = await chef('GET', 'session'); v('studio linked', r.relie && r.compte.gestion && r.compte.prenom === 'Camille Essai', r);
  const membre = client(); r = await membre('POST', 'connexion', { email: 'membre@example.test', motDePasse: 'Essai-membre-1' }); v('a member enters afterwards', r.code === 200, r);
  r = await membre('POST', 'n8n/detacher'); v('a member cannot unlink', r.code === 403, r); r = await membre('PUT', 'ia/reglages', {}); v('a member cannot set up the AI', r.code === 403, r);
  const dbl = client(), DB = { email: 'double@example.test', motDePasse: 'Essai-double-1' }; r = await dbl('POST', 'connexion', DB); v('two-factor code requested', r.code === 401 && r.double, r);
  r = await dbl('POST', 'connexion', { ...DB, code: '000000' }); v('wrong code refused', r.code === 401, r); r = await dbl('POST', 'connexion', { ...DB, code: '123456' }); v('right code accepted', r.code === 200, r);
  const pir = client(); for (let i = 0; i < 5; i++) r = await pir('POST', 'connexion', { email: 'x@example.test', motDePasse: `n${i}` }); r = await pir('POST', 'connexion', { email: 'x@example.test', motDePasse: 'n' }); v('repeated attempts slowed down', r.code === 429, r);
  const tout = fs.readdirSync(D).filter((x) => x.endsWith('.json')).map((x) => fs.readFileSync(path.join(D, x), 'utf8')).join(''); v('neither password nor session token in clear', !/Essai-(chef|membre|double)/.test(tout) && !tout.includes(chef.jar.studio_8099.v));
  r = await (await fetch('http://localhost:5699/vu')).json(); v('n8n sessions closed again', r.logouts >= 4, r);

  const src = JSON.parse(fs.readFileSync(path.join(R, 'exemples/incidents.json'), 'utf8'));
  src.ecrans.find((e) => e.id === 'suivi').blocs.find((b) => b.type === 'liste').miens = true;
  src.tables.push({ id: 'paie', nom: 'Paie', champs: [{ id: 'montant', nom: 'Montant', type: 'texte', requis: false }] }); src.ecrans.push({ id: 'paie_e', nom: 'Paie', roles: ['Direction'], blocs: [{ id: 'fp', type: 'formulaire', table: 'paie', champs: [], processus: '', texte: 'Envoyer' }, { id: 'lp', type: 'liste', table: 'paie' }] });
  r = await chef('POST', 'apps', { app: src }); const id = r.app.id; r = await chef('POST', `apps/${id}/publier`); v('publication', r.code === 200, r);
  const pub = client(), ap = (c) => `/app/${id}/api/${c}`; r = await pub('GET', ap('modele')); v('in test, the studio is required', r.code === 401 && r.studio, r);
  r = await chef('GET', ap('modele')); v('in test, every profile', r.mode === 'test' && r.app.roles.length === 3 && !r.compte, r);
  r = await chef('POST', `apps/${id}/mode`, { mode: 'production' }); v('no production without an account', r.code === 400 && r.utilisateurs, r);
  const neuf = async (identifiant, nom, roles) => chef('POST', `apps/${id}/utilisateurs`, { identifiant, nom, roles });
  r = await neuf('a b', 'X', ['Occupant']); v('invalid identifier refused', r.code === 400, r); r = await neuf('zed', 'X', ['Pirate']); v('unknown profile refused', r.code === 400, r);
  const occ = await neuf('Occ.Un@example.test', 'Alix Occupant', ['Occupant']), occ2 = await neuf('occ2', 'Lou Occupant', ['Occupant']), res = await neuf('resp', 'Charlie Resp', ['Responsable technique']), dir = await neuf('dir', 'Maxime Dir', ['Direction']);
  v('users created, password given once', occ.motDePasse?.length > 12 && occ.utilisateur.identifiant === 'occ.un@example.test' && !('hache' in occ.utilisateur), occ);
  r = await neuf('OCC2', 'Double', ['Occupant']); v('duplicate identifier refused', r.code === 409, r);
  r = await chef('POST', `apps/${id}/mode`, { mode: 'production' }); v('switch to production', r.mode === 'production', r);
  r = await chef('GET', ap('modele')); v('the studio account does not open production', r.code === 401 && r.connexion?.nom === src.nom, r);
  v('the sign-in page says nothing about accounts', !/occ|Alix|roles|Occupant/.test(JSON.stringify(r)), r);
  r = await pub('GET', ap('donnees')); v('data closed without an account', r.code === 401 && !r.tables, r);
  const x1 = await pub('POST', ap('connexion'), { identifiant: 'inconnu', motDePasse: 'x' }), x2 = await pub('POST', ap('connexion'), { identifiant: 'resp', motDePasse: 'x' }); v('same answer, whether the account exists or not', x1.code === 401 && x1.erreur === x2.erreur, [x1, x2]);
  const entrer = async (c, i, mdp) => { let z = await c('POST', ap('connexion'), { identifiant: i, motDePasse: mdp }); if (z.provisoire) { const d = await c('GET', ap('donnees')); v(`${i}: nothing before changing the password`, d.code === 401 && d.provisoire, d); z = await c('POST', ap('motdepasse'), { actuel: mdp, nouveau: `Nouveau-${i}-2026` }); } return z; };
  const cO = client(), cO2 = client(), cR = client(), cD = client();
  r = await cO('POST', ap('connexion'), { identifiant: 'occ.un@example.test', motDePasse: occ.motDePasse }); r = await cO('POST', ap('motdepasse'), { actuel: occ.motDePasse, nouveau: 'court' }); v('too short a password refused', r.code === 400, r);
  for (const [c, i, w] of [[cO, 'occ.un@example.test', occ], [cO2, 'occ2', occ2], [cR, 'resp', res], [cD, 'dir', dir]]) { r = await entrer(c, i, w.motDePasse); v(`${i} enters`, r.code === 200, r); }
  v('cookie limited to the application', cO.jar[`app_${id}`].p === `/app/${id}`, cO.jar);
  r = await cO('GET', ap('modele')); v('the occupant only sees their screens and profile', r.app.roles.join() === 'Occupant' && !r.app.ecrans.some((e) => ['a_traiter', 'paie_e'].includes(e.id)) && !r.app.tables.some((t) => t.id === 'paie') && r.compte.nom === 'Alix Occupant', r);
  r = await cO('POST', ap('envoyer'), { role: 'Direction', bloc: 'fp', donnees: { montant: '1' } }); v('usurped profile refused', r.code === 400, r);
  r = await cO('POST', ap('envoyer'), { role: 'Occupant', bloc: 'fp', donnees: { montant: '1' } }); v('form of another profile refused', r.code === 404, r);
  r = await cD('POST', ap('envoyer'), { role: 'Direction', bloc: 'fp', donnees: { montant: 'secret-paie' } }); v('management enters the pay', r.code === 200, r);
  r = await cO('POST', ap('envoyer'), { role: 'Occupant', bloc: 'f1', donnees: { objet: 'Fuite', lieu: 'Atelier' } }); v('signed submission', r.code === 200, r); const dossier = r.id;
  r = await cO('GET', ap('donnees')); v('they see their record, with their name', r.tables.incidents.length === 1 && r.tables.incidents[0].objet === 'Fuite' && r.noms['occ.un@example.test'] === 'Alix Occupant' && !JSON.stringify(r).includes('secret-paie') && !r.taches.length, r);
  r = await cO2('GET', ap('donnees')); v('the other occupant does not receive the content', !JSON.stringify(r).includes('Fuite') && !JSON.stringify(r).includes('Alix'), r);
  r = await cR('GET', ap('donnees')); const k = r.taches[0]; v('the manager receives the task and the record, without the resume address', k?.dossier_id === dossier && r.tables.incidents.some((l) => l.objet === 'Fuite') && !('adresse_reprise' in k), r);
  r = await cO('POST', ap('decider'), { role: 'Responsable technique', tache: k.id, decision: 'approuvee' }); v('usurped decision refused', r.code === 400, r);
  r = await cD('POST', ap('decider'), { role: 'Direction', tache: k.id, decision: 'approuvee' }); v('decision of another profile refused', r.code === 403, r);
  r = await cR('POST', ap('decider'), { role: 'Responsable technique', tache: k.id, decision: 'approuvee' }); const vu = await (await fetch('http://localhost:5699/vu')).json(); v('decision signed by the person', r.code === 200 && vu.par.at(-1) === 'resp', [r, vu.par]);
  st.kill(); await new Promise((s) => setTimeout(s, 300)); await lancer(); r = await cO('GET', ap('donnees')); v('session kept after a restart', r.code === 200, r);
  const put = (u, c) => chef('PUT', `apps/${id}/utilisateurs/${u.utilisateur.id}`, { nom: u.utilisateur.nom, roles: u.utilisateur.roles, actif: true, ...c });
  await put(occ2, { actif: false }); r = await cO2('GET', ap('donnees')); v('account disabled: out at once', r.code === 401, r);
  await put(res, { roles: ['Occupant'] }); r = await cR('GET', ap('modele')); v('profile changed: immediate effect', r.app.roles.join() === 'Occupant', r);
  await chef('POST', `apps/${id}/utilisateurs/${dir.utilisateur.id}/motdepasse`); r = await cD('GET', ap('donnees')); v('new password: old sessions closed', r.code === 401, r);
  await chef('POST', `apps/${id}/utilisateurs/${res.utilisateur.id}/supprimer`); r = await cR('GET', ap('donnees')); v('account deleted: out', r.code === 401, r);
  r = await chef('POST', `apps/${id}/git/branche`, { nom: 'essai' }); const br = r.id || r.app?.id || (await chef('GET', `apps/${id}/git`)).branches?.find((b) => b.nom === 'essai')?.id; v('branch created in test', !!br, r);
  await chef('POST', `apps/${br}/publier`); r = await chef('GET', `/app/${br}/api/modele`); v('branch in test: free profiles, no emails', r.mode === 'test' && r.branche === 'essai' && r.reel === false && !r.compte, r);
  r = await chef('POST', `apps/${br}/mode`, { mode: 'integration' }); v('branch in integration', r.mode === 'integration', r);
  const cB = client(); r = await cB('POST', `/app/${br}/api/connexion`, { identifiant: 'occ.un@example.test', motDePasse: 'Nouveau-occ.un@example.test-2026' }); v('the same account opens the branch', r.code === 200, r);
  r = await cB('GET', `/app/${br}/api/donnees`); v('data of the branch kept apart', r.code === 200 && r.tables.incidents.length === 0, r); r = await cB('GET', ap('donnees')); v('the session of one branch does not open the other', r.code === 401, r);
  r = await chef('POST', `apps/${br}/mode`, { mode: 'production' }); v('production: to be published again for emails', r.aJour === false, r); await chef('POST', `apps/${br}/publier`); r = await cB('GET', `/app/${br}/api/modele`); v('after publication, real emails', r.reel === true && r.mode === 'production', r);
  if (process.argv.includes('garder')) { console.log('id', id, br); throw 'garde'; }
  await chef('POST', 'n8n/detacher'); r = await chef('GET', 'etat'); v('unlinked: everyone out', r.code === 401, r);
  await chef('POST', 'connexion', A); r = await chef('GET', 'session'); v('linked again, authorization to be given again', r.compte && !r.relie, r);
  r = await cO('POST', ap('deconnexion')); r = await cO('GET', ap('donnees')); v('sign-out', r.code === 401, r);
} catch (e) { if (e !== 'garde') ko++; console.error(e); }
console.log(ko ? `${ko} FAILED` : 'All good'); if (!process.argv.includes('garder')) { st.kill(); faux.kill(); }
