// Essai de bout en bout sur l'application d'exemple publiée : node serveur/essais.js [id]. Ajoute deux dossiers « Essai » dans ses tables.
// L'application doit être en mode test. Le compte n8n est demandé dans le terminal ; le mot de passe n'est ni affiché ni gardé.
const ID = process.argv[2] || 'signalement_d_incidents', BASE = `http://localhost:${process.env.PORT || 8090}/app/${ID}/api`;
let biscuit = '';
async function connexion() {
  const rl = require('readline').createInterface({ input: process.stdin, output: process.stdout, terminal: true }), lire = (q) => new Promise((ok) => rl.question(q, ok));
  const email = await lire('Adresse e-mail n8n : '), attente = lire('Mot de passe n8n : '); rl._writeToOutput = () => {};
  const motDePasse = await attente; rl.close(); console.log();
  const r = await fetch(`http://localhost:${process.env.PORT || 8090}/api/connexion`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, motDePasse }) }), j = await r.json(); if (!r.ok) { console.log(j.erreur); process.exit(1); }
  biscuit = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
}
const appel = async (chemin, corps) => {
  const r = await fetch(`${BASE}/${chemin}`, corps ? { method: 'POST', headers: { 'content-type': 'application/json', cookie: biscuit }, body: JSON.stringify(corps) } : { headers: { cookie: biscuit } });
  return { code: r.status, ...(await r.json()) };
};
let ko = 0; const verifier = (quoi, ok, vu) => { if (!ok) ko++; console.log(ok ? 'ok   ' : 'ÉCHEC', quoi, ok ? '' : JSON.stringify(vu)); };
// n8n continue après l'accusé de réception : on attend le résultat au lieu de deviner une durée.
const attendre = async (cherche) => { let d; for (let i = 0; i < 40; i++) { d = await appel('donnees'); const x = d.tables && cherche(d); if (x) return x; await new Promise((s) => setTimeout(s, 250)); } return null; };
const dossier = (id) => (d) => d.tables.incidents.find((x) => x.id === id);
const tache = (id, role) => attendre((d) => d.taches.find((t) => t.dossier_id === id && t.role === role && t.statut === 'a_traiter'));

(async () => {
  await connexion();
  let r = await appel('envoyer', { role: 'Occupant', bloc: 'f1', donnees: { lieu: 'Atelier' } });
  verifier('champ obligatoire refusé', r.code === 400, r);
  r = await appel('envoyer', { role: 'Occupant', bloc: 'f1', donnees: { objet: 'Essai', lieu: 'Lune' } });
  verifier('choix inconnu refusé', r.code === 400, r);

  const a = await appel('envoyer', { role: 'Occupant', bloc: 'f1', donnees: { objet: 'Essai « fuite » {{ 1+1 }}', lieu: 'Atelier', cout: 1200, danger: true, priorite: 'pirate' } });
  verifier('dossier enregistré dans n8n', a.code === 200 && a.id > 0, a);
  const t1 = await tache(a.id, 'Responsable technique');
  verifier('tâche humaine créée, valeur modifiée relue', t1?.titre === 'Prendre en charge : Essai « fuite » {{ 1+1 }} (priorité Urgente)', t1);
  verifier('adresse de reprise jamais transmise au navigateur', t1 && !('adresse_reprise' in t1), t1);
  r = await appel('decider', { role: 'Occupant', tache: t1.id, decision: 'approuvee' });
  verifier('décision refusée à un autre profil', r.code === 403, r);
  r = await appel('decider', { role: 'Responsable technique', tache: t1.id, decision: 'approuvee', commentaire: 'Vu' });
  verifier('décision transmise à n8n', r.code === 200, r);
  const t2 = await tache(a.id, 'Direction');
  verifier('au-dessus de 500 €, tâche pour la direction', t2?.titre.startsWith('Accorder 1200 €'), t2);
  await appel('decider', { role: 'Direction', tache: t2.id, decision: 'refusee', commentaire: 'Trop cher' });
  let fin = await attendre((d) => d.journal.some((j) => j.dossier_id === a.id && j.action === 'Statut : Refusé') && dossier(a.id)(d));
  verifier('refus : statut final', fin?.statut === 'Refusé', fin);
  r = await appel('decider', { role: 'Direction', tache: t2.id, decision: 'approuvee' });
  verifier('une tâche ne se traite pas deux fois', r.code === 409, r);

  const b = await appel('envoyer', { role: 'Occupant', bloc: 'f1', donnees: { objet: 'Essai ampoule', lieu: 'Bureaux', cout: 20 } });
  const t3 = await tache(b.id, 'Responsable technique');
  verifier('sans danger, priorité normale', t3?.titre.endsWith('(priorité Normale)'), t3);
  await appel('decider', { role: 'Responsable technique', tache: t3.id, decision: 'approuvee' });
  fin = await attendre((d) => { const x = dossier(b.id)(d); return x?.statut !== 'Nouveau' && x; });
  verifier('petit montant : réparation lancée sans la direction', fin?.statut === 'Réparation lancée', fin);
  console.log(ko ? `${ko} échec(s)` : 'Tout est bon.'); process.exitCode = ko ? 1 : 0;
})();
