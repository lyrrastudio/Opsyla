// Backups of the studio: the list, a backup on demand, and going back to one of them.
import { esc } from './rendu.js';
import { T, LANGUE, $, api, dire, dialogue, racine } from './commun.js';
import { entete, ecouter, occuper } from './pages.js';
import { ic } from './icones.js';

const quand = (d) => new Date(d).toLocaleString(LANGUE === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const MOTIFS = { nuit: T`Automatique`, main: T`À la demande`, avant: T`Avant une restauration` };
const combien = (n) => (n === 1 ? T`1 application` : T`${n} applications`);

export async function pageSauvegardes() {
  document.title = T`Sauvegardes`;
  let r = await api('sauvegardes');
  const dessiner = () => {
    racine.innerHTML = `<main class="accueil sauvegardes">${entete('/sauvegardes')}<h1>${T`Sauvegardes`}</h1><p class="chapo">${T`Le studio copie chaque nuit vos applications, leurs versions, les comptes et les documents. Il garde ces copies 30 jours.`}</p>
      ${r.souci ? `<p class="souci" role="alert">${T`La dernière sauvegarde automatique a échoué : ${esc(r.souci)}`}</p>` : ''}
      <div class="note-n8n">${ic('attention')}<p>${T`Les dossiers saisis dans vos applications sont enregistrés dans n8n. Sauvegardez aussi n8n.`}</p></div>
      <p><button class="b fort" data-s="creer">${T`Sauvegarder maintenant`}</button></p>
      ${r.liste.length ? `<ul class="copies">${r.liste.map((x) => `<li><div><strong>${esc(quand(x.le))}</strong><p>${combien(x.apps)}</p></div><span class="motif">${MOTIFS[x.motif] || ''}</span><button class="b" data-s="rendre" data-id="${esc(x.id)}">${T`Restaurer`}</button></li>`).join('')}</ul>` : `<p class="rien">${T`Aucune sauvegarde pour le moment. La première se fait dans la minute qui suit le démarrage du studio.`}</p>`}
      <p class="emplacement">${T`Emplacement des copies :`} <code>${esc(r.dossier)}</code></p></main>`;
  };
  dessiner();
  const relire = async () => { r = await api('sauvegardes'); dessiner(); };
  ecouter({ click: (ev) => {
    const b = ev.target.closest('[data-s]'); if (!b) return;
    if (b.dataset.s === 'creer') { occuper(b, T`Sauvegarde…`, async () => { await api('sauvegardes', {}); await relire(); dire(T`Sauvegarde faite.`); }); return; }
    const x = r.liste.find((y) => y.id === b.dataset.id); if (!x) return;
    const d = dialogue(`<h2>${T`Revenir à cette sauvegarde ?`}</h2><p><strong>${esc(quand(x.le))}</strong>, ${combien(x.apps)}</p><p>${T`Les applications, les comptes, leurs mots de passe et les documents reprennent leur état de ce moment. Ce qui a été créé depuis disparaît du studio.`}</p><p>${T`Le studio sauvegarde d’abord l’état actuel : vous pourrez y revenir. Les dossiers saisis, dans n8n, ne changent pas.`}</p><p>${T`Republiez ensuite vos applications pour remettre leurs processus en accord.`}</p><div class="fin"><button class="b" data-fin>${T`Annuler`}</button><button class="b danger" data-oui>${T`Restaurer`}</button></div>`);
    $('[data-oui]', d).onclick = (e2) => occuper(e2.target, T`Restauration…`, async () => { await api(`sauvegardes/${encodeURIComponent(x.id)}/restaurer`, {}); d.close(); await relire(); dire(T`Le studio est revenu à cette sauvegarde. Republiez vos applications.`); });
  } });
}
