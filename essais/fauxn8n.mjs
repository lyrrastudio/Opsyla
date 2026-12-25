// Simulated n8n for the trials: sign-in, OAuth, MCP and webhooks in memory. Invented accounts.
import http from 'node:http'; import fs from 'node:fs';
const PORT = Number(process.env.FAUX || 5699), D = process.env.DOSSIER_DONNEES;
export const COMPTES = { 'chef@example.test': { mdp: 'Essai-chef-1', role: 'global:owner', firstName: 'Camille', lastName: 'Essai' }, 'membre@example.test': { mdp: 'Essai-membre-1', role: 'global:member', firstName: 'Dominique', lastName: 'Essai' }, 'double@example.test': { mdp: 'Essai-double-1', role: 'global:admin', firstName: 'Sacha', lastName: 'Essai', mfa: '123456' } };
const vu = { logins: 0, logouts: 0, outils: [], par: [] }, bases = {}; let n = 0;
const base = (id) => (bases[id] ||= { tables: {}, taches: [], journal: [], passages: [] });
// Real n8n table of an application's table: its own, or that of a shared source.
const lieu = (id, sur, t) => { const p = sur?.[t], m = p && /^studio_(.+?)__(.+)$/.exec(p); return p ? (m ? [base(m[1]).tables, m[2]] : [base('partage').tables, p]) : [base(id).tables, t]; };
const lignesDe = (id, sur, t) => { const [o, k] = lieu(id, sur, t); return (o[k] ||= []); };
const outil = (nom, a) => { vu.outils.push(nom); if (nom === 'create_data_table') (vu.creees ||= []).push(a.name); if (nom === 'unpublish_workflow') (vu.arretes ||= []).push(a.workflowId); return { search_projects: { data: [{ id: 'p1' }] }, search_folders: { data: [] }, create_folder: { id: 'd1' }, list_credentials: { data: vu.smtp ? [{ id: 's1', name: 'SMTP essai', type: 'smtp' }] : [] }, search_data_tables: { data: [] }, create_workflow_from_code: { id: `w${++n}` }, get_workflow_details: { workflow: { nodes: [{ name: 'Provisoire' }] } }, publish_workflow: { success: true } }[nom] || {}; };
http.createServer((q, r) => { let t = ''; q.on('data', (d) => { t += d; }); q.on('end', () => {
  const u = new URL(q.url, `http://localhost:${PORT}`), json = (c, o, h = {}) => { r.writeHead(c, { 'content-type': 'application/json', ...h }); r.end(JSON.stringify(o)); };
  let b = {}; try { b = JSON.parse(t); } catch { /* formulaire */ }
  if (u.pathname === '/panne') { vu.panne = Number(u.searchParams.get('au')); return json(200, {}); }
  if (u.pathname === '/smtp') { vu.smtp = true; return json(200, {}); }
  if (u.pathname === '/webhook/studio/courrier__') { (vu.courriers ||= []).push(b); return json(200, { ok: true }); }
  if (u.pathname === '/absent') { vu.absent = true; return json(200, {}); }
  if (u.pathname === '/semer') { base(b.app).tables[b.table] = b.lignes.map((l) => ({ id: ++n, createdAt: new Date().toISOString(), statut: 'Enregistré', auteur: 'Studio', ...l })); return json(200, {}); }
  if (u.pathname === '/changer') { const l = base(b.app)[b.quoi]; for (const x of l) if (!b.ou || Object.entries(b.ou).every(([k, y]) => x[k] === y)) Object.assign(x, b.valeurs); return json(200, l); }
  if (u.pathname === '/vu') return json(200, vu);
  if (u.pathname === '/rest/settings') return json(200, { data: { userManagement: { authenticationMethod: 'email', showSetupOnFirstLoad: false } } });
  if (u.pathname === '/rest/login') {
    vu.logins++; const c = COMPTES[b.emailOrLdapLoginId]; if (!c || c.mdp !== b.password) return json(401, { code: 401, message: 'Wrong username or password.' });
    if (c.mfa && !b.mfaCode) return json(401, { code: 998, message: 'MFA Error' }); if (c.mfa && b.mfaCode !== c.mfa) return json(401, { code: 401, message: 'Invalid mfa' });
    return json(200, { data: { id: b.emailOrLdapLoginId.split('@')[0], email: b.emailOrLdapLoginId, firstName: c.firstName, lastName: c.lastName, role: c.role } }, { 'set-cookie': 'n8n-auth=faux; HttpOnly' });
  }
  if (u.pathname === '/rest/logout') { if (q.headers.cookie === 'n8n-auth=faux') vu.logouts++; return json(200, {}); }
  if (u.pathname === '/mcp-oauth/register') return json(201, { client_id: 'c1' });
  if (u.pathname === '/mcp-oauth/authorize') { r.writeHead(302, { location: `${u.searchParams.get('redirect_uri')}?code=x&state=${u.searchParams.get('state')}` }); return r.end(); }
  if (u.pathname === '/mcp-oauth/token') return json(200, { access_token: 'faux', refresh_token: 'faux', expires_in: 3600 });
  if (u.pathname === '/mcp-server/http') { if (!b.id) return json(202, {}); return json(200, { jsonrpc: '2.0', id: b.id, result: b.method === 'initialize' ? {} : { content: [{ type: 'text', text: JSON.stringify(outil(b.params.name, b.params.arguments)) }] } }); }
  let m = /^\/reprise\/([a-z0-9_]+)\/(\d+)$/.exec(u.pathname);
  if (m) { const d = base(m[1]), k = d.taches.find((x) => x.id === Number(m[2])); Object.assign(k, { statut: b.decision, traite_par: b.par, commentaire: b.commentaire || '' }); vu.corps = b; vu.par.push(b.par); d.journal.push({ id: ++n, source: k.source, dossier_id: k.dossier_id, action: b.decision, acteur: b.par, createdAt: new Date().toISOString() }); return json(200, {}); }
  m = /^\/webhook\/studio\/([a-z0-9_]+)\/([a-z0-9_]+)$/.exec(u.pathname);
  if (m) {
    const d = base(m[1]), fic = JSON.parse(fs.readFileSync(`${D}/apps/${m[1]}.json`, 'utf8')), app = fic.publie, sur = fic.publieSur || {}, marque = (t) => (sur[t] ? `${t}@${sur[t]}` : t);
    if (m[2] === 'lire__') vu.lectures = (vu.lectures || 0) + 1; if (m[2] === 'lire__') return json(200, { ok: true, tables: { ...Object.fromEntries(app.tables.map((x) => [x.id, lignesDe(m[1], sur, x.id)])), taches__: d.taches, journal__: d.journal, ia__: [], ...(process.env.ANCIEN ? {} : { passages__: d.passages }) } });
    if (m[2] === 'grille__') {
      vu.grille = (vu.grille || 0) + 1; if (vu.absent) { vu.absent = false; return json(404, { message: 'not registered' }); }
      const L = lignesDe(m[1], sur, b.table); if (b.action === 'supprimer') { const [o, k] = lieu(m[1], sur, b.table); o[k] = L.filter((x) => !b.ids.includes(x.id)); return json(200, { ok: true }); }
      vu.lots = [...(vu.lots || []), b.lignes.length]; if (vu.panne && b.lignes.length > 1 && !--vu.panne) return json(500, {}); if (b.action === 'ajouter') { const ls = b.lignes.map((v) => ({ ...Object.fromEntries(app.tables.find((x) => x.id === b.table).champs.map((c) => [c.id, null])), ...v, id: ++n, createdAt: new Date().toISOString() })); L.push(...ls); return json(200, { ok: true, lignes: ls }); }
      return json(200, { ok: true, lignes: b.lignes.flatMap((v) => { const l = L.find((x) => x.id === v.id); if (l) Object.assign(l, v.valeurs); return l ? [l] : []; }) });
    }
    const p = app.processus.find((x) => x.id === m[2]), tb = p?.table || app.tables.find((x) => m[2].includes(x.id)).id, l = { id: ++n, createdAt: new Date().toISOString(), statut: 'Nouveau', auteur: b.auteur, ...b.donnees };
    lignesDe(m[1], sur, tb).push(l); d.journal.push({ id: ++n, source: marque(tb), dossier_id: l.id, action: 'Envoi', acteur: b.auteur, createdAt: l.createdAt });
    if (p) d.passages.push({ id: ++n, source: marque(tb), dossier_id: l.id, processus: p.nom, execution: String(n), etat: '', etape: '', message: '', createdAt: l.createdAt, updatedAt: l.createdAt }); vu.envoi = b;
    const k = p?.noeuds.find((x) => x.type === 'tache'); if (k) for (const role of [k.role, ...(k.autres || [])]) { const id = ++n; d.taches.push({ id, source: marque(tb), dossier_id: l.id, role, echeance: k.delai ? new Date(Date.now() + k.delai * { minutes: 6e4, hours: 36e5, days: 864e5 }[k.unite]).toISOString() : '', relances: 0, etape: k.autres || k.delai ? `${l.id}/${k.id}` : '', titre: process.env.DOC ? k.titre.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, c) => b.donnees[c] ?? '') : `Traiter ${Object.values(b.donnees)[0]}`, statut: 'a_traiter', createdAt: l.createdAt, adresse_reprise: `http://localhost:${PORT}/reprise/${m[1]}/${id}` }); }
    return json(200, { ok: true, id: l.id });
  }
  json(404, { message: 'rien' });
}); }).listen(PORT, '127.0.0.1', () => console.log('simulated n8n', PORT));
