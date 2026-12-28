// Studio entrance: link an n8n, sign in with your n8n account, then authorize the studio. Three connected steps, as in a process.
import { esc } from './rendu.js';
import { LOGO } from './marque.js';
import { T, $, api, dire, racine, session, menuLangue } from './commun.js';
import { occuper, ecouter } from './pages.js';

const hote = (u) => u.replace(/^https?:\/\//, '');
// Return to an application under test, never to any other address.
const suite = () => { const s = new URLSearchParams(location.search).get('suite') || ''; return /^\/(app|groupe)\/[a-z][a-z0-9_]{0,29}\/?$/.test(s) ? s : ''; };

export function pageEntree() {
  let adresse = session.n8n, double = false, email = '';
  const premiere = !session.n8n, champ = (nom, titre, plus) => `<label>${titre}<input name="${nom}" autocapitalize="off" spellcheck="false" ${plus}></label>`;
  const erreur = '<p class="faute" role="alert"></p>';
  const etapes = () => {
    const ici = !adresse ? 0 : !session.compte ? 1 : 2;
    const un = ici === 0 ? `<form data-etape="adresse" novalidate><p>${T`Le studio crée ses processus et ses données dans votre n8n. Indiquez son adresse.`}</p>${champ('adresse', T`Adresse de n8n`, `type="text" inputmode="url" value="${esc(session.propose)}"`)}${erreur}<button class="b fort">${T`Continuer`}</button></form>`
      : `<p class="su">${esc(hote(adresse))}</p>${premiere && ici === 1 ? `<button class="b nu" data-entree="adresse">${T`Changer d’adresse`}</button>` : ''}`;
    const deux = ici === 1 ? `<form data-etape="compte" novalidate>${double ? `<p>${T`Saisissez le code de votre application d’authentification.`}</p>${champ('code', T`Code`, 'type="text" inputmode="numeric" autocomplete="one-time-code"')}` : `${champ('email', T`Adresse e-mail`, `type="email" autocomplete="username" value="${esc(email)}"`)}${champ('motDePasse', T`Mot de passe`, 'type="password" autocomplete="current-password"')}`}${erreur}<button class="b fort">${T`Se connecter`}</button></form>`
      : ici > 1 ? `<p class="su">${esc(session.compte.email)}</p>` : `<p>${T`Le même que dans n8n.`}</p>`;
    const trois = ici < 2 ? `<p>${T`n8n vous demandera votre accord, une seule fois.`}</p>` : session.compte.gestion ? `<p>${T`Autorisez le studio à créer des workflows et des tables dans n8n. Vous reviendrez ici ensuite.`}</p><button class="b fort" data-entree="autoriser">${T`Ouvrir n8n`}</button>${erreur}` : `<p>${T`L’autorisation de n8n manque ou a expiré. Le propriétaire ou un administrateur de n8n doit se connecter ici pour la donner.`}</p><button class="b" data-entree="sortir">${T`Changer de compte`}</button>`;
    // Studio already linked: people only see what concerns them.
    const tout = premiere || ici === 2;
    return [['dehors', T`Votre n8n`, un], ['personne', T`Votre compte n8n`, deux], ...(tout ? [['donnees', T`Autorisation`, trois]] : [])].map(([k, nom, corps], i) => `<li class="etape ${k} ${i < ici ? 'faite' : i === ici ? 'active' : 'attente'}"${i === ici ? ' aria-current="step"' : ''}><h2>${nom}</h2><div>${corps}</div></li>`).join('');
  };
  const dessiner = () => {
    document.title = T`Connexion à Opsyla`;
    racine.innerHTML = `<main class="porte"><div class="coin"><a class="enseigne" href="/" title="${T`Présentation d’Opsyla`}">${LOGO}</a>${menuLangue()}</div><h1>${premiere ? T`Reliez Opsyla à votre n8n` : session.compte ? T`Autorisez Opsyla dans n8n` : T`Connectez-vous à Opsyla`}</h1><ol>${etapes()}</ol></main>`;
    $('.active input')?.focus();
  };
  const memoire = {}; // the password waits here while the two-factor code is being typed
  dessiner();
  ecouter({
    submit: (ev) => {
      ev.preventDefault(); const q = ev.target, v = Object.fromEntries(new FormData(q)), faute = $('.faute', q), vide = [...q.elements].find((x) => x.name && !x.value.trim());
      if (vide) { faute.textContent = T`Remplissez tous les champs.`; vide.focus(); return; } faute.textContent = '';
      occuper($('.fort', q), T`Vérification…`, async () => {
        try {
          if (q.dataset.etape === 'adresse') { adresse = (await api('n8n/reconnaitre', { adresse: v.adresse })).adresse; dessiner(); return; }
          if (!double) Object.assign(memoire, v); email = memoire.email;
          const r = await api('connexion', { adresse, ...memoire, ...(double ? { code: v.code } : {}) }); delete memoire.motDePasse;
          if (r.relie && suite()) { location.href = suite(); return; }
          location.replace(`/studio${location.hash}`); if (!location.search) location.reload();
        } catch (e) {
          if (e.double && !double) { double = true; dessiner(); return; }
          if (double && !e.double) { double = false; dessiner(); }
          const z = $('.faute'); z.textContent = e.message; $('.active input[type=password], .active input')?.select();
        }
      });
    },
    click: (ev) => {
      const b = ev.target.closest('[data-entree]'), a = b?.dataset.entree; if (!a) return;
      if (a === 'adresse') { session.propose = adresse; adresse = ''; double = false; dessiner(); }
      if (a === 'autoriser') occuper(b, T`Connexion…`, async () => { try { location.href = (await api('n8n/connecter', {})).adresse; } catch (e) { $('.faute').textContent = e.message; } });
      if (a === 'sortir') occuper(b, T`En cours…`, async () => { await api('deconnexion', {}); location.reload(); });
    },
  });
}
