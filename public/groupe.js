// Parent page of a group: one sign-in, then every application this person can open.
import { dessinerGroupe, onglet } from './rendu.js';
import { appeler, guichet } from './guichet.js';
import { traduire } from './langue.js';
window.name = onglet(location.pathname);
const racine = document.getElementById('app'); let m = null, langue = navigator.language.startsWith('fr') ? 'fr' : 'en', minuterie;
const api = appeler(`${location.pathname.replace(/\/$/, '')}/api`, (x, ...v) => traduire(langue)(x, ...v));
const fermer = () => { clearInterval(minuterie); m = null; };
const entree = guichet({ racine, api, ouvrir, fermer, vitrine: () => m?.groupe });
function perdu(err) { if (!err.connexion) return false; fermer(); langue = err.connexion.langue; entree.montrer(err); return true; }
const dessiner = () => { racine.className = ''; racine.innerHTML = dessinerGroupe(m.groupe, m); };
async function compter() {
  try { const { attente } = await api('attente'); if (!m || JSON.stringify(attente) === JSON.stringify(m.attente)) return; m.attente = attente; if (!racine.querySelector('.a-compte[open]') && !racine.querySelector('main')?.contains(document.activeElement)) dessiner(); } catch (err) { perdu(err); }
}
async function ouvrir() {
  let r; try { r = await api('modele'); } catch (err) { if (perdu(err)) return; racine.innerHTML = '<p></p>'; racine.firstChild.textContent = err.message; return; }
  langue = r.groupe.langue; if (entree.attendu()) { entree.montrer({ connexion: r.groupe }); return; }
  m = r; document.title = m.groupe.nom; document.documentElement.lang = langue; dessiner(); await compter();
  clearInterval(minuterie); minuterie = setInterval(() => { if (!document.hidden) compter(); }, 20000);
}
document.addEventListener('pointerdown', (ev) => { const d = racine.querySelector('.a-compte[open]'); if (d && !d.contains(ev.target)) d.open = false; });
document.addEventListener('keydown', (ev) => { const d = ev.key === 'Escape' && racine.querySelector('.a-compte[open]'); if (d) { d.open = false; d.querySelector('summary').focus(); } });
ouvrir();
