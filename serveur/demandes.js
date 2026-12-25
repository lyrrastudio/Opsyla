// History of the requests made to the AI, kept with each application: what was asked, by whom, and what became of it.
// The running work lives in travaux.js and is forgotten after a week; this remains. One file per application, shared by its branches.
const fs = require('fs'), path = require('path');
const AU_PLUS = 300;

module.exports = function demandes({ dossier, racineDe }) {
  const place = (racine) => path.join(dossier, `${racine}.json`);
  const lire = (racine) => { try { return JSON.parse(fs.readFileSync(place(racine), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.error('demandes', e.message); return []; } };
  return {
    // Called at each step of a request. A history that cannot be written must never stop the work itself.
    noter(t, etat = t.etat) {
      if (!t.app) return;
      try {
        const racine = racineDe(t.app), l = lire(racine), x = { id: t.id, app: t.app, genre: t.genre, qui: t.qui, auteur: t.auteur || t.qui, demande: t.demande, quand: t.debut, etat, resume: t.resume || '', erreur: t.coupe ? '' : t.erreur || '', coupe: !!t.coupe };
        const i = l.findIndex((y) => y.id === t.id); if (i >= 0 && JSON.stringify(l[i]) === JSON.stringify(x)) return; if (i >= 0) l[i] = x; else l.push(x);
        fs.mkdirSync(dossier, { recursive: true, mode: 0o700 }); const p = place(racine); fs.writeFileSync(`${p}.tmp`, JSON.stringify(l.slice(-AU_PLUS), null, 1), { mode: 0o600 }); fs.renameSync(`${p}.tmp`, p);
      } catch (e) { console.error('demandes', e.message); }
    },
    // The most recent first.
    lister: (racine) => lire(racine).sort((a, b) => b.quand - a.quand),
  };
};
