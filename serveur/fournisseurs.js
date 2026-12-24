// Trois fournisseurs d'IA, une seule façon de leur parler. Les fonctions « …IA » sont autonomes : le compilateur les recopie telles quelles dans les nœuds Code de n8n.

const { T } = require('./langue');
function corpsIA(f, modele, systeme, texte, documents, schema, max) {
  const docs = documents || [];
  if (f === 'anthropic') {
    const c = { model: modele, max_tokens: max, system: systeme, output_config: { format: { type: 'json_schema', schema } }, messages: [{ role: 'user', content: [
      ...docs.map((d) => ({ type: d.type === 'application/pdf' ? 'document' : 'image', source: { type: 'base64', media_type: d.type, data: d.contenu } })), { type: 'text', text: texte }] }] };
    // Si le modèle décline à tort, Anthropic repose la question à un autre de ses modèles.
    if (/^claude-(opus-5|sonnet-5-[56]|fable-5-[12])/.test(modele)) c.fallbacks = 'default';
    return c;
  }
  const pieces = docs.map((d) => (d.type === 'application/pdf' ? { type: 'file', file: { filename: d.nom, file_data: `data:${d.type};base64,${d.contenu}` } } : { type: 'image_url', image_url: { url: `data:${d.type};base64,${d.contenu}` } }));
  return {
    model: modele, [f === 'openai' ? 'max_completion_tokens' : 'max_tokens']: max, response_format: { type: 'json_schema', json_schema: { name: 'reponse', strict: true, schema } },
    messages: [{ role: 'system', content: systeme }, { role: 'user', content: docs.length ? [...pieces, { type: 'text', text: texte }] : texte }],
  };
}
function entetesIA(f, modele) {
  if (f !== 'anthropic') return {};
  return { 'anthropic-version': '2026-10-21', ...(/^claude-(opus-5|sonnet-5-[56]|fable-5-[12])/.test(modele) ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) };
}
// Rend { valeur } ou { erreur }, avec les tokens consommés dans les deux cas.
function lireIA(f, code, corps) {
  const c = corps && typeof corps === 'object' ? corps : {}, u = c.usage || {};
  const tokens = f === 'anthropic' ? { entree: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), sortie: u.output_tokens || 0 } : { entree: u.prompt_tokens || 0, sortie: u.completion_tokens || 0 };
  const non = (erreur) => ({ ...tokens, erreur });
  if (!code) return non(T`Le fournisseur d’IA ne répond pas. Vérifiez son adresse et qu’il est démarré.`);
  if (code === 401 || code === 403) return non(T`Le fournisseur d’IA refuse l’accès. Vérifiez la clé enregistrée dans n8n.`);
  if (code === 429 || code === 529) return non(T`Le fournisseur d’IA est saturé ou votre crédit est épuisé.`);
  if (code >= 400) return non(T`Le fournisseur d’IA a répondu ${code} : ${String(c.error?.message || c.error || T`erreur sans détail`).slice(0, 250)}`);
  let t;
  if (f === 'anthropic') {
    if (c.stop_reason === 'refusal') return non(T`L’IA a décliné cette demande.`);
    if (c.stop_reason === 'max_tokens') return non(T`La réponse de l’IA était trop longue.`);
    if (c.stop_reason === 'schema_enforcement_failed') return non(T`L’IA n’a pas répondu dans la forme attendue.`);
    t = (c.content || []).filter((b) => b.type === 'text').pop()?.text;
  } else {
    const x = c.choices?.[0] || {};
    if (x.message?.refusal) return non(T`L’IA a décliné cette demande.`);
    if (x.finish_reason === 'length') return non(T`La réponse de l’IA était trop longue.`);
    t = x.message?.content;
  }
  try {
    const net = String(t || '').replace(/<think>[\s\S]*?<\/think>/g, ''), valeur = JSON.parse(net.slice(net.indexOf('{'), net.lastIndexOf('}') + 1));
    return { ...tokens, valeur };
  } catch { return non(T`La réponse de l’IA est illisible.`); }
}

