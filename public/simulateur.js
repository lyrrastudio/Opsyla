// Joue un processus dans l'aperçu, sans n8n : les étapes s'allument, rien n'est envoyé à l'extérieur.
import { traduire } from './langue.js';
import { completer, dependants } from './calculs.js';
export const donneesVides = () => ({ tables: {}, taches: [], journal: [] });
const remplir = (s, l) => String(s || '').replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/g, (_, c) => l[c] ?? '');
const oui = (v) => ['oui', 'yes', 'true', '1'].includes(String(v).trim().toLowerCase());
const nombre = (v) => Number(String(v).replace(/\s/g, '').replace(',', '.')) || 0;
function test(n, l, champ) {
  const v = l[n.champ], t = String(v ?? '').trim().toLowerCase(), a = n.valeur.trim().toLowerCase(), num = champ?.type === 'nombre';
  const egal = num ? Number(v ?? 0) === nombre(a) : champ?.type === 'ouinon' ? Boolean(v) === oui(a) : t === a;
  return { egal, different: !egal, superieur: num ? Number(v ?? 0) > nombre(a) : t > a, inferieur: num ? Number(v ?? 0) < nombre(a) : t < a, contient: t.includes(a), vide: t === '', rempli: t !== '' }[n.operateur];
}
let num = 100; // les lignes d'exemple portent les premiers numéros
export function simulateur(donnees, trace) {
  const noter = (l, source, acteur, action, detail = '') => donnees.journal.push({ id: ++num, dossier_id: l.id, source, acteur, action, detail, createdAt: new Date().toISOString() });
  function suivre(p, id, sortie, ctx) {
    for (const lien of p.liens.filter((x) => x.de === id && x.sortie === sortie)) { trace(p.id, `${lien.de}|${lien.sortie}|${lien.vers}`); executer(p, p.noeuds.find((n) => n.id === lien.vers), ctx); }
  }
  function executer(p, n, ctx) {
    if (!n || ctx.pas++ > 200) return;
    const { l, t, T } = ctx, champ = t.champs.find((c) => c.id === n.champ); trace(p.id, n.id);
    if (n.type === 'tache') {
      const lot = [], echeance = n.delai ? new Date(Date.now() + n.delai * { minutes: 6e4, hours: 36e5, days: 864e5 }[n.unite]).toISOString() : '';
      for (const role of [n.role, ...(n.autres || [])]) { const k = { id: ++num, dossier_id: l.id, source: t.id, titre: remplir(n.titre, l), role, statut: 'a_traiter', echeance, createdAt: new Date().toISOString(), p, n, ctx, lot }; lot.push(k); donnees.taches.push(k); if (n.prevenir) noter(l, t.id, T`Aperçu`, T`${role} : e-mail non envoyé dans l’aperçu`); }
      return;
    }
    if (n.type === 'condition') return suivre(p, n.id, test(n, l, champ) ? 'oui' : 'non', ctx);
    if (n.type === 'statut') { l.statut = remplir(n.valeur, l); noter(l, t.id, T`Processus`, T`Statut : ${l.statut}`); }
    if (n.type === 'modifier' && champ) { const v = remplir(n.valeur, l); l[n.champ] = champ.type === 'nombre' ? nombre(v) : champ.type === 'ouinon' ? oui(v) : v; if (dependants(t.champs, [n.champ]).length) Object.assign(l, completer(t.champs, l)); }
    if (n.type === 'journal') noter(l, t.id, T`Processus`, remplir(n.message, l));
    if (n.type === 'email') noter(l, t.id, T`Aperçu`, T`E-mail pour ${remplir(n.a, l) || '?'} (non envoyé)`);
    if (n.type === 'http') noter(l, t.id, T`Aperçu`, T`Appel web (non effectué)`);
    if (n.type === 'attente') noter(l, t.id, T`Aperçu`, T`Attente passée`);
    if (n.type === 'ia') {
      for (const id of n.champs) { const c = t.champs.find((k) => k.id === id); if (c) l[id] = { choix: c.options?.[0], nombre: 100, date: new Date().toISOString().slice(0, 10), ouinon: true }[c.type] ?? T`Exemple rempli par l’IA`; }
      noter(l, t.id, T`IA`, T`Proposition de l’IA`, T`Exemple : l’agent explique ici sa proposition. Il ne travaille vraiment qu’une fois l’application publiée.`);
    }
    suivre(p, n.id, 'suite', ctx);
  }
  return {
    // Une décision d'exemple par processus, pour que l'écran des décisions ne soit pas vide.
    exemples(app) { const T = traduire(app.langue); for (const p of app.processus) { const t = app.tables.find((x) => x.id === p.table), n = p.noeuds.find((x) => x.type === 'tache'), l = donnees.tables[p.table]?.[4]; if (t && n && l) executer(p, n, { l, t, T, pas: 0 }); } },
    // Un passage à heure fixe, joué tout de suite.
    lancer(app, p) {
      const T = traduire(app.langue), t = app.tables.find((x) => x.id === p.table), depart = p.noeuds.find((n) => n.type === 'depart'); if (!t) return 0; let ls = (donnees.tables[t.id] ||= []);
      if (depart.sur === 'nouveau') { const l = { id: ++num, statut: T`Nouveau`, auteur: T`Processus`, createdAt: new Date().toISOString() }; ls.push(l); ls = [l]; } else ls = ls.filter((l) => !depart.filtre || l.statut === depart.filtre);
      trace(p.id, null); trace(p.id, depart.id); for (const l of ls) suivre(p, depart.id, 'suite', { l, t, T, pas: 0 }); return ls.length;
    },
    envoyer(app, b, d, auteur) {
      const p = app.processus.find((x) => x.id === b.processus), t = app.tables.find((x) => x.id === b.table);
      const T = traduire(app.langue), saisie = Object.fromEntries(Object.entries(completer(t.champs, d, (c) => d[c.id] === null)).map(([k, v]) => [k, v?.contenu ? `x/${v.nom}` : v]));
      const l = { ...saisie, id: ++num, statut: p ? T`Nouveau` : T`Enregistré`, auteur, createdAt: new Date().toISOString() }; (donnees.tables[t.id] ||= []).push(l);
      if (!p) return;
      const depart = p.noeuds.find((n) => n.type === 'depart').id;
      trace(p.id, null); trace(p.id, depart); suivre(p, depart, 'suite', { l, t, T, pas: 0 });
    },
    decider(id, decision, commentaire, role) {
      const k = donnees.taches.find((x) => x.id === id); if (!k) return; k.statut = decision;
      noter(k.ctx.l, k.source, role, decision === 'approuvee' ? k.ctx.T`${k.titre} : accord` : k.ctx.T`${k.titre} : refus`, commentaire); trace(k.p.id, k.n.id);
      // Plusieurs réponses attendues : la suite ne part que lorsque la décision est acquise.
      const dit = (s) => k.lot.filter((x) => x.statut === s).length, un = k.n.accord === 'un', reste = dit('a_traiter');
      if (reste && !(un ? dit('approuvee') : dit('refusee'))) return;
      for (const x of k.lot) if (x.statut === 'a_traiter') x.statut = 'sans_objet';
      suivre(k.p, k.n.id, (un ? dit('approuvee') : !dit('refusee')) ? 'approuvee' : 'refusee', k.ctx);
    },
  };
}
