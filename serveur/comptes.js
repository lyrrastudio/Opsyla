// Utilisateurs d'une application : communs à toutes ses branches, gardés sur cet ordinateur, jamais dans git ni dans n8n.
const { T } = require('./langue');
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { promisify } = require('util');
const scrypt = promisify(crypto.scrypt), COUT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const hacher = async (mdp, sel) => (await scrypt(String(mdp).normalize('NFKC'), sel, 32, COUT)).toString('base64url');
// Lisible à voix haute : ni 0, O, 1, l, I.
const LETTRES = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const provisoire = () => Array.from({ length: 14 }, () => LETTRES[crypto.randomInt(LETTRES.length)]).join('').replace(/^(.{4})(.{5})/, '$1-$2-');

module.exports = function comptes({ dossier, Erreur }) {
  fs.mkdirSync(dossier, { recursive: true, mode: 0o700 });
  const fichier = (racine) => path.join(dossier, `${racine}.json`);
  const lire = (racine) => { try { return JSON.parse(fs.readFileSync(fichier(racine), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; return { utilisateurs: [] }; } };
  const ecrire = (racine, d) => { const c = fichier(racine); fs.writeFileSync(`${c}.tmp`, JSON.stringify(d, null, 1), { mode: 0o600 }); fs.renameSync(`${c}.tmp`, c); };
  const public_ = (u) => ({ id: u.id, identifiant: u.identifiant, nom: u.nom, roles: u.roles, actif: u.actif, provisoire: u.provisoire, vuLe: u.vuLe || null });
  const trouver = (d, id) => { const u = d.utilisateurs.find((x) => x.id === id); if (!u) throw new Erreur(404, T`Cet utilisateur n’existe plus.`); return u; };
  const nomPropre = (n) => { const v = String(n || '').trim().slice(0, 80); if (!v) throw new Erreur(400, T`Indiquez le nom de cette personne.`); return v; };
  const rolesPropres = (rs, permis) => { const v = [...new Set(Array.isArray(rs) ? rs : [])].filter((r) => permis.includes(r)); if (!v.length) throw new Erreur(400, T`Choisissez au moins un profil.`); return v; };
  // « marque » change avec le mot de passe : les sessions ouvertes avant sont alors fermées.
  const nouveau = async (mdp) => { const sel = crypto.randomBytes(16).toString('base64url'); return { sel, hache: await hacher(mdp, sel), marque: crypto.randomBytes(9).toString('base64url') }; };
  const LEURRE = { sel: 'leurre', hache: 'x'.repeat(43) };

  return {
    liste: (racine) => lire(racine).utilisateurs.map(public_).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
    noms: (racine) => Object.fromEntries(lire(racine).utilisateurs.map((u) => [u.identifiant, u.nom])),
    // À qui écrire pour chaque profil : les comptes actifs dont l'identifiant est une adresse e-mail.
    destinataires(racine) { const r = {}; for (const u of lire(racine).utilisateurs) if (u.actif && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.identifiant)) for (const x of u.roles) (r[x] ||= []).push(u.identifiant); return r; },
    async creer(racine, c, permis) {
      const identifiant = String(c.identifiant || '').trim().toLowerCase(), nom = nomPropre(c.nom), roles = rolesPropres(c.roles, permis);
      if (!/^[a-z0-9][a-z0-9._@+-]{1,79}$/.test(identifiant)) throw new Erreur(400, T`L’identifiant accepte une adresse e-mail, ou des lettres sans accent, des chiffres et . _ -`);
      const mdp = provisoire(), secret = await nouveau(mdp), d = lire(racine);
      if (d.utilisateurs.some((u) => u.identifiant === identifiant)) throw new Erreur(409, T`L’identifiant « ${identifiant} » est déjà utilisé.`);
      const u = { id: crypto.randomBytes(9).toString('base64url'), identifiant, nom, roles, actif: true, provisoire: true, ...secret }; d.utilisateurs.push(u); ecrire(racine, d);
      return { utilisateur: public_(u), motDePasse: mdp };
    },
    modifier(racine, id, c, permis) { const d = lire(racine), u = trouver(d, id); u.nom = nomPropre(c.nom); u.roles = rolesPropres(c.roles, permis); u.actif = c.actif !== false; ecrire(racine, d); return public_(u); },
    async reinitialiser(racine, id) { trouver(lire(racine), id); const mdp = provisoire(), secret = await nouveau(mdp), d = lire(racine), u = trouver(d, id); Object.assign(u, secret, { provisoire: true }); ecrire(racine, d); return { utilisateur: public_(u), motDePasse: mdp }; },
    supprimer(racine, id) { const d = lire(racine); trouver(d, id); d.utilisateurs = d.utilisateurs.filter((u) => u.id !== id); ecrire(racine, d); return {}; },
    // Le même temps de calcul et la même réponse, que l'identifiant existe ou non.
    async verifier(racine, identifiant, mdp) {
      const cherche = String(identifiant || '').trim().toLowerCase(), u = lire(racine).utilisateurs.find((x) => x.identifiant === cherche), ref = u || LEURRE;
      const juste = crypto.timingSafeEqual(Buffer.from(await hacher(String(mdp || '').slice(0, 200), ref.sel)), Buffer.from(ref.hache));
      if (!u || !juste || !u.actif) return null;
      const d = lire(racine), v = trouver(d, u.id); v.vuLe = new Date().toISOString(); ecrire(racine, d); return v;
    },
    async changer(racine, id, mdp) {
      if (String(mdp || '').length < 10) throw new Erreur(400, T`Choisissez un mot de passe d’au moins 10 caractères.`);
      if (mdp.length > 200) throw new Erreur(400, T`Ce mot de passe est trop long.`);
      const secret = await nouveau(mdp), d = lire(racine), u = trouver(d, id); Object.assign(u, secret, { provisoire: false }); ecrire(racine, d); return u;
    },
    // Relu à chaque demande : un compte désactivé, ou un profil retiré, prend effet tout de suite.
    actuel(racine, session) { const u = session && lire(racine).utilisateurs.find((x) => x.id === session.compte); return u && u.actif && u.marque === session.marque ? u : null; },
  };
};
