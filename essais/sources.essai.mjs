// Sources shared in a group: same rows, one environment at a time, screens. Invented data, simulated n8n.
import { v, fin, f, js, taille, photo, aller, pause, attendre, cliquer, ecrire, touche, semer, S, D } from './banc.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const vu = async () => (await fetch('http://localhost:5699/vu')).json(); let r;
const crm = (await f('POST', 'apps', { app: { nom: 'Clients essai', roles: ['Commercial'], tables: [{ id: 'clients', nom: 'Clients', champs: [{ id: 'nom', nom: 'Nom', type: 'texte', requis: true }, { id: 'ville', nom: 'Ville', type: 'texte' }, { id: 'secteur', nom: 'Secteur', type: 'fiche', source: 'secteurs' }, { id: 'contrat', nom: 'Contrat', type: 'fichier' }] }, { id: 'secteurs', nom: 'Secteurs', champs: [{ id: 'nom', nom: 'Nom', type: 'texte' }] }], ecrans: [{ id: 'accueil', nom: 'Accueil', blocs: [{ id: 'f1', type: 'formulaire', table: 'clients' }, { id: 'l1', type: 'liste', table: 'clients' }] }] } })).app.id;
const dev = (await f('POST', 'apps', { app: { nom: 'Devis essai', roles: ['Commercial', 'Chef'], tables: [{ id: 'devis', nom: 'Devis', champs: [{ id: 'objet', nom: 'Objet', type: 'texte' }] }], ecrans: [{ id: 'accueil', nom: 'Accueil', blocs: [{ id: 't1', type: 'titre', texte: 'Devis' }] }] } })).app.id;
const hors = (await f('POST', 'apps', { app: { nom: 'Hors groupe', tables: [{ id: 'x', nom: 'X', champs: [{ id: 'n', nom: 'N', type: 'texte' }] }] } })).app.id;
for (const a of [crm, dev, hors]) { r = await f('POST', `apps/${a}/publier`); v(`publish ${a}`, r.code === 200, r); }
await semer(crm, 'clients', [{ nom: 'Boulangerie Lune', ville: 'Lyon' }, { nom: 'Garage du Pont', ville: 'Nantes' }]);
r = await f('POST', `apps/${crm}/sources/clients`, { partager: true }); v('without a group: refused', r.code === 409, r);
const g = (await f('POST', 'groupes', { nom: 'Ventes essai' })).id; for (const a of [crm, dev]) await f('POST', `apps/${a}/groupe`, { groupe: g });
// A test branch beside main, published with its own rows.
await f('POST', `apps/${crm}/git/branche`, { nom: 'idees' }); const idees = (await f('GET', `apps/${crm}/git`)).branches.find((b) => b.nom === 'idees').id; await f('POST', `apps/${idees}/publier`); await semer(idees, 'clients', [{ nom: 'Ligne de la branche', ville: 'Brest' }]);
r = await f('GET', `apps/${crm}/sources`); v('plan: rows of main in test, idees will follow', r.plans.clients.test.branche === 'main' && r.plans.clients.test.autres.join() === 'idees' && r.plans.clients.production.branche === null, r.plans);

const publie = fs.readFileSync(path.join(D, 'apps', `${crm}.json`), 'utf8');
r = await f('POST', `apps/${crm}/sources/clients`, { partager: true }); v('shared', r.code === 200 && r.siennes.length === 1 && r.siennes[0].ouverte, r); const src = r.siennes[0].id;
v('the record of the application has not changed', publie === fs.readFileSync(path.join(D, 'apps', `${crm}.json`), 'utf8')); r = await f('GET', `apps/${crm}`); v('it stays up to date', r.aJour, r.aJour); r = await f('GET', `apps/${idees}`); v('the other branch is to be published', !r.aJour);
r = await f('GET', `apps/${hors}/sources`); v('outside the group: nothing', !r.offertes.length, r); r = await f('GET', `apps/${dev}/sources`); v('in the group: offered', r.offertes[0]?.id === src && r.offertes[0].de === 'Clients essai', r);
v('link to a missing table: text', r.offertes[0].champs.find((c) => c.id === 'secteur').type === 'texte', r.offertes[0].champs);
const mettre = async (id, fn) => { const x = await f('GET', `apps/${id}`); fn(x.app); return f('PUT', `apps/${id}`, { app: x.app, version: x.version }); };
r = await mettre(hors, (a) => { a.tables.push({ id: 'clients', nom: 'Clients', partage: src, champs: [{ id: 'nom', nom: 'Nom', type: 'texte' }] }); }); v('outside the group: pointed out', r.problemes.some((p) => p.table === 'clients'), r.problemes); r = await f('POST', `apps/${hors}/publier`); v('and refused on publication', r.code === 409, r); await mettre(hors, (a) => { a.tables.pop(); });

