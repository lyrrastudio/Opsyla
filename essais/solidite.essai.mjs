// Fewer readings of n8n, long lists in batches, backups and restoration.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { v, fin, f, js, cdp, pause, attendre, cliquer, ecrire, photo, taille, semer, B, D, R } from './banc.mjs';
const require = createRequire(import.meta.url), vu = () => fetch('http://localhost:5699/vu').then((r) => r.json());

// 1. The pace of readings, with a clock of our own.
{
  const lectures = require(path.join(R, 'serveur/lectures.js')); let t = 1e6, n = 0, frein = 0;
  const l = lectures({ maintenant: () => t }), charger = async () => { const k = ++n; if (frein) await pause(frein); return { k: Math.floor(k / 100) }; }, lire = (plus) => l.lire({ ref: 'a', racine: 'a', cle: '1', charger, ...plus });
  await Promise.all(Array.from({ length: 50 }, () => lire())); v('fifty people at once: one reading', n === 1, n);
  t += 59e3; await lire(); v('quiet: nothing is read again for a minute', n === 1, n); t += 2e3; await lire(); v('then one reading', n === 2, n);
  l.remuer(['a']); await lire(); v('after a change, read at once', n === 3, n); t += 300; await lire(); t += 200; await lire(); v('and closely for a few seconds', n === 4, n);
  t += 6e3; await lire(); t += 3e3; await lire(); v('then every five seconds', n === 5, n); t += 200e3; await lire(); t += 30e3; await lire(); v('then quiet again', n === 6, n);
  t += 1; await lire({ age: 0 }); v('a decision always asks n8n', n === 7, n); await lire({ cle: '2' }); v('a new publication makes the old reading worthless', n === 8, n);
  frein = 60; t += 61e3; const p = lire({ cle: '2' }); await pause(10); l.remuer(['a']); const q = [lire({ cle: '2' }), lire({ cle: '2' })]; await Promise.all([p, ...q]); v('changed during a reading: a single one follows', n === 10, n);
  frein = 0; let rate = 0; await l.lire({ ref: 'b', racine: 'b', cle: '1', charger: async () => { throw new Error('x'); } }).catch(() => { rate++; }); const ok = await l.lire({ ref: 'b', racine: 'b', cle: '1', charger }); v('a failure is not kept', rate === 1 && !!ok.donnees, { rate, ok });
}

// 2. In a real page.
const app = { nom: 'Parc', roles: ['Agent', 'Chef'], couleur: '#2f6f5e', modele: 'cockpit', tables: [{ id: 'engin', nom: 'Engins', champs: [{ id: 'nom', nom: 'Nom', type: 'texte', requis: true }, { id: 'ville', nom: 'Ville', type: 'texte' }] }],
  ecrans: [{ id: 'accueil', nom: 'Accueil', roles: [], blocs: [{ id: 't', type: 'titre', texte: 'Parc' }, { id: 'l', type: 'liste', table: 'engin', champs: ['nom', 'ville'], vue: 'tableau', texte: 'Tous les engins' }, { id: 'c', type: 'liste', table: 'engin', champs: ['nom', 'ville'], vue: 'colonnes', texte: 'Par statut' }] }, { id: 'ajout', nom: 'Ajouter', roles: [], blocs: [{ id: 'f', type: 'formulaire', table: 'engin', champs: ['nom', 'ville'], action: 'Envoyer' }] }], processus: [] };
