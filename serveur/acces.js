// Sign-in: sessions, throttling of repeated attempts, and checking an account with the linked n8n.
// The n8n password is only passed on to n8n: it is neither stored nor written to any log.
const { T } = require('./langue');
const fs = require('fs'), crypto = require('crypto');
const empreinte = (j) => crypto.createHash('sha256').update(j).digest('base64url');
const HEURE = 3600e3, DUREE = 12 * HEURE, AU_PLUS = 7 * 24 * HEURE;

// Where does the studio run? On a computer, or on a server behind an https address. A half-protected installation does not start.
function situer(env, port) {
  const locale = `http://localhost:${port}`, dite = String(env.ADRESSE_PUBLIQUE || '').trim(), non = (m) => { console.error(m); process.exit(1); }; let u;
  try { u = new URL(dite || locale); } catch { non('ADRESSE_PUBLIQUE is not a valid address. Example: https://studio.example.com'); }
  const surPlace = ['localhost', '127.0.0.1'].includes(u.hostname), ecoute = String(env.ECOUTE || '127.0.0.1').trim();
  if (!surPlace && u.protocol !== 'https:') non('ADRESSE_PUBLIQUE must start with https://: passwords travel through this address.');
  if (u.pathname !== '/' || u.search || u.username) non('ADRESSE_PUBLIQUE only takes the name of the site, without a path. Example: https://studio.example.com');
  if (!surPlace && !env.N8N_URL) non('Set N8N_URL: on a server, the n8n to link is chosen at startup.');
  if (surPlace && !['127.0.0.1', '::1', 'localhost'].includes(ecoute)) non('ECOUTE opens the studio to the network: also set ADRESSE_PUBLIQUE, using https.');
  return { publique: surPlace ? locale : u.origin, serveur: !surPlace, ecoute };
}

// Sessions. Only the token's fingerprint is written: reading the file is not enough to sign in.
// "sur" says whether the request arrived over https: the cookie then never travels in clear text.
function sessions(fichier, sur = () => false) {
  let etat = {}; try { etat = JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch { /* first use */ }
  const garder = () => { const t = Date.now(); for (const [k, s] of Object.entries(etat)) if (s.fin < t) delete etat[k]; fs.writeFileSync(`${fichier}.tmp`, JSON.stringify(etat), { mode: 0o600 }); fs.renameSync(`${fichier}.tmp`, fichier); };
  const jetonDe = (req, nom) => (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(`${nom}=`))?.slice(nom.length + 1) || '';
  // "chemins": one path, or several when the same session opens several places.
  const poser = (res, nom, valeur, chemins, duree) => { for (const chemin of [chemins].flat()) res.appendHeader('set-cookie', `${nom}=${valeur}; Path=${chemin}; Max-Age=${duree}; HttpOnly; SameSite=Lax${sur(res.req) ? '; Secure' : ''}`); };
  return {
    ouvrir(res, nom, chemin, donnees) { const j = crypto.randomBytes(32).toString('base64url'); etat[empreinte(j)] = { ...donnees, nom, debut: Date.now(), fin: Date.now() + DUREE }; garder(); poser(res, nom, j, chemin, DUREE / 1000); },
    lire(req, nom) {
      const j = jetonDe(req, nom), s = j && etat[empreinte(j)]; if (!s || s.nom !== nom || s.fin < Date.now() || s.debut + AU_PLUS < Date.now()) return null;
      if (s.fin - Date.now() < DUREE - HEURE) { s.fin = Date.now() + DUREE; garder(); return { ...s, prolonger: (res, chemin) => poser(res, nom, j, chemin, DUREE / 1000) }; }
      return s;
    },
    fermer(req, res, nom, chemin) { const j = jetonDe(req, nom); if (j) { delete etat[empreinte(j)]; garder(); } poser(res, nom, '', chemin, 0); },
    fermerTout(nom) { for (const [k, s] of Object.entries(etat)) if (s.nom === nom) delete etat[k]; garder(); },
  };
}

// Five failures, then a wait that doubles with each new failure, up to fifteen minutes. One hour without failure clears everything.
function frein(permis = 5) {
  const essais = new Map();
  return {
    verifier(cle) { const e = essais.get(cle), s = e ? Math.ceil((e.jusque - Date.now()) / 1000) : 0; if (s > 0) throw Object.assign(new Error(s > 90 ? T`Trop d’essais. Recommencez dans ${Math.ceil(s / 60)} minutes.` : T`Trop d’essais. Recommencez dans ${s} secondes.`), { code: 429 }); },
    echec(cle) { const a = essais.get(cle), n = (a && Date.now() - a.dernier < HEURE ? a.n : 0) + 1; if (essais.size > 5000) essais.delete(essais.keys().next().value); essais.set(cle, { n, dernier: Date.now(), jusque: n < permis ? 0 : Date.now() + Math.min(60e3 * 2 ** (n - permis), 900e3) }); },
    reussite(cle) { essais.delete(cle); },
  };
}

// Checks that an address really is an n8n, and returns it in a single canonical form.
async function reconnaitre(brut) {
  let u; try { u = new URL(/^https?:\/\//i.test(brut) ? brut : `http${/^(localhost|127\.|\[::1\])/.test(brut) ? '' : 's'}://${brut}`); } catch { u = null; }
  if (!u || !/^https?:$/.test(u.protocol) || u.username || u.password) throw new Error(T`Cette adresse n’est pas valable. Exemple : https://n8n.mon-entreprise.fr`);
  const adresse = `${u.origin}${u.pathname.replace(/\/+(home|signin|workflows?|projects)(\/.*)?$/, '').replace(/\/+$/, '')}`;
  let r = null; try { r = (await (await fetch(`${adresse}/rest/settings`, { signal: AbortSignal.timeout(8000) })).json()).data; } catch { /* reported below */ }
  if (!r?.userManagement) throw new Error(T`Aucun n8n ne répond à ${adresse}. Vérifiez l’adresse et que n8n est démarré.`);
  if (r.userManagement.showSetupOnFirstLoad) throw new Error(T`Ce n8n n’a pas encore de compte. Ouvrez-le une première fois pour créer le compte propriétaire.`);
  return adresse;
}

// Asks n8n whether this account is valid. The session n8n opens along the way is closed at once.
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
module.exports = { situer, sessions, frein, reconnaitre, compteN8n };