r = await mettre(dev, (a) => {
  a.tables.push({ id: 'clients', nom: 'Autre nom', partage: src, champs: [] });
  a.ecrans[0].blocs.push({ id: 'l1', type: 'liste', table: 'clients' }, { id: 'f1', type: 'formulaire', table: 'clients', processus: 'suivi' });
  a.processus = [{ id: 'suivi', nom: 'Suivi', table: 'clients', noeuds: [{ id: 'depart', type: 'depart' }, { id: 't', type: 'tache', titre: 'Voir', role: 'Chef' }, { id: 's', type: 'statut', valeur: 'Vu' }], liens: [{ de: 'depart', sortie: 'suite', vers: 't' }, { de: 't', sortie: 'approuvee', vers: 's' }, { de: 't', sortie: 'refusee', vers: 's' }] }];
});
const tc = r.app.tables.find((t) => t.id === 'clients'); v('structure of the source taken over', tc.nom === 'Clients' && tc.champs.length === 4 && tc.partage === src && !r.problemes.length, [tc, r.problemes]);
r = await f('POST', `apps/${dev}/publier`); v('published with the source', r.code === 200 && r.aJour, r); v('no table created for it', !(await vu()).creees.includes(`studio_${dev}__clients`), (await vu()).creees);
r = await f('GET', `apps/${dev}/donnees`); v('same rows', r.tables.clients.map((l) => l.nom).join() === 'Boulangerie Lune,Garage du Pont' && r.tables.devis.length === 0, r.tables);
const id1 = r.tables.clients[0].id; r = await f('POST', `apps/${dev}/donnees/clients`, { action: 'modifier', id: id1, valeurs: { ville: 'Dijon' } }); v('changed from the other application', r.code === 200, r); r = await f('GET', `apps/${crm}/donnees`); v('seen in the first one', r.tables.clients[0].ville === 'Dijon', r.tables.clients);
r = await f('POST', `/app/${dev}/api/envoyer`, { bloc: 'f1', role: 'Commercial', donnees: { nom: 'Fleuriste Azur', contrat: { nom: 'c.pdf', contenu: Buffer.from('%PDF-1.4 essai').toString('base64') } } }); v('form on the source', r.code === 200, r);
r = await f('GET', `/app/${crm}/api/donnees`); const fl = r.tables.clients.find((l) => l.nom === 'Fleuriste Azur'); v('record visible on both sides, task in only one', !!fl && r.taches.length === 0, r); r = await f('GET', `/app/${dev}/api/donnees`); v('its task', r.taches.length === 1 && r.taches[0].source === 'clients' && r.journal[0].source === 'clients', r);
const doc = fl.contrat.split('/')[0]; r = await f('GET', `/app/${crm}/fichier/${doc}`); v('document read by the first', r.code === 200, r); r = await f('GET', `/app/${dev}/fichier/${doc}`); v('and by the second', r.code === 200, r); r = await f('GET', `/app/${hors}/fichier/${doc}`); v('not elsewhere', r.code === 404, r);
r = await f('GET', `apps/${dev}/suivi`); v('follow-up: only its records', r.dossiers.length === 1, r.dossiers?.length); r = await f('GET', `apps/${dev}/mesures`); v('measures: only its records', r.dossiers === 1, r);

// Branches of the same environment see the same rows, once published.
r = await f('GET', `apps/${idees}/donnees`); v('before publication, the branch keeps its rows', r.tables.clients[0].nom === 'Ligne de la branche', r); await f('POST', `apps/${idees}/publier`); r = await f('GET', `apps/${idees}/donnees`); v('afterwards, those of the test environment', r.tables.clients.length === 3, r.tables);

