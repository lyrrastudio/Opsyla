// Page « Suivi » : où en est chaque dossier, ce qu'il attend, et les étapes qui ont échoué. Elle se relit seule.
import { esc } from './rendu.js';
import { aplatir } from './riche.js';
import { T, LANGUE, $, api, racine, MODES } from './commun.js';
import { entete, ecouter } from './pages.js';
import { ic } from './icones.js';

const pays = LANGUE === 'en' ? 'en-GB' : 'fr-FR', quand = (d) => new Date(d).toLocaleString(pays, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const ecart = (d) => { const s = (new Date(d) - Date.now()) / 1000, a = Math.abs(s), f = new Intl.RelativeTimeFormat(pays, { numeric: 'auto' }); return a < 60 ? '' : a < 3600 ? f.format(Math.round(s / 60), 'minute') : a < 86400 ? f.format(Math.round(s / 3600), 'hour') : f.format(Math.round(s / 86400), 'day'); };
const ETATS = { tous: T`Tous`, echec: T`En échec`, retard: T`En retard`, attente: T`En attente d’une décision`, calme: T`Rien à faire` }, ICONES = { echec: 'attention', retard: 'attente', attente: 'tache', calme: 'valide' };

export async function pageSuivi(id) {
  const ouverts = new Set(); let d = await api(`apps/${id}/suivi`), filtre = 'tous', cherche = '', vu = JSON.stringify(d);
  const attente = (x) => { const k = ecart(x.depuis).replace(/^(il y a|dans) /, '').replace(/ ago$/, ''); return k ? T`${esc(x.role)}, depuis ${k}` : esc(x.role); };
  const phrase = (x) => (x.etat === 'echec' ? T`Arrêté à l’étape « ${esc(x.rate.etape)} »` : x.attend.length ? T`Attend : ${x.attend.map(attente).join(' ; ')}` : T`Aucune décision en attente`);
  const ligne = (x) => `<li class="e-${x.etat}"><details data-cle="${esc(`${x.table}/${x.id}`)}"><summary><i class="pastille-etat" title="${ETATS[x.etat]}">${ic(ICONES[x.etat])}</i><span class="quoi"><b>${esc(x.titre) || T`Sans titre`}</b><small>${esc(x.table)}, ${esc(x.auteur)}, ${quand(x.cree)}</small></span><span class="ou">${phrase(x)}</span><span class="statut-d">${esc(x.statut)}</span></summary>
    <div class="fond-d">${x.rate ? `<div class="echec-d"><p><b>${T`Ce que n8n a répondu`}</b><br>${esc(x.rate.message) || T`Aucun message.`}</p><p>${T`Arrêté le ${quand(x.rate.quand)}. Le dossier est conservé tel qu’il était à cet instant.`}</p>${x.rate.lien ? `<a class="b" href="${esc(x.rate.lien)}" target="_blank" rel="noopener">${T`Voir cette exécution dans n8n`}</a>` : ''}</div>` : ''}
      ${x.attend.map((k) => `<p class="tache-d">${ic('tache')}<span><b>${esc(k.titre)}</b><br>${attente(k)}${k.echeance ? `. ${Date.parse(k.echeance) < Date.now() ? T`Échéance dépassée le ${quand(k.echeance)}` : T`Échéance le ${quand(k.echeance)}`}` : ''}${k.relances ? `. ${T`Relances : ${k.relances}`}` : ''}.</span></p>`).join('')}
      <ol>${[{ action: T`Envoyé`, acteur: x.auteur, quand: x.cree }, ...x.journal].map((j) => `<li><b>${esc(j.action)}</b> <span>${esc(j.acteur)}, ${quand(j.quand)}</span>${j.detail ? `<q>${esc(j.detail)}</q>` : ''}</li>`).join('')}</ol></div></details></li>`;
  const corps = () => {
    const n = (k) => (k === 'tous' ? d.dossiers.length : d.dossiers.filter((x) => x.etat === k).length), q = aplatir(cherche), l = d.dossiers.filter((x) => (filtre === 'tous' || x.etat === filtre) && (!q || aplatir(`${x.titre} ${x.statut} ${x.auteur} ${x.table}`).includes(q)));
    return `<div class="tri-d"><div class="puces-d" role="group" aria-label="${T`Filtrer les dossiers`}">${Object.entries(ETATS).map(([k, t]) => `<button type="button" class="p-${k}" data-etat="${k}" aria-pressed="${k === filtre}">${t} <b>${n(k)}</b></button>`).join('')}</div></div>
      ${l.length ? `<ul class="suivi-l">${l.slice(0, 200).map(ligne).join('')}</ul>${l.length > 200 ? `<p class="aide">${T`Les 200 premiers sont montrés. Affinez la recherche pour voir les autres.`}</p>` : ''}` : `<p class="rien-d">${d.dossiers.length ? T`Aucun dossier ne correspond.` : T`Aucun dossier pour le moment. Ils apparaîtront ici dès le premier envoi.`}</p>`}`;
  };
  const poser = () => { const z = $('.corps-d'); if (!z) return; for (const x of z.querySelectorAll('details')) ouverts[x.open ? 'add' : 'delete'](x.dataset.cle); const la = document.activeElement?.closest?.('details')?.dataset.cle, bouton = document.activeElement?.dataset?.etat; z.innerHTML = corps(); for (const x of z.querySelectorAll('details')) { if (ouverts.has(x.dataset.cle)) x.open = true; if (la === x.dataset.cle) $('summary', x).focus({ preventScroll: true }); } if (bouton) $(`[data-etat=${bouton}]`, z)?.focus({ preventScroll: true }); };
  document.title = T`Suivi de ${d.nom}`;
  racine.innerHTML = `<main class="accueil suivi">${entete('')}<p class="retour"><a href="#${esc(id)}">${T`Revenir à l’application`}</a></p><h1>${T`Suivi de « ${esc(d.nom)} »`}</h1>
    <p class="chapo">${d.publiee ? T`Où en est chaque dossier, dans la branche en mode ${MODES[d.mode].toLowerCase()}. La page se met à jour toute seule.` : T`Cette application n’est pas encore publiée : aucun dossier à suivre.`}</p>
    ${d.publiee && d.ancienne ? `<p class="souci">${T`Publiez de nouveau l’application pour que ses étapes en échec apparaissent ici.`}</p>` : ''}
    ${d.publiee ? `<label class="cherche-d">${ic('loupe')}<input type="search" placeholder="${T`Rechercher un dossier`}" aria-label="${T`Rechercher un dossier`}"></label><div class="corps-d"></div>` : ''}</main>`;
  poser();
  ecouter({ click: (ev) => { const b = ev.target.closest('[data-etat]'); if (b) { filtre = b.dataset.etat; poser(); } }, input: (ev) => { if (ev.target.closest('.cherche-d')) { cherche = ev.target.value; poser(); } } });
  if (!d.publiee) return;
  const page = $('.suivi'), relire = setInterval(async () => { if (!page.isConnected) { clearInterval(relire); return; } if (document.hidden) return; try { const x = await api(`apps/${id}/suivi`), s = JSON.stringify(x); if (s !== vu && page.isConnected) { vu = s; d = x; poser(); } } catch { /* au prochain tour */ } }, 8000);
}
