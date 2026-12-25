// Users of an application, grouped by profile. Accounts are shared by all branches, and by the whole group when the application belongs to one.
import { esc } from './rendu.js';
import { T, $, api, dire, dialogue } from './commun.js';
import { occuper } from './pages.js';
import { situation, remettre, demandes, reglageCourrier, brancherCourrier } from './motdepasse.js';

// Drawn inside "z", at the center of the editor. "compter" receives the number of accounts on each read.
export async function panneauUtilisateurs(z, id, compter) {
  let e = await api(`apps/${id}/utilisateurs`);
  // In a group, only the people who manage it touch the accounts. The others give or remove profiles in their application.
  const maitre = () => !e.groupe || e.groupe.gere;
  const ligne = (u) => `<li${u.actif ? '' : ' class="eteint"'}><div><strong>${esc(u.nom)}</strong><p>${esc(u.identifiant)}</p></div><p>${esc(situation(u))}</p><div class="gestes"><button class="b" data-u="modifier" data-id="${esc(u.id)}">${T`Modifier`}</button><button class="b danger" data-u="supprimer" data-id="${esc(u.id)}">${e.groupe ? T`Retirer` : T`Supprimer`}</button></div></li>`;
  const bloc = (r) => { const us = e.utilisateurs.filter((u) => u.roles.includes(r)); return `<section><div class="titre"><h3>${esc(r)}</h3><span class="gestes">${e.groupe?.autres.length ? `<button class="b" data-u="choisir" data-role-de="${esc(r)}">${T`Choisir dans le groupe`}</button>` : ''}${maitre() ? `<button class="b" data-u="ajouter" data-role-de="${esc(r)}">${T`Ajouter un utilisateur`}</button>` : ''}</span></div>${us.length ? `<ul class="branches">${us.map(ligne).join('')}</ul>` : `<p class="aide">${T`Personne n’a ce profil.`}</p>`}</section>`; };
  const dessiner = () => {
    if (!z.isConnected) return; compter(e.utilisateurs.length);
    const perdus = e.utilisateurs.filter((u) => !u.roles.some((r) => e.roles.includes(r)));
    z.innerHTML = `${e.groupe ? `<p class="du-groupe">${T`Ces comptes sont communs aux applications du groupe « ${esc(e.groupe.nom)} ». Les profils, eux, ne valent que dans cette application.`} <a href="#/groupes/${esc(e.groupe.id)}">${T`Ouvrir le groupe`}</a></p>` : ''}${demandes(e.utilisateurs, maitre())}${perdus.length ? `<section class="perdus"><h3>${T`Sans profil dans cette version`}</h3><p>${T`Leur profil a été renommé ou supprimé. Donnez-leur un autre profil pour qu’ils puissent entrer.`}</p><ul class="branches">${perdus.map(ligne).join('')}</ul></section>` : ''}${e.roles.map(bloc).join('')}${reglageCourrier(e)}`;
  };
  const relire = async () => { e = await api(`apps/${id}/utilisateurs`); dessiner(); };
  const essayer = async (d, b, fn) => { const faute = $('.faute', d); b.disabled = true; faute.textContent = ''; try { await fn(); } catch (x) { faute.textContent = x.message; } finally { b.disabled = false; } };
  const cases = (coches) => `<fieldset><legend>${T`Profils`}</legend>${e.roles.map((r) => `<label class="coche"><input type="checkbox" name="roles" value="${esc(r)}"${coches.includes(r) ? ' checked' : ''}><span>${esc(r)}</span></label>`).join('')}</fieldset>`;
  const profils = (u, roles) => api(`apps/${id}/utilisateurs/${u}/profils`, { roles });
  function fiche(u, role) {
    const d = dialogue(`<h2>${u ? T`Modifier ${esc(u.nom)}` : T`Ajouter un utilisateur`}</h2><form class="fiche" novalidate>${maitre() ? `<label>${T`Nom`}<input name="nom" autocomplete="off" maxlength="80" value="${esc(u?.nom)}"></label>
      <label>${T`Identifiant`}<input name="identifiant" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" value="${esc(u?.identifiant)}"${u ? ' readonly' : ''}><small>${u ? T`Il ne change pas : il signe les dossiers déjà envoyés.` : T`Une adresse e-mail, ou un nom court comme marie.durand.`}</small></label>` : ''}
      ${cases(u ? u.roles : [role])}
      ${u && maitre() ? `<label class="coche"><input type="checkbox" name="actif"${u.actif ? ' checked' : ''}><span>${e.groupe ? T`Peut se connecter aux applications du groupe` : T`Peut se connecter`}</span></label><button type="button" class="b" data-neuf>${T`Donner un nouveau mot de passe`}</button>` : ''}<p class="faute" role="alert"></p>
      <div class="fin"><button type="button" class="b" data-fin>${T`Annuler`}</button><button class="b fort">${u ? T`Enregistrer` : T`Ajouter`}</button></div></form>`);
    const q = $('form', d);
    q.onsubmit = (ev) => {
      ev.preventDefault(); const v = new FormData(q), c = { nom: v.get('nom'), identifiant: v.get('identifiant'), roles: v.getAll('roles'), actif: v.has('actif') };
      essayer(d, $('.fin .fort', d), async () => { const r = maitre() ? await api(`apps/${id}/utilisateurs${u ? `/${u.id}` : ''}`, c, u ? 'PUT' : 'POST') : await profils(u.id, c.roles); d.close(); await relire(); if (r.motDePasse) remettre(r.utilisateur, r.motDePasse); else dire(T`Utilisateur enregistré.`); });
    };
    const n = $('[data-neuf]', d); if (n) n.onclick = () => essayer(d, n, async () => { d.close(); await neuf(u); });
  }
  const neuf = async (u) => { const r = await api(`apps/${id}/utilisateurs/${u.id}/motdepasse`, {}); await relire(); remettre(r.utilisateur, r.motDePasse); };
  // Someone who already has an account in the group: a profile here is enough.
  function choisir(role) {
    const d = dialogue(`<h2>${T`Choisir dans le groupe`}</h2><form class="fiche" novalidate><label>${T`Personne`}<select name="qui">${e.groupe.autres.map((u) => `<option value="${esc(u.id)}">${esc(u.nom)} (${esc(u.identifiant)})</option>`).join('')}</select><small>${T`Son mot de passe ne change pas.`}</small></label>${cases([role])}<p class="faute" role="alert"></p><div class="fin"><button type="button" class="b" data-fin>${T`Annuler`}</button><button class="b fort">${T`Ajouter`}</button></div></form>`), q = $('form', d);
    q.onsubmit = (ev) => { ev.preventDefault(); const v = new FormData(q), roles = v.getAll('roles'); if (!roles.length) { $('.faute', d).textContent = T`Choisissez au moins un profil.`; return; } essayer(d, $('.fin .fort', d), async () => { await profils(v.get('qui'), roles); d.close(); await relire(); dire(T`Utilisateur enregistré.`); }); };
  }
  dessiner(); brancherCourrier(z, relire);
  z.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-u]'); if (!b) return; const u = e.utilisateurs.find((x) => x.id === b.dataset.id), a = b.dataset.u;
    if (a === 'ajouter') fiche(null, b.dataset.roleDe); else if (a === 'choisir') choisir(b.dataset.roleDe); else if (a === 'modifier') fiche(u);
    else if (a === 'neuf') occuper(b, T`En cours…`, () => neuf(u));
    else if (a === 'ecarter') occuper(b, T`En cours…`, async () => { await api(`apps/${id}/utilisateurs/${u.id}/ecarter`, {}); await relire(); });
    else {
      const d = dialogue(`<h2>${e.groupe ? T`Retirer ${esc(u.nom)} de cette application ?` : T`Supprimer ${esc(u.nom)} ?`}</h2><p>${e.groupe ? T`Cette personne garde son compte dans le groupe et ses autres applications. Ses dossiers restent.` : T`Cette personne ne pourra plus ouvrir l’application, sur aucune branche. Ses dossiers restent.`}</p><div class="fin"><button class="b" data-fin>${e.groupe ? T`Annuler` : T`Garder ce compte`}</button><button class="b fort" data-ok>${e.groupe ? T`Retirer de l’application` : T`Supprimer ce compte`}</button></div>`);
      $('[data-ok]', d).onclick = (x) => occuper(x.target, e.groupe ? T`En cours…` : T`Suppression…`, async () => { await api(`apps/${id}/utilisateurs/${u.id}/supprimer`, {}); d.close(); await relire(); dire(e.groupe ? T`Profils retirés.` : T`Compte supprimé.`); });
    }
  });
}
