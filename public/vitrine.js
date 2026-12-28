// Previews of the ready-made applications, with invented records.
import { dessiner } from './rendu.js';
import { donneesExemple } from './exemple.js';
import { lire } from './catalogue-apps.js';

const SOCIETES = ['Atelier Nord', 'Maison Lune', 'Groupe Sorel', 'Verger & Fils'], GENS = ['Alix Moreau', 'Lou Bernard', 'Sacha Petit', 'Maxime Garnier'], PETITS = { score: [82, 64, 91, 38, 73, 55, 47], jours: [5, 2, 10, 3, 1, 4, 8], retard: [25, 40, 15, 60, 35, 20, 45], duree: [60, 45, 90, 120, 60, 30, 75], heures: [6, 14, 3, 8, 5, 12, 4], effectif: [40, 12, 180, 25, 60, 8, 95], remise: [0, 5, 12, 0, 8, 0, 15], mots: [900, 1400, 700, 1100, 1600, 800, 1200] };
// Invented lines, more telling than the sample shared by all applications.
export function donnees(m, app) {
  const d = donneesExemple(app), t = app.tables[0], ex = m.exemples.map((x) => lire(x, app.langue));
  d.tables[t.id].forEach((l, i) => t.champs.forEach((c, k) => {
    if (c.type === 'texte') l[c.id] = !k && ex.length ? ex[i % ex.length] : ['client', 'societe', 'adverse'].includes(c.id) ? SOCIETES[(i + 1) % 4] : ['contact', 'parrain', 'relais'].includes(c.id) ? GENS[(i + 2) % 4] : c.id === 'email' ? 'contact@example.com' : l[c.id];
    if (PETITS[c.id]) l[c.id] = PETITS[c.id][i]; else if (c.type === 'nombre') l[c.id] *= m.echelle || 1;
  }));
  for (const f of app.tables.slice(1)) { for (const l of d.tables[f.id]) if (l.prix) l.prix *= m.echelle || 1; if (f.champs.some((c) => c.id === 'surface')) d.tables[f.id].forEach((l, i) => { l.surface = 45 + i * 18; }); t.champs.filter((c) => c.source === f.id).forEach((c) => d.tables[t.id].forEach((l, i) => { l[c.id] = `${f.nom} ${1 + (i % 3)}`; })); }
  // One pending decision per profile, to show the "To do" screen.
  const n = app.processus[0].noeuds, vues = d.tables[t.id].slice(-3);
  d.taches = app.roles.flatMap((role, k) => n.filter((x) => x.type === 'tache' && x.role === role).slice(0, 2).map((x, i) => { const l = vues[(i + k) % 3]; return { id: 100 + k * 10 + i, source: t.id, dossier_id: l.id, role, titre: x.titre.replace(/\{\{(\w+)\}\}/g, (_, c) => l[c] ?? ''), statut: 'a_traiter', createdAt: l.createdAt }; }));
  return d;
}
// A screen drawn as in the published application, out of reach of the mouse and the keyboard.
export const vue = (m, app, ecran, modele) => { const e = app.ecrans.find((x) => x.id === ecran); return `<div class="vue ${app.format === 'mobile' ? 'mobile' : 'web'}" inert aria-hidden="true"><div class="mini"><div>${dessiner({ ...app, ...(modele ? { modele } : {}) }, { role: e.roles[0] || app.roles[0], ecran, donnees: donnees(m, app) })}</div></div></div>`; };
