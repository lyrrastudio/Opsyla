// Ce qu'un compte a le droit de recevoir. Le tri est fait ici : ce qui n'est pas visible ne quitte pas le serveur.
const ouverts = (app, roles) => app.ecrans.filter((e) => !e.roles.length || e.roles.some((r) => roles.includes(r)));

function modeleVisible(app, roles) {
  const ecrans = ouverts(app, roles), blocs = ecrans.flatMap((e) => e.blocs), tables = new Set(blocs.map((b) => b.table).filter(Boolean));
  for (const p of app.processus) if (p.noeuds.some((n) => n.type === 'tache' && roles.includes(n.role))) tables.add(p.table);
  for (const t of app.tables) if (tables.has(t.id)) for (const c of t.champs) if (c.type === 'fiche' && c.source) tables.add(c.source);
  return { ...app, roles: app.roles.filter((r) => roles.includes(r)), ecrans: ecrans.map((e) => ({ ...e, roles: e.roles.filter((r) => roles.includes(r)) })), tables: app.tables.filter((t) => tables.has(t.id)) };
}

// Une ligne est entière si une liste la montre ou si une décision la concerne. Sinon, seulement les champs utiles à un total ou à une liste déroulante.
function donneesVisibles(app, d, roles, identifiant) {
  const blocs = ouverts(app, roles).flatMap((e) => e.blocs), taches = d.taches.filter((t) => roles.includes(t.role)), entieres = new Set(), tables = {};
  const sources = new Set(blocs.filter((b) => b.type === 'formulaire').flatMap((b) => app.tables.find((t) => t.id === b.table)?.champs.filter((c) => c.type === 'fiche' && (!b.champs.length || b.champs.includes(c.id))).map((c) => c.source) || []));
  for (const t of app.tables) {
    const siens = blocs.filter((b) => b.table === t.id && ['liste', 'chiffre', 'graphique'].includes(b.type)); tables[t.id] = [];
    for (const l of d.tables[t.id] || []) {
      const vus = siens.filter((b) => (!b.filtre || l.statut === b.filtre) && (!b.miens || l.auteur === identifiant));
      if (vus.some((b) => b.type === 'liste') || taches.some((k) => k.source === t.id && k.dossier_id === l.id)) { entieres.add(`${t.id}/${l.id}`); tables[t.id].push(l); continue; }
      const champs = [...vus.flatMap((b) => [b.champ, b.groupe]).filter((c) => c && c !== 'statut'), ...(sources.has(t.id) ? t.champs.slice(0, 2).map((c) => c.id) : [])]; if (!vus.length && !champs.length) continue;
      tables[t.id].push({ id: l.id, ...(vus.length ? { statut: l.statut, createdAt: l.createdAt } : {}), ...(l.auteur === identifiant ? { auteur: l.auteur } : {}), ...Object.fromEntries(champs.map((c) => [c, l[c]])) });
    }
  }
  return { tables, taches, journal: d.journal.filter((j) => entieres.has(`${j.source}/${j.dossier_id}`)) };
}
const contientFichier = (app, d, nom) => app.tables.some((t) => t.champs.some((c) => c.type === 'fichier' && (d.tables[t.id] || []).some((l) => String(l[c.id] || '').startsWith(`${nom}/`))));
module.exports = { modeleVisible, donneesVisibles, contientFichier };
