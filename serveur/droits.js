// Permissions of the studio's accounts, application by application. They are written in the main record and apply to all its branches.
// An n8n owner or administrator manages everything: nobody can lock themselves out.
const { T } = require('./langue');
const fs = require('fs');
const NIVEAUX = ['consulter', 'modifier', 'gerer'], rang = (d) => NIVEAUX.indexOf(d) + 1;

// What each /api/apps/:id address requires. An address forgotten here requires "modifier", never less.
const CONSULTER = new Set(['GET ', 'GET /git', 'GET /sources', 'GET /mesures', 'GET /droits', 'POST /dupliquer']);
const GERER = /^(GET|POST|PUT) \/(utilisateurs(\/.*)?|droits)$|^POST \/(mode|groupe|sources\/[^/]+|archiver|remettre|supprimer|git\/depot|git\/reel)$/;
const demande = (methode, reste) => { const k = `${methode} ${reste}`; return CONSULTER.has(k) ? 'consulter' : GERER.test(k) ? 'gerer' : 'modifier'; };

module.exports = function droits({ fichier, Erreur, lire, ecrire }) {
  // Accounts that have already visited the studio: enough to offer a name instead of an address to type.
  let equipe; const relire = () => { equipe = {}; try { equipe = JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch { /* first use */ } }; relire();
  const cle = (email) => String(email || '').trim().toLowerCase();
  const garder = () => { fs.writeFileSync(`${fichier}.tmp`, JSON.stringify(equipe), { mode: 0o600 }); fs.renameSync(`${fichier}.tmp`, fichier); };
  const noter = (c) => { const k = cle(c.email), x = { prenom: c.prenom, gestion: !!c.gestion }; if (JSON.stringify(equipe[k]) !== JSON.stringify(x)) { equipe[k] = x; garder(); } };

  const principale = (f) => (f.racine ? lire(f.racine) : f);
  // An application created before permissions existed stays open to the whole team, as before.
  const accesDe = (f) => ({ proprietaire: '', tous: 'gerer', membres: {}, ...principale(f).acces });
  function droitDe(f, compte) {
    if (!compte) return ''; if (compte.gestion) return 'gerer';
    const a = accesDe(f), k = cle(compte.email); if (k && a.proprietaire === k) return 'gerer';
    const m = Object.hasOwn(a.membres, k) ? a.membres[k] : ''; return rang(m) > rang(a.tous) ? m : a.tous;
  }
  // Without any permission, the application does not exist for this person.
  function exiger(id, compte, niveau) {
    const f = lire(id), d = droitDe(f, compte); if (!d) throw new Erreur(404, T`Application introuvable.`);
    if (rang(d) < rang(niveau)) throw new Erreur(403, niveau === 'gerer' ? T`Ce geste est réservé aux personnes qui gèrent cette application.` : T`Vous pouvez consulter cette application, pas la modifier.`, { droit: d });
    return d;
  }
  const personne = (k) => ({ email: k, nom: equipe[k]?.prenom || '', venu: !!equipe[k], administre: !!equipe[k]?.gestion });
  function montrer(id) {
    const f = lire(id), a = accesDe(f);
    return { proprietaire: a.proprietaire ? personne(a.proprietaire) : null, tous: a.tous, membres: Object.entries(a.membres).map(([k, droit]) => ({ ...personne(k), droit })), connus: Object.keys(equipe).filter((k) => k !== a.proprietaire && !a.membres[k]).map(personne) };
  }
  function regler(id, c, compte) {
    const f = principale(lire(id)), a = structuredClone(accesDe(f));
    if (c.tous !== undefined) { if (c.tous !== '' && !NIVEAUX.includes(c.tous)) throw new Erreur(400, T`Droit inconnu.`); a.tous = c.tous; }
    if (c.email !== undefined) {
      const k = cle(c.email); if (k.length > 255 || !/^[^\s@]+@[^\s@]+$/.test(k)) throw new Erreur(400, T`Indiquez l’adresse e-mail du compte n8n de cette personne.`);
      if (k === a.proprietaire) throw new Erreur(400, T`Cette personne a créé l’application : elle la gère déjà.`);
      if (c.droit === '') delete a.membres[k]; else if (!NIVEAUX.includes(c.droit)) throw new Erreur(400, T`Droit inconnu.`); else a.membres[k] = c.droit;
      if (Object.keys(a.membres).length > 200) throw new Erreur(400, T`Une application se partage avec 200 personnes au plus. Donnez plutôt un droit à toute l’équipe.`);
    }
    if (droitDe({ acces: a }, compte) !== 'gerer') throw new Erreur(400, T`Vous perdriez la gestion de cette application. Donnez-vous d’abord ce droit.`);
    f.acces = a; ecrire(f); return montrer(id);
  }
  return { relire, demande, noter, droitDe, exiger, montrer, regler, neuf: (email) => ({ proprietaire: cle(email), tous: '', membres: {} }) };
};
