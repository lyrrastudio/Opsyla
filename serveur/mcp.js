// Client du MCP de n8n. L'autorisation est donnée une fois par la personne, sur la page de n8n (OAuth avec PKCE).
const { T } = require('./langue');
const fs = require('fs'), crypto = require('crypto');
const PORTEES = 'workflow:read workflow:write dataTable:read dataTable:write project:read project:write credential:read';
const b64 = (b) => b.toString('base64url');

// « adresse » rend l'adresse du n8n rattaché au moment de l'appel.
module.exports = function clientN8n({ adresse, retour, fichier }) {
  let etat = {}, session = null, demande = null, num = 0;
  try { etat = JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch { /* première utilisation */ }
  const garder = (x) => { etat = { ...etat, ...x }; fs.writeFileSync(fichier, JSON.stringify(etat, null, 2), { mode: 0o600 }); };
  const ressource = () => `${adresse()}/mcp-server/http`;
  const refus = (m) => Object.assign(new Error(m), { code: 401 });

  async function jetons(params) {
    const r = await fetch(`${adresse()}/mcp-oauth/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: etat.client, resource: ressource(), ...params }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw refus(T`n8n a refusé la connexion (${j.error_description || j.error || r.status}). Reconnectez le studio.`);
    garder({ acces: j.access_token, reprise: j.refresh_token || etat.reprise, expire: Date.now() + (j.expires_in || 3600) * 1000 });
  }
  async function commencer() {
    if (!etat.client || etat.retour !== retour) {
      const r = await fetch(`${adresse()}/mcp-oauth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ client_name: 'Opsyla', redirect_uris: [retour], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: PORTEES }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.client_id) throw new Error(T`n8n n’a pas accepté le studio (${j.error_description || r.status}). Vérifiez que l’accès MCP est activé dans n8n.`);
      garder({ client: j.client_id, retour });
    }
    demande = { verif: b64(crypto.randomBytes(32)), etat: b64(crypto.randomBytes(16)) };
    const u = new URL(`${adresse()}/mcp-oauth/authorize`);
    u.search = new URLSearchParams({ response_type: 'code', client_id: etat.client, redirect_uri: retour, scope: PORTEES, state: demande.etat, resource: ressource(), code_challenge: b64(crypto.createHash('sha256').update(demande.verif).digest()), code_challenge_method: 'S256' });
    return u.href;
  }
  async function terminer(q) {
    if (!demande || q.get('state') !== demande.etat) throw new Error(T`Cette autorisation n’est plus valable. Recommencez depuis le studio.`);
    const { verif } = demande; demande = null;
    if (q.get('error')) throw new Error(T`L’autorisation a été refusée dans n8n.`);
    await jetons({ grant_type: 'authorization_code', code: q.get('code') || '', redirect_uri: retour, code_verifier: verif });
    session = null;
  }
  // n8n limite le nombre de demandes par période : une courte attente passe inaperçue, une longue est annoncée.
  async function envoyer(message, essai = 0) {
    const r = await fetch(ressource(), {
      method: 'POST', signal: AbortSignal.timeout(90000), body: JSON.stringify(message),
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${etat.acces}`, ...(session?.id ? { 'mcp-session-id': session.id } : {}), ...(session ? { 'mcp-protocol-version': '2025-06-18' } : {}) },
    });
    if (r.status === 401) { session = null; garder({ acces: null }); throw refus(T`n8n demande une nouvelle autorisation.`); }
    if (r.status === 429) {
      const s = Number(r.headers.get('retry-after') || r.headers.get('ratelimit-reset')) || 60;
      if (s <= 45 && essai < 3) { await r.text(); await new Promise((ok) => setTimeout(ok, (s + 1) * 1000)); return envoyer(message, essai + 1); }
      throw new Error(T`n8n limite le nombre de demandes. Recommencez dans ${Math.ceil(s / 60)} min : ce qui est déjà fait est conservé.`);
    }
    const t = await r.text();
    if (!r.ok) { session = null; throw new Error(T`n8n a répondu ${r.status} : ${t.slice(0, 200)}`); }
    if (message.method === 'initialize') session = { id: r.headers.get('mcp-session-id') };
    if (!message.id) return null;
    const blocs = /event-stream/.test(r.headers.get('content-type') || '')
      ? t.split(/\r?\n\r?\n/).map((e) => e.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5)).join('\n')).filter((x) => x.trim()) : [t];
    const j = blocs.map((b) => JSON.parse(b)).find((x) => x.id === message.id);
    if (!j) throw new Error(T`Réponse de n8n incomplète.`);
    if (j.error) throw new Error(j.error.message);
    return j.result;
  }
  async function appeler(nom, args) {
    if (!etat.acces) throw refus(T`Connectez d’abord le studio à n8n.`);
    if (etat.expire - 60000 < Date.now()) { if (!etat.reprise) throw refus(T`Reconnectez le studio à n8n.`); await jetons({ grant_type: 'refresh_token', refresh_token: etat.reprise }); }
    if (!session) {
      await envoyer({ jsonrpc: '2.0', id: ++num, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'studio-applications', version: '1.0.0' } } });
      await envoyer({ jsonrpc: '2.0', method: 'notifications/initialized' });
    }
    const r = await envoyer({ jsonrpc: '2.0', id: ++num, method: 'tools/call', params: { name: nom, arguments: args } });
    const t = r.content?.find((c) => c.type === 'text')?.text;
    if (r.isError) throw new Error(T`n8n (${nom}) : ${String(t).slice(0, 400)}`);
    if (r.structuredContent) return r.structuredContent;
    try { return JSON.parse(t); } catch { throw new Error(T`n8n (${nom}) : ${String(t).slice(0, 400)}`); }
  }
  // Un autre n8n demande une autre autorisation.
  const oublier = () => { etat = {}; session = null; demande = null; garder({}); };
  return { connecte: () => !!etat.acces, oublier, commencer, terminer, appeler };
};
