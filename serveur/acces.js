// Connexion : sessions, freins contre les essais répétés, et contrôle d'un compte auprès du n8n rattaché.
// Le mot de passe n8n est seulement transmis à n8n : il n'est ni gardé, ni écrit dans un journal.
const { T } = require('./langue');
const fs = require('fs'), crypto = require('crypto');
const empreinte = (j) => crypto.createHash('sha256').update(j).digest('base64url');
const HEURE = 3600e3, DUREE = 12 * HEURE;

// Sessions. Seule l'empreinte du jeton est écrite : lire le fichier ne permet pas de se connecter.
function sessions(fichier) {
  let etat = {}; try { etat = JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch { /* première utilisation */ }
  const garder = () => { const t = Date.now(); for (const [k, s] of Object.entries(etat)) if (s.fin < t) delete etat[k]; fs.writeFileSync(`${fichier}.tmp`, JSON.stringify(etat), { mode: 0o600 }); fs.renameSync(`${fichier}.tmp`, fichier); };
  const jetonDe = (req, nom) => (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(`${nom}=`))?.slice(nom.length + 1) || '';
  const poser = (res, nom, valeur, chemin, duree) => res.appendHeader('set-cookie', `${nom}=${valeur}; Path=${chemin}; Max-Age=${duree}; HttpOnly; SameSite=Lax`);
  return {
    ouvrir(res, nom, chemin, donnees) { const j = crypto.randomBytes(32).toString('base64url'); etat[empreinte(j)] = { ...donnees, nom, fin: Date.now() + DUREE }; garder(); poser(res, nom, j, chemin, DUREE / 1000); },
    lire(req, nom) {
      const j = jetonDe(req, nom), s = j && etat[empreinte(j)]; if (!s || s.nom !== nom || s.fin < Date.now()) return null;
      if (s.fin - Date.now() < DUREE - HEURE) { s.fin = Date.now() + DUREE; garder(); return { ...s, prolonger: (res, chemin) => poser(res, nom, j, chemin, DUREE / 1000) }; }
      return s;
    },
    fermer(req, res, nom, chemin) { const j = jetonDe(req, nom); if (j) { delete etat[empreinte(j)]; garder(); } poser(res, nom, '', chemin, 0); },
    fermerTout(nom) { for (const [k, s] of Object.entries(etat)) if (s.nom === nom) delete etat[k]; garder(); },
  };
}

// Cinq échecs, puis une attente qui double à chaque nouvel échec, jusqu'à quinze minutes.
function frein() {
  const essais = new Map();
  return {
    verifier(cle) { const e = essais.get(cle), s = e ? Math.ceil((e.jusque - Date.now()) / 1000) : 0; if (s > 0) throw Object.assign(new Error(s > 90 ? T`Trop d’essais. Recommencez dans ${Math.ceil(s / 60)} minutes.` : T`Trop d’essais. Recommencez dans ${s} secondes.`), { code: 429 }); },
    echec(cle) { const n = (essais.get(cle)?.n || 0) + 1; if (essais.size > 5000) essais.delete(essais.keys().next().value); essais.set(cle, { n, jusque: n < 5 ? 0 : Date.now() + Math.min(60e3 * 2 ** (n - 5), 900e3) }); },
    reussite(cle) { essais.delete(cle); },
  };
}

// Vérifie qu'une adresse est bien celle d'un n8n, et la rend sous une forme unique.
async function reconnaitre(brut) {
  let u; try { u = new URL(/^https?:\/\//i.test(brut) ? brut : `http${/^(localhost|127\.|\[::1\])/.test(brut) ? '' : 's'}://${brut}`); } catch { u = null; }
  if (!u || !/^https?:$/.test(u.protocol) || u.username || u.password) throw new Error(T`Cette adresse n’est pas valable. Exemple : https://n8n.mon-entreprise.fr`);
  const adresse = `${u.origin}${u.pathname.replace(/\/+(home|signin|workflows?|projects)(\/.*)?$/, '').replace(/\/+$/, '')}`;
  let r = null; try { r = (await (await fetch(`${adresse}/rest/settings`, { signal: AbortSignal.timeout(8000) })).json()).data; } catch { /* dit plus bas */ }
  if (!r?.userManagement) throw new Error(T`Aucun n8n ne répond à ${adresse}. Vérifiez l’adresse et que n8n est démarré.`);
  if (r.userManagement.showSetupOnFirstLoad) throw new Error(T`Ce n8n n’a pas encore de compte. Ouvrez-le une première fois pour créer le compte propriétaire.`);
  return adresse;
}

// Demande à n8n si ce compte est le bon. La session que n8n ouvre au passage est refermée aussitôt.
async function compteN8n(adresse, { email, motDePasse, code }) {
  const entetes = { 'content-type': 'application/json', 'browser-id': crypto.randomUUID() }; let r, j;
  try {
    r = await fetch(`${adresse}/rest/login`, { method: 'POST', headers: entetes, body: JSON.stringify({ emailOrLdapLoginId: email, password: motDePasse, ...(code ? (/^\d{6}$/.test(code) ? { mfaCode: code } : { mfaRecoveryCode: code }) : {}) }), signal: AbortSignal.timeout(15000), redirect: 'error' });
    j = await r.json();
  } catch { throw Object.assign(new Error(T`n8n ne répond pas. Vérifiez qu’il est démarré.`), { code: 502 }); }
  const refus = (m, plus) => Object.assign(new Error(m), { code: 401 }, plus);
  if (r.status === 429) throw Object.assign(new Error(T`n8n a reçu trop d’essais. Recommencez dans quelques minutes.`), { code: 429 });
  if (j.code === 998) throw refus(T`Saisissez le code de votre application d’authentification.`, { double: true });
  if (/SSO/i.test(j.message || '')) throw refus(T`Ce compte n8n se connecte par authentification unique (SSO). Le studio ne la prend pas encore en charge : utilisez un compte avec mot de passe.`);
  if (!r.ok && code) throw refus(T`Ce code n’est pas le bon.`, { double: true });
  if (!r.ok || !j.data?.id) throw refus(T`Adresse e-mail ou mot de passe incorrect.`);
  const biscuit = r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  if (biscuit) fetch(`${adresse}/rest/logout`, { method: 'POST', headers: { ...entetes, cookie: biscuit }, signal: AbortSignal.timeout(8000) }).catch(() => {});
  const d = j.data, role = String(d.role?.slug || d.role || '');
  return { compte: String(d.id), email: String(d.email || email), prenom: [d.firstName, d.lastName].filter(Boolean).join(' ') || String(d.email || email), gestion: /^global:(owner|admin)$/.test(role) };
}
module.exports = { sessions, frein, reconnaitre, compteN8n };
