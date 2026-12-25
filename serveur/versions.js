// Versions and environments. Each application has its git repository; each open branch is an environment:
// a separate record, with its own identifier, hence its own tables, workflows and address in n8n.
const { T, langue } = require('./langue'), { traduire } = require('../public/langue.js');
const path = require('path'), crypto = require('crypto');
const { normaliser, ident } = require('./modele'), { fusionner, ecarts } = require('./fusion'), depot = require('./depot');

module.exports = function versions({ dossier, Erreur, lire, ecrire, existe, fiches, retirer, aJour, modeDe, reelDe }) {
  const PRINCIPALE = 'main', refus = (m, code = 409) => new Erreur(code, m);
  const racineDe = (f) => f.racine || f.brouillon.id, principaleDe = (r) => r.git?.principale || PRINCIPALE, brancheDe = (f) => (f.racine ? f.branche : principaleDe(f));
  const depotDe = (racine) => depot(path.join(dossier, `${racine}.git`));
  // What is written to git does not depend on the environment.
  const contenu = (f) => normaliser(f.brouillon, racineDe(f));
  const environnements = (racine) => fiches().filter((f) => racineDe(f) === racine);
  const message = (l) => (l.length === 1 ? l[0] : l.length ? `${T`${l.length} changements`}\n\n${l.map((x) => `- ${x}`).join('\n')}` : T`Nouvelle version`);

  // One git operation at a time per application.
  const files = new Map();
  const chacunSonTour = (racine, fn) => { const p = (files.get(racine) || Promise.resolve()).then(fn, fn); files.set(racine, p.catch(() => {})); return p; };

  async function assurer(racine) {
    const d = depotDe(racine), r = lire(racine);
    if (!d.existe()) await d.creer(principaleDe(r));
    if (!await d.tete(`refs/heads/${principaleDe(r)}`)) await d.ecrire(principaleDe(r), contenu(r), T`Première version`, []);
    return d;
  }
  async function contexte(id) {
    const f = lire(id), racine = racineDe(f), d = await assurer(racine), r = f.racine ? lire(racine) : f, branche = brancheDe(f), tete = await d.tete(`refs/heads/${branche}`);
    if (!tete) throw refus(T`Cette branche n’existe plus.`, 404);
    return { f, r, racine, d, branche, tete, principale: principaleDe(r), url: r.git?.url || '' };
  }
  const lireVersion = async (d, commit, racine) => { const a = await d.lire(commit); return a && normaliser(a, racine); };
  const enAttente = async (c, f = c.f, tete = c.tete) => ecarts(await lireVersion(c.d, tete, c.racine), contenu(f));
  const propre = async (c) => { if ((await enAttente(c)).length) throw refus(T`La branche « ${c.branche} » a des changements non enregistrés. Enregistrez d’abord une version.`); };
  const appliquer = (id, app) => { const f = lire(id); f.brouillon = normaliser(app, id); f.version++; ecrire(f); return f; };

  function ouvrirEnvironnement(racine, branche, app) {
    const deja = environnements(racine).find((f) => brancheDe(f) === branche); if (deja) return deja.brouillon.id;
    const base = `${racine.slice(0, 17).replace(/_+$/, '')}_${ident(branche, 'test').slice(0, 9)}`.replace(/_+$/, ''); let id = base, n = 2; while (existe(id)) id = `${base}_${n++}`;
    ecrire({ version: 1, cle: crypto.randomBytes(24).toString('base64url'), racine, branche, reel: false, mode: 'test', brouillon: normaliser(app, id), n8n: null, publie: null }); return id;
  }

  async function etat(id) {
    const c = await contexte(id), { d } = c, envs = environnements(c.racine), locales = await d.branches('refs/heads/'), loin = await d.branches('refs/remotes/origin/'), tetePrincipale = locales.find((b) => b.nom === c.principale).commit;
    const branches = [];
    for (const nom of new Set([c.principale, ...locales.map((b) => b.nom), ...loin.map((b) => b.nom)])) {
      const l = locales.find((b) => b.nom === nom), o = loin.find((b) => b.nom === nom), v = l || o, env = envs.find((f) => brancheDe(f) === nom);
      branches.push({
        nom, id: env?.brouillon.id || null, locale: !!l, date: v.date, sujet: v.sujet, publiee: !!env?.publie, depubliee: !!env?.depublieLe, aJour: !!env && aJour(env), mode: env ? modeDe(env) : null, changements: env && l ? (await enAttente(c, env, l.commit)).length : 0,
        principale: nom === c.principale ? null : await d.ecart(v.commit, tetePrincipale), distante: c.url ? (o ? (l ? await d.ecart(l.commit, o.commit) : { avance: 0, retard: 0 }) : { avance: null, retard: 0 }) : null,
      });
    }
    return { racine: c.racine, nom: c.f.brouillon.nom, branche: c.branche, principale: c.principale, url: c.url, dossier: d.dossier, reel: c.f.racine ? !!c.f.reel : null, mode: modeDe(c.f), version: c.f.version, enAttente: await enAttente(c), branches, historique: await d.historique(c.tete) };
  }

  async function enregistrer(id, texte) {
    const c = await contexte(id), l = await enAttente(c); if (!l.length) throw refus(T`Rien n’a changé depuis la dernière version.`);
    const t = String(texte || '').trim().slice(0, 2000); await c.d.ecrire(c.branche, contenu(c.f), t || message(l), [c.tete]); return etat(id);
  }
  async function creerBranche(id, nom) {
    const c = await contexte(id), n = String(nom || '').trim().replace(/\s+/g, '-');
    if (!depot.nomValable(n)) throw refus(T`Ce nom de branche n’est pas accepté. Utilisez des lettres sans accent, des chiffres, - et /.`, 400);
    if ([...await c.d.branches('refs/heads/'), ...await c.d.branches('refs/remotes/origin/')].some((b) => b.nom.toLowerCase() === n.toLowerCase())) throw refus(T`La branche « ${n} » existe déjà.`);
    try { await c.d.poser(n, c.tete); } catch { throw refus(T`Ce nom de branche entre en conflit avec une autre branche.`); }
    return { id: ouvrirEnvironnement(c.racine, n, await lireVersion(c.d, c.tete, c.racine)) };
  }
  // A branch coming from the remote repository becomes an environment when it is opened.
  async function ouvrir(id, nom) {
    const c = await contexte(id); let t = await c.d.tete(`refs/heads/${nom}`);
    if (!t) { t = await c.d.tete(`refs/remotes/origin/${nom}`); if (!t) throw refus(T`Cette branche n’existe plus.`, 404); if (!await c.d.lire(t)) throw refus(T`Cette branche ne contient pas d’application du studio.`); await c.d.poser(nom, t); }
    const a = await lireVersion(c.d, t, c.racine); if (!a) throw refus(T`Cette branche ne contient pas d’application du studio.`);
    return { id: nom === c.principale ? c.racine : ouvrirEnvironnement(c.racine, nom, a) };
  }
  async function supprimer(id, nom, sur) {
    const c = await contexte(id); if (nom === c.principale) throw refus(T`La branche principale ne se supprime pas.`);
    const env = environnements(c.racine).find((f) => f.racine && f.branche === nom), t = await c.d.tete(`refs/heads/${nom}`); if (!t) throw refus(T`Cette branche n’existe plus.`, 404);
    const perdus = (await c.d.ecart(t, await c.d.tete(`refs/heads/${c.principale}`))).avance, attente = env ? (await enAttente(c, env, t)).length : 0;
    if ((perdus || attente) && !sur) return { confirmer: true, versions: perdus, changements: attente };
    if (env) await retirer(env); await c.d.supprimer(nom); return { id: c.racine };
  }

  // Merges a commit into the environment's branch. Returns the conflicts to settle, or the new application.
  async function integrer(c, eux, choix, texte) {
    const { avance, retard } = await c.d.ecart(c.tete, eux); if (!retard) return { rien: true };
    const app = await lireVersion(c.d, eux, c.racine), nous = await lireVersion(c.d, c.tete, c.racine);
    let r = app || nous;
    if (!avance && app) await c.d.poser(c.branche, eux, c.tete);
    else {
      if (app) { const b = await c.d.ancetre(c.tete, eux), x = fusionner(b && await lireVersion(c.d, b, c.racine), nous, app, choix); if (x.conflits.length) return { conflits: x.conflits }; r = normaliser(x.app, c.racine); }
      await c.d.ecrire(c.branche, r, texte, [c.tete, eux], await c.d.arbreFusionne(c.tete, eux));
    }
    c.tete = await c.d.tete(`refs/heads/${c.branche}`); appliquer(c.f.brouillon.id, r); return { changements: ecarts(nous, r) };
  }
  async function fusion(id, de, choix) {
    const c = await contexte(id), t = await c.d.tete(`refs/heads/${de}`); if (!t || de === c.branche) throw refus(T`Cette branche n’existe plus.`, 404);
    const env = environnements(c.racine).find((f) => brancheDe(f) === de);
    if (env && (await enAttente(c, env, t)).length) throw refus(T`La branche « ${de} » a des changements non enregistrés. Enregistrez d’abord une version.`);
    await propre(c); return integrer(c, t, choix, T`Fusion de « ${de} » dans « ${c.branche} »`);
  }
  async function revenir(id, commit) {
    const c = await contexte(id); if (!/^[0-9a-f]{40}$/.test(commit)) throw refus(T`Cette version n’existe pas.`, 404); await propre(c);
    const a = await c.d.tete(commit) && await lireVersion(c.d, commit, c.racine); if (!a) throw refus(T`Cette version n’existe pas.`, 404);
    appliquer(id, a); return etat(id);
  }
  // Local git (empty address) or remote repository. Access to the remote repository is that of git on this computer: no password here.
  async function regler(id, adresse) {
    const c = await contexte(id), url = String(adresse || '').trim(); let principale = c.principale;
    if (url) {
      if (!depot.adresseValable(url)) throw refus(T`Cette adresse n’est pas acceptée. Exemple : https://github.com/organisation/depot.git, sans mot de passe ni jeton.`, 400);
      const la = await c.d.branchePrincipale(url); if (la && la !== principale && depot.nomValable(la) && !await c.d.tete(`refs/heads/${la}`)) { await c.d.renommer(principale, la); principale = la; }
      if (url !== c.url) await c.d.oublierDistant(); await c.d.recevoir(url);
    } else await c.d.oublierDistant();
    const r = lire(c.racine); r.git = { url, principale }; ecrire(r); return etat(id);
  }
  async function synchroniser(id, choix) {
    const c = await contexte(id); if (!c.url) throw refus(T`Indiquez d’abord l’adresse du dépôt distant.`, 400);
    await c.d.recevoir(c.url); const t = await c.d.tete(`refs/remotes/origin/${c.branche}`); let r = {};
    if (t && (await c.d.ecart(c.tete, t)).retard) { await propre(c); r = await integrer(c, t, choix, T`Fusion de la version distante de « ${c.branche} »`); if (r.conflits) return r; }
    const envoyees = t ? (await c.d.ecart(c.tete, t)).avance : null; if (envoyees !== 0) await c.d.envoyer(c.url, c.branche);
    return { recus: r.changements || [], envoyees: envoyees === null ? -1 : envoyees };
  }
  // Publishing always keeps a trace of what goes to n8n.
  async function tracer(id) { const c = await contexte(id), l = await enAttente(c); return l.length ? c.d.ecrire(c.branche, contenu(c.f), message(l), [c.tete]) : c.tete; }

  // Outside production, emails and web calls are not sent: they are recorded in the history.
  function pourPublier(f) {
    if (!f.racine) return f.brouillon; const W = traduire(f.brouillon.langue), app = structuredClone(f.brouillon); app.nom = `${app.nom} [${f.branche}]`.slice(0, 90);
    if (!reelDe(f)) for (const p of app.processus) p.noeuds = p.noeuds.map((n) => (n.prevenir ? { ...n, prevenir: undefined, expediteur: undefined } : n.type === 'email' ? { id: n.id, x: n.x, y: n.y, type: 'journal', message: W`E-mail non envoyé (environnement de test), pour ${n.a} : ${n.objet}` } : n.type === 'http' ? { id: n.id, x: n.x, y: n.y, type: 'journal', message: W`Appel web non effectué (environnement de test) : ${n.methode} ${n.url}` } : n));
    return app;
  }
  const seul = (fn) => (id, ...a) => chacunSonTour(racineDe(lire(id)), () => fn(id, ...a));
  return {
    etat: seul(etat), enregistrer: seul(enregistrer), creerBranche: seul(creerBranche), ouvrir: seul(ouvrir), supprimer: seul(supprimer), fusion: seul(fusion), revenir: seul(revenir), regler: seul(regler), synchroniser: seul(synchroniser), tracer: seul(tracer), pourPublier,
    // Lightweight, without calling git: for the editor's header and the list of applications.
    resume: (f) => { const racine = racineDe(f); return { branche: brancheDe(f), racine, branches: environnements(racine).map((x) => ({ nom: brancheDe(x), id: x.brouillon.id, mode: modeDe(x) })).sort((a, b) => (b.id === racine) - (a.id === racine) || a.nom.localeCompare(b.nom)) }; },
  };
};
