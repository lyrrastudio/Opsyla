// Rules: engine, server check, publication. Separate studio (8099), simulated n8n (5699), empty folder. "garder" leaves it running.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const S = import.meta.dirname, R = path.join(S, '..'), D = path.join(S, 'sortie', 'd98'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(path.join(D, 'apps'), { recursive: true });
const { comparer, etatRegles } = await import(path.join(R, 'public/regles.js'));
let ko = 0; const v = (q, ok, x) => { if (!ok) ko++; console.log(ok ? 'ok   ' : 'FAIL ', q, ok ? '' : JSON.stringify(x)); };
v('numbers', comparer('nombre', '12 000,5', 'superieur', '12000') && !comparer('nombre', '', 'inferieur', '5') && comparer('nombre', '0', 'rempli') && comparer('nombre', 9, 'inferieur', '10'));
v('texts, dates, yes or no', comparer('choix', 'Urgent', 'egal', 'urgent') && comparer('date', '2027-02-01', 'superieur', '2027-01-15') && comparer('ouinon', false, 'egal', 'non') && comparer('ouinon', true, 'egal', 'oui') && comparer('texte', 'abc', 'contient', 'B'));
const env = { ...process.env, PORT: '8099', DOSSIER_DONNEES: D, N8N_URL: 'http://localhost:5699', FAUX: '5699' }, faux = spawn('node', [path.join(S, 'fauxn8n.mjs')], { env, stdio: 'inherit' });
const st = spawn('node', ['serveur/server.js'], { cwd: R, env, stdio: 'inherit' }); await new Promise((s) => setTimeout(s, 1200));
let cookie = ''; const B = 'http://localhost:8099';
const f = async (m, c, b) => { const r = await fetch(B + (c.startsWith('/') ? c : `/api/${c}`), { method: m, redirect: 'manual', headers: { 'content-type': 'application/json', cookie }, body: m === 'GET' ? undefined : JSON.stringify(b || {}) }); const k = r.headers.getSetCookie().map((x) => x.split(';')[0]).join('; '); if (k) cookie = k; const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { /* page */ } return { code: r.status, loc: r.headers.get('location'), ...j }; };
let r = await f('POST', 'connexion', { email: 'chef@example.test', motDePasse: 'Essai-chef-1', adresse: 'localhost:5699' }); r = await f('POST', 'n8n/connecter'); r = await fetch(r.adresse, { redirect: 'manual' }); await f('GET', r.headers.get('location').replace(B, ''));
const src = {
  nom: 'Achats', langue: 'fr', format: 'web', couleur: '#3457a6', modele: 'classique', roles: ['Demandeur', 'Direction'],
  tables: [{ id: 'achats', nom: 'Achats', champs: [{ id: 'objet', nom: 'Objet', type: 'texte', requis: true }, { id: 'montant', nom: 'Montant', type: 'nombre', requis: true }, { id: 'nature', nom: 'Nature', type: 'choix', options: ['Matériel', 'Logiciel', 'Autre'] }, { id: 'justification', nom: 'Justification', type: 'long' }, { id: 'devis', nom: 'Référence du devis', type: 'texte' }, { id: 'urgent', nom: 'Urgent', type: 'ouinon' }] }],
  ecrans: [
    { id: 'accueil', nom: 'Demander', blocs: [{ id: 't', type: 'titre', texte: 'Nouvel achat' }, { id: 'f1', type: 'formulaire', texte: 'Votre demande', table: 'achats', champs: [], processus: '', action: 'Envoyer' }, { id: 'b1', type: 'bouton', texte: 'Continuer', vers: 'suivi' }, { id: 'aide', type: 'texte', texte: 'Réservé à la direction.' }],
      regles: [
        { id: 'r1', quand: { type: 'change', element: 'f1.montant' }, si: [{ sujet: 'f1.montant', operateur: 'superieur', valeur: '10000' }], alors: [{ type: 'afficher', cible: 'f1.justification' }, { type: 'obligatoire', cible: 'f1.justification' }] },
        { id: 'r2', quand: { type: 'change', element: 'f1.montant' }, si: [{ sujet: 'f1.montant', operateur: 'superieur', valeur: '50000' }], alors: [{ type: 'message', texte: 'Au-delà de 50 000 euros, la direction décide. Montant : {{montant}}.' }] },
        { id: 'r3', quand: { type: 'clic', element: 'b1' }, si: [{ sujet: 'f1.nature', operateur: 'egal', valeur: 'Logiciel' }], alors: [{ type: 'naviguer', ecran: 'logiciels' }] },
        { id: 'r4', quand: { type: 'envoi', element: 'f1' }, si: [{ sujet: 'f1.montant', operateur: 'superieur', valeur: '100000' }], alors: [{ type: 'arreter', texte: 'Plafond dépassé : 100 000 euros.' }] },
        { id: 'r5', quand: { type: 'ouverture' }, si: [{ sujet: 'profil', operateur: 'different', valeur: 'Direction' }], alors: [{ type: 'masquer', cible: 'aide' }] },
        { id: 'r6', quand: { type: 'enregistre', element: 'f1' }, si: [], alors: [{ type: 'naviguer', ecran: 'suivi' }] },
      ] },
    { id: 'logiciels', nom: 'Logiciels', blocs: [{ id: 't2', type: 'titre', texte: 'Catalogue des logiciels' }] },
    { id: 'suivi', nom: 'Suivi', blocs: [{ id: 'l1', type: 'liste', texte: 'Demandes', table: 'achats', champs: ['objet', 'montant', 'justification'], vue: 'tableau' }] },
  ], processus: [],
};
r = await f('POST', 'apps', { app: src }); const id = r.app?.id; v('application created with its rules', r.app?.ecrans[0].regles.length === 6 && !r.problemes?.length, r);
let x = await f('GET', `apps/${id}`); const a = x.app, et = (s, role = 'Demandeur') => etatRegles(a, a.ecrans[0], { saisies: { f1: s }, role });
let e = et({}); v('at first: justification and help hidden', e.caches.has('f1.justification') && e.caches.has('aide') && !e.requis.has('f1.justification'), [...e.caches]);
e = et({ montant: '12000' }, 'Direction'); v('above the threshold: justification visible and required', !e.caches.has('f1.justification') && e.requis.has('f1.justification') && !e.caches.has('aide'));
v('saving without changing anything keeps the same content', JSON.stringify((await f('PUT', `apps/${id}`, { app: a, version: x.version }))) !== '' && JSON.stringify((await f('GET', `apps/${id}`)).app) === JSON.stringify(a));
const casse = structuredClone(a); casse.ecrans[0].regles[0].si[0].sujet = 'f1.disparu'; casse.ecrans[0].regles[1].alors[0].texte = '{{inconnu}}'; casse.ecrans[0].regles[2].alors[0].ecran = 'nulle_part'; casse.ecrans[0].regles[3].alors[0].type = 'afficher';
x = await f('GET', `apps/${id}`); r = await f('PUT', `apps/${id}`, { app: casse, version: x.version }); v('broken rules pointed out', r.problemes?.filter((p) => p.regle).length === 4, r.problemes); r = await f('PUT', `apps/${id}`, { app: a, version: r.version }); v('everything is repaired', r.problemes?.length === 0, r);
r = await f('POST', `apps/${id}/publier`); v('publication', r.code === 200, r);
const envoyer = (d) => f('POST', `/app/${id}/api/envoyer`, { role: 'Demandeur', bloc: 'f1', donnees: d }), lignes = async () => (await f('GET', `/app/${id}/api/donnees`)).tables.achats;
r = await envoyer({ objet: 'A', montant: 500, justification: 'glissée en douce' }); let l = await lignes(); v('a hidden field is not saved', r.code === 200 && !l.at(-1).justification, l);
r = await envoyer({ objet: 'B', montant: 20000 }); v('justification required by the server', r.code === 400 && /Justification/.test(r.erreur), r);
r = await envoyer({ objet: 'B', montant: 20000, justification: 'Besoin réel' }); l = await lignes(); v('full submission accepted', r.code === 200 && l.at(-1).justification === 'Besoin réel', r);
r = await envoyer({ objet: 'C', montant: 200000, justification: 'x' }); v('ceiling refused by the server', r.code === 400 && /Plafond/.test(r.erreur), r);
console.log(ko ? `${ko} FAILED` : 'All good'); console.log('pids', faux.pid, st.pid, id);
if (process.argv[2] !== 'garder') { faux.kill(); st.kill(); process.exit(ko ? 1 : 0); }
