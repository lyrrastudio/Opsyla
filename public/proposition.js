// Ce que l'IA propose de changer, à lire avant de l'accepter : la liste des changements, et chaque écran avant et après.
import { dessiner, esc } from './rendu.js';
import { donneesExemple } from './exemple.js';
import { T, $, api, dialogue } from './commun.js';

const pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const tablesDe = (app, e) => app.tables.filter((t) => e.blocs.some((b) => b.table === t.id));

// Rend « appliquer », « refuser » ou null si la fenêtre est simplement fermée.
export async function montrerProposition(t) {
  const { avant, apres, ecarts, garde } = await api(`ia/travaux/${t.id}/proposition`), general = ['modele', 'couleur', 'format', 'nom', 'langue', 'theme'].some((k) => !pareil(avant[k], apres[k]));
  const ecrans = [...apres.ecrans.filter((e) => { const v = avant.ecrans.find((x) => x.id === e.id); return !v || general || !pareil(v, e) || !pareil(tablesDe(avant, v), tablesDe(apres, e)); }), ...avant.ecrans.filter((e) => !apres.ecrans.some((x) => x.id === e.id))];
  let choisi = ecrans[0]?.id;
  const vue = (app, id, autre) => {
    const e = app.ecrans.find((x) => x.id === id); if (!e) return `<p class="absent-p">${app === avant ? T`Cet écran n’existait pas.` : T`Cet écran est supprimé.`}</p>`;
    const role = e.roles[0] || app.roles[0], v = autre.ecrans.find((x) => x.id === id), z = document.createElement('div'); z.innerHTML = dessiner(app, { role, ecran: id, donnees: donneesExemple(app) }, { bloc: null });
    if (v) for (const b of e.blocs) { const w = v.blocs.find((x) => x.id === b.id); if (!w || !pareil(w, b)) z.querySelector(`[data-bloc="${CSS.escape(b.id)}"]`)?.classList.add(app === avant ? 'touche-avant' : 'touche-apres'); }
    return `<div class="mini"><div>${z.innerHTML}</div></div>`;
  };
  const scenes = () => (choisi ? `${ecrans.length > 1 ? `<div class="puces-d">${ecrans.map((e) => `<button type="button" data-voir="${esc(e.id)}" aria-pressed="${e.id === choisi}">${esc(e.nom)}</button>`).join('')}</div>` : ''}<div class="face ${apres.format}"><figure inert><figcaption>${T`Avant`}</figcaption>${vue(avant, choisi, apres)}</figure><figure inert><figcaption>${T`Après`}</figcaption>${vue(apres, choisi, avant)}</figure></div>` : `<p class="aide">${T`Aucun écran ne change d’aspect.`}</p>`);
  const d = dialogue(`<h2>${T`Ce que l’IA propose pour « ${esc(t.nom)} »`}</h2><p>${esc(t.resume)}</p><div class="proposition"><section><h3>${ecarts.length === 1 ? T`Un changement` : T`${ecarts.length} changements`}</h3><ul>${ecarts.map((x) => `<li>${esc(x)}</li>`).join('') || `<li>${T`Rien ne change.`}</li>`}</ul>${garde ? `<p class="aide">${T`Là où vous avez modifié la même chose entre-temps, votre version est gardée.`}</p>` : ''}</section><section class="scenes-p">${scenes()}</section></div>
    <div class="fin"><button type="button" class="b" data-fin>${T`Décider plus tard`}</button><button type="button" class="b" data-p="refuser">${T`Refuser`}</button><button type="button" class="b fort" data-p="appliquer">${T`Accepter les changements`}</button></div>`);
  d.className = 'fenetre-p';
  return new Promise((ok) => {
    let r = null; d.addEventListener('close', () => ok(r));
    d.addEventListener('click', (ev) => { const v = ev.target.closest('[data-voir]'), p = ev.target.closest('[data-p]'); if (v) { choisi = v.dataset.voir; $('.scenes-p', d).innerHTML = scenes(); $(`[data-voir="${CSS.escape(choisi)}"]`, d)?.focus(); } if (p) { r = p.dataset.p; d.close(); } });
  });
}
