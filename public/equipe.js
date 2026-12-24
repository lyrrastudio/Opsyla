// Qui travaille sur cette application dans le studio, et jusqu'où. Les droits valent pour toutes ses branches.
import { esc } from './rendu.js';
import { T, $, api, dire, session } from './commun.js';

export const DROITS = { consulter: [T`Consulter`, T`Voir les écrans, les processus et les versions, essayer l’application en test, la dupliquer.`], modifier: [T`Modifier`, T`Tout changer, voir les données et le suivi, demander à l’IA, publier une branche en test.`], gerer: [T`Gérer`, T`En plus : publier en intégration et en production, utilisateurs, équipe, dépôt, archivage et suppression.`] };

export async function panneauEquipe(z, id) {
  let e = await api(`apps/${id}/droits`); const moi = String(session.compte?.email || '').toLowerCase();
  const choix = (attrs, v, vide) => `<select ${attrs}>${[...(vide ? [['', [vide]]] : []), ...Object.entries(DROITS)].map(([k, [n]]) => `<option value="${k}"${k === v ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
  const nom = (p) => `<div><strong>${esc(p.nom || p.email)}${p.email === moi ? ` ${T`(vous)`}` : ''}</strong><p>${p.nom ? esc(p.email) : T`N’est pas encore venu dans le studio`}</p></div>`;
  const dessiner = () => {
    if (!z.isConnected) return;
    z.innerHTML = `<section><h3>${T`Toute l’équipe`}</h3><ul><li><div><strong>${T`Chaque compte n8n qui entre dans le studio`}</strong><p>${e.tous ? DROITS[e.tous][1] : T`L’application n’apparaît pas dans leur liste.`}</p></div>${choix(`data-tous aria-label="${T`Droit de toute l’équipe`}"`, e.tous, T`Aucun accès`)}</li></ul></section>
      <section><h3>${T`Personnes`}</h3><ul>${e.proprietaire ? `<li>${nom(e.proprietaire)}<p>${T`A créé l’application, la gère`}</p></li>` : ''}${e.membres.map((m) => `<li>${nom(m)}<div class="gestes">${m.administre ? `<p>${T`Administre n8n, gère déjà tout`}</p>` : choix(`data-de="${esc(m.email)}" aria-label="${T`Droit de ${esc(m.nom || m.email)}`}"`, m.droit)}<button class="b danger" data-retirer="${esc(m.email)}">${T`Retirer`}</button></div></li>`).join('')}</ul>
        <form class="inviter" novalidate><label class="r"><span>${T`Adresse e-mail de son compte n8n`}</span><input name="email" type="email" list="connus" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="255"><datalist id="connus">${e.connus.filter((p) => !p.administre).map((p) => `<option value="${esc(p.email)}">${esc(p.nom)}</option>`).join('')}</datalist></label><label class="r"><span>${T`Droit`}</span>${choix('name="droit"', 'modifier')}</label><button class="b fort">${T`Ajouter`}</button><p class="faute" role="alert"></p></form>
        <p class="aide">${T`Aucun message n’est envoyé : prévenez la personne vous-même. Les propriétaires et les administrateurs de n8n gèrent toujours toutes les applications.`}</p></section>
      <section><h3>${T`Ce que permet chaque droit`}</h3><dl>${Object.values(DROITS).map(([n, t]) => `<div><dt>${n}</dt><dd>${t}</dd></div>`).join('')}</dl></section>`;
  };
  const regler = async (corps, la) => { try { e = await api(`apps/${id}/droits`, corps); dessiner(); dire(T`Droits enregistrés.`); } catch (x) { dessiner(); dire(x.message, true); } $(la, z)?.focus(); };
  dessiner();
  z.addEventListener('change', (ev) => { const d = ev.target.dataset; if ('tous' in d) regler({ tous: ev.target.value }, '[data-tous]'); else if (d.de) regler({ email: d.de, droit: ev.target.value }, `[data-de="${CSS.escape(d.de)}"]`); });
  z.addEventListener('click', (ev) => { const k = ev.target.closest('[data-retirer]')?.dataset.retirer; if (k) regler({ email: k, droit: '' }, '.inviter input'); });
  z.addEventListener('submit', async (ev) => {
    ev.preventDefault(); const q = ev.target, b = $('.fort', q); b.disabled = true; $('.faute', q).textContent = '';
    try { e = await api(`apps/${id}/droits`, { email: q.elements.email.value, droit: q.elements.droit.value }); dessiner(); dire(T`Personne ajoutée.`); $('.inviter input', z)?.focus(); } catch (x) { $('.faute', q).textContent = x.message; b.disabled = false; }
  });
}
