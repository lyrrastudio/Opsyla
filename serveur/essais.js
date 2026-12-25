// End-to-end trial on the published sample application: node serveur/essais.js [id]. Adds two "Essai" records to its tables.
// The application must be in test mode. The n8n account is asked for in the terminal; the password is neither displayed nor stored.
const ID = process.argv[2] || 'signalement_d_incidents', BASE = `http://localhost:${process.env.PORT || 8090}/app/${ID}/api`;
let biscuit = '';
async function connexion() {
  const rl = require('readline').createInterface({ input: process.stdin, output: process.stdout, terminal: true }), lire = (q) => new Promise((ok) => rl.question(q, ok));
  const email = await lire('n8n email address: '), attente = lire('n8n password: '); rl._writeToOutput = () => {};
  const motDePasse = await attente; rl.close(); console.log();
  const r = await fetch(`http://localhost:${process.env.PORT || 8090}/api/connexion`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, motDePasse }) }), j = await r.json(); if (!r.ok) { console.log(j.erreur); process.exit(1); }
  biscuit = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
}
const appel = async (chemin, corps) => {
  const r = await fetch(`${BASE}/${chemin}`, corps ? { method: 'POST', headers: { 'content-type': 'application/json', cookie: biscuit }, body: JSON.stringify(corps) } : { headers: { cookie: biscuit } });
  return { code: r.status, ...(await r.json()) };
};
let ko = 0; const verifier = (quoi, ok, vu) => { if (!ok) ko++; console.log(ok ? 'ok   ' : 'FAIL ', quoi, ok ? '' : JSON.stringify(vu)); };
// n8n carries on after the acknowledgment: wait for the result instead of guessing a duration.
const attendre = async (cherche) => { let d; for (let i = 0; i < 40; i++) { d = await appel('donnees'); const x = d.tables && cherche(d); if (x) return x; await new Promise((s) => setTimeout(s, 250)); } return null; };
const dossier = (id) => (d) => d.tables.incidents.find((x) => x.id === id);
const tache = (id, role) => attendre((d) => d.taches.find((t) => t.dossier_id === id && t.role === role && t.statut === 'a_traiter'));

(async () => {
  await connexion();
  let r = await appel('envoyer', { role: 'Occupant', bloc: 'f1', donnees: { lieu: 'Atelier' } });
  verifier('missing required field refused', r.code === 400, r);
  r = await appel('envoyer', { role: 'Occupant', bloc: 'f1', donnees: { objet: 'Essai', lieu: 'Lune' } });
  verifier('unknown choice refused', r.code === 400, r);

  const a = await appel('envoyer', { role: 'Occupant', bloc: 'f1', donnees: { objet: 'Essai « fuite » {{ 1+1 }}', lieu: 'Atelier', cout: 1200, danger: true, priorite: 'pirate' } });
  verifier('record saved in n8n', a.code === 200 && a.id > 0, a);
  const t1 = await tache(a.id, 'Responsable technique');
  verifier('human task created, changed value read again', t1?.titre === 'Prendre en charge : Essai « fuite » {{ 1+1 }} (priorité Urgente)', t1);
  verifier('resume address never sent to the browser', t1 && !('adresse_reprise' in t1), t1);
  r = await appel('decider', { role: 'Occupant', tache: t1.id, decision: 'approuvee' });
  verifier('decision refused to another profile', r.code === 403, r);
  r = await appel('decider', { role: 'Responsable technique', tache: t1.id, decision: 'approuvee', commentaire: 'Vu' });
  verifier('decision passed on to n8n', r.code === 200, r);
  const t2 = await tache(a.id, 'Direction');
  verifier('above €500, task for management', t2?.titre.startsWith('Accorder 1200 €'), t2);
  await appel('decider', { role: 'Direction', tache: t2.id, decision: 'refusee', commentaire: 'Trop cher' });
  let fin = await attendre((d) => d.journal.some((j) => j.dossier_id === a.id && j.action === 'Statut : Refusé') && dossier(a.id)(d));
  verifier('refusal: final status', fin?.statut === 'Refusé', fin);
  r = await appel('decider', { role: 'Direction', tache: t2.id, decision: 'approuvee' });
  verifier('a task cannot be handled twice', r.code === 409, r);

  const b = await appel('envoyer', { role: 'Occupant', bloc: 'f1', donnees: { objet: 'Essai ampoule', lieu: 'Bureaux', cout: 20 } });
  const t3 = await tache(b.id, 'Responsable technique');
  verifier('no danger, normal priority', t3?.titre.endsWith('(priorité Normale)'), t3);
  await appel('decider', { role: 'Responsable technique', tache: t3.id, decision: 'approuvee' });
  fin = await attendre((d) => { const x = dossier(b.id)(d); return x?.statut !== 'Nouveau' && x; });
  verifier('small amount: repair started without management', fin?.statut === 'Réparation lancée', fin);
  console.log(ko ? `${ko} failure(s)` : 'All good.'); process.exitCode = ko ? 1 : 0;
})();
