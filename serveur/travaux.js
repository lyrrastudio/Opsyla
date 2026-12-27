// Requests made to the AI. They live on the server: people can change pages, reload or close the tab, the work goes on.
// A creation is saved as soon as it is ready. A change waits for the studio to take it: it is then merged
// with whatever the person changed in the meantime, and the person's own changes win.
const { T } = require('./langue');
const fs = require('fs'), crypto = require('crypto');
const { fusionner, ecarts } = require('./fusion');
const SEMAINE = 7 * 24 * 3600e3, ENSEMBLE = 4, ACTIFS = ['en_cours', 'pret'];

module.exports = function travaux({ fichier, Erreur, lire, ecrire, creer, vue, concevoir, normaliser, noter, groupeVivant = () => false }) {
  let liste = []; try { liste = JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch { /* first use */ }
  const garder = () => { liste = liste.filter((t) => ACTIFS.includes(t.etat) || Date.now() - t.fin < SEMAINE).slice(-60); fs.writeFileSync(`${fichier}.tmp`, JSON.stringify(liste), { mode: 0o600 }); fs.renameSync(`${fichier}.tmp`, fichier); };
  // The studio stopped during the work: the request remains, it only has to be run again.
  if (liste.some((t) => t.etat === 'en_cours')) { for (const t of liste) if (t.etat === 'en_cours') Object.assign(t, { etat: 'erreur', fin: Date.now(), coupe: true }); garder(); }
  for (const t of liste) noter(t, t.etat === 'fini' && t.annule ? 'annule' : t.etat);

  const montrer = (t) => ({ id: t.id, genre: t.genre, app: t.app, groupe: t.dans?.groupe || null, nom: t.nom, demande: t.demande.slice(0, 300), etat: t.etat, resume: t.resume, garde: t.garde || 0, erreur: t.coupe ? T`Le studio s’est arrêté pendant ce travail.` : t.erreur, secondes: Math.round(((t.fin || Date.now()) - t.debut) / 1000) });
  const trouver = (id, qui) => { const t = liste.find((x) => x.id === id && x.qui === qui); if (!t) throw new Erreur(404, T`Cette demande n’existe plus.`); return t; };
  async function travailler(t) {
    try {
      const base = t.app && t.genre === 'modifier' ? lire(t.app).brouillon : null; t.base = base;
      const r = await concevoir(t.demande, base, t.dans && groupeVivant(t.dans.groupe) ? t.dans.groupe : null, t.modele); if (!liste.includes(t)) return;
      t.resume = String(r.resume || '').slice(0, 1000);
      if (base) { t.resultat = normaliser(r.app, base); t.etat = 'pret'; }
      else {
        // The group may have disappeared during the work: the application is kept, on its own.
        const dans = t.dans && groupeVivant(t.dans.groupe) ? t.dans : null, f = creer({ ...r.app, modele: t.modele || r.app.modele }, t.qui, dans);
        if (t.dans && !dans) t.resume += ` ${T`Son groupe n’est plus disponible : elle est créée seule.`}`;
        if (f.recus) t.resume += ` ${f.recus === 1 ? T`1 personne du groupe y a déjà son profil.` : T`${f.recus} personnes du groupe y ont déjà leur profil.`}`;
        Object.assign(t, { app: f.brouillon.id, nom: f.brouillon.nom, etat: 'fini' }); }
    } catch (e) { if (!(e instanceof Erreur)) console.error('ia', e.message); Object.assign(t, { etat: 'erreur', erreur: e.message }); }
    t.fin = Date.now(); garder(); noter(t);
  }
  function verifierPlace(qui, app, sauf) {
    const actifs = liste.filter((t) => t !== sauf && ACTIFS.includes(t.etat));
    if (app && actifs.some((t) => t.app === app && t.etat === 'pret')) throw new Erreur(409, T`Une proposition de l’IA attend votre réponse. Acceptez-la ou refusez-la d’abord.`);
    if (app && actifs.some((t) => t.app === app)) throw new Erreur(409, T`L’IA travaille déjà sur cette application. Attendez qu’elle ait terminé.`);
    if (actifs.filter((t) => t.qui === qui).length >= ENSEMBLE) throw new Erreur(429, T`L’IA travaille déjà sur ${ENSEMBLE} demandes. Attendez que l’une soit terminée.`);
  }
  return {
    occupes: () => liste.some((t) => t.etat === 'en_cours'),
    cible: (qui, id) => { const t = trouver(id, qui); return t.genre === 'modifier' ? t.app : null; },
    groupe: (qui, id) => trouver(id, qui).dans?.groupe || null,
    lister: (qui) => liste.filter((t) => t.qui === qui && !t.vu).map(montrer),
    commencer(qui, { demande, app, modele, dans }, auteur) {
      const d = String(demande || '').trim().slice(0, 6000); if (!d) throw new Erreur(400, T`Décrivez ce que vous voulez.`);
      const nom = app ? lire(app).brouillon.nom : ''; verifierPlace(qui, app);
      const t = { id: crypto.randomBytes(9).toString('hex'), qui, auteur, genre: app ? 'modifier' : 'creer', app: app || null, nom, demande: d, modele: String(modele || ''), ...(dans && { dans }), debut: Date.now(), etat: 'en_cours' };
      liste.push(t); garder(); noter(t); travailler(t); return montrer(t);
    },
    relancer(qui, id) { const t = trouver(id, qui); if (t.etat !== 'erreur') return montrer(t); verifierPlace(qui, t.genre === 'modifier' && t.app, t); Object.assign(t, { etat: 'en_cours', debut: Date.now(), fin: null, erreur: '', coupe: false, vu: false }); garder(); noter(t); travailler(t); return montrer(t); },
    // Nothing is written: this is the preview of what "appliquer" would do now.
    proposition(qui, id) {
      const t = trouver(id, qui); if (t.etat !== 'pret') throw new Erreur(409, T`Cette proposition a déjà reçu une réponse.`); const f = lire(t.app), x = fusionner(t.base, f.brouillon, t.resultat), apres = normaliser(x.app, null, t.app);
      return { avant: f.brouillon, apres, ecarts: ecarts(f.brouillon, apres), garde: x.conflits.length };
    },
    refuser(qui, id) { const t = trouver(id, qui); if (t.etat === 'pret') { Object.assign(t, { etat: 'refuse', vu: true, base: undefined, resultat: undefined }); garder(); noter(t); } return {}; },
    // Called again by another tab, it simply returns the application as it is.
    appliquer(qui, id) {
      const t = trouver(id, qui); if (t.genre !== 'modifier' || !['pret', 'fini'].includes(t.etat)) throw new Erreur(409, T`Cette demande n’est pas prête.`);
      let f; try { f = lire(t.app); } catch (e) { Object.assign(t, { etat: 'erreur', erreur: e.message }); garder(); throw e; }
      if (t.etat === 'pret') {
        const x = fusionner(t.base, f.brouillon, t.resultat); t.avant = f.brouillon; f.brouillon = normaliser(x.app, null, t.app); f.version++; ecrire(f);
        Object.assign(t, { etat: 'fini', version: f.version, garde: x.conflits.length, base: undefined, resultat: undefined, nom: f.brouillon.nom }); garder(); noter(t);
      }
      return { ...vue(f), travail: montrer(t) };
    },
    annuler(qui, id) {
      const t = trouver(id, qui), f = lire(t.app); if (!t.avant || f.version !== t.version) throw new Erreur(409, T`L’application a changé depuis. Ouvrez-la pour revenir en arrière.`);
      f.brouillon = t.avant; f.version++; ecrire(f); Object.assign(t, { avant: undefined, vu: true, annule: true }); garder(); noter(t, 'annule'); return { version: f.version };
    },
    fermer(qui, id) { const t = trouver(id, qui); if (!ACTIFS.includes(t.etat)) { Object.assign(t, { vu: true, avant: undefined }); garder(); } return {}; },
  };
};
