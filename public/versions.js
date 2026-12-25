// "Versions" page of an application, in its settings: saved versions, branches, merges, remote repository.
import { esc } from './rendu.js';
import { T, LANGUE, $, api, dire, dialogue, MODES } from './commun.js';
import { occuper } from './pages.js';
import { depublier } from './depublier.js';

const quand = (d) => new Date(d).toLocaleString(LANGUE === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const pluriel = (n, un, des) => (n === 1 ? un : des);

// "relire": the draft or the branches have changed, the editor refreshes. "page": open another setting of the application.
export async function panneauVersions(z, id, { relire: editeur, page }) {
  let e = await api(`apps/${id}/git`);
  const appel = (quoi, corps = {}, ou = id) => api(`apps/${ou}/git/${quoi}`, corps);
  const situation = (b) => [
    b.id === null ? T`Pas encore ouverte ici` : b.publiee ? (b.aJour ? T`Publiée, à jour` : T`Modifiée depuis la publication`) : b.depubliee ? T`Dépubliée` : T`Pas encore publiée`,
    b.changements ? pluriel(b.changements, T`1 changement non enregistré`, T`${b.changements} changements non enregistrés`) : '',
    b.principale ? (b.principale.avance ? pluriel(b.principale.avance, T`1 version à fusionner dans ${e.principale}`, T`${b.principale.avance} versions à fusionner dans ${e.principale}`) : T`Rien à fusionner dans ${e.principale}`) : '',
    b.principale?.retard ? pluriel(b.principale.retard, T`1 version de retard sur ${e.principale}`, T`${b.principale.retard} versions de retard sur ${e.principale}`) : '',
    b.distante ? (b.distante.avance === null ? T`Absente du dépôt distant` : [b.distante.avance && pluriel(b.distante.avance, T`1 version à envoyer`, T`${b.distante.avance} versions à envoyer`), b.distante.retard && pluriel(b.distante.retard, T`1 version à recevoir`, T`${b.distante.retard} versions à recevoir`)].filter(Boolean).join(', ') || T`Synchronisée`) : '',
  ].filter(Boolean).join('. ');
  const ligne = (b) => `<li${b.nom === e.branche ? ' aria-current="true"' : ''}><div><strong>${esc(b.nom)}</strong><p>${esc(situation(b))}.</p></div>
    <div class="gestes">${b.id ? `<label class="mode"><span>${T`Mode`}</span><select data-mode="${esc(b.id)}">${Object.entries(MODES).map(([k, n]) => `<option value="${k}"${k === b.mode ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}${b.publiee ? `<a class="b" href="/app/${esc(b.id)}" target="_blank" rel="noopener">${b.mode === 'test' ? T`Tester` : T`Ouvrir`}</a>${e.droit === 'gerer' || (b.mode === 'test' && e.droit === 'modifier') ? `<button class="b" data-v="depublier" data-nom="${esc(b.nom)}">${T`Dépublier`}</button>` : ''}` : ''}${b.nom !== e.branche ? `<button class="b" data-v="aller" data-nom="${esc(b.nom)}">${T`Passer sur cette branche`}</button>${b.locale ? `<button class="b" data-v="fusionner" data-nom="${esc(b.nom)}">${T`Fusionner dans ${esc(e.branche)}`}</button>` : ''}` : ''}${b.nom !== e.principale && b.locale ? `<button class="b danger" data-v="supprimer" data-nom="${esc(b.nom)}">${T`Supprimer`}</button>` : ''}</div></li>`;
  const dessiner = () => {
    if (!z.isConnected) return;
    z.innerHTML = `<p class="ici">${T`Vous êtes sur la branche ${esc(e.branche)}.`}</p>
      <section><h3>${T`Changements en cours`}</h3>${e.enAttente.length ? `<ul class="ecarts">${e.enAttente.slice(0, 12).map((x) => `<li>${esc(x)}</li>`).join('')}${e.enAttente.length > 12 ? `<li>${T`Et ${e.enAttente.length - 12} autres.`}</li>` : ''}</ul><form id="version"><label>${T`Décrivez cette version (facultatif)`}<input maxlength="200"></label><button class="b fort">${T`Enregistrer une version`}</button></form>` : `<p>${T`Tout est enregistré.`}</p>`}</section>
      <section><h3>${T`Branches et environnements`}</h3><p class="aide">${T`En test, on change de profil librement. En intégration et en production, il faut un compte de l’application.`}</p>${e.droit === 'gerer' ? `<p><button type="button" class="b" data-choix-app="utilisateurs">${T`Gérer les utilisateurs`}</button></p>` : ''}<ul class="branches">${e.branches.map(ligne).join('')}</ul>
        <form id="branche"><label>${T`Nouvelle branche à partir de ${esc(e.branche)}`}<input required maxlength="50" placeholder="test" autocapitalize="off" spellcheck="false"></label><button class="b">${T`Créer la branche`}</button></form>
        ${e.reel === null || e.mode === 'production' ? '' : `<label class="coche"><input type="checkbox" id="reel"${e.reel ? ' checked' : ''}><span>${T`Envoyer vraiment les e-mails et les appels web depuis cette branche`}</span></label><p class="aide">${T`Sinon, ils sont seulement notés dans le suivi. Publiez de nouveau après un changement.`}</p>`}</section>
      <section><h3>${T`Dépôt de cette application`}</h3><div class="choix-depot" role="radiogroup" aria-label="${T`Dépôt de cette application`}"><label><input type="radio" name="ou" value="local"${e.url ? '' : ' checked'}><span><strong>${T`Git local`}</strong><br>${T`Tout reste sur cet ordinateur.`}</span></label><label><input type="radio" name="ou" value="distant"${e.url ? ' checked' : ''}><span><strong>${T`Dépôt distant`}</strong><br>${T`GitHub, GitLab ou votre serveur git.`}</span></label></div>
        <form id="depot"${e.url ? '' : ' hidden'}><label>${T`Adresse du dépôt`}<input id="url" value="${esc(e.url)}" placeholder="https://github.com/organisation/depot.git" autocapitalize="off" spellcheck="false"></label><button class="b">${T`Relier`}</button>${e.url ? `<button type="button" class="b fort" data-v="synchroniser">${T`Synchroniser ${esc(e.branche)}`}</button>` : ''}</form>
        <p class="aide" id="aide-depot"${e.url ? '' : ' hidden'}>${T`Créez d’abord un dépôt vide, par exemple sur GitHub. L’accès est celui de git sur cet ordinateur : n’écrivez ni mot de passe ni jeton ici.`}</p><p class="aide">${T`Emplacement sur cet ordinateur :`} <code>${esc(e.dossier)}</code></p></section>
      <section><h3>${T`Historique de ${esc(e.branche)}`}</h3><ol class="historique">${e.historique.map((h, i) => `<li><div><strong>${esc(h.sujet)}</strong>${h.detail ? `<details><summary>${T`Détail`}</summary><p>${esc(h.detail)}</p></details>` : ''}<p>${esc(h.qui)}, ${quand(h.date)}, <code>${h.commit.slice(0, 7)}</code></p></div>${i ? `<button class="b" data-v="revenir" data-commit="${h.commit}">${T`Reprendre cette version`}</button>` : ''}</li>`).join('')}</ol></section>`; brider();
  };
  // What the person's permission does not allow stays readable, but disabled.
  const brider = () => { const l = e.droit === 'gerer' ? [] : z.querySelectorAll(e.droit === 'consulter' ? 'section :is(button, input, select)' : '[data-mode], #reel, [name=ou], #url, #depot button:not([data-v])'); for (const x of l) x.disabled = true; if (l.length) $('.ici', z).insertAdjacentHTML('afterend', `<p class="aide">${e.droit === 'consulter' ? T`Vous pouvez consulter cette application, pas la modifier.` : T`Le mode des branches et le dépôt sont réglés par les personnes qui gèrent cette application.`}</p>`); };
  const relire = async () => { e = await api(`apps/${id}/git`); dessiner(); await editeur(); };

  // A conflict: two people changed the same thing. Both values are shown and the person chooses which to keep.
  function trancher(conflits, ici, labas) {
    return new Promise((ok) => {
      const d = dialogue(`<h2>${pluriel(conflits.length, T`Un point à trancher`, T`${conflits.length} points à trancher`)}</h2><p>${T`Les deux côtés ont changé la même chose. Choisissez ce qui est gardé.`}</p><p><button type="button" class="b" data-tout="nous">${T`Tout garder de ${esc(ici)}`}</button> <button type="button" class="b" data-tout="eux">${T`Tout prendre de ${esc(labas)}`}</button></p>
        <form>${conflits.map((c, i) => `<fieldset class="conflit"><legend>${esc(c.ou)}</legend>${[['nous', ici, c.nous], ['eux', labas, c.eux]].map(([k, n, v]) => `<label><input type="radio" name="c${i}" value="${k}" required><span><strong>${esc(n)}</strong><br>${esc(v)}</span></label>`).join('')}</fieldset>`).join('')}<div class="fin"><button type="button" class="b" data-fin>${T`Annuler la fusion`}</button><button class="b fort">${T`Fusionner`}</button></div></form>`);
      let r = null; d.addEventListener('close', () => ok(r));
      d.addEventListener('click', (ev) => { const k = ev.target.closest('[data-tout]')?.dataset.tout; if (k) d.querySelectorAll(`input[value=${k}]`).forEach((x) => { x.checked = true; }); });
      $('form', d).onsubmit = (ev) => { ev.preventDefault(); r = Object.fromEntries(conflits.map((c, i) => [c.id, $(`[name=c${i}]:checked`, d).value])); d.close(); };
    });
  }
  async function fusionner(quoi, corps, labas) {
    let r = await appel(quoi, corps); if (!r.conflits) return r;
    const choix = await trancher(r.conflits, e.branche, labas); if (!choix) return null;
    r = await appel(quoi, { ...corps, choix }); if (r.conflits) throw new Error(T`La branche a changé entre-temps. Recommencez.`); return r;
  }
  const G = {
    depublier: async (d) => { const b = e.branches.find((x) => x.nom === d.nom); depublier({ id: b.id, nom: e.nom, branche: b.nom, mode: b.mode }, relire); },
    aller: async (d) => { const r = await appel('ouvrir', { nom: d.nom }); location.hash = `#/versions/${r.id}`; },
    fusionner: async (d) => { const r = await fusionner('fusionner', { de: d.nom }, d.nom); if (!r) return; await relire(); dire(r.rien ? T`Rien à fusionner : ${e.branche} contient déjà tout.` : T`Fusion faite dans ${e.branche}. Publiez cette branche pour l’appliquer dans n8n.`); },
    synchroniser: async () => {
      const r = await fusionner('synchroniser', {}, T`Dépôt distant`); if (!r) return; await relire();
      dire(`${r.recus.length ? T`Changements reçus : ${r.recus.length}.` : T`Rien de nouveau à recevoir.`} ${r.envoyees === -1 ? T`La branche a été créée sur le dépôt distant.` : r.envoyees ? T`Versions envoyées : ${r.envoyees}.` : T`Rien à envoyer.`}`);
    },
    revenir: async (d) => { e = await appel('revenir', { commit: d.commit }); dessiner(); await editeur(); dire(T`Version reprise dans le brouillon. Enregistrez une version pour la garder.`); },
    supprimer: async (d) => {
      const r = await appel('supprimer', { nom: d.nom }); if (!r.confirmer) return fini(r);
      const q = dialogue(`<h2>${T`Supprimer la branche « ${esc(d.nom)} » ?`}</h2><p>${T`Versions jamais fusionnées : ${r.versions}. Changements non enregistrés : ${r.changements}.`}</p><p>${T`Ses workflows seront archivés dans n8n. Ses tables y restent.`}</p><div class="fin"><button class="b" data-fin>${T`Garder la branche`}</button><button class="b fort" data-ok>${T`Supprimer la branche`}</button></div>`);
      $('[data-ok]', q).onclick = (ev) => occuper(ev.target, T`Suppression…`, async () => { const x = await appel('supprimer', { nom: d.nom, sur: true }); q.close(); await fini(x); });
      async function fini(x) { if (d.nom === e.branche) location.hash = `#/versions/${x.id}`; else await relire(); dire(T`Branche supprimée.`); }
    },
  };
  dessiner();
  z.addEventListener('click', (ev) => { const b = ev.target.closest('[data-v]'); if (b) occuper(b, T`En cours…`, () => G[b.dataset.v](b.dataset)); });
  z.addEventListener('change', async (ev) => {
      const m = ev.target.dataset.mode;
      if (m) {
        const v = ev.target.value;
        try { const r = await api(`apps/${m}/mode`, { mode: v }); await relire(); dire(`${v === 'test' ? T`Mode test : on change de profil librement.` : T`Il faut maintenant un compte pour ouvrir cette branche.`}${r.decalee ? ` ${T`Publiez-la pour utiliser les données partagées de cet environnement.`}` : r.aJour ? '' : ` ${T`Publiez-la pour appliquer le réglage des e-mails.`}`}`); }
        catch (x) { dessiner(); if (!x.utilisateurs) dire(x.message, true); else dialogue(`<h2>${T`Aucun utilisateur`}</h2><p>${esc(x.message)}</p><div class="fin"><button class="b" data-fin>${T`Fermer`}</button><button class="b fort" data-fin data-gens>${T`Ajouter un utilisateur`}</button></div>`).addEventListener('click', (k) => { if (k.target.closest('[data-gens]')) page('utilisateurs'); }); }
        return;
      }
      if (ev.target.id === 'reel') { try { await appel('reel', { reel: ev.target.checked }); dire(T`Réglage enregistré. Publiez la branche pour l’appliquer.`); } catch (x) { dire(x.message, true); } }
      if (ev.target.name === 'ou') { const loin = ev.target.value === 'distant'; $('#depot').hidden = $('#aide-depot').hidden = !loin; if (loin) $('#url').focus(); else if (e.url) { try { e = await appel('depot', { url: '' }); dessiner(); dire(T`L’application n’est plus reliée au dépôt distant. Rien n’y a été effacé.`); } catch (x) { dire(x.message, true); } } }
  });
  z.addEventListener('submit', (ev) => {
      ev.preventDefault(); const q = ev.target, b = $('button', q), v = $('input', q).value.trim();
      if (q.id === 'version') occuper(b, T`En cours…`, async () => { e = await appel('version', { message: v }); dessiner(); dire(T`Version enregistrée.`); });
      if (q.id === 'branche') occuper(b, T`En cours…`, async () => { const r = await appel('branche', { nom: v }); location.hash = `#/versions/${r.id}`; dire(T`Branche créée. Publiez-la pour la tester dans n8n.`); });
      if (q.id === 'depot') occuper(b, T`Connexion…`, async () => { e = await appel('depot', { url: v }); dessiner(); dire(e.url ? T`Dépôt relié. Synchronisez pour envoyer cette branche.` : T`Dépôt local.`); });
  });
}
