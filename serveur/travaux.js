// Demandes faites à l'IA. Elles vivent dans le serveur : on peut changer de page, recharger ou fermer l'onglet, le travail continue.
// Une création est enregistrée dès qu'elle est prête. Une modification attend que le studio la prenne : elle est alors fusionnée
// avec ce que la personne a changé entre-temps, et ses changements à elle l'emportent.
const { T } = require('./langue');
const fs = require('fs'), crypto = require('crypto');
const { fusionner, ecarts } = require('./fusion');
const SEMAINE = 7 * 24 * 3600e3, ENSEMBLE = 4, ACTIFS = ['en_cours', 'pret'];

module.exports = function travaux({ fichier, Erreur, lire, ecrire, creer, vue, concevoir, normaliser }) {
  let liste = []; try { liste = JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch { /* première utilisation */ }
  const garder = () => { liste = liste.filter((t) => ACTIFS.includes(t.etat) || Date.now() - t.fin < SEMAINE).slice(-60); fs.writeFileSync(`${fichier}.tmp`, JSON.stringify(liste), { mode: 0o600 }); fs.renameSync(`${fichier}.tmp`, fichier); };
  // Le studio s'est arrêté pendant le travail : la demande reste, il suffit de la relancer.
  if (liste.some((t) => t.etat === 'en_cours')) { for (const t of liste) if (t.etat === 'en_cours') Object.assign(t, { etat: 'erreur', fin: Date.now(), coupe: true }); garder(); }

  const montrer = (t) => ({ id: t.id, genre: t.genre, app: t.app, nom: t.nom, demande: t.demande.slice(0, 300), etat: t.etat, resume: t.resume, garde: t.garde || 0, erreur: t.coupe ? T`Le studio s’est arrêté pendant ce travail.` : t.erreur, secondes: Math.round(((t.fin || Date.now()) - t.debut) / 1000) });
  const trouver = (id, qui) => { const t = liste.find((x) => x.id === id && x.qui === qui); if (!t) throw new Erreur(404, T`Cette demande n’existe plus.`); return t; };
  async function travailler(t) {
    try {
      const base = t.app && t.genre === 'modifier' ? lire(t.app).brouillon : null; t.base = base;
      const r = await concevoir(t.demande, base); if (!liste.includes(t)) return;
      t.resume = String(r.resume || '').slice(0, 1000);
      if (base) { t.resultat = normaliser(r.app, base); t.etat = 'pret'; }
      else { const f = creer({ ...r.app, modele: t.modele || r.app.modele }, t.qui); Object.assign(t, { app: f.brouillon.id, nom: f.brouillon.nom, etat: 'fini' }); }
    } catch (e) { if (!(e instanceof Erreur)) console.error('ia', e.message); Object.assign(t, { etat: 'erreur', erreur: e.message }); }
    t.fin = Date.now(); garder();
  }
  function verifierPlace(qui, app, sauf) {
    const actifs = liste.filter((t) => t !== sauf && ACTIFS.includes(t.etat));
    if (app && actifs.some((t) => t.app === app && t.etat === 'pret')) throw new Erreur(409, T`Une proposition de l’IA attend votre réponse. Acceptez-la ou refusez-la d’abord.`);
    if (app && actifs.some((t) => t.app === app)) throw new Erreur(409, T`L’IA travaille déjà sur cette application. Attendez qu’elle ait terminé.`);
    if (actifs.filter((t) => t.qui === qui).length >= ENSEMBLE) throw new Erreur(429, T`L’IA travaille déjà sur ${ENSEMBLE} demandes. Attendez que l’une soit terminée.`);
  }
  return {
    cible: (qui, id) => { const t = trouver(id, qui); return t.genre === 'modifier' ? t.app : null; },
    lister: (qui) => liste.filter((t) => t.qui === qui && !t.vu).map(montrer),
    commencer(qui, { demande, app, modele }) {
      const d = String(demande || '').trim().slice(0, 6000); if (!d) throw new Erreur(400, T`Décrivez ce que vous voulez.`);
      const nom = app ? lire(app).brouillon.nom : ''; verifierPlace(qui, app);
      const t = { id: crypto.randomBytes(9).toString('hex'), qui, genre: app ? 'modifier' : 'creer', app: app || null, nom, demande: d, modele: String(modele || ''), debut: Date.now(), etat: 'en_cours' };
      liste.push(t); garder(); travailler(t); return montrer(t);
    },
    relancer(qui, id) { const t = trouver(id, qui); if (t.etat !== 'erreur') return montrer(t); verifierPlace(qui, t.genre === 'modifier' && t.app, t); Object.assign(t, { etat: 'en_cours', debut: Date.now(), fin: null, erreur: '', coupe: false, vu: false }); garder(); travailler(t); return montrer(t); },
    // Rien n'est écrit : c'est l'aperçu de ce que « appliquer » ferait maintenant.
    proposition(qui, id) {
      const t = trouver(id, qui); if (t.etat !== 'pret') throw new Erreur(409, T`Cette proposition a déjà reçu une réponse.`); const f = lire(t.app), x = fusionner(t.base, f.brouillon, t.resultat), apres = normaliser(x.app, null, t.app);
      return { avant: f.brouillon, apres, ecarts: ecarts(f.brouillon, apres), garde: x.conflits.length };
    },
    refuser(qui, id) { const t = trouver(id, qui); if (t.etat === 'pret') { Object.assign(t, { etat: 'refuse', vu: true, base: undefined, resultat: undefined }); garder(); } return {}; },
    // Rappelée par un autre onglet, elle rend simplement l'application telle qu'elle est.
    appliquer(qui, id) {
      const t = trouver(id, qui); if (t.genre !== 'modifier' || !['pret', 'fini'].includes(t.etat)) throw new Erreur(409, T`Cette demande n’est pas prête.`);
      let f; try { f = lire(t.app); } catch (e) { Object.assign(t, { etat: 'erreur', erreur: e.message }); garder(); throw e; }
      if (t.etat === 'pret') {
        const x = fusionner(t.base, f.brouillon, t.resultat); t.avant = f.brouillon; f.brouillon = normaliser(x.app, null, t.app); f.version++; ecrire(f);
        Object.assign(t, { etat: 'fini', version: f.version, garde: x.conflits.length, base: undefined, resultat: undefined, nom: f.brouillon.nom }); garder();
      }
      return { ...vue(f), travail: montrer(t) };
    },
    annuler(qui, id) {
      const t = trouver(id, qui), f = lire(t.app); if (!t.avant || f.version !== t.version) throw new Erreur(409, T`L’application a changé depuis. Ouvrez-la pour revenir en arrière.`);
      f.brouillon = t.avant; f.version++; ecrire(f); Object.assign(t, { avant: undefined, vu: true }); garder(); return { version: f.version };
    },
    fermer(qui, id) { const t = trouver(id, qui); if (!ACTIFS.includes(t.etat)) { Object.assign(t, { vu: true, avant: undefined }); garder(); } return {}; },
  };
};