let r = await f('POST', 'apps', { app }); const id = r.app.id; r = await f('POST', `apps/${id}/publier`); v('published', r.aJour === true && r.aRepublier === false, r);
const { compiler } = require(path.join(R, 'serveur/compilateur.js')), plan = compiler(JSON.parse(fs.readFileSync(path.join(D, 'apps', `${id}.json`), 'utf8')).publie, { cle: 'x', acces: {} }), lect = plan.workflows.find((w) => w.cle === 'lire__');
v('successful readings are not kept by n8n, failed ones are', lect.reglages?.saveDataSuccessExecution === 'none' && lect.reglages.saveDataErrorExecution === 'all', lect.reglages);
await semer(id, 'engin', Array.from({ length: 1230 }, (_, i) => ({ nom: `Engin ${String(i + 1).padStart(4, '0')}`, ville: i % 3 ? 'Lyon' : 'Brest', statut: i % 2 ? 'Nouveau' : 'Terminé' })));
const avant = (await vu()).lectures || 0; await cdp('Page.navigate', { url: `${B}/app/${id}` }); v('list shown', await attendre("document.querySelectorAll('.t-liste tbody tr').length > 0"));
const lignes = () => js("return [...document.querySelectorAll('.v-tableau tbody tr')].length"), texte = (s) => js(`return document.querySelector(${JSON.stringify(s)})?.textContent || ''`);
v('fifty rows drawn', await lignes() === 50, await lignes()); v('the count is complete', /50 sur 1230/.test(await texte('.v-tableau .a-suite')), await texte('.v-tableau .a-suite'));
v('columns: fifty cards each', await js("return document.querySelectorAll('.v-colonnes li').length") === 100, await js("return document.querySelectorAll('.v-colonnes li').length")); await photo('solidite-liste');
await js("document.querySelector('.v-tableau [data-suite]').scrollIntoView({ block: 'center' })"); await cliquer('.v-tableau [data-suite]'); v('fifty more', await lignes() === 100, await lignes()); v('the keyboard goes on from the first new row', await js("return [...document.querySelectorAll('.v-tableau tbody tr')].indexOf(document.activeElement.closest('tr'))") === 50, await js("return document.activeElement.outerHTML.slice(0, 200)"));
await js("document.querySelector('.v-tableau input[type=search]').focus()"); await ecrire('0007'); v('search looks at rows that were not drawn', await attendre("document.querySelectorAll('.v-tableau tbody tr').length === 1") && /0007/.test(await texte('.v-tableau tbody')), await lignes());
await ecrire('x'); await pause(400); v('the field keeps the keyboard', await js("return document.activeElement.value") === '0007x', await js("return document.activeElement.tagName")); v('nothing found is said', await js("return !document.querySelector('.v-tableau .a-aucun').hidden"));
await js("const i = document.querySelector('.v-tableau input[type=search]'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true }))"); await pause(400); await js('document.activeElement.blur()');
await cliquer('.v-tableau [data-filtre][data-valeur="Nouveau"]'); v('filter and count', /50 sur 615/.test(await texte('.v-tableau .a-suite')), await texte('.v-tableau .a-suite')); await js('document.activeElement.blur()'); await pause(14000);
const apres = (await vu()).lectures; v('page open for more than fifteen seconds: at most two readings', apres - avant <= 2, { avant, apres });
let d = await f('GET', `/app/${id}/api/donnees`); const e1 = d.etiquette; v('the whole answer the first time', d.tables.engin.length === 1230 && !!e1, Object.keys(d)); d = await f('GET', `/app/${id}/api/donnees?vu=${e1}`); v('nothing sent again when nothing has changed', d.inchange === true && !d.tables, Object.keys(d));
const zip = await js(`const q = await fetch('/app/${id}/api/donnees'); await q.text(); const t = performance.getEntriesByType('resource').filter((x) => x.name.endsWith('/api/donnees')).at(-1); return [q.headers.get('content-encoding'), t.encodedBodySize, t.decodedBodySize]`); v('compressed', zip[0] === 'gzip' && zip[1] < zip[2] / 4, zip);
r = await f('POST', `/app/${id}/api/envoyer`, { bloc: 'f', role: 'Agent', donnees: { nom: 'Tout neuf', ville: 'Nice' } }); d = await f('GET', `/app/${id}/api/donnees?vu=${e1}`); v('a record just sent is there at once', d.tables?.engin.some((x) => x.nom === 'Tout neuf'), r);
v('and in a page already open, within a few seconds', await attendre("/1231/.test(document.querySelector('.v-tableau .a-barre').textContent)", 9000), await texte('.v-tableau .a-barre')); await taille(390, 844); await pause(300); v('phone without overflow', await js('return document.documentElement.scrollWidth <= innerWidth')); await taille(1440, 900);

