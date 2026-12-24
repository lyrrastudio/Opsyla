// Application publiée : les données et les décisions passent par n8n. En intégration et en production, il faut un compte de l'application.
import { dessiner, dessinerConnexion, brancher, montrerOnglet, mesTaches } from './rendu.js';
import { traduire } from './langue.js';
const base = `${location.pathname.replace(/\/$/, '')}/api`, racine = document.getElementById('app');
let app = null, entree = null, arriver = null, minuterie; // « entree » : page de connexion affichée
const T = (m, ...v) => traduire((app || entree?.vitrine)?.langue || (navigator.language.startsWith('fr') ? 'fr' : 'en'))(m, ...v);
async function api(chemin, corps) {
  let r, j;
  try { r = await fetch(`${base}/${chemin}`, corps && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) }); j = await r.json(); } catch { throw new Error(T`Le studio ne répond pas. Vérifiez qu’il est démarré.`); }
  if (!r.ok) throw Object.assign(new Error(j.erreur), j); return j;
}
let donneesVues = '', enRetard = false, titrePage = '';
const vierge = () => ({ role: '', ecran: '', donnees: { tables: {}, taches: [], journal: [] }, message: '', fichiers: `${base.slice(0, -3)}fichier/` });
let e = vierge();
const cleRole = `role:${base}`;
function redessiner(haut) {
  if (!app) return; sessionStorage.setItem(cleRole, e.role); const n = mesTaches(e).length; document.title = `${n ? `(${n}) ` : ''}${titrePage}`;
  const y = racine.querySelector('main')?.scrollTop || 0; racine.innerHTML = dessiner(app, e); racine.classList.toggle('arrive', !!haut); montrerOnglet(racine);
  const m = racine.querySelector('main'); if (haut) m.focus({ preventScroll: true }); else m.scrollTop = y;
  arriver?.();
}
// Session terminée, compte modifié ou mode de la branche changé : on repasse par l'entrée.
function perdu(err) {
  if (err.connexion) { quitter(); connexion({ ...err, message: err.ferme ? err.message : '' }); return true; }
  if (err.studio) { location.href = `/?suite=${encodeURIComponent(location.pathname)}`; return true; }
  return false;
}
async function rafraichir() {
  if (!app) return; let d; try { d = await api('donnees'); } catch (err) { if (perdu(err)) return; throw err; }
  if (!app) return; const t = JSON.stringify(d); if (t === donneesVues && !enRetard) return;
  const avant = donneesVues && new Set(mesTaches(e).map((k) => k.id)); donneesVues = t; e.donnees = d; enRetard = true;
  // Une décision qui arrive pendant que l'application est ouverte est annoncée, et le nombre à traiter se lit sur l'onglet du navigateur.
  if (avant && !e.message && mesTaches(e).some((k) => !avant.has(k.id))) e.message = T`Une nouvelle décision vous attend.`;
  // On ne redessine pas sous les doigts de quelqu'un qui remplit un champ, ni quand son menu est ouvert.
  if (e.fenetre || e.envoi || racine.querySelector('.a-compte[open]')) return;
  if (!racine.querySelector('main')?.contains(document.activeElement) || document.activeElement.tagName === 'MAIN') { enRetard = false; redessiner(); }
}
// Le processus continue dans n8n après la réponse : on relit plusieurs fois.
const suivre = async () => { for (const ms of [0, 500, 1500]) { await new Promise((s) => setTimeout(s, ms)); await rafraichir().catch(() => {}); } };
const tenter = async (fn) => { try { return await fn(); } catch (err) { perdu(err); throw err; } };

