#!/usr/bin/env node
// Simulated AI for the trials: answers after a few seconds, without network. "panne" fails, "longue" takes long.
const fs = require('fs'), path = require('path'); let t = ''; process.stdin.on('data', (d) => { t += d; }); process.stdin.on('end', () => {
  fs.writeFileSync(path.join(__dirname, 'sortie', 'dernier-prompt.txt'), t); let groupe = null; t = t.replace(/^Groupe de l'application :\n(.*)\n\n/, (_, g) => { groupe = JSON.parse(g); return ''; });
  const [, corps, demande] = /^Application existante :\n([\s\S]*?)\n\nModification demandée :\n([\s\S]*)$/.exec(t) || [null, null, t.replace(/^Application à créer :\n/, '')];
  setTimeout(() => {
    if (/panne/.test(demande)) return console.log(JSON.stringify({ is_error: true, result: 'panne simulée' }));
    let app;
    if (corps) { app = JSON.parse(corps); app.description = 'Décrite par l’IA'; app.ecrans[0].nom = 'Écran de l’IA'; app.tables[0].champs.push({ id: 'ajout_ia', nom: 'Ajout IA', type: 'texte' }); }
    else app = { nom: 'Parc de vélos', description: 'Prêter des vélos', langue: 'fr', format: 'web', couleur: '#3457a6', roles: ['Demandeur'], tables: [{ id: 'velos', nom: 'Vélos', champs: [{ id: 'nom', nom: 'Nom', type: 'texte' }] }], ecrans: [{ id: 'accueil', nom: 'Accueil', blocs: [{ id: 't', type: 'titre', texte: 'Vélos' }] }], processus: [] };
    if (groupe?.applications.length && !corps) { // takes the first shared source and a profile of the group
      const x = groupe.sources[0]; app.nom = 'Visites clients'; app.roles = [groupe.applications[0].profils[0], 'Planificateur'];
      app.tables = [{ id: 'visites', nom: 'Visites', partage: '', champs: [{ id: 'objet', nom: 'Objet', type: 'texte' }, ...(x ? [{ id: 'client', nom: 'Client', type: 'fiche', source: 'repris' }] : [])] }, ...(x ? [{ id: 'repris', nom: x.nom, partage: x.partage, champs: [] }, { id: 'faux', nom: 'Fausse source', partage: 'src_0000000000', champs: [{ id: 'a', nom: 'A', type: 'texte' }] }] : [])];
      app.ecrans[0].blocs.push(...(x ? [{ id: 'l', type: 'liste', table: 'repris', champs: [x.champs[0].id, x.champs[1].id] }] : []));
    }
    console.log(JSON.stringify({ structured_output: { resume: corps ? 'J’ai renommé l’écran et ajouté un champ.' : 'J’ai créé une application de prêt de vélos.', app }, usage: {} }));
  }, /longue/.test(demande) ? 9000 : 3500);
});
