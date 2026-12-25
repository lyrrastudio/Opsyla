// Groups, folders and forgotten password, on the server side. Invented accounts, simulated n8n, no real email.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const S = import.meta.dirname, R = path.join(S, '..'), D = path.join(S, 'sortie', 'd97'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(path.join(D, 'apps'), { recursive: true });
const env = { ...process.env, PORT: '8099', DOSSIER_DONNEES: D, N8N_URL: 'http://localhost:5699', FAUX: '5699' }, faux = spawn('node', [path.join(S, 'fauxn8n.mjs')], { env, stdio: 'inherit' });
const st = spawn('node', ['serveur/server.js'], { cwd: R, env, stdio: 'inherit' }); const pause = (ms) => new Promise((s) => setTimeout(s, ms)); await pause(1000);
let ko = 0; const v = (q, ok, x) => { if (!ok) ko++; console.log(ok ? 'ok   ' : 'FAIL ', q, ok ? '' : JSON.stringify(x)?.slice(0, 700)); };
function client() {
  const jar = {}; const f = async (m, c, b) => {
    const ch = c.startsWith('/') ? c : `/api/${c}`, passe = (p) => ch === p || ch.startsWith(p.endsWith('/') ? p : `${p}/`);
    const r = await fetch(`http://localhost:8099${ch}`, { method: m, redirect: 'manual', headers: { 'content-type': 'application/json', cookie: Object.values(jar).filter((x) => passe(x.p)).map((x) => `${x.k}=${x.v}`).join('; ') }, body: m === 'GET' ? undefined : JSON.stringify(b || {}) });
    for (const s of r.headers.getSetCookie()) { const [, k, val] = /^([^=]+)=([^;]*)/.exec(s), p = /Path=([^;]+)/.exec(s)[1]; if (/Max-Age=0/.test(s)) delete jar[k + p]; else jar[k + p] = { k, v: val, p }; }
    const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* page */ } return { ...j, code: r.status, loc: r.headers.get('location') };
  }; f.jar = jar; return f;
}
const vu = async () => (await fetch('http://localhost:5699/vu')).json();
const chef = client(), membre = client(); let r;
try {
  await chef('POST', 'connexion', { email: 'chef@example.test', motDePasse: 'Essai-chef-1', adresse: 'localhost:5699' }); r = await chef('POST', 'n8n/connecter'); r = await fetch(r.adresse, { redirect: 'manual' }); await chef('GET', r.headers.get('location').replace('http://localhost:8099', ''));
  await membre('POST', 'connexion', { email: 'membre@example.test', motDePasse: 'Essai-membre-1' });
  const faire = async (nom, roles) => { const a = await chef('POST', 'apps', { app: { nom, roles, tables: [{ id: 'dem', nom: 'Demandes', champs: [{ id: 'objet', nom: 'Objet', type: 'texte' }] }] } }), id = a.app.id; const p = await chef('POST', `apps/${id}/publier`); if (p.code !== 200) v('publish', false, p); return id; };
  const a1 = await faire('Conges essai', ['Salarié', 'Responsable']), a2 = await faire('Frais essai', ['Salarié', 'Comptable']), a3 = await faire('Stock essai', ['Magasin']);
  const neuf = (a, identifiant, nom, roles) => chef('POST', `apps/${a}/utilisateurs`, { identifiant, nom, roles });
  const alix = await neuf(a1, 'alix@example.test', 'Alix Un', ['Salarié']), alix2 = await neuf(a2, 'alix@example.test', 'Alix Un', ['Comptable']), lou = await neuf(a2, 'lou', 'Lou Deux', ['Salarié']);

  const d1 = await chef('POST', 'dossiers', { nom: 'RH' }), d2 = await chef('POST', 'dossiers', { nom: 'Absences', parent: d1.id }); v('folder and subfolder', d1.code === 200 && d2.code === 200, [d1, d2]);
  r = await chef('POST', 'dossiers', { nom: 'rh' }); v('same name in the same place refused', r.code === 409, r); r = await chef('PUT', `dossiers/${d1.id}`, { parent: d2.id }); v('a folder in its own subfolder: refused', r.code === 400, r);
  r = await chef('POST', `apps/${a1}/dossier`, { dossier: d2.id }); let e = await chef('GET', 'etat'); v('application filed', e.apps.find((a) => a.id === a1).dossier === d2.id && e.dossiers.length === 2, [r, e.dossiers]);
  r = await chef('POST', `dossiers/${d2.id}/supprimer`); e = await chef('GET', 'etat'); v('folder deleted: the application moves up', e.apps.find((a) => a.id === a1).dossier === d1.id && e.apps.length === 3, e.apps.map((a) => a.dossier));
  r = await client()('POST', 'dossiers', { nom: 'x' }); v('without signing in, refused', r.code === 401, r);

  for (const a of [a1, a2]) { r = await chef('POST', `apps/${a}/mode`, { mode: 'production' }); v('production', r.code === 200, r); }
  const g = await chef('POST', 'groupes', { nom: 'Portail RH', couleur: '#205080', langue: 'fr' }); v('group created', g.code === 200 && !!g.id, g);
  r = await membre('GET', `groupes/${g.id}`); v('a member does not see this group', r.code === 404, r); r = await membre('GET', `groupes/${g.id}/utilisateurs`); v('nor its accounts', r.code === 404, r);
  r = await chef('POST', `apps/${a1}/groupe`, { groupe: g.id }); v('first application', r.code === 200 && r.ajoutes === 1, r); r = await chef('POST', `apps/${a2}/groupe`, { groupe: g.id }); v('second: the same person is merged', r.code === 200 && r.ajoutes === 1 && r.reunis.length === 1, r);
  r = await chef('GET', `groupes/${g.id}/utilisateurs`); const ax = r.utilisateurs.find((u) => u.identifiant === 'alix@example.test'); v('separate profiles per application', r.utilisateurs.length === 2 && ax.acces[a1].join() === 'Salarié' && ax.acces[a2].join() === 'Comptable' && !JSON.stringify(r).includes('hache'), r);
  v('files of the applications replaced', !fs.existsSync(path.join(D, 'comptes', `${a1}.json`)) && fs.existsSync(path.join(D, 'comptes', `groupe.${g.id}.json`)));
  const pa = client(), P = (c) => `/groupe/${g.id}/api/${c}`, ap = (a, c) => `/app/${a}/api/${c}`;
  r = await pa('GET', P('modele')); v('parent page closed', r.code === 401 && r.connexion?.nom === 'Portail RH' && !JSON.stringify(r).includes('Frais'), r);
  r = await pa('POST', P('connexion'), { identifiant: 'alix@example.test', motDePasse: alix2.motDePasse }); v('the old password of the 2nd application does not enter', r.code === 401, r);
  r = await pa('POST', P('connexion'), { identifiant: 'alix@example.test', motDePasse: alix.motDePasse }); v('entry through the parent page', r.code === 200 && r.provisoire, r);
  r = await pa('GET', ap(a1, 'modele')); v('temporary: applications closed', r.code === 401 && r.provisoire, r);
  r = await pa('POST', P('motdepasse'), { actuel: alix.motDePasse, nouveau: 'Nouveau-alix-2026' }); v('password chosen', r.code === 200, r);
  r = await pa('GET', P('modele')); v('two applications listed', r.code === 200 && r.apps.map((a) => a.id).join() === [a1, a2].join(), r);
  r = await pa('GET', ap(a1, 'modele')); v('1st application opened without signing in again', r.code === 200 && r.app.roles.join() === 'Salarié' && r.parent?.adresse === `/groupe/${g.id}`, r);
  r = await pa('GET', ap(a2, 'modele')); v('2nd application opened, with its own profile', r.code === 200 && r.app.roles.join() === 'Comptable', r); r = await pa('GET', P('attente')); v('waiting decisions', r.code === 200, r);
  const pl = client(); r = await pl('POST', ap(a2, 'connexion'), { identifiant: 'lou', motDePasse: lou.motDePasse }); r = await pl('POST', ap(a2, 'motdepasse'), { actuel: lou.motDePasse, nouveau: 'Nouveau-lou-2026' }); r = await pl('GET', P('modele')); v('sign-in through an application: the parent page opens', r.code === 200 && r.apps.length === 1, r);
  r = await pl('GET', ap(a1, 'modele')); v('without a profile: application refused', r.code === 403 && r.ferme && r.parent, r); r = await pl('GET', ap(a1, 'donnees')); v('nor its data', r.code === 403, r);
  await chef('POST', `apps/${a3}/utilisateurs`, { identifiant: 'mag', nom: 'Mag', roles: ['Magasin'] }); await chef('POST', `apps/${a3}/mode`, { mode: 'production' }); r = await pa('GET', ap(a3, 'modele')); v('outside the group: nothing', r.code === 401, r);

  r = await chef('POST', `apps/${a1}/git/branche`, { nom: 'essai' }); const br = (await chef('GET', `apps/${a1}/git`)).branches.find((b) => b.nom === 'essai').id; await chef('POST', `apps/${br}/publier`); r = await pa('GET', ap(br, 'modele')); v('branch in test: the studio, not the group', r.code === 401 && r.studio, r);
  r = await chef('POST', `apps/${br}/groupe`, { groupe: g.id }); v('a branch does not join on its own', r.code === 400, r); await chef('POST', `apps/${br}/mode`, { mode: 'integration' }); r = await pa('GET', ap(br, 'modele')); v('branch in integration: same session', r.code === 200, r);

  const lu = (await chef('GET', `groupes/${g.id}/utilisateurs`)).utilisateurs.find((u) => u.identifiant === 'lou'); await chef('PUT', `groupes/${g.id}/utilisateurs/${lu.id}`, { nom: lu.nom, acces: lu.acces, actif: false }); r = await pl('GET', ap(a2, 'modele')); const r2 = await pl('GET', P('modele')); v('account disabled: closed everywhere', r.code === 401 && r2.code === 401, [r, r2]);
  r = await pa('POST', ap(a1, 'deconnexion')); r = await pa('GET', ap(a2, 'modele')); const r3 = await pa('GET', P('modele')); v('sign-out everywhere', r.code === 401 && r3.code === 401 && !Object.keys(pa.jar).length, pa.jar);

  r = await chef('POST', `apps/${a2}/droits`, { email: 'membre@example.test', droit: 'gerer' }); v('permission given', r.code === 200, r);
  r = await membre('GET', `groupes/${g.id}`); v('they see the group without managing it', r.code === 200 && !r.gere && r.cachees === 1 && r.utilisateurs === null && !JSON.stringify(r).includes('Conges'), r);
  r = await membre('POST', `apps/${a2}/utilisateurs/${ax.id}/motdepasse`); v('they cannot change a password of the group', r.code === 403, r); r = await membre('POST', `apps/${a2}/utilisateurs/${ax.id}/profils`, { roles: ['Salarié'] }); v('they give a profile in their application', r.code === 200 && r.roles.join() === 'Salarié', r); r = await membre('PUT', `groupes/${g.id}`, { nom: 'x' }); v('they cannot set up the group', r.code === 403, r);
  r = await membre('PUT', `apps/${a2}/utilisateurs/${ax.id}`, { nom: 'Pirate', roles: ['Comptable'], actif: false }); const z = (await chef('GET', `groupes/${g.id}/utilisateurs`)).utilisateurs.find((u) => u.id === ax.id); v('nor close an account of the group', z.actif && z.nom === 'Alix Un', z);

  const o1 = await pa('POST', P('oubli'), { identifiant: 'alix@example.test' }), o2 = await pa('POST', P('oubli'), { identifiant: 'personne@example.test' }); v('same answer, whether the account exists or not', o1.code === 200 && JSON.stringify(o1) === JSON.stringify(o2) && o1.parLien === false, [o1, o2]); await pause(200);
  r = await chef('GET', `groupes/${g.id}/utilisateurs`); v('request noted for the managers', !!r.utilisateurs.find((u) => u.id === ax.id).demande, r); r = await chef('POST', `groupes/${g.id}/utilisateurs/${ax.id}/ecarter`); v('request dismissed', !(await chef('GET', `groupes/${g.id}/utilisateurs`)).utilisateurs.find((u) => u.id === ax.id).demande);
  r = await chef('POST', 'courrier', { expediteur: 'studio@example.test' }); v('without SMTP: said clearly', r.code === 409, r); await fetch('http://localhost:5699/smtp'); r = await membre('POST', 'courrier', { expediteur: 'studio@example.test' }); v('a member cannot enable sending', r.code === 403, r);
  r = await chef('POST', 'courrier', { expediteur: 'studio@example.test' }); v('sending enabled', r.code === 200, r);
  r = await pa('POST', P('oubli'), { identifiant: 'personne@example.test' }); await pause(200); const avant = (await vu()).courriers?.length || 0; r = await pa('POST', P('oubli'), { identifiant: 'ALIX@example.test ' }); await pause(400); const c = (await vu()).courriers || []; v('a single email, to the right person', avant === 0 && c.length === 1 && c[0].a === 'alix@example.test' && r.parLien, [avant, c]);
  const jeton = /#nouveau=(\S+)/.exec(c[0].texte)[1]; v('token absent from the disk', !fs.readFileSync(path.join(D, 'comptes', `groupe.${g.id}.json`), 'utf8').includes(jeton));
  r = await pa('POST', P('nouveau'), { jeton: 'faux', nouveau: 'Encore-un-2026' }); v('false link refused', r.code === 400 && r.perime, r); r = await pa('POST', P('nouveau'), { jeton, nouveau: 'court' }); v('too short refused, the link stays', r.code === 400 && !r.perime, r);
  r = await pa('POST', P('nouveau'), { jeton, nouveau: 'Encore-un-2026' }); v('new password', r.code === 200, r); r = await pa('GET', ap(a1, 'modele')); v('and signed in everywhere', r.code === 200, r); r = await client()('POST', P('nouveau'), { jeton, nouveau: 'Encore-deux-2026' }); v('the link only works once', r.code === 400, r);
  r = await client()('POST', P('connexion'), { identifiant: 'alix@example.test', motDePasse: 'Nouveau-alix-2026' }); v('old password refused', r.code === 401, r);
  await pa('POST', P('oubli'), { identifiant: 'alix@example.test' }); await pause(300); const j2 = /#nouveau=(\S+)/.exec((await vu()).courriers.at(-1).texte)[1], fic = path.join(D, 'comptes', `groupe.${g.id}.json`), brut = JSON.parse(fs.readFileSync(fic)); brut.utilisateurs.find((u) => u.lien).lien.fin = Date.now() - 1; fs.writeFileSync(fic, JSON.stringify(brut)); r = await pa('POST', P('nouveau'), { jeton: j2, nouveau: 'Encore-trois-2026' }); v('expired link refused', r.code === 400, r);
  const flood = client(); for (let i = 0; i < 6; i++) r = await flood('POST', P('oubli'), { identifiant: 'lou' }); v('repeated requests slowed down', r.code === 429, r);

  r = await chef('POST', `apps/${a2}/groupe`, { groupe: '' }); r = await chef('GET', `apps/${a2}/utilisateurs`); v('leaving: the application keeps its accounts', r.utilisateurs.length === 2 && !r.groupe, r); r = await client()('POST', ap(a2, 'connexion'), { identifiant: 'alix@example.test', motDePasse: 'Encore-un-2026' }); v('with the same password', r.code === 200, r); r = await pa('GET', ap(a2, 'modele')); v('the session of the group no longer enters', r.code === 401, r);
  r = await chef('POST', `groupes/${g.id}/supprimer`); r = await chef('GET', `apps/${a1}/utilisateurs`); v('group deleted: accounts given back', r.utilisateurs.some((u) => u.identifiant === 'alix@example.test' && u.roles.join() === 'Salarié'), r); v('bin', fs.existsSync(path.join(D, 'corbeille', `groupe.${g.id}`, 'groupe.json')));
  r = await chef('POST', 'courrier/couper'); r = await chef('GET', 'courrier'); v('sending stopped', r.actif === false, r);
} catch (x) { ko++; console.error(x); }
console.log(ko ? `${ko} FAILED` : 'All good'); st.kill(); faux.kill();
