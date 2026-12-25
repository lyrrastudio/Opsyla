// What the accounts of an application and those of a group share: handing over a password, requests for a new one, and sending the link by email.
import { esc } from './rendu.js';
import { T, LANGUE, $, api, dire, dialogue, session } from './commun.js';
import { occuper } from './pages.js';

export const jour = (d) => new Date(d).toLocaleString(LANGUE === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const situation = (u) => (!u.actif ? T`Désactivé` : u.provisoire ? T`N’a pas encore choisi son mot de passe` : u.vuLe ? T`Dernière connexion : ${jour(u.vuLe)}` : '');
export function remettre(u, mdp) {
  const d = dialogue(`<h2>${T`Mot de passe de ${esc(u.nom)}`}</h2><p>${T`Transmettez-le à cette personne avec son identifiant, ${esc(u.identifiant)}. Elle choisira le sien à la première connexion. Il ne sera plus affiché.`}</p><p class="secret"><code>${esc(mdp)}</code><button class="b" data-copier>${T`Copier`}</button></p><div class="fin"><button class="b fort" data-fin>${T`C’est noté`}</button></div>`);
  $('[data-copier]', d).onclick = async (ev) => { try { await navigator.clipboard.writeText(mdp); ev.target.textContent = T`Copié`; } catch { getSelection().selectAllChildren($('code', d)); } };
}
// Requests waiting for an answer. "peut": this person may give a new password.
export const demandes = (us, peut) => { const l = us.filter((u) => u.demande); return l.length ? `<section class="perdus"><h3>${T`Mots de passe oubliés`}</h3><p>${T`Vérifiez que la demande vient bien de cette personne avant de lui donner un nouveau mot de passe.`}</p><ul class="branches">${l.map((u) => `<li><div><strong>${esc(u.nom)}</strong><p>${esc(u.identifiant)}</p></div><p>${T`Demandé le ${jour(u.demande)}`}</p>${peut ? `<div class="gestes"><button class="b fort" data-u="neuf" data-id="${esc(u.id)}">${T`Donner un nouveau mot de passe`}</button><button class="b" data-u="ecarter" data-id="${esc(u.id)}">${T`Écarter`}</button></div>` : ''}</li>`).join('')}</ul></section>` : ''; };

export function reglageCourrier({ courrier: c, gestion }) {
  const n8n = `<a class="b" href="${esc(session.n8n)}/home/credentials" target="_blank" rel="noopener">${T`Ouvrir les accès de n8n`}</a> <button type="button" class="b" data-c="relire">${T`J’ai ajouté l’accès`}</button>`;
  const suite = c.actif ? `<p>${T`Les personnes dont l’identifiant est une adresse e-mail reçoivent un lien valable une heure, envoyé par ${esc(c.expediteur)}. Les autres demandes s’affichent sur cette page.`}</p>${c.acces === false ? `<p class="souci">${T`n8n n’a plus d’accès SMTP : les e-mails ne partent pas.`}</p>` : ''}${gestion ? `<p class="gestes"><button type="button" class="b" data-c="essai">${T`M’envoyer un essai`}</button><button type="button" class="b danger" data-c="couper">${T`Arrêter l’envoi`}</button></p>` : ''}`
    : `<p>${T`Les demandes s’affichent sur cette page, et vous donnez vous-même un nouveau mot de passe.`}</p>${!gestion ? `<p>${T`Une personne qui administre n8n peut faire partir un lien par e-mail à la place.`}</p>`
      : c.acces === null ? `<p>${T`Un lien peut aussi partir par e-mail. n8n ne répond pas pour le moment : vérifiez qu’il est démarré.`}</p>`
        : !c.acces ? `<p>${T`Un lien peut aussi partir par e-mail. Il faut pour cela un accès SMTP dans n8n, menu Credentials : saisissez-y vous-même les réglages de votre messagerie.`}</p><p class="gestes">${n8n}</p>`
          : `<form class="envoi" novalidate><label class="r"><span>${T`Envoyer un lien par e-mail, depuis l’adresse`}</span><input name="expediteur" type="email" autocomplete="off" maxlength="254" placeholder="ne-pas-repondre@votre-domaine.fr"></label><button class="b fort">${T`Activer l’envoi`}</button><p class="faute" role="alert"></p></form>`}`;
  return `<section class="courrier"><h3>${T`Quand quelqu’un oublie son mot de passe`}</h3>${suite}<small>${T`Ce réglage vaut pour toutes les applications du studio.`}</small></section>`;
}
// "relire" reads the page again after a change.
export function brancherCourrier(z, relire) {
  z.addEventListener('submit', (ev) => {
    if (!ev.target.matches('.envoi')) return; ev.preventDefault(); const q = ev.target, faute = $('.faute', q); faute.textContent = '';
    occuper($('.fort', q), T`Installation dans n8n…`, async () => { try { await api('courrier', { expediteur: q.elements.expediteur.value }); await relire(); dire(T`Le lien partira par e-mail.`); } catch (e) { faute.textContent = e.message; } });
  });
  z.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-c]'); if (!b) return;
    if (b.dataset.c === 'relire') occuper(b, T`Lecture…`, async () => { await relire(); });
    if (b.dataset.c === 'essai') occuper(b, T`Envoi…`, async () => { const r = await api('courrier/essai', {}); dire(T`Essai envoyé à ${r.a}.`); });
    if (b.dataset.c === 'couper') occuper(b, T`En cours…`, async () => { await api('courrier/couper', {}); await relire(); dire(T`L’envoi est arrêté.`); });
  });
}