// Change of environment.
for (const a of [crm, dev]) await f('POST', `apps/${a}/utilisateurs`, { identifiant: `u-${a}`, nom: 'Uma Essai', roles: ['Commercial'] });
r = await f('POST', `apps/${dev}/mode`, { mode: 'integration' }); v('switch to integration pointed out', r.code === 200 && r.decalee && !r.aJour, r); r = await f('GET', `apps/${dev}/donnees`); v('test data hidden in integration', r.decalee && !Object.keys(r.tables).length, r);
r = await f('POST', `apps/${dev}/donnees/clients`, { action: 'ajouter', valeurs: { nom: 'x' } }); v('and not editable', r.code === 409, r);
r = await f('POST', `apps/${dev}/publier`); v('published in integration', r.code === 200 && r.aJour, r); v('integration table created', (await vu()).creees.includes(`partage_${src}__integration`), (await vu()).creees);
r = await f('GET', `apps/${dev}/donnees`); v('integration: empty and separate', r.tables.clients.length === 0, r.tables); r = await f('GET', `apps/${dev}/suivi`); v('test tasks absent', r.dossiers.length === 0, r);
await f('POST', `apps/${dev}/donnees/clients`, { action: 'ajouter', valeurs: { nom: 'Client integration' } }); r = await f('GET', `apps/${crm}/donnees`); v('nothing goes to test', r.tables.clients.length === 3, r.tables);
await f('POST', `apps/${idees}/mode`, { mode: 'integration' }); await f('POST', `apps/${idees}/publier`); r = await f('GET', `apps/${idees}/donnees`); v('the integration branch of the first one sees the same row', r.tables.clients.map((l) => l.nom).join() === 'Client integration', r.tables);
await f('POST', `apps/${dev}/mode`, { mode: 'production' }); await f('POST', `apps/${dev}/publier`); r = await f('GET', `apps/${dev}/donnees`); v('production: apart', r.tables.clients.length === 0 && r.mode === 'production', r);
await f('POST', `apps/${dev}/mode`, { mode: 'test' }); r = await f('POST', `apps/${dev}/publier`); r = await f('GET', `apps/${dev}/donnees`); v('back to test: rows found again', r.tables.clients.length === 3, r.tables); r = await f('GET', `/app/${dev}/api/donnees`); v('and its task', r.taches.length === 1, r.taches);

// A field added by the application that shares.
await mettre(crm, (a) => { a.tables[0].champs.push({ id: 'tel', nom: 'Téléphone', type: 'texte' }); }); r = await f('GET', `apps/${dev}`); v('not before publication', r.app.tables[1].champs.length === 4 && r.aJour, r.aJour); await f('POST', `apps/${crm}/publier`); r = await f('GET', `apps/${dev}`); v('new field received, to be published', r.app.tables[1].champs.some((c) => c.id === 'tel') && !r.aJour, r.app.tables[1]); await f('POST', `apps/${dev}/publier`);

// Nothing gets lost.
r = await f('POST', `apps/${crm}/sources/clients`, { partager: false }); v('stop refused while it is used', r.code === 409 && /Devis essai/.test(r.erreur), r);
r = await f('POST', `apps/${crm}/groupe`, { groupe: '' }); v('leaving the group refused', r.code === 409, r); r = await f('POST', `apps/${dev}/groupe`, { groupe: '' }); v('for the one that uses it too', r.code === 409, r); r = await f('POST', `groupes/${g}/supprimer`); v('group kept', r.code === 409, r);
await f('POST', `apps/${crm}/archiver`); r = await f('POST', `apps/${crm}/supprimer`, { nom: 'Clients essai' }); v('deletion refused', r.code === 409 && /Devis/.test(r.erreur), r); await f('POST', `apps/${crm}/remettre`);
r = await f('POST', `apps/${dev}/dupliquer`); const cop = r.id; r = await f('GET', `apps/${cop}`); v('a copy has its own data', !JSON.stringify(r.app.tables).includes('partage'), r.app.tables);

