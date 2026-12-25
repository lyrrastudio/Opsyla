import fs from 'node:fs'; import path from 'node:path'; import { semer, v, fin, f, js, cdp, photo, aller, attendre, cliquer, pause, taille, ecrire, R } from './banc.mjs';
const { APPLICATIONS, SECTEURS, DOMAINES, construire } = await import(path.join(R, 'public/catalogue-apps.js'));
// every application: created with nothing to fix, then published without its agent (the simulated n8n has no credential)
let mal = [], pub = [];
for (const m of APPLICATIONS) for (const langue of ['fr', 'en']) {
  let r = await f('POST', 'apps', { app: construire(m, { langue }) }); if (r.code !== 200 || r.problemes?.length) mal.push([m.id, langue, r.problemes || r]);
  r = await f('POST', 'apps', { app: construire(m, { langue, agent: false }) }); const p = await f('POST', `apps/${r.app.id}/publier`); if (p.code !== 200) { pub.push([m.id, langue, p]); continue; }
  const a = r.app, val = (c) => ({ nombre: 100, date: '2027-01-05', choix: c.options?.[0], ouinon: true, fiche: 'x', texte: 'Essai', long: 'Essai', fichier: '' })[c.type]; if (a.tables[1]) await semer(a.id, a.tables[1].id, [{ [a.tables[1].champs[0].id]: 'x' }]);
  const s = await f('POST', `/app/${a.id}/api/envoyer`, { bloc: 'saisie', role: a.roles[0], donnees: Object.fromEntries(a.tables[0].champs.filter((c) => c.type !== 'fichier').map((c) => [c.id, val(c)])) }); if (s.code !== 200) pub.push([m.id, langue, s.erreur || s]);
}
v('44 created with nothing to fix', !mal.length, mal); v('44 published, and a request accepted (except the required document, not attached here)', pub.length === 2 && pub.every(([i, , e]) => i === 'conformite' && /Justificatif|Supporting/.test(e)), pub);
await aller('/ia'); await aller(''); await photo('c0'); v('link on the home page', await js(`return !!$('.ailleurs[href="#/catalogue"]')`));
await cliquer('.ailleurs[href="#/catalogue"]'); await attendre(`$('.rayonnage')`); await pause(700); await photo('c1'); v('22 tiles', await js(`return $$('.catalogue .tuile').length`) === 22); v('22 departments', await js(`return $$('.rayonnage nav li').length`) === 22);
for (const [id] of [...SECTEURS, ...DOMAINES]) { await js(`location.hash = '/catalogue/${id}'`); await pause(150); const n = await js(`return $$('.catalogue .tuile').length`); if (!n) v(`department ${id}`, false, n); }
await aller('/catalogue/immobilier'); await photo('c2'); await aller('/catalogue/ia_ventes'); await photo('c2b');
await cliquer('.catalogue .tuile a'); await attendre(`$('.obtenu')`); await pause(700); await photo('c3'); v('diagram', await js(`return $$('.plan.lu .noeud').length`) > 5); const avant = await js(`return $$('.plan.lu .noeud').length`);
await js(`$('.contenu').scrollIntoView({ block: 'end' })`); await pause(200); await photo('c4'); await js(`scrollTo(0,0)`);
await cliquer('[data-c="agent"]'); await pause(300); v('agent removed from the diagram', await js(`return $$('.plan.lu .noeud').length`) === avant - 1); await cliquer('[data-c="agent"]');
await js(`const s = $('[data-c=langue]'); s.value = 'en'; s.dispatchEvent(new Event('change', { bubbles: true }))`); await pause(300); v('name translated', /Lead/.test(await js(`return $('[data-c=nom]').value`)));
await cliquer('button[data-c="modele"]'); await pause(500); await js(`$$('dialog [data-modele]')[3].click()`); await pause(400); v('visual template chosen', !(await js(`return !!$('dialog')`)));
await cliquer('.finir .fort'); v('editor open', await attendre(`/^#[a-z]/.test(location.hash) && $('.atelier, .scene')`)); await pause(700); await photo('c5');
await aller('/catalogue/app/conges'); await js(`$('[data-c=expediteur]').focus()`); await ecrire('rh@example.com'); await cliquer('.finir .fort'); v('created despite the address being typed', await attendre(`/^#conges/.test(location.hash)`));
{ const r = await f('GET', `apps/${await js(`return location.hash.slice(1)`)}`); v('email step present', r.app.processus[0].noeuds.some((n) => n.type === 'email' && n.expediteur === 'rh@example.com')); }
await aller('/catalogue/app/visites'); await js(`$$('.obtenu .tuile')[3].scrollIntoView({ block: 'center' })`); await pause(300); await photo('c9'); await aller('/catalogue/video'); await cliquer('[data-decrire]'); await pause(900); v('request prepared', /Vidéo/.test(await js(`return $('#demande').value`)), await js(`return $('#demande').value`));
for (const [l, h] of [[390, 844], [1024, 768]]) { await taille(l, h); await aller('/catalogue/rh'); await photo(`c6-${l}`); v(`${l} px without overflow`, await js(`return document.documentElement.scrollWidth <= innerWidth`)); await aller('/catalogue/app/reserves'); await photo(`c7-${l}`); v(`${l} px record`, await js(`return document.documentElement.scrollWidth <= innerWidth`)); }
await taille(1440, 900); await js(`document.cookie = 'langue=en; path=/'`); await cdp('Page.reload'); await pause(1300); await aller('/catalogue'); await photo('c8'); v('English', !/[éèà]/.test(await js(`return $('.rayonnage nav').textContent`)));
fin();
