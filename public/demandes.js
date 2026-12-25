// History of the requests made to the AI for the open application: what was asked, when, by whom, and the outcome.
import { esc } from './rendu.js';
import { T, $, api, dialogue } from './commun.js';
import { jour } from './motdepasse.js';

const ISSUES = () => ({ en_cours: [T`En cours`, ''], pret: [T`Attend votre réponse`, 'att'], fini: [T`Acceptée`, 'ok'], refuse: [T`Refusée`, ''], annule: [T`Acceptée, puis annulée`, ''], erreur: [T`Non aboutie`, 'non'] });

// "reprendre" receives the text of a request to use again. Without it, the history is only read.
export async function montrerDemandes(app, reprendre) {
  const { demandes } = await api(`apps/${app.id}/demandes`), issues = ISSUES();
  const ligne = (x) => {
    const [mot, genre] = x.genre === 'creer' && x.etat === 'fini' ? [T`Application créée`, 'ok'] : issues[x.etat] || ['', ''], dit = x.etat === 'erreur' ? (x.coupe ? T`Le studio s’est arrêté pendant ce travail.` : x.erreur) : x.resume;
    return `<li><p class="d-entete"><span class="d-issue ${genre}">${mot}</span> <time datetime="${new Date(x.quand).toISOString()}">${jour(x.quand)}</time> <span>${x.moi ? T`Vous` : esc(x.auteur)}</span>${x.branche ? ` <span>${T`Branche ${esc(x.branche)}`}</span>` : ''}</p>
      <p class="d-demande">${esc(x.demande)}</p>${dit ? `<p class="d-reponse">${esc(dit)}</p>` : ''}${reprendre && x.genre === 'modifier' ? `<button type="button" class="b nu" data-reprendre="${esc(x.id)}">${T`Reprendre ce texte`}</button>` : ''}</li>`;
  };
  const d = dialogue(`<h2>${T`Historique des demandes`}</h2>${demandes.length ? `<ol class="d-liste" tabindex="0" aria-label="${T`Historique des demandes`}">${demandes.map(ligne).join('')}</ol>` : `<p>${T`Aucune demande pour le moment. Celles que vous ferez à l’IA pour cette application apparaîtront ici.`}</p>`}<div class="fin"><button type="button" class="b fort" data-fin>${T`Fermer`}</button></div>`);
  d.classList.add('demandes-d');
  d.addEventListener('click', (ev) => { const b = ev.target.closest('[data-reprendre]'); if (b) { d.close(); reprendre(demandes.find((x) => x.id === b.dataset.reprendre).demande); } });
  $('.d-liste', d)?.focus({ focusVisible: false });
}
