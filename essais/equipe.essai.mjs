// Permissions per application: server (every address), then screens. Invented accounts.
import { f as chef, B, v, fin, js, aller, attendre, cliquer, ecrire, photo, taille, cdp, pause, D } from './banc.mjs';
import { devis } from './app-devis.mjs';
import fs from 'node:fs'; import path from 'node:path';
function client() { let cookie = ''; const c = async (m, u, b) => { const r = await fetch(B + (u.startsWith('/') ? u : `/api/${u}`), { method: m, redirect: 'manual', headers: { 'content-type': 'application/json', cookie }, body: m === 'GET' ? undefined : JSON.stringify(b || {}) }); const k = r.headers.getSetCookie().map((x) => x.split(';')[0]).join('; '); if (k) cookie = k; let j = {}; try { j = JSON.parse(await r.text()); } catch { /* page */ } return { code: r.status, ...j }; }; return c; }
const M = { email: 'membre@example.test', motDePasse: 'Essai-membre-1' }, membre = client(); let r = await membre('POST', 'connexion', M); v('the member enters', r.code === 200, r);

r = await chef('POST', 'apps', { app: { ...devis({ dans: 30 }), nom: 'Devis du chef' } }); const id = r.app.id; v('the creator manages', r.droit === 'gerer', r.droit);
r = await chef('POST', `apps/${id}/publier`); v('published', r.code === 200, r);
const vues = async () => (await membre('GET', 'etat')).apps.map((a) => [a.id, a.droit]);
v('a new application is not in the others\' list', !(await vues()).some(([x]) => x === id));
const T = [['GET', ''], ['PUT', ''], ['GET', '/git'], ['GET', '/mesures'], ['GET', '/donnees'], ['GET', '/suivi'], ['GET', '/droits'], ['GET', '/utilisateurs'], ['POST', '/droits'], ['POST', '/utilisateurs'], ['POST', '/mode'], ['POST', '/publier'], ['POST', '/dupliquer'], ['POST', '/archiver'], ['POST', '/remettre'], ['POST', '/supprimer'], ['POST', '/estimer'], ['POST', '/donnees/devis'], ['PUT', '/utilisateurs/x'], ['POST', '/utilisateurs/x/motdepasse'], ['POST', '/utilisateurs/x/supprimer'], ...['version', 'branche', 'ouvrir', 'supprimer', 'fusionner', 'revenir', 'depot', 'synchroniser', 'reel'].map((x) => ['POST', `/git/${x}`])];
for (const [m, u] of T) { r = await membre(m, `apps/${id}${u}`, {}); v(`without permission, ${m} ${u || '/'}: not found`, r.code === 404 && !r.app, r); }
r = await membre('GET', `/app/${id}/api/modele`); v('without permission, the test page is closed', r.code === 404 && !r.app, r); r = await membre('GET', `/app/${id}/api/donnees`); v('without permission, its data too', r.code === 404 && !r.tables, r);
r = await membre('POST', 'ia/travaux', { app: id, demande: 'Ajoute un champ' }); v('without permission, no request to the AI', r.code === 404, r);

r = await chef('POST', `apps/${id}/droits`, { email: 'pas une adresse', droit: 'modifier' }); v('address refused', r.code === 400, r); r = await chef('POST', `apps/${id}/droits`, { email: M.email, droit: 'roi' }); v('unknown permission refused', r.code === 400, r);
r = await chef('POST', `apps/${id}/droits`, { email: ' Membre@Example.test ', droit: 'consulter' }); v('shared for viewing', r.membres?.[0]?.email === M.email && r.membres[0].nom === 'Dominique Essai', r);
const ATTENDU = { consulter: [['GET', ''], ['GET', '/git'], ['GET', '/droits']], modifier: [['GET', '/suivi'], ['GET', '/donnees']], gerer: [['GET', '/utilisateurs']] };
const niveaux = ['consulter', 'modifier', 'gerer'];
for (const n of niveaux) {
  await chef('POST', `apps/${id}/droits`, { email: M.email, droit: n });
  for (const k of niveaux) for (const [m, u] of ATTENDU[k]) { r = await membre(m, `apps/${id}${u}`); const oui = niveaux.indexOf(k) <= niveaux.indexOf(n); v(`${n}: ${m} ${u || '/'} ${oui ? 'allowed' : 'refused'}`, r.code === (oui ? 200 : 403) && (!oui || r.droit === n), r); }
  r = await membre('GET', `apps/${id}`); r = await membre('PUT', `apps/${id}`, { app: r.app, version: r.version }); v(`${n}: save`, r.code === (n === 'consulter' ? 403 : 200), r);
  r = await membre('POST', `apps/${id}/mode`, { mode: 'test' }); v(`${n}: change the mode`, r.code === (n === 'gerer' ? 200 : 403), r);
}
await chef('POST', `apps/${id}/droits`, { email: M.email, droit: 'modifier' });
r = await membre('POST', `apps/${id}/publier`); v('editing: publishes in test', r.code === 200, r);
await chef('POST', `apps/${id}/utilisateurs`, { identifiant: 'lou', nom: 'Lou', roles: ['Commercial'] }); await chef('POST', `apps/${id}/mode`, { mode: 'production' });
r = await membre('POST', `apps/${id}/publier`); v('editing: does not publish in production', r.code === 403, r); r = await chef('POST', `apps/${id}/publier`); v('the chief publishes in production', r.code === 200, r); await chef('POST', `apps/${id}/mode`, { mode: 'test' });
r = await membre('POST', `apps/${id}/git/branche`, { nom: 'essai' }); const br = r.id; v('editing: creates a branch', r.code === 200 && br, r); r = await membre('GET', `apps/${br}`); v('the branch follows the permissions of the application', r.droit === 'modifier', r);
await chef('POST', `apps/${id}/droits`, { email: M.email, droit: '' }); r = await membre('GET', `apps/${br}`); v('permission removed: the branch closes too', r.code === 404, r); r = await membre('GET', `/app/${id}/api/modele`); v('and the test page too', r.code === 404, r);
r = await chef('POST', `apps/${id}/droits`, { tous: 'consulter' }); r = await membre('GET', `apps/${id}`); v('the whole team views', r.droit === 'consulter', r);
r = await membre('POST', `apps/${id}/dupliquer`); v('the copy belongs to whoever makes it', r.code === 200 && (await vues()).some(([x, d]) => x === r.id && d === 'gerer'), r); const copie = r.id;
r = await chef('GET', `apps/${copie}`); v('an administrator manages everything', r.droit === 'gerer', r);
r = await membre('POST', `apps/${copie}/droits`, { tous: 'consulter' }); v('the creator keeps their place', r.code === 200, r); r = await membre('POST', `apps/${copie}/droits`, { email: M.email, droit: 'consulter' }); v('the creator does not demote themselves', r.code === 400, r);
// A record from before permissions: open to the whole team.
const ff = path.join(D, 'apps', `${copie}.json`), j = JSON.parse(fs.readFileSync(ff)); delete j.acces; fs.writeFileSync(ff, JSON.stringify(j)); r = await membre('GET', `apps/${copie}`); v('older application: as before', r.droit === 'gerer', r);
r = await membre('POST', `apps/${copie}/droits`, { tous: '' }); v('nobody locks themselves out', r.code === 400, r);
r = await membre('POST', 'ia/modeles-locaux', { adresse: 'http://localhost:5699' }); v('a member cannot have an address called', r.code === 403, r);
r = await fetch(`${B}/sante`).then((x) => x.json()); v('health check', r.ok === true, r);

