// Published application: data and decisions go through n8n. In integration and production, an application account is required.
import { dessiner, brancher, montrerOnglet, mesTaches, onglet } from './rendu.js';
import { appeler, guichet } from './guichet.js';
import { traduire } from './langue.js';
window.name = onglet(location.pathname);
const base = `${location.pathname.replace(/\/$/, '')}/api`, racine = document.getElementById('app');
let app = null, arriver = null, langue = navigator.language.startsWith('fr') ? 'fr' : 'en', minuterie;
const T = (m, ...v) => traduire(app?.langue || langue)(m, ...v);
const api = appeler(base, T);
let donneesVues = '', vu = '', enRetard = false, titrePage = '';
const vierge = () => ({ role: '', ecran: '', donnees: { tables: {}, taches: [], journal: [] }, message: '', fichiers: `${base.slice(0, -3)}fichier/` });
let e = vierge();
const cleRole = `role:${base}`;
function redessiner(haut) {
  if (!app) return; sessionStorage.setItem(cleRole, e.role); const n = mesTaches(e).length; document.title = `${n ? `(${n}) ` : ''}${titrePage}`;
  const y = racine.querySelector('main')?.scrollTop || 0; racine.innerHTML = dessiner(app, e); racine.classList.toggle('arrive', !!haut); montrerOnglet(racine);
  const m = racine.querySelector('main'); if (haut) m.focus({ preventScroll: true }); else m.scrollTop = y;
  arriver?.();
}
// Session over, account changed or branch mode changed: go back through the entrance.
function perdu(err) {
  if (err.connexion) { quitter(); langue = err.connexion.langue; entree.montrer({ ...err, message: err.message }); return true; }
  if (err.studio) { location.href = `/studio?suite=${encodeURIComponent(location.pathname)}`; return true; }
  return false;
}
async function rafraichir(ouvre) {
  if (!app) return; let d; try { d = await api(`donnees?vu=${vu}${ouvre ? '&ouvre' : ''}`); } catch (err) { if (perdu(err)) return; throw err; }
  if (!app) return; if (d.inchange) { if (!enRetard) return; d = e.donnees; } else vu = d.etiquette;
  const t = d.etiquette;
  const avant = donneesVues && new Set(mesTaches(e).map((k) => k.id)); donneesVues = t; e.donnees = d; enRetard = true;
  // A decision arriving while the application is open is announced, and the number waiting shows on the browser tab.
  if (avant && !e.message && mesTaches(e).some((k) => !avant.has(k.id))) e.message = T`Une nouvelle décision vous attend.`;
  // Never redraw under the hands of someone filling in a field, nor while their menu is open.
  if (e.fenetre || e.envoi || racine.querySelector('.a-compte[open]')) return;
  if (!racine.querySelector('main')?.contains(document.activeElement) || document.activeElement.tagName === 'MAIN') { enRetard = false; redessiner(); }
}
// The process goes on in n8n after the response: read again several times.
const suivre = async () => { for (const ms of [0, 500, 1500]) { await new Promise((s) => setTimeout(s, ms)); await rafraichir().catch(() => {}); } };
const tenter = async (fn) => { try { return await fn(); } catch (err) { perdu(err); throw err; } };

function bandeau(m) {
  document.querySelector('.bandeau-test')?.remove(); if (m.mode === 'production') return;
  const p = document.createElement('p'); p.className = 'bandeau-test';
  p.textContent = [m.mode === 'integration' ? T`Environnement d’intégration.` : T`Environnement de test : vous pouvez changer de profil.`, m.branche ? T`Ses données sont à part.` : '', m.reel ? T`Les e-mails partent vraiment.` : T`Les e-mails ne partent pas.`].filter(Boolean).join(' '); racine.before(p);
}
function quitter() { clearInterval(minuterie); app = null; e = vierge(); donneesVues = vu = ''; enRetard = false; document.querySelector('.bandeau-test')?.remove(); }

const entree = guichet({ racine, api, ouvrir, fermer: quitter, vitrine: () => app });

async function ouvrir() {
  let m; try { m = await api('modele'); } catch (err) { if (perdu(err)) return; racine.innerHTML = '<p></p>'; racine.firstChild.textContent = err.message; return; }
  if (entree.attendu() && m.compte) { entree.montrer({ connexion: m.app }); return; } // a link to choose a new password was opened
  app = m.app; langue = app.langue; e = vierge(); e.compte = m.compte; e.parent = m.parent; bandeau(m);
  titrePage = document.title = m.branche ? `${app.nom} (${m.branche})` : app.nom; document.documentElement.lang = app.langue; racine.className = app.format === 'mobile' ? 'etroit' : '';
  const garde = sessionStorage.getItem(cleRole); e.role = app.roles.includes(garde) ? garde : app.roles[0];
  if (!arriver) {
    arriver = brancher(racine, () => ({ app, e }), redessiner, {
      envoyer: (b, donnees) => tenter(async () => { await api('envoyer', { bloc: b.id, donnees, role: e.role }); suivre(); }),
      decider: (tache, decision, commentaire) => tenter(async () => { await api('decider', { tache, decision, commentaire, role: e.role }); e.donnees.taches = e.donnees.taches.filter((t) => t.id !== tache); suivre(); }),
    });
  }
  redessiner(); await rafraichir(true).catch((err) => { e.message = err.message; redessiner(); });
  clearInterval(minuterie); minuterie = setInterval(() => { if (!document.hidden) rafraichir().catch(() => {}); }, 6000);
}
ouvrir();