// 3. Backups.
const fiche = path.join(D, 'apps', `${id}.json`); await f('POST', `apps/${id}/utilisateurs`, { nom: 'Alix Essai', identifiant: 'alix', roles: ['Agent'] });
fs.mkdirSync(path.join(D, 'fichiers', id), { recursive: true }); const doc = path.join(D, 'fichiers', id, `${'a'.repeat(36)}.pdf`); fs.writeFileSync(doc, '%PDF-essai');
r = await f('POST', 'sauvegardes'); const s1 = r.id; v('backup made', r.code === 200 && r.apps === 1, r); const S1 = path.join(D, 'sauvegardes', s1);
v('no open session in it, and the document costs no room', !fs.existsSync(path.join(S1, 'sessions.json')) && fs.statSync(path.join(S1, 'fichiers', id, `${'a'.repeat(36)}.pdf`)).ino === fs.statSync(doc).ino); v('closed to the other accounts of the computer', (fs.statSync(S1).mode & 0o077) === 0, fs.statSync(S1).mode.toString(8));
await f('PUT', `apps/${id}`, { app: { ...JSON.parse(fs.readFileSync(fiche, 'utf8')).brouillon, nom: 'Nom changé' }, version: (await f('GET', `apps/${id}`)).version }); r = await f('POST', 'apps', { app: { ...app, nom: 'Plus tard' } }); const tard = r.app.id; await f('POST', 'dossiers', { nom: 'Rangement' }); await f('POST', `apps/${id}/utilisateurs`, { nom: 'Sam Essai', identifiant: 'sam', roles: ['Agent'] }); fs.rmSync(doc);
await cdp('Page.navigate', { url: `${B}/#/sauvegardes` }); await cdp('Page.reload'); v('backups page', await attendre("document.querySelectorAll('.copies li').length === 1")); await photo('sauvegardes');
await cliquer('.copies [data-s=rendre]'); await pause(200); await photo('sauvegardes-demande'); await cliquer("$$('dialog [data-oui]')[0]"); v('restored, after a backup of the current state', await attendre("document.querySelectorAll('.copies li').length === 2 && !document.querySelector('dialog')"), await texte('.copies'));
const l = await f('GET', 'etat'); v('the application is back, the later one is gone', l.apps.length === 1 && l.apps[0].nom === 'Parc', l.apps.map((x) => x.nom)); v('so are folders and accounts', l.dossiers.length === 0 && (await f('GET', `apps/${id}/utilisateurs`)).utilisateurs.length === 1, l.dossiers); v('and the document', fs.readFileSync(doc, 'utf8') === '%PDF-essai');
r = await f('GET', `apps/${id}`); v('it asks to be published again', r.aRepublier === true && r.aJour === false, r.aRepublier); v('nothing left aside', !fs.readdirSync(D).some((x) => x.startsWith('.')), fs.readdirSync(D)); v('the link with n8n is kept', (await f('GET', 'session')).relie === true);
const av = (await f('GET', 'sauvegardes')).liste.find((x) => x.motif === 'avant'); r = await f('POST', `sauvegardes/${av.id}/restaurer`); v('and one can go back again', r.code === 200 && (await f('GET', `apps/${tard}`)).code === 200, r);
r = await f('POST', 'sauvegardes/..%2Fapps/restaurer'); v('an invented name is refused', r.code === 404, r); await js(`location.hash = '#${id}'`); v('the editor says so', await attendre("/À republier/.test(document.body.textContent)"), await js("return [location.href, document.querySelector('.note')?.textContent, document.body.innerText.slice(0, 200)]"));

// 4. Every night, even if the computer was asleep, and no more than thirty days.
{
  const sauvegardes = require(path.join(R, 'serveur/sauvegardes.js')), d2 = path.join(D, 'nuit'); fs.mkdirSync(path.join(d2, 'apps'), { recursive: true }); fs.writeFileSync(path.join(d2, 'apps', 'x.json'), '{}');
  let h = new Date(2026, 0, 1, 9, 0); const s = sauvegardes({ donnees: d2, Erreur: Error, maintenant: () => new Date(h) }), n = () => s.montrer().liste.length;
  await s.veiller(); v('first start: a backup', n() === 1, n()); h = new Date(2026, 0, 1, 23, 0); await s.veiller(); h = new Date(2026, 0, 2, 1, 0); await s.veiller(); v('not twice in a day', n() === 1, n()); h = new Date(2026, 0, 2, 8, 0); await s.veiller(); v('asleep at two: made on waking up', n() === 2, n());
  for (let j = 3; j < 50; j++) { h = new Date(2026, 0, j, 2, 5); await s.veiller(); } v('thirty days are kept', n() >= 30 && n() <= 31, n());
  h = new Date(2027, 0, 1, 3, 0); await s.veiller(); v('after a long absence, the last three stay', n() === 3, n());
}
r = await f('POST', 'deconnexion'); r = await f('POST', 'connexion', { email: 'membre@example.test', motDePasse: 'Essai-membre-1' }); r = await f('GET', 'sauvegardes'); v('members do not see the backups', r.code === 403, r); r = await f('POST', `sauvegardes/${s1}/restaurer`); v('nor restore them', r.code === 403, r);
fin();