// Screens, on the chief's side.
await taille(1440, 900); await aller('#/ia'); await aller(''); await js(`$('[data-app="${id}"] .plus-app summary').click()`); await pause(200); await js(`$('[data-app="${id}"]').scrollIntoView({ block: 'center' })`); await photo('e1');
v('"Share" in the menu', await js(`return !!$('[data-app="${id}"] a[href="#/equipe/${id}"]')`)); await aller(`#/equipe/${id}`); v('the Team page', await attendre(`$('.equipe .inviter')`));
await js(`$('.inviter input').focus()`); await ecrire('nouvelle@example.test'); await js(`$('.inviter form, form.inviter').requestSubmit()`); v('person added', await attendre(`$('[data-de="nouvelle@example.test"]')`)); await photo('e2');
await js(`const s = $('[data-tous]'); s.value = 'consulter'; s.dispatchEvent(new Event('change', { bubbles: true }))`); await pause(400);
await js(`$('[data-retirer="nouvelle@example.test"]').click()`); v('person removed', await attendre(`!$('[data-de="nouvelle@example.test"]')`));
// Screens, on the member's side.
await js(`await fetch('/api/deconnexion', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); await fetch('/api/connexion', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(${JSON.stringify(M)}) })`);
await cdp('Page.navigate', { url: `${B}/studio?m#` }); await pause(1500); await photo('e3');
let t = await js(`const l = $('[data-app="${id}"]'); return l && $$('[data-app="${id}"] :is(.plus-app, .pied)').map((x) => x.textContent).join(' ')`); v('card without reserved actions', typeof t === 'string' && !/Utilisateurs|Suivi|Archiver|Partager/.test(t), t);
await aller(`#${id}`); await attendre(`$('.s.lecture')`); t = await js(`return { pub: !!$('[data-a=publier]'), ia: getComputedStyle($('.assistant')).display, note: $('.haut .note').textContent, champ: $('.droite input').disabled }`); v('editor for viewing', !t.pub && t.ia === 'none' && /consultation/.test(t.note) && t.champ, t); await photo('e4');
await js(`$('[data-choix-app]').click()`); await pause(300); t = await js(`return $('.bas-arbre').innerText`); v('neither Users nor Team', !/Utilisateurs|Équipe/.test(t), t);
await aller(`#/versions/${id}`); t = await js(`return [$$('.versions section button:not(:disabled)').length, $('.versions').innerText.includes('consulter')]`); v('versions for reading', t[0] === 0 && t[1], t); await photo('e5');
await aller('#/ia'); t = await js(`return [$$('.reglages-ia .fournisseur :is(input,button,select):not(:disabled)').length, !!$('.souci')]`); v('AI settings for reading', t[0] === 0 && t[1], t);
await chef('POST', `apps/${id}/droits`, { email: M.email, droit: 'modifier' }); await chef('POST', `apps/${id}/mode`, { mode: 'integration' }); await aller(`#${id}`); t = await js(`return [$('[data-a=publier]').disabled, $('[data-a=publier]').title, $('.droite input').disabled]`); v('outside test, Publish is off and explained', t[0] === true && t[1].length > 20 && t[2] === false, t);
await aller(`#/versions/${id}`); t = await js(`return [$$('.versions [data-mode]').every((x) => x.disabled), $('#version button, #branche button').disabled]`); v('editing: versions yes, mode no', t[0] && !t[1], t); await photo('e6');
fin();
