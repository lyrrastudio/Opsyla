// Users of an application: shared by all its branches, kept on this computer, never in git nor in n8n.
// The applications of a group share a single file of accounts: one password, and separate profiles for each application.
// "ref" is the application's main identifier, or groupe.<id> for the group itself.
const { T } = require('./langue');
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { promisify } = require('util');
const scrypt = promisify(crypto.scrypt), COUT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const hacher = async (mdp, sel) => (await scrypt(String(mdp).normalize('NFKC'), sel, 32, COUT)).toString('base64url');
// Readable aloud: no 0, O, 1, l or I.
const LETTRES = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const provisoire = () => Array.from({ length: 14 }, () => LETTRES[crypto.randomInt(LETTRES.length)]).join('').replace(/^(.{4})(.{5})/, '$1-$2-');
const ADRESSE = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/, UNE_HEURE = 3600e3, empreinte = (j) => crypto.createHash('sha256').update(String(j)).digest('base64url');

module.exports = function comptes({ dossier, Erreur, groupeDe = () => '' }) {
  fs.mkdirSync(dossier, { recursive: true, mode: 0o700 });
  const estGroupe = (ref) => ref.startsWith('groupe.'), lieu = (ref) => (estGroupe(ref) || !groupeDe(ref) ? ref : `groupe.${groupeDe(ref)}`), partage = (ref) => !estGroupe(ref) && lieu(ref) !== ref;
  const fichier = (ref) => path.join(dossier, `${ref}.json`);
  const ouvrir = (nom) => { try { return JSON.parse(fs.readFileSync(fichier(nom), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; return { utilisateurs: [] }; } };
  const poser = (nom, d) => { const c = fichier(nom); fs.writeFileSync(`${c}.tmp`, JSON.stringify(d, null, 1), { mode: 0o600 }); fs.renameSync(`${c}.tmp`, c); };
  const lire = (ref) => ouvrir(lieu(ref)), ecrire = (ref, d) => poser(lieu(ref), d);
  // In a group, "acces" keeps the profiles application by application. Elsewhere, "roles" is enough.
  const rolesDe = (u, ref) => (!u.acces ? u.roles : estGroupe(ref) ? [...new Set(Object.values(u.acces).flat())] : (Object.hasOwn(u.acces, ref) && u.acces[ref]) || []);
  // Where to write to someone. An account created before this field existed uses its identifier, when it is an address.
  const courrielDe = (u) => u.courriel ?? (ADRESSE.test(u.identifiant) ? u.identifiant : '');
  const courrielPropre = (v) => { const a = String(v || '').trim().toLowerCase(); if (a && (a.length > 254 || !ADRESSE.test(a))) throw new Erreur(400, T`Cette adresse e-mail n’est pas valable.`); return a; };
  const public_ = (u, ref) => ({ id: u.id, identifiant: u.identifiant, courriel: courrielDe(u), nom: u.nom, roles: rolesDe(u, ref), ...(estGroupe(ref) && { acces: u.acces }), actif: u.actif, provisoire: u.provisoire, vuLe: u.vuLe || null, demande: u.demande || null });
  const trouver = (d, id) => { const u = d.utilisateurs.find((x) => x.id === id); if (!u) throw new Erreur(404, T`Cet utilisateur n’existe plus.`); return u; };
  const nomPropre = (n) => { const v = String(n || '').trim().slice(0, 80); if (!v) throw new Erreur(400, T`Indiquez le nom de cette personne.`); return v; };
  const garder = (rs, permis) => [...new Set(Array.isArray(rs) ? rs : [])].filter((r) => permis.includes(r));
  const rolesPropres = (rs, permis) => { const v = garder(rs, permis); if (!v.length) throw new Erreur(400, T`Choisissez au moins un profil.`); return v; };
  // For a group, "permis" gives the profiles of each application.
  const accesPropres = (a, permis) => Object.fromEntries(Object.entries(permis).map(([k, rs]) => [k, garder(a && Object.hasOwn(a, k) ? a[k] : [], rs)]).filter(([, rs]) => rs.length));
  const donner = (u, ref, roles) => { u.acces = { ...u.acces }; if (roles.length) u.acces[ref] = roles; else delete u.acces[ref]; };
  // "marque" changes with the password: sessions opened before that are then closed.
  const nouveau = async (mdp) => { const sel = crypto.randomBytes(16).toString('base64url'); return { sel, hache: await hacher(mdp, sel), marque: crypto.randomBytes(9).toString('base64url') }; };
  const LEURRE = { sel: 'leurre', hache: 'x'.repeat(43) };
  const choisi = (mdp) => { if (String(mdp || '').length < 10) throw new Erreur(400, T`Choisissez un mot de passe d’au moins 10 caractères.`); if (mdp.length > 200) throw new Erreur(400, T`Ce mot de passe est trop long.`); };
  const oublier = (u) => { delete u.demande; delete u.lien; };
  const parNom = (a, b) => a.nom.localeCompare(b.nom, 'fr');

  return {
    // For an application in a group: only the people who have a profile in it.
    liste: (ref) => lire(ref).utilisateurs.map((u) => public_(u, ref)).filter((u) => !partage(ref) || u.roles.length).sort(parNom),
    // The other people of the group, who can be given a profile here.
    autres: (ref) => (partage(ref) ? lire(ref).utilisateurs.filter((u) => !rolesDe(u, ref).length).map(({ id, identifiant, nom }) => ({ id, identifiant, nom })).sort(parNom) : []),
    noms: (ref) => Object.fromEntries(lire(ref).utilisateurs.map((u) => [u.identifiant, u.nom])),
    // Who to write to for each profile: active accounts that have an email address. A shared mailbox receives a single message.
    destinataires(ref) { const r = {}; for (const u of lire(ref).utilisateurs) { const a = courrielDe(u); if (u.actif && a) for (const x of rolesDe(u, ref)) if (!(r[x] ||= []).includes(a)) r[x].push(a); } return r; },
    async creer(ref, c, permis) {
      const nom = nomPropre(c.nom), adresse = courrielPropre(c.courriel), identifiant = String(c.identifiant || '').trim().toLowerCase() || adresse;
      const droits = estGroupe(ref) ? { acces: accesPropres(c.acces, permis) } : partage(ref) ? { acces: { [ref]: rolesPropres(c.roles, permis) } } : { roles: rolesPropres(c.roles, permis) };
      if (!/^[a-z0-9][a-z0-9._@+-]{1,79}$/.test(identifiant)) throw new Erreur(400, T`L’identifiant accepte une adresse e-mail, ou des lettres sans accent, des chiffres et . _ -`);
      const mdp = provisoire(), secret = await nouveau(mdp), d = lire(ref);
      if (d.utilisateurs.some((u) => u.identifiant === identifiant)) throw new Erreur(409, partage(ref) ? T`« ${identifiant} » a déjà un compte dans le groupe. Donnez-lui seulement un profil dans cette application.` : T`L’identifiant « ${identifiant} » est déjà utilisé.`);
      const u = { id: crypto.randomBytes(9).toString('base64url'), identifiant, courriel: adresse || (ADRESSE.test(identifiant) ? identifiant : ''), nom, ...droits, actif: true, provisoire: true, ...secret }; d.utilisateurs.push(u); ecrire(ref, d);
      return { utilisateur: public_(u, ref), motDePasse: mdp };
    },
    modifier(ref, id, c, permis) {
      const d = lire(ref), u = trouver(d, id); u.nom = nomPropre(c.nom);
      // A link already sent to the former address no longer works.
      if (c.courriel !== undefined) { const a = courrielPropre(c.courriel); if (a !== courrielDe(u)) delete u.lien; u.courriel = a; }
      if (estGroupe(ref)) u.acces = accesPropres(c.acces, permis); else if (partage(ref)) donner(u, ref, garder(c.roles, permis)); else u.roles = rolesPropres(c.roles, permis);
      u.actif = c.actif !== false; if (!u.actif) oublier(u); ecrire(ref, d); return public_(u, ref);
    },
    // A new application of the group: people get the profiles they already have, under the same name, in another one.
    reprendre(ref, roles) {
      const d = lire(ref), plat = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim(); let n = 0;
      for (const u of d.utilisateurs) { const siens = new Set(Object.values(u.acces || {}).flat().map(plat)), l = roles.filter((r) => siens.has(plat(r))); if (l.length) { donner(u, ref, l); n++; } }
      if (n) ecrire(ref, d); return n;
    },
    // Only the profiles in this application: the account itself belongs to the group.
    donner(ref, id, roles, permis) { const d = lire(ref), u = trouver(d, id); donner(u, ref, garder(roles, permis)); ecrire(ref, d); return public_(u, ref); },
    async reinitialiser(ref, id) { trouver(lire(ref), id); const mdp = provisoire(), secret = await nouveau(mdp), d = lire(ref), u = trouver(d, id); Object.assign(u, secret, { provisoire: true }); oublier(u); ecrire(ref, d); return { utilisateur: public_(u, ref), motDePasse: mdp }; },
    supprimer(ref, id) { const d = lire(ref); trouver(d, id); d.utilisateurs = d.utilisateurs.filter((u) => u.id !== id); ecrire(ref, d); return {}; },
    // Same computing time and same answer, whether the identifier exists or not.
    async verifier(ref, identifiant, mdp) {
      const cherche = String(identifiant || '').trim().toLowerCase(), u = lire(ref).utilisateurs.find((x) => x.identifiant === cherche), secret = u || LEURRE;
      const juste = crypto.timingSafeEqual(Buffer.from(await hacher(String(mdp || '').slice(0, 200), secret.sel)), Buffer.from(secret.hache));
      if (!u || !juste || !u.actif) return null;
      const d = lire(ref), v = trouver(d, u.id); v.vuLe = new Date().toISOString(); ecrire(ref, d); return v;
    },
    async changer(ref, id, mdp) {
      choisi(mdp); const secret = await nouveau(mdp), d = lire(ref), u = trouver(d, id); Object.assign(u, secret, { provisoire: false }); oublier(u); ecrire(ref, d); return u;
    },
    // Read again on each request: a disabled account or a removed profile takes effect immediately.
    actuel(ref, session) { const u = session && lire(ref).utilisateurs.find((x) => x.id === session.compte); return u && u.actif && u.marque === session.marque ? { ...u, roles: rolesDe(u, ref) } : null; },

    /* ---------- forgotten password ---------- */
    // The request is noted for the people who manage the accounts. With "parLien", a single-use link is prepared: only its fingerprint is written.
    // An email address is accepted too, as long as it belongs to a single account.
    demander(ref, identifiant, parLien) {
      const cherche = String(identifiant || '').trim().toLowerCase(), d = lire(ref), memes = d.utilisateurs.filter((x) => x.actif && courrielDe(x) === cherche);
      const u = d.utilisateurs.find((x) => x.identifiant === cherche) || (cherche && memes.length === 1 ? memes[0] : null); if (!u || !u.actif) return null;
      const courriel = courrielDe(u), jeton = parLien && courriel ? crypto.randomBytes(32).toString('base64url') : '';
      u.demande = new Date().toISOString(); if (jeton) u.lien = { empreinte: empreinte(jeton), fin: Date.now() + UNE_HEURE }; ecrire(ref, d); return { nom: u.nom, identifiant: u.identifiant, courriel, jeton };
    },
    async changerParLien(ref, jeton, mdp) {
      const e = empreinte(jeton), celui = (d) => { const u = jeton && d.utilisateurs.find((x) => x.lien?.empreinte === e); if (!u || !u.actif || u.lien.fin < Date.now()) throw new Erreur(400, T`Ce lien n’est plus valable. Demandez-en un autre.`, { perime: true }); return u; };
      celui(lire(ref)); choisi(mdp); const secret = await nouveau(mdp), d = lire(ref), u = celui(d); Object.assign(u, secret, { provisoire: false, vuLe: new Date().toISOString() }); oublier(u); ecrire(ref, d); return u;
    },
    ecarter(ref, id) { const d = lire(ref), u = trouver(d, id); oublier(u); ecrire(ref, d); return {}; },

    /* ---------- groups ---------- */
    // An application joins: its accounts move to the group. The same identifier is the same person: they keep the group's password, which nobody else can replace this way.
    joindre(gid, racine) {
      const g = `groupe.${gid}`, d = ouvrir(g), a = ouvrir(racine), reunis = [];
      for (const u of a.utilisateurs) {
        const { roles, demande: _d, lien: _l, ...reste } = u, deja = d.utilisateurs.find((x) => x.identifiant === u.identifiant);
        // A closed account does not open the application again through the group. The group's address stays: whoever receives the link opens the account.
        if (deja) { reunis.push(deja.nom); if (u.actif) donner(deja, racine, roles); } else d.utilisateurs.push({ ...reste, acces: { [racine]: roles } });
      }
      poser(g, d); return { ajoutes: a.utilisateurs.length - reunis.length, reunis };
    },
    apresJoindre(racine) { fs.rmSync(fichier(racine), { force: true }); },
    // It leaves: the people who had a profile in it get their own account there, with the same password.
    quitter(gid, racine) {
      const d = ouvrir(`groupe.${gid}`), siens = d.utilisateurs.filter((u) => u.acces[racine]?.length);
      poser(racine, { utilisateurs: siens.map(({ acces, demande: _d, lien: _l, ...u }) => ({ ...u, roles: acces[racine], marque: crypto.randomBytes(9).toString('base64url') })) });
    },
    apresQuitter(gid, racine) { const g = `groupe.${gid}`, d = ouvrir(g); for (const u of d.utilisateurs) donner(u, racine, []); poser(g, d); },
  };
};