/* ---------- réglages ---------- */
// Tarifs en dollars par million de tokens, relevés le 24 décembre 2026 sur les pages officielles. Modifiables dans le studio.
const DEFAUTS = {
  studio: { fournisseur: 'claude-code', modele: '' }, agents: { fournisseur: 'anthropic', modele: 'claude-opus-5-6' }, taux: 0,
  fournisseurs: {
    anthropic: { acces: '', modeles: [{ id: 'claude-opus-5-6', entree: 4, sortie: 20 }, { id: 'claude-sonnet-5-6', entree: 2, sortie: 10 }, { id: 'claude-haiku-5-5', entree: 0.1, sortie: 0.5 }] },
    openai: { acces: '', modeles: [{ id: 'gpt-6.3-astra', entree: 8, sortie: 40 }, { id: 'gpt-6.2-sol', entree: 2, sortie: 10 }, { id: 'gpt-6-luna', entree: 0.1, sortie: 0.5 }] },
    local: { acces: '', adresse: 'http://localhost:11434/v1', modeles: [] },
  },
};
const NOMS = { 'claude-code': 'Claude Code', anthropic: 'Anthropic', openai: 'OpenAI', local: 'IA locale' };
const TYPE_ACCES = { anthropic: 'anthropicApi', openai: 'openAiApi', local: 'httpBearerAuth' };
const texte = (v, n) => String(v ?? '').trim().slice(0, n), positif = (v, max) => Math.min(Math.max(Number(v) || 0, 0), max);

function normaliserReglages(b = {}) {
  const f = {};
  for (const [k, d] of Object.entries(DEFAUTS.fournisseurs)) {
    const x = b.fournisseurs?.[k] || d, vus = new Set();
    f[k] = {
      acces: texte(x.acces, 60),
      modeles: (Array.isArray(x.modeles) ? x.modeles : d.modeles).slice(0, 30).map((m) => ({ id: texte(m?.id, 120), entree: positif(m?.entree, 1000), sortie: positif(m?.sortie, 1000) })).filter((m) => m.id && !vus.has(m.id) && vus.add(m.id)),
    };
    if (k === 'local') { const a = texte(x.adresse, 200).replace(/\/+$/, ''); f[k].adresse = /^https?:\/\/[^\s/?#@]+(\/[^\s?#]*)?$/.test(a) ? a : d.adresse; }
  }
  const choix = (c, d, permis) => { const q = permis.includes(c?.fournisseur) ? c.fournisseur : d.fournisseur; return { fournisseur: q, modele: q === 'claude-code' ? '' : f[q].modeles.some((m) => m.id === c?.modele) ? c.modele : f[q].modeles[0]?.id || '' }; };
  return { studio: choix(b.studio, DEFAUTS.studio, Object.keys(NOMS)), agents: choix(b.agents, DEFAUTS.agents, Object.keys(f)), taux: positif(b.taux, 10) || TAUX, fournisseurs: f };
}
const TAUX = 0.94; // euros pour un dollar (Banque centrale européenne, 23 décembre 2026), modifiable

// n8n tourne dans Docker : « localhost » y désigne n8n lui-même, pas cet ordinateur.
const vuDeN8n = (a) => a.replace(/^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/, `$1${process.env.HOTE_VU_DE_N8N || 'host.docker.internal'}`);
const adresse = (f, r) => (f === 'anthropic' ? 'https://api.anthropic.com/v1/messages' : `${f === 'openai' ? 'https://api.openai.com/v1' : vuDeN8n(r.fournisseurs.local.adresse)}/chat/completions`);

// Le choix d'une application, sinon le choix par défaut des agents.
function resoudre(ia, r) {
  const f = r.fournisseurs[ia?.fournisseur] ? ia.fournisseur : r.agents.fournisseur, ms = r.fournisseurs[f].modeles;
  const m = ms.find((x) => x.id === ia?.modele) || (f === r.agents.fournisseur && ms.find((x) => x.id === r.agents.modele)) || ms[0];
  return { fournisseur: f, modele: m?.id || '', prix: { entree: m?.entree || 0, sortie: m?.sortie || 0 }, taux: r.taux, url: adresse(f, r), comportement: ia?.comportement || '', budget: ia?.budget || 0 };
}
// Nœud n8n qui appelle le fournisseur. La clé reste dans n8n : le studio n'en connaît que le nom.
const noeudAppel = (f, url, acces, corps, entetes) => ({
  type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, ...(acces ? { credentials: { [TYPE_ACCES[f]]: acces } } : {}),
  parameters: {
    method: 'POST', url, ...(!acces ? { authentication: 'none' } : f === 'local' ? { authentication: 'genericCredentialType', genericAuthType: 'httpBearerAuth' } : { authentication: 'predefinedCredentialType', nodeCredentialType: TYPE_ACCES[f] }),
    sendHeaders: true, specifyHeaders: 'json', jsonHeaders: entetes, sendBody: true, contentType: 'json', specifyBody: 'json', jsonBody: corps,
    options: { timeout: 290000, response: { response: { fullResponse: true, neverError: true, responseFormat: 'json' } } },
  },
  settings: { onError: 'continueRegularOutput' },
});
module.exports = { corpsIA, entetesIA, lireIA, normaliserReglages, resoudre, adresse, noeudAppel, NOMS, TYPE_ACCES };
