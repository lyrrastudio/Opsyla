// Ce que partagent les pages du studio : langue, appels au serveur, avis, fenêtres.
import { traduire, LANGUES, PAYS } from './langue.js';
export const LANGUE = /(?:^|;\s*)langue=en\b/.test(document.cookie) ? 'en' : 'fr', T = traduire(LANGUE);
document.documentElement.lang = LANGUE;
export function changerLangue(l) { document.cookie = `langue=${l}; path=/; max-age=31536000; samesite=lax`; location.reload(); }
export const menuLangue = () => `<select data-langue aria-label="${T`Langue du studio`}">${Object.entries(LANGUES).map(([k, n]) => `<option value="${k}"${k === LANGUE ? ' selected' : ''}>${n}</option>`).join('')}</select>`;

// Personne connectée et n8n rattaché : { n8n, relie, compte }.
export const session = {};
export const MODES = { test: T`Test`, integration: T`Intégration`, production: T`Production` };
export const racine = document.getElementById('studio'), avis = document.getElementById('avis');
export const $ = (s, d = racine) => d.querySelector(s);
export async function api(chemin, corps, methode = 'POST') {
  let r, j;
  try { r = await fetch(`/api/${chemin}`, corps && { method: methode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) }); j = await r.json(); } catch { throw new Error(T`Le studio ne répond pas. Vérifiez qu’il est démarré.`); }
  if (!r.ok) throw Object.assign(new Error(j.erreur), j, { code: r.status }); return j;
}
let minuterieAvis;
export function dire(texte, erreur) { avis.className = erreur ? 'erreur' : ''; avis.textContent = texte; clearTimeout(minuterieAvis); minuterieAvis = setTimeout(() => { avis.textContent = ''; }, Math.max(erreur ? 9000 : 5000, texte.length * 70)); }
export function dialogue(html) { const d = document.createElement('dialog'); d.innerHTML = html; document.body.append(d); d.addEventListener('close', () => d.remove()); d.addEventListener('click', (ev) => { if (ev.target.closest('[data-fin]')) d.close(); }); d.showModal(); return d; }

export const nombre = (v, n = 0) => new Intl.NumberFormat(PAYS[LANGUE], { maximumFractionDigits: n }).format(v);
export const euros = (v) => new Intl.NumberFormat(PAYS[LANGUE], { style: 'currency', currency: 'EUR', minimumFractionDigits: v && Math.abs(v) < 100 ? 2 : 0, maximumFractionDigits: v && Math.abs(v) < 0.1 ? 4 : v && Math.abs(v) < 100 ? 2 : 0 }).format(v);
// Un token vaut environ 3,6 caractères en français ou en anglais courant : un ordre de grandeur, pas une facture.
export const tokens = (t) => Math.ceil(String(t || '').length / 3.6);
export const prix = (m, entree, sortie, taux) => ((entree * m.entree + sortie * m.sortie) / 1e6) * taux;
export const NOMS_IA = { 'claude-code': 'Claude Code', anthropic: 'Anthropic', openai: 'OpenAI', local: T`IA locale` };
// Le modèle réellement utilisé par une application : le sien, sinon celui des réglages.
export function modeleDe(ia, r) {
  const f = r.fournisseurs[ia?.fournisseur] ? ia.fournisseur : r.agents.fournisseur, ms = r.fournisseurs[f].modeles;
  return { fournisseur: f, modele: ms.find((x) => x.id === ia?.modele) || (f === r.agents.fournisseur && ms.find((x) => x.id === r.agents.modele)) || ms[0] || null };
}
