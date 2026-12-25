// Data shared inside a group, seen from the editor and from the group's settings: which rows each environment uses, and by whom.
import { esc } from './rendu.js';
import { T, MODES, $, api, dialogue, dire } from './commun.js';
import { ic } from './icones.js';

export const pastille = (mode) => `<span class="env ${mode}">${MODES[mode]}</span>`;
const lister = (l) => l.map((x) => `<span class="usage${x.publiee ? '' : ' attente'}"${x.publiee ? '' : ` title="${T`Après sa prochaine publication`}"`}>${esc(x.app)} <small>${esc(x.branche)}</small></span>`).join('');
export const environnements = (s) => `<dl class="envs">${Object.keys(MODES).map((m) => `<div><dt>${pastille(m)}</dt><dd>${lister(s.environnements[m]) || `<i>${T`Aucune branche dans cet environnement`}</i>`}</dd></div>`).join('')}</dl>`;
const departs = (p) => `<dl class="envs">${Object.keys(MODES).map((m) => `<div><dt>${pastille(m)}</dt><dd>${p[m].branche ? T`Les lignes de la branche « ${esc(p[m].branche)} »` : T`Une table vide, créée à la première publication`}${p[m].autres.length ? `<small>${T`Aussi utilisées par ${esc(p[m].autres.join(', '))} après publication. Les lignes actuelles de ces branches restent dans n8n, sans être affichées.`}</small>` : ''}</dd></div>`).join('')}</dl>`;
const separes = () => T`Chaque branche utilise uniquement les données de son environnement.`;

// "etat" is what the server says about the sources of the application; "suite" receives it again after a change.
export function ouvrirPartage({ id, table, etat, gere, suite }) {
  if (!etat) { dire(T`Un instant, les sources arrivent.`); return; }
  const recue = table.partage && etat.offertes.find((s) => s.id === table.partage), mienne = !table.partage && etat.siennes.find((s) => s.table === table.id), nom = esc(table.nom), fermer = `<button class="b" data-fin>${T`Fermer`}</button>`;
  if (table.partage) {
    dialogue(recue ? `<h2>${T`« ${nom} » est une source partagée`}</h2><p>${T`Elle vient de l’application « ${esc(recue.de)} », où se règlent ses champs. Vous lisez et modifiez les mêmes lignes.`} ${separes()}</p>${environnements(recue)}<div class="fin"><a class="b" href="#${esc(recue.app)}" data-fin>${T`Ouvrir l’application`}</a>${fermer}</div>` : `<h2>${T`Cette source n’est plus partagée`}</h2><p>${T`Retirez-la de l’application, ou partagez-la de nouveau depuis son application.`}</p><div class="fin">${fermer}</div>`).classList.add('partage-d'); return;
  }
  if (!etat.groupe) { dialogue(`<h2>${T`Partager « ${nom} »`}</h2><p>${T`Une table se partage entre les applications d’un même groupe. Cette application n’est dans aucun groupe.`}</p><div class="fin">${fermer}<a class="b fort" href="#/groupes" data-fin>${T`Ouvrir les groupes`}</a></div>`); return; }
  const active = !!mienne?.ouverte, droit = gere ? '' : `<p class="aide">${T`Le partage se règle avec le droit « Gérer » sur cette application.`}</p>`;
  const d = dialogue(`<h2>${active ? T`« ${nom} » est partagée` : T`Partager « ${nom} »`}</h2><p>${active ? T`Les applications du groupe « ${esc(etat.groupe.nom)} » peuvent utiliser cette table : elles lisent et modifient les mêmes lignes.` : T`Les applications du groupe « ${esc(etat.groupe.nom)} » pourront utiliser cette table : elles liront et modifieront les mêmes lignes. Rien n’est copié.`} ${separes()}</p>
    ${mienne ? environnements(mienne) : `<h3>${T`Lignes de départ`}</h3>${etat.plans[table.id] ? departs(etat.plans[table.id]) : ''}`}${active && mienne.utilisee.length ? `<p class="aide">${T`Pour arrêter le partage, retirez-la d’abord de : ${esc(mienne.utilisee.join(', '))}.`}</p>` : ''}${droit}<p class="faute" role="alert"></p>
    <div class="fin">${fermer}<button class="b${active ? '' : ' fort'}" data-ok${gere && !(active && mienne.utilisee.length) ? '' : ' disabled'}>${active ? T`Arrêter le partage` : T`Partager avec le groupe`}</button></div>`);
  d.classList.add('partage-d');
  $('[data-ok]', d).onclick = async (ev) => { ev.target.disabled = true; try { suite(await api(`apps/${id}/sources/${table.id}`, { partager: !active })); d.close(); dire(active ? T`« ${table.nom} » n’est plus partagée. Vos lignes restent.` : T`« ${table.nom} » est partagée avec le groupe.`); } catch (e) { $('.faute', d).textContent = e.message; ev.target.disabled = false; } };
}

// Group settings: every shared source, with its three environments.
export const blocSources = (g) => `<section class="bloc-g sources"><div class="titre"><h2>${T`Sources de données partagées`}</h2></div>${g.sources.length ? `<ul>${g.sources.map((s) => `<li><div><strong>${ic('table')}${esc(s.nom)}</strong><p>${T`Partagée par ${esc(s.de)}.`} ${s.utilisee.length ? T`Utilisée par ${esc(s.utilisee.join(', '))}.` : T`Aucune autre application ne l’utilise.`}</p>${environnements(s)}</div><div class="gestes"><a class="b" href="#${esc(s.app)}">${ic('ecran')}${T`Ouvrir l’application`}</a>${g.gere ? `<button type="button" class="b danger" data-g="arreter" data-id="${esc(s.id)}">${T`Arrêter le partage`}</button>` : ''}</div></li>`).join('')}</ul>` : `<p>${T`Aucune pour le moment. Dans une application du groupe, ouvrez une table de données, puis cliquez sur l’icône de partage.`}</p>`}</section>`;