function bandeau(m) {
  document.querySelector('.bandeau-test')?.remove(); if (m.mode === 'production') return;
  const p = document.createElement('p'); p.className = 'bandeau-test';
  p.textContent = [m.mode === 'integration' ? T`Environnement d’intégration.` : T`Environnement de test : vous pouvez changer de profil.`, m.branche ? T`Ses données sont à part.` : '', m.reel ? T`Les e-mails partent vraiment.` : T`Les e-mails ne partent pas.`].filter(Boolean).join(' '); racine.before(p);
}
function quitter() { clearInterval(minuterie); app = null; e = vierge(); donneesVues = ''; enRetard = false; document.querySelector('.bandeau-test')?.remove(); }

/* ---------- connexion ---------- */
function connexion({ connexion: vitrine, provisoire, ferme, message }) { entree = { vitrine, provisoire, ferme, message }; montrerEntree(); }
function montrerEntree() {
  const v = entree.vitrine; document.title = v.nom; document.documentElement.lang = v.langue; racine.className = v.format === 'mobile' ? 'etroit' : '';
  racine.innerHTML = dessinerConnexion(v, { ...entree, recu: !!entree.recu }); racine.querySelector('input')?.focus();
}
racine.addEventListener('submit', async (ev) => {
  if (!('entree' in ev.target.dataset)) return; ev.preventDefault();
  const q = ev.target, v = Object.fromEntries(new FormData(q)), erreur = q.querySelector('.a-erreur'), b = q.querySelector('.a-bouton'), vide = [...q.querySelectorAll('input')].find((x) => !x.value.trim());
  if (vide) { erreur.textContent = T`Remplissez tous les champs.`; vide.focus(); return; }
  if (entree.provisoire && v.nouveau !== v.encore) { erreur.textContent = T`Les deux mots de passe sont différents.`; q.elements.encore.focus(); return; }
  b.disabled = true; erreur.textContent = '';
  try {
    if (entree.provisoire) await api('motdepasse', { actuel: entree.recu || v.actuel, nouveau: v.nouveau });
    else if ((await api('connexion', v)).provisoire) { Object.assign(entree, { provisoire: true, recu: v.motDePasse, message: '' }); montrerEntree(); return; }
    entree = null; await ouvrir();
  } catch (err) { if (err.connexion) { connexion(err); return; } erreur.textContent = err.message; b.disabled = false; q.querySelector('input[type=password]')?.select(); }
});
racine.addEventListener('click', async (ev) => {
  const a = ev.target.closest('[data-compte]')?.dataset.compte; if (!a) return;
  if (a === 'sortir') { const v = app || entree.vitrine; await api('deconnexion', {}).catch(() => {}); quitter(); connexion({ connexion: v }); }
  if (a === 'motdepasse') { const v = app; quitter(); entree = { vitrine: v, provisoire: true, change: true }; montrerEntree(); }
  if (a === 'revenir') { entree = null; ouvrir(); }
});

async function ouvrir() {
  let m; try { m = await api('modele'); } catch (err) { if (perdu(err)) return; racine.innerHTML = '<p></p>'; racine.firstChild.textContent = err.message; return; }
  app = m.app; e = vierge(); e.compte = m.compte; bandeau(m);
  titrePage = document.title = m.branche ? `${app.nom} (${m.branche})` : app.nom; document.documentElement.lang = app.langue; racine.className = app.format === 'mobile' ? 'etroit' : '';
  const garde = sessionStorage.getItem(cleRole); e.role = app.roles.includes(garde) ? garde : app.roles[0];
  if (!arriver) {
    arriver = brancher(racine, () => ({ app, e }), redessiner, {
      envoyer: (b, donnees) => tenter(async () => { await api('envoyer', { bloc: b.id, donnees, role: e.role }); suivre(); }),
      decider: (tache, decision, commentaire) => tenter(async () => { await api('decider', { tache, decision, commentaire, role: e.role }); e.donnees.taches = e.donnees.taches.filter((t) => t.id !== tache); suivre(); }),
    });
  }
  redessiner(); await rafraichir().catch((err) => { e.message = err.message; redessiner(); });
  clearInterval(minuterie); minuterie = setInterval(() => { if (!document.hidden) rafraichir().catch(() => {}); }, 6000);
}
ouvrir();