// Screens.
await aller(crm); await attendre(`$('.arbre .partagee')`); v('icon in the list', await js(`return $$('.arbre [data-choix-table] .partagee').length`) === 1); await cliquer('[data-choix-table="clients"]'); await attendre(`$('.partage-b.actif') && $('.cadre-grille [data-ligne]')`); await photo('sources-crm');
await cliquer('.partage-b'); v('sharing window', await js(`return $('dialog h2').innerText.includes('est partagée') && $('dialog [data-ok]').disabled`) === true, await js(`return $('dialog')?.innerText`)); await photo('sources-fenetre'); await touche('Escape');
await cliquer('[data-choix-table="secteurs"]'); await pause(500); v('plain icon', await js(`return !!$('.partage-b:not(.actif)')`)); await cliquer('.partage-b'); await photo('sources-partager'); await cliquer('dialog [data-ok]'); await attendre(`!$('dialog') && $('.partage-b.actif')`); v('shared with a click', await js(`return !!$('.partage-b.actif')`));
await aller(dev); await attendre(`$('[data-source]')`); await photo('sources-offerte'); await cliquer('[data-source]'); await attendre(`$('.partage-b.actif')`); await pause(1500); v('added with a click', await js(`return $('.titre-d').readOnly && !$('[data-d="champ-plus"]')`), await js(`return $('.tableur').innerText.slice(0, 300)`));
await cliquer('.tableur [data-champ="nom"]'); v('field set up elsewhere', await js(`return !$('[data-champ-nom]') && !!$('.bulle [data-b="croissant"]')`)); await touche('Escape');
r = await f('GET', `apps/${dev}`); v('link restored between the two sources', r.app.tables.find((t) => t.id === 'clients').champs.find((c) => c.id === 'secteur').type === 'fiche' && !r.problemes.length, r.problemes);
await cliquer('[data-choix-table="clients"]'); await pause(700); await photo('sources-devis');
await aller(`/groupes/${g}`); await attendre(`$('.bloc-g.sources li')`); v('settings of the group', await js(`return $$('.bloc-g.sources > ul > li').length`) === 2); await js(`$('.bloc-g.sources').scrollIntoView({ block: 'center' })`); await photo('sources-groupe');
await js(`[...$$('.bloc-g.sources > ul > li')].find((x) => x.innerText.includes('Clients\\n')).querySelector('[data-g=arreter]').click()`); await pause(200); await cliquer('dialog [data-ok]'); await pause(600); v('refusal explained', await js(`return $('dialog .faute').innerText`).then((x) => /Devis essai/.test(x))); await photo('sources-refus'); await touche('Escape');
await taille(390, 844); await js(`$('.bloc-g.sources').scrollIntoView()`); await pause(200); await photo('sources-mobile'); v('no overflow', await js(`return document.documentElement.scrollWidth <= innerWidth`)); await taille(1440, 900);

// Stopping keeps the rows of the three environments.
await mettre(dev, (a) => { a.tables = a.tables.filter((t) => !t.partage); a.ecrans[0].blocs = a.ecrans[0].blocs.slice(0, 1); a.processus = []; }); await f('POST', `apps/${dev}/publier`);
r = await f('POST', `apps/${crm}/sources/clients`, { partager: false }); v('stop accepted', r.code === 200 && !r.siennes.find((s) => s.table === 'clients').ouverte, r); r = await f('GET', `apps/${crm}/donnees`); v('rows kept', r.tables.clients.length === 3, r.tables); r = await f('GET', `apps/${idees}/donnees`); v('those of integration too', r.tables.clients.length === 1, r.tables);
r = await f('POST', `apps/${crm}/sources/secteurs`, { partager: false }); r = await f('POST', `apps/${crm}/groupe`, { groupe: '' }); v('leaving is possible', r.code === 200, r);

// Compiled workflows: the name of the shared table, and the mark on tasks.
const q = createRequire(import.meta.url), C = q(path.join(S, '../serveur/compilateur.js')), a = JSON.parse(fs.readFileSync(path.join(D, 'apps', `${crm}.json`))).publie, w = JSON.stringify(C.compiler({ ...a, physiques: { clients: 'partage_x__production' } }, { cle: 'k', acces: {} })); v('compilation', w.includes('"partage_x__production"') && w.includes('clients@partage_x__production') && !w.includes(`"studio_${crm}__clients"`));
v('grid', JSON.stringify(C.grille({ ...a, physiques: { clients: 'partage_x__production' } }, 'k')).includes('partage_x__production')); v('without sharing: unchanged', !JSON.stringify(C.grille(a, 'k')).includes('{\\"'));
fin();
