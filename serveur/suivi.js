// Where each record stands: what it is waiting for, since when, and the step that failed. Read from the application's tables, without opening n8n.
const { T } = require('./langue');
const { valeur } = require('../public/rendu.js');

module.exports = ({ Erreur, lire, modeDe, ailleurs, donneesDe, noms, adresse }) => async function suivi(id, q) {
  const f = lire(id), mode = modeDe(f);
  if (mode !== 'test' && !q.studio.gestion) throw new Erreur(403, T`Seul un propriétaire ou un administrateur de n8n peut suivre les dossiers de cette branche.`);
  const base = { nom: f.brouillon.nom, mode, publiee: !!f.publie && !ailleurs(f), dossiers: [], processus: [] }; if (!base.publiee) return base;
  const d = await donneesDe(f, 0), app = f.publie, qui = noms(f.racine || id), suivies = new Set(app.processus.map((p) => p.table)), cle = (x) => `${x.source}/${x.dossier_id}`, par = (l) => { const m = new Map(); for (const x of l) { const k = cle(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
  const taches = par(d.taches), passages = par(d.passages || []), journal = par(d.journal), nom = (x) => (Object.hasOwn(qui, x) ? qui[x] : x);
  const flux = (p) => { const k = app.processus.find((x) => x.nom === p)?.id; return k && f.n8n?.workflows?.[k]; };
  for (const t of app.tables) if (suivies.has(t.id)) for (const l of d.tables[t.id] || []) {
    // In a source shared by another application, only the records this one has followed.
    const k = `${t.id}/${l.id}`; if (t.partage && !passages.has(k) && !taches.has(k)) continue;
    const attend = (taches.get(k) || []).filter((x) => x.statut === 'a_traiter').map((x) => ({ titre: x.titre, role: x.role, depuis: x.createdAt, echeance: x.echeance || '', relances: x.relances || 0 })), p = (passages.get(k) || []).at(-1);
    const rate = p?.etat === 'echec' ? { etape: p.etape, message: p.message, quand: p.updatedAt, lien: flux(p.processus) && p.execution ? `${adresse()}/workflow/${flux(p.processus)}/executions/${p.execution}` : '' } : null;
    const etat = rate ? 'echec' : attend.some((x) => x.echeance && Date.parse(x.echeance) < Date.now()) ? 'retard' : attend.length ? 'attente' : 'calme';
    const lignes = (journal.get(k) || []).sort((a, b) => a.id - b.id).slice(-40).map((j) => ({ action: j.action, acteur: nom(j.acteur), detail: j.detail, quand: j.createdAt }));
    base.dossiers.push({ id: l.id, table: t.nom, titre: t.champs[0] ? valeur(t.champs[0], l[t.champs[0].id]) : '', statut: l.statut, auteur: nom(l.auteur), cree: l.createdAt, processus: p?.processus || '', etat, attend, rate, journal: lignes });
  }
  base.dossiers.sort((a, b) => Date.parse(b.cree) - Date.parse(a.cree)); base.total = base.dossiers.length; base.dossiers = base.dossiers.filter((x, i) => i < 500 || x.etat !== 'calme');
  // An application published before this feature does not record its failures yet.
  base.ancienne = !d.passages; return base;
};
