// Utilisateurs d'une application, rangés par profil. Les comptes sont communs à toutes les branches.
import { esc } from './rendu.js';
import { T, LANGUE, $, api, dire, racine, dialogue } from './commun.js';
import { entete, occuper, ecouter } from './pages.js';

export async function pageUtilisateurs(id) {
  let e = await api(`apps/${id}/utilisateurs`);
  const jour = (d) => new Date(d).toLocaleString(LANGUE === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const situation = (u) => (!u.actif ? T`Désactivé` : u.provisoire ? T`N’a pas encore choisi son mot de passe` : u.vuLe ? T`Dernière connexion : ${jour(u.vuLe)}` : '');
  const ligne = (u) => `<li${u.actif ? '' : ' class="eteint"'}><div><strong>${esc(u.nom)}</strong><p>${esc(u.identifiant)}</p></div><p>${esc(situation(u))}</p><div class="gestes"><button class="b" data-u="modifier" data-id="${esc(u.id)}">${T`Modifier`}</button><button class="b danger" data-u="supprimer" data-id="${esc(u.id)}">${T`Supprimer`}</button></div></li>`;
  const bloc = (r) => { const us = e.utilisateurs.filter((u) => u.roles.includes(r)); return `<section><div class="titre"><h2>${esc(r)}</h2><button class="b" data-u="ajouter" data-role-de="${esc(r)}">${T`Ajouter un utilisateur`}</button></div>${us.length ? `<ul class="branches">${us.map(ligne).join('')}</ul>` : `<p class="aide">${T`Personne n’a ce profil.`}</p>`}</section>`; };
  const dessiner = () => {
    const perdus = e.utilisateurs.filter((u) => !u.roles.some((r) => e.roles.includes(r)));
    document.title = T`Utilisateurs de ${e.nom}`;
    racine.innerHTML = `<main class="accueil versions gens">${entete('')}<p class="retour"><a href="#${esc(id)}">${T`Revenir à l’application`}</a></p><h1>${T`Utilisateurs de « ${esc(e.nom)} »`}</h1><p class="chapo">${T`Ces comptes ouvrent l’application en intégration et en production, sur toutes ses branches. Ils ne donnent pas accès au studio.`} <a href="#/versions/${esc(id)}">${T`Choisir le mode des branches`}</a></p>
      ${perdus.length ? `<section class="perdus"><h2>${T`Sans profil dans cette version`}</h2><p>${T`Leur profil a été renommé ou supprimé. Donnez-leur un autre profil pour qu’ils puissent entrer.`}</p><ul class="branches">${perdus.map(ligne).join('')}</ul></section>` : ''}${e.roles.map(bloc).join('')}</main>`;
  };
  const relire = async () => { e = await api(`apps/${id}/utilisateurs`); dessiner(); };
  function remettre(u, mdp) {
    const d = dialogue(`<h2>${T`Mot de passe de ${esc(u.nom)}`}</h2><p>${T`Transmettez-le à cette personne avec son identifiant, ${esc(u.identifiant)}. Elle choisira le sien à la première connexion. Il ne sera plus affiché.`}</p><p class="secret"><code>${esc(mdp)}</code><button class="b" data-copier>${T`Copier`}</button></p><div class="fin"><button class="b fort" data-fin>${T`C’est noté`}</button></div>`);
    $('[data-copier]', d).onclick = async (ev) => { try { await navigator.clipboard.writeText(mdp); ev.target.textContent = T`Copié`; } catch { getSelection().selectAllChildren($('code', d)); } };
  }
  function fiche(u, role) {
    const d = dialogue(`<h2>${u ? T`Modifier ${esc(u.nom)}` : T`Ajouter un utilisateur`}</h2><form class="fiche" novalidate><label>${T`Nom`}<input name="nom" autocomplete="off" maxlength="80" value="${esc(u?.nom)}"></label>
      <label>${T`Identifiant`}<input name="identifiant" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" value="${esc(u?.identifiant)}"${u ? ' readonly' : ''}><small>${u ? T`Il ne change pas : il signe les dossiers déjà envoyés.` : T`Une adresse e-mail, ou un nom court comme marie.durand.`}</small></label>
      <fieldset><legend>${T`Profils`}</legend>${e.roles.map((r) => `<label class="coche"><input type="checkbox" name="roles" value="${esc(r)}"${(u ? u.roles.includes(r) : r === role) ? ' checked' : ''}><span>${esc(r)}</span></label>`).join('')}</fieldset>
      ${u ? `<label class="coche"><input type="checkbox" name="actif"${u.actif ? ' checked' : ''}><span>${T`Peut se connecter`}</span></label><button type="button" class="b" data-neuf>${T`Donner un nouveau mot de passe`}</button>` : ''}<p class="faute" role="alert"></p>
      <div class="fin"><button type="button" class="b" data-fin>${T`Annuler`}</button><button class="b fort">${u ? T`Enregistrer` : T`Ajouter`}</button></div></form>`);
    const q = $('form', d), faute = $('.faute', d), essayer = async (b, fn) => { b.disabled = true; faute.textContent = ''; try { await fn(); } catch (x) { faute.textContent = x.message; } finally { b.disabled = false; } };
    q.onsubmit = (ev) => {
      ev.preventDefault(); const v = new FormData(q), c = { nom: v.get('nom'), identifiant: v.get('identifiant'), roles: v.getAll('roles'), actif: v.has('actif') };
      essayer($('.fin .fort', d), async () => { const r = await api(`apps/${id}/utilisateurs${u ? `/${u.id}` : ''}`, c, u ? 'PUT' : 'POST'); d.close(); await relire(); if (r.motDePasse) remettre(r.utilisateur, r.motDePasse); else dire(T`Utilisateur enregistré.`); });
    };
    const n = $('[data-neuf]', d); if (n) n.onclick = () => essayer(n, async () => { const r = await api(`apps/${id}/utilisateurs/${u.id}/motdepasse`, {}); d.close(); await relire(); remettre(r.utilisateur, r.motDePasse); });
  }
  dessiner();
  ecouter({
    click: (ev) => {
      const b = ev.target.closest('[data-u]'); if (!b) return; const u = e.utilisateurs.find((x) => x.id === b.dataset.id);
      if (b.dataset.u === 'ajouter') fiche(null, b.dataset.roleDe); else if (b.dataset.u === 'modifier') fiche(u);
      else {
        const d = dialogue(`<h2>${T`Supprimer ${esc(u.nom)} ?`}</h2><p>${T`Cette personne ne pourra plus ouvrir l’application, sur aucune branche. Ses dossiers restent.`}</p><div class="fin"><button class="b" data-fin>${T`Garder ce compte`}</button><button class="b fort" data-ok>${T`Supprimer ce compte`}</button></div>`);
        $('[data-ok]', d).onclick = (x) => occuper(x.target, T`Suppression…`, async () => { await api(`apps/${id}/utilisateurs/${u.id}/supprimer`, {}); d.close(); await relire(); dire(T`Compte supprimé.`); });
      }
    },
  });
}
