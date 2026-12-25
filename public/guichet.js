// Sign-in, first password, forgotten password and new password by link: the same for an application and for the parent page of a group.
import { dessinerConnexion } from './rendu.js';
import { traduire } from './langue.js';

export const appeler = (base, T) => async (chemin, corps) => {
  let r, j;
  try { r = await fetch(`${base}/${chemin}`, corps && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) }); j = await r.json(); } catch { throw new Error(T`Le studio ne répond pas. Vérifiez qu’il est démarré.`); }
  if (!r.ok) throw Object.assign(new Error(j.erreur), j); return j;
};

// "ouvrir" opens the page once inside, "fermer" clears it, "vitrine" gives what the open page shows of itself.
export function guichet({ racine, api, ouvrir, fermer, vitrine }) {
  let e = null; const T = (m, ...v) => traduire(e.vitrine.langue)(m, ...v);
  // The link received by email. The address is cleaned at once: the token stays neither in the history nor in a bookmark.
  let jeton = /^#nouveau=([\w-]{20,100})$/.exec(location.hash)?.[1] || ''; if (jeton) history.replaceState(null, '', location.pathname);
  function dessiner() {
    const v = e.vitrine; document.title = v.nom; document.documentElement.lang = v.langue; racine.className = v.format === 'mobile' ? 'etroit' : '';
    racine.innerHTML = dessinerConnexion(v, { ...e, recu: !!e.recu }); racine.querySelector('input:not([value]), input')?.focus();
  }
  const montrer = (x) => { e = { vitrine: x.connexion, provisoire: x.provisoire, ferme: x.ferme, parent: x.parent, message: x.ferme ? x.message : '' }; if (jeton) Object.assign(e, { provisoire: false, ferme: false, jeton }); dessiner(); };
  const passer = (x) => { e = { vitrine: e.vitrine, identifiant: racine.querySelector('[name=identifiant]')?.value.trim() || e.identifiant || '', ...x }; dessiner(); };
  racine.addEventListener('submit', async (ev) => {
    if (!('entree' in ev.target.dataset)) return; ev.preventDefault();
    const q = ev.target, v = Object.fromEntries(new FormData(q)), erreur = q.querySelector('.a-erreur'), b = q.querySelector('.a-bouton'), vide = [...q.querySelectorAll('input')].find((x) => !x.value.trim());
    if (vide) { erreur.textContent = T`Remplissez tous les champs.`; vide.focus(); return; }
    if (q.elements.encore && v.nouveau !== v.encore) { erreur.textContent = T`Les deux mots de passe sont différents.`; q.elements.encore.focus(); return; }
    b.disabled = true; erreur.textContent = '';
    try {
      if (e.oubli) { const r = await api('oubli', { identifiant: v.identifiant }); passer({ oubli: 'fait', parLien: r.parLien }); return; }
      if (e.jeton) { await api('nouveau', { jeton: e.jeton, nouveau: v.nouveau }); jeton = ''; }
      else if (e.provisoire) await api('motdepasse', { actuel: e.recu || v.actuel, nouveau: v.nouveau });
      else if ((await api('connexion', v)).provisoire) { Object.assign(e, { provisoire: true, recu: v.motDePasse, message: '' }); dessiner(); return; }
      e = null; await ouvrir();
    } catch (err) {
      if (err.perime) { jeton = ''; passer({ oubli: 'demande', message: err.message }); return; }
      if (err.connexion) { montrer(err); return; } erreur.textContent = err.message; b.disabled = false; q.querySelector('input[type=password]')?.select();
    }
  });
  racine.addEventListener('click', async (ev) => {
    const a = ev.target.closest('[data-compte]')?.dataset.compte; if (!a) return; const v = vitrine() || e?.vitrine;
    if (a === 'sortir') { await api('deconnexion', {}).catch(() => {}); fermer(); montrer({ connexion: v }); }
    if (a === 'motdepasse') { fermer(); e = { vitrine: v, provisoire: true, change: true }; dessiner(); }
    if (a === 'oublie') passer({ oubli: 'demande' });
    if (a === 'entrer') { jeton = ''; passer({}); }
    if (a === 'revenir') { e = null; ouvrir(); }
  });
  return { montrer, attendu: () => !!jeton };
}
