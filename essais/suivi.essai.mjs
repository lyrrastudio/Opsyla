import { v, fin, js, cdp, photo, aller, cliquer, pause, taille, f, B, attendre } from './banc.mjs';
const faux = (u, b) => fetch(`http://localhost:5699/${u}`, { method: 'POST', body: JSON.stringify(b) }).then((r) => r.json());
const app = { langue: 'fr', nom: 'Demandes de matériel', roles: ['Demandeur', 'Chef', 'Achats', 'Direction'], tables: [{ id: 'demandes', nom: 'Demandes', champs: [{ id: 'objet', nom: 'Objet', type: 'texte', requis: true }] }],
  ecrans: [{ id: 'accueil', nom: 'Accueil', blocs: [{ id: 'f', type: 'formulaire', texte: 'Demande', table: 'demandes', processus: 'p' }, { id: 't', type: 'taches', texte: 'À décider' }] }],
  processus: [{ id: 'p', nom: 'Valider', table: 'demandes', noeuds: [{ id: 'depart', type: 'depart' }, { id: 't', type: 'tache', titre: 'Valider {{objet}}', role: 'Chef' }, { id: 'ok', type: 'statut', valeur: 'Accordée' }, { id: 'non', type: 'statut', valeur: 'Refusée' }],
    liens: [{ de: 'depart', sortie: 'suite', vers: 't' }, { de: 't', sortie: 'approuvee', vers: 'ok' }, { de: 't', sortie: 'refusee', vers: 'non' }] }] };
let r = await f('POST', 'apps', { app }); const id = r.app.id, A = `/app/${id}/api/`;
await aller(id); await cliquer('[data-vue="processus"]'); await pause(500); await cliquer('[data-choix-noeud="t"]'); await pause(400); await photo('s0');
await cliquer(`$$('.droite label').find((x) => /Achats/.test(x.textContent) && x.querySelector('[type=checkbox]')).querySelector('input')`); await pause(500);
console.log(await js(`const e = $('.droite [data-refaire]'); e.focus(); e.value = '2'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return document.activeElement.outerHTML.slice(0, 200)`)); await pause(600); await photo('s1');
await js(`const e = $$('.droite .r').find((x) => /Sans réponse/.test(x.textContent)).querySelector('select'); e.value = 'Direction'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }))`); await pause(1500);
r = await f('GET', `apps/${id}`); const t = (r.app || r.brouillon).processus[0].noeuds.find((x) => x.id === 't'); v('settings saved', t.autres?.[0] === 'Achats' && t.delai === 2 && t.unite === 'days' && t.remplacant === 'Direction', t);
r = await f('POST', `apps/${id}/publier`); v('published', r.code === 200, r);
r = await f('GET', `apps/${id}/suivi`); v('empty follow-up', r.dossiers?.length === 0 && !r.ancienne, r);
const env = async (o) => { const x = await f('POST', `${A}envoyer`, { bloc: 'f', role: 'Demandeur', donnees: { objet: o } }); if (!x.id) console.log(x); return x.id; };
const a = await env('Écran <b>27</b> pouces'), b = await env('Casque audio'), c = await env('Chaise de bureau'), d = await env('Clavier');
await faux('changer', { app: id, quoi: 'passages', ou: { dossier_id: b }, valeurs: { etat: 'echec', etape: 'Appeler un service web', message: 'Connexion refusée' } }); await faux('changer', { app: id, quoi: 'taches', ou: { dossier_id: b }, valeurs: { statut: 'approuvee' } });
await faux('changer', { app: id, quoi: 'taches', ou: { dossier_id: c }, valeurs: { echeance: new Date(Date.now() - 36e5).toISOString(), relances: 1 } }); await faux('changer', { app: id, quoi: 'taches', ou: { dossier_id: d }, valeurs: { statut: 'approuvee' } });
await aller(`/suivi/${id}`); await photo('s2'); const n = () => js(`return $$('.suivi-l > li').length`);
v('four records', await n() === 4, await n()); v('text escaped', await js(`return !$('.suivi-l summary b b')`)); console.log(await js(`return $('.corps-d').innerText`));
for (const [k, x] of [['echec', 1], ['retard', 1], ['attente', 1], ['calme', 1], ['tous', 4]]) { await cliquer(`[data-etat="${k}"]`); v(`filter ${k}`, await n() === x, await n()); }
await cliquer('.e-echec summary'); await cliquer('.e-retard summary'); await pause(200); await photo('s3'); v('link to n8n', /\/workflow\/w\d+\/executions\/\d+$/.test(await js(`return $('.echec-d a').href`)));
await js(`const e = $('.cherche-d input'); e.focus(); e.value = 'CASQUE'; e.dispatchEvent(new Event('input', { bubbles: true }))`); v('search', await n() === 1); await js(`const e = $('.cherche-d input'); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true }))`);
await env('Souris'); v('updates by itself', await attendre(`$$('.suivi-l > li').length === 5`)); v('details left open', await js(`return $$('.suivi-l details[open]').length`) === 2);
await taille(390, 844); await pause(200); await photo('s4'); v('phone without overflow', await js(`return document.documentElement.scrollWidth <= innerWidth`)); await taille(1440, 900);
r = await f('GET', `${A}donnees`); v('nothing internal sent to users', !JSON.stringify(r).includes('adresse_reprise') && !('passages' in r) && !('passages__' in (r.tables || {})) && !r.taches.some((x) => 'etape' in x), Object.keys(r));
// The application: due date shown, a new decision announced, count in the tab.
await cdp('Page.navigate', { url: `${B}/app/${id}` }); await pause(1500); await js(`const s = $('select'); s.value = 'Chef'; s.dispatchEvent(new Event('change', { bubbles: true }))`); await pause(700); await photo('s5');
v('due date in the application', await js(`return $$('.a-limite').length`) >= 2 && await js(`return !!$('.a-limite.passee')`)); const t0 = await js(`return document.title`); v('count', /^\(3\) /.test(t0), t0);
await env('Lampe'); v('new decision announced', await attendre(`document.body.innerText.includes('Une nouvelle décision vous attend')`, 20000)); v('count follows', /^\(4\) /.test(await js(`return document.title`)), await js(`return document.title`)); await photo('s6');
await cdp('Page.navigate', { url: `${B}/studio` }); await pause(1200); v('link on the home page', await js(`return !!$('a[href="#/suivi/${id}"]')`)); await aller(id); v('button in the editor', await js(`return !!$('.haut [data-choix-app=suivi]')`));
fin();
