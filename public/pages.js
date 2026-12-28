// Studio pages outside the editor: AI settings, an application's savings, tools (shorter texts, audio clips).
import { esc } from './rendu.js';
import { LOGO } from './marque.js';
import { ic } from './icones.js';
import { initiales } from './riche.js';
import { LANGUES } from './langue.js';
import { T, LANGUE, $, api, dire, racine, session, nombre, euros, tokens, prix, NOMS_IA } from './commun.js';

// The account: who is signed in, to which n8n, in which language.
function menuCompte() {
  const c = session.compte || {}, nom = c.prenom || c.email || '', rond = `<span class="pastille" aria-hidden="true">${esc(initiales(nom))}</span>`;
  return `<details class="moi"><summary aria-label="${T`Compte de ${esc(nom)}`}">${rond}<span class="mon-nom">${esc(nom)}</span>${ic('chevron')}</summary><div class="carte-moi">
    <div class="identite">${rond}<div><b>${esc(nom)}</b>${c.email && c.email !== nom ? `<span>${esc(c.email)}</span>` : ''}<span>${c.gestion ? T`Administre le studio` : T`Membre`}</span></div></div>
    <div class="lot"><a class="ligne" href="${esc(session.n8n)}" target="_blank" rel="noopener">${ic('ouvrir')}<span><b>${T`Ouvrir n8n`}</b><small>${esc(String(session.n8n || '').replace(/^https?:\/\//, ''))}</small></span></a>
      ${c.gestion ? `<button type="button" class="ligne" data-moi="detacher">${ic('branche')}<span>${T`Rattacher un autre n8n`}</span></button><a class="ligne" href="#/sauvegardes">${ic('versions')}<span>${T`Sauvegardes`}</span></a>` : ''}</div>
    <fieldset class="lot langues"><legend>${T`Langue du studio`}</legend><div>${Object.entries(LANGUES).map(([k, n]) => `<label><input type="radio" name="langue-studio" data-langue value="${k}"${k === LANGUE ? ' checked' : ''}><span lang="${k}">${n}</span></label>`).join('')}</div></fieldset>
    <fieldset class="lot langues"><legend>${T`Apparence`}</legend><div>${[['clair', T`Clair`], ['sombre', T`Sombre`], ['auto', T`Automatique`]].map(([k, n]) => `<label title="${k === 'auto' ? T`Suit le réglage de votre ordinateur` : ''}"><input type="radio" name="apparence" value="${k}"${k === document.documentElement.dataset.theme ? ' checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>
    <div class="lot"><button type="button" class="ligne" data-moi="sortir">${ic('sortir')}<span>${T`Se déconnecter`}</span></button></div></div></details>`;
}
document.addEventListener('change', (ev) => { if (ev.target.name === 'apparence') { document.documentElement.dataset.theme = ev.target.value; localStorage.setItem('apparence', ev.target.value); } });
addEventListener('scroll', () => document.documentElement.classList.toggle('descendu', scrollY > 8), { passive: true });
// The menu closes on a click elsewhere, with Escape and when the keyboard leaves it.
document.addEventListener('pointerdown', (ev) => { const m = $('.moi[open]'); if (m && !m.contains(ev.target)) m.open = false; });
document.addEventListener('keydown', (ev) => { const m = ev.key === 'Escape' && $('.moi[open]'); if (m) { m.open = false; $('summary', m).focus(); } });
document.addEventListener('focusin', (ev) => { const m = $('.moi[open]'); if (m && !m.contains(ev.target)) m.open = false; });
export const entete = (ici) => `<header class="tete"><a class="enseigne" href="#">${LOGO}</a><nav aria-label="${T`Pages d’Opsyla`}">${[['', T`Applications`, 'maison'], ['/groupes', T`Groupes`, 'groupes'], ['/catalogue', T`Catalogue`, 'grille'], ['/ia', T`Réglages de l’IA`, 'etincelle'], ['/outils', T`Outils`, 'reglages']].map(([h, n, i]) => `<a href="#${h}"${h === ici ? ' aria-current="page"' : ''}>${ic(i)}<span>${n}</span></a>`).join('')}</nav>
  ${menuCompte()}</header>`;
const options = (l, v) => l.map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
export async function occuper(bouton, texte, fn) { const avant = bouton.textContent; bouton.disabled = true; bouton.textContent = texte; try { return await fn(); } catch (e) { dire(e.message, true); } finally { bouton.disabled = false; bouton.textContent = avant; } }

/* ---------- AI settings ---------- */
export async function pageIA() {
  let { reglages: r, acces, n8nUrl, n8n } = await api('ia/reglages');
  document.title = T`Réglages de l’IA`;
  const choix = (qui, titre, aide, permis) => {
    const c = r[qui], ms = r.fournisseurs[c.fournisseur]?.modeles || [];
    return `<fieldset><legend>${titre}</legend><p>${aide}</p><div class="duo"><label>${T`Fournisseur`}<select data-choix="${qui}">${options(permis.map((k) => [k, NOMS_IA[k]]), c.fournisseur)}</select></label>
      ${c.fournisseur === 'claude-code' ? '' : `<label>${T`Modèle`}<select data-modele="${qui}">${ms.length ? options(ms.map((m) => [m.id, m.id]), c.modele) : `<option value="">${T`Aucun modèle : ajoutez-en un plus bas`}</option>`}</select></label>`}</div></fieldset>`;
  };
  const bloc = (f) => {
    const x = r.fournisseurs[f], dispo = acces?.[f] || [], type = { anthropic: 'Anthropic', openai: 'OpenAI', local: 'Bearer Auth' }[f];
    return `<section class="fournisseur" data-f="${f}"><h2>${NOMS_IA[f]}</h2>
      ${f === 'local' ? `<p>${T`Ollama, LM Studio, ou tout serveur compatible avec le format d’OpenAI. Rien ne quitte votre réseau et aucun coût n’est compté.`}</p><label>${T`Adresse, vue de cet ordinateur`}<span class="rang"><input data-adresse value="${esc(x.adresse)}"><button class="b" data-g="chercher">${T`Chercher les modèles`}</button></span></label>` : ''}
      ${dispo.length ? `<label>${f === 'local' ? T`Accès n8n, si votre serveur demande une clé` : T`Accès enregistré dans n8n`}<select data-acces>${f === 'local' ? options([['', T`Sans clé`]], x.acces) : ''}${options(dispo.map((a) => [a.id, a.name]), x.acces || (f === 'local' ? '' : dispo[0].id))}</select></label>`
    : f === 'local' ? '' : `<div class="connexion"><p>${!n8n || !acces ? T`Reliez d’abord le studio à n8n, depuis la page Applications.` : T`Aucun accès pour le moment. Dans n8n, créez un accès de type « ${type} » et collez-y votre clé, puis revenez ici.`}</p>${n8n ? `<span><a class="b" href="${esc(n8nUrl)}/home/credentials" target="_blank" rel="noopener">${T`Ouvrir les accès de n8n`}</a> <button class="b" data-g="relire">${T`J’ai ajouté l’accès`}</button></span>` : ''}</div>`}
      <table><thead><tr><th>${T`Modèle`}</th><th>${T`Entrée, $ par million de tokens`}</th><th>${T`Sortie, $ par million de tokens`}</th><td></td></tr></thead><tbody>${x.modeles.map((m, i) => `<tr data-i="${i}"><td><input data-m="id" aria-label="${T`Identifiant du modèle`}" value="${esc(m.id)}"></td><td data-l="${T`Entrée, $ par million de tokens`}"><input data-m="entree" aria-label="${T`Prix en entrée`}" type="number" min="0" step="any" value="${m.entree}"></td><td data-l="${T`Sortie, $ par million de tokens`}"><input data-m="sortie" aria-label="${T`Prix en sortie`}" type="number" min="0" step="any" value="${m.sortie}"></td><td><button class="b" data-g="tester">${T`Tester`}</button> <button class="b danger" data-g="oter">${T`Supprimer`}</button></td></tr>`).join('')}</tbody></table>
      <button class="b" data-g="plus">${T`Ajouter un modèle`}</button><p role="status" class="resultat"></p></section>`;
  };
  let dessiner = () => {
    racine.innerHTML = `<main class="accueil reglages-ia">${entete('/ia')}<h1>${T`Réglages de l’IA`}</h1><p class="chapo">${T`Choisissez qui répond : dans le studio, et dans les agents de vos applications. Les clés restent dans n8n, le studio ne les voit jamais.`}</p>
      <div class="qui">${choix('studio', T`Pour concevoir dans le studio`, T`Création, modifications, estimations. Claude Code utilise la connexion de ce Mac.`, ['claude-code', 'anthropic', 'openai', 'local'])}
      ${choix('agents', T`Pour les agents des applications`, T`Valable partout, sauf si une application a son propre réglage.`, ['anthropic', 'openai', 'local'])}</div>
      ${['anthropic', 'openai', 'local'].map(bloc).join('')}
      <section class="fournisseur"><h2>${T`Conversion`}</h2><label>${T`Un dollar en euros`}<input data-taux type="number" min="0.1" max="10" step="any" value="${r.taux}"></label><p>${T`Taux et tarifs relevés le 23 et le 24 décembre 2026. Corrigez-les s’ils changent, puis republiez les applications qui ont un agent.`}</p></section></main>`;
  };
  const garder = async () => { try { r = (await api('ia/reglages', { reglages: r }, 'PUT')).reglages; dessiner(); dire(T`Réglages enregistrés.`); } catch (e) { dire(e.message, true); } };
  if (!session.compte?.gestion) { const faire = dessiner; dessiner = () => { faire(); $('.chapo').insertAdjacentHTML('afterend', `<p class="souci">${T`Ces réglages valent pour tout le studio. Seul un propriétaire ou un administrateur de n8n peut les changer.`}</p>`); for (const x of racine.querySelectorAll('main :is(.qui, .fournisseur) :is(input, select, button)')) x.disabled = true; }; }
  dessiner(); const zone = $('main'); // the page is redrawn inside the same root: listeners stay on that root
  const changer = async (ev) => {
    const el = ev.target, d = el.dataset, f = el.closest('[data-f]')?.dataset.f, x = r.fournisseurs[f];
    if (d.choix) r[d.choix] = { fournisseur: el.value, modele: '' }; else if (d.modele) r[d.modele].modele = el.value;
    else if ('taux' in d) r.taux = Number(el.value); else if ('adresse' in d) x.adresse = el.value; else if ('acces' in d) x.acces = el.value;
    else if (d.m) { const m = x.modeles[el.closest('tr').dataset.i], avant = m.id; m[d.m] = el.value; if (d.m === 'id') { if (!el.value.trim()) return; for (const q of ['studio', 'agents']) if (r[q].fournisseur === f && r[q].modele === avant) r[q].modele = el.value.trim(); } } else return;
    await garder();
  };
  const cliquer = async (ev) => {
    const b = ev.target.closest('[data-g]'); if (!b) return; const f = b.closest('[data-f]').dataset.f, x = r.fournisseurs[f], i = Number(b.closest('tr')?.dataset.i), dit = () => $(`[data-f=${f}] .resultat`);
    const G = {
      plus: () => { x.modeles.push({ id: '', entree: 0, sortie: 0 }); dessiner(); $(`[data-f=${f}] tbody tr:last-child input`).focus(); },
      oter: () => { x.modeles.splice(i, 1); return garder(); },
      relire: () => occuper(b, T`Lecture…`, async () => { acces = (await api('ia/reglages')).acces; dessiner(); if (!acces?.[f].length) dire(T`n8n n’a toujours pas d’accès ${NOMS_IA[f]}.`, true); }),
      chercher: () => occuper(b, T`Recherche…`, async () => { const { modeles } = await api('ia/modeles-locaux', { adresse: $(`[data-f=${f}] [data-adresse]`).value }); for (const id of modeles) if (!x.modeles.some((m) => m.id === id)) x.modeles.push({ id, entree: 0, sortie: 0 }); await garder(); dit().textContent = T`${modeles.length} modèles trouvés.`; }),
      tester: () => occuper(b, T`Test en cours…`, async () => { dit().textContent = ''; const q = await api('ia/tester', { fournisseur: f, modele: x.modeles[i].id }); dit().textContent = T`${x.modeles[i].id} répond en ${nombre(q.secondes, 1)} s : « ${q.texte} »`; }),
    };
    await G[b.dataset.g]();
  };
  return ecouter({ change: changer, click: cliquer });
}
// A page's listeners disappear with it.
let fin;
export function ecouter(o) { fin?.abort(); fin = new AbortController(); for (const [k, fn] of Object.entries(o)) racine.addEventListener(k, fn, { signal: fin.signal }); }
export const quitter = () => fin?.abort();

/* ---------- tools ---------- */
export async function pageOutils() {
  document.title = T`Outils`;
  const [{ reglages: r }, { voix }] = await Promise.all([api('ia/reglages'), api('voix')]), modeles = Object.entries(r.fournisseurs).flatMap(([f, x]) => x.modeles.map((m) => ({ ...m, f })));
  racine.innerHTML = `<main class="accueil outils">${entete('/outils')}<h1>${T`Outils`}</h1>
    <section><h2>${T`Raccourcir une consigne`}</h2><p>${T`Une consigne plus courte coûte moins cher à chaque appel. L’IA retire les répétitions et garde vos exigences.`}</p>
      <label>${T`Texte à raccourcir`}<textarea id="long" rows="8"></textarea></label><p id="taille" role="status"></p><button class="b fort" id="alleger">${T`Raccourcir`}</button><div id="court"></div></section>
    <section><h2>${T`Créer un clip audio`}</h2>${voix.length ? `<p>${T`La voix est celle de votre Mac : le texte ne quitte pas l’ordinateur et ne coûte rien.`}</p><label>${T`Texte à lire`}<textarea id="lu" rows="5"></textarea></label>
      <div class="duo"><label>${T`Voix`}<select id="voix">${options(voix.sort((a, b) => (b.langue === LANGUE) - (a.langue === LANGUE)).map((v) => [v.id, `${v.nom}, ${v.langue === 'fr' ? T`français` : T`anglais`}`]), voix.find((v) => v.id === (LANGUE === 'fr' ? 'Thomas' : 'Daniel'))?.id)}</select></label><label>${T`Rythme`}<select id="vitesse">${options([['lente', T`Lent`], ['normale', T`Normal`], ['rapide', T`Rapide`]], 'normale')}</select></label></div>
      <button class="b fort" id="clip">${T`Créer le clip`}</button><div id="audio"></div>` : `<p>${T`Aucune voix n’est disponible sur cet ordinateur.`}</p>`}</section></main>`;
  const cout = (a, b) => `<table><thead><tr><th>${T`Modèle`}</th><th class="n">${T`Avant, pour 1 000 appels`}</th><th class="n">${T`Après`}</th></tr></thead><tbody>${modeles.filter((m) => m.entree).map((m) => `<tr><td>${esc(m.id)}</td><td class="n">${euros(prix(m, a, 0, r.taux) * 1000)}</td><td class="n">${euros(prix(m, b, 0, r.taux) * 1000)}</td></tr>`).join('')}</tbody></table>`;
  $('#long').oninput = (ev) => { const n = tokens(ev.target.value); $('#taille').textContent = n ? T`Environ ${nombre(n)} tokens.` : ''; };
  $('#alleger').onclick = (ev) => {
    const t = $('#long').value.trim(); if (!t) { $('#long').focus(); return; }
    occuper(ev.target, T`L’IA raccourcit…`, async () => {
      const x = await api('ia/alleger', { texte: t }), a = tokens(t), b = tokens(x.texte);
      $('#court').innerHTML = `<label>${T`Version courte`}<textarea rows="8" id="resultat">${esc(x.texte)}</textarea></label><p>${b < a ? T`Environ ${nombre(b)} tokens au lieu de ${nombre(a)}, soit ${nombre((1 - b / a) * 100)} % de moins.` : T`Ce texte était déjà court.`}${x.perdu ? ` ${T`À vérifier :`} ${esc(x.perdu)}` : ''}</p><button class="b" id="copier">${T`Copier`}</button><h3>${T`Coût du texte seul, sans la réponse`}</h3>${cout(a, b)}`;
      $('#copier').onclick = () => navigator.clipboard.writeText($('#resultat').value).then(() => dire(T`Texte copié.`), () => $('#resultat').select());
    });
  };
  if ($('#clip')) $('#clip').onclick = (ev) => {
    const texte = $('#lu').value.trim(); if (!texte) { $('#lu').focus(); return; }
    occuper(ev.target, T`Création…`, async () => {
      const x = await api('voix', { texte, voix: $('#voix').value, vitesse: $('#vitesse').value }), u = URL.createObjectURL(new Blob([Uint8Array.from(atob(x.audio), (c) => c.charCodeAt(0))], { type: x.type }));
      $('#audio').innerHTML = `<audio controls src="${u}"></audio><a class="b" href="${u}" download="clip.m4a">${T`Télécharger le clip`}</a>`;
    });
  };
}

/* ---------- savings ---------- */
const heures = (min) => (Math.abs(min) < 60 ? T`${nombre(min)} min` : T`${nombre(min / 60, min < 600 ? 1 : 0)} h`);
// An application's report, from its assumptions (app.gain) and the records counted in n8n (m, null if n8n does not respond).
export function rapportGain(app, m) {
  const g = app.gain;
  const calculer = () => {
    const parDossier = g.avant - g.apres, iaMoy = m?.dossiers ? m.cout / m.dossiers : 0, bilan = (n, ia) => ({ min: n * parDossier, brut: ((n * parDossier) / 60) * g.cout, ia, net: ((n * parDossier) / 60) * g.cout - ia });
    return { pret: g.avant > 0 && g.cout > 0, parDossier, constate: m?.dossiers ? bilan(m.dossiers, m.cout) : null, prevu: g.volume ? bilan(g.volume, iaMoy * g.volume) : null };
  };
  const rapport = () => {
    const c = calculer(); if (!c.pret) return `<p>${T`Indiquez le temps par dossier et le coût d’une heure : le rapport se remplit tout seul.`}</p>`;
    const max = Math.max(...(m?.mois || []).map((x) => x[1]), 1), nomMois = (x) => new Date(`${x}-15`).toLocaleDateString(LANGUE === 'en' ? 'en-GB' : 'fr-FR', { month: 'long', year: 'numeric' });
    const partie = (titre, b, phrase) => `<section><h2>${titre}</h2><p class="fort">${b.net >= 0 ? T`${euros(b.net)} et ${heures(b.min)} gagnés` : T`${euros(-b.net)} de coût en plus`}</p><p>${phrase} ${b.ia ? T`Le travail économisé vaut ${euros(b.brut)}, moins ${euros(b.ia)} d’IA.` : T`Aucun coût d’IA n’est compté.`}</p></section>`;
    return `<header><h1>${esc(app.nom)}</h1><p>${T`Rapport de gain du ${new Date().toLocaleDateString(LANGUE === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`}</p></header>
      ${c.constate ? partie(T`Constaté depuis la mise en service`, c.constate, T`Sur ${nombre(m.dossiers)} dossiers traités dans l’application.`) : `<section><h2>${T`Constaté depuis la mise en service`}</h2><p>${m ? T`Aucun dossier n’est encore passé par l’application publiée.` : T`n8n ne répond pas : les dossiers réels ne sont pas comptés.`}</p></section>`}
      ${c.constate ? `<table class="barres"><caption>${T`Dossiers par mois`}</caption><tbody>${m.mois.slice(-12).map(([k, n]) => `<tr><th>${nomMois(k)}</th><td><i style="width:${(n / max) * 100}%"></i></td><td class="n">${nombre(n)}</td></tr>`).join('')}</tbody></table>` : ''}
      ${c.prevu ? partie(T`Prévu chaque mois`, c.prevu, T`Pour ${nombre(g.volume)} dossiers par mois, soit ${euros(c.prevu.net * 12)} sur un an.`) : ''}
      <section><h2>${T`Mode de calcul`}</h2><p>${T`Un dossier prend ${nombre(g.avant, 1)} min sans l’application et ${nombre(g.apres, 1)} min avec elle. Une heure de travail coûte ${euros(g.cout)}. Ces trois valeurs sont des hypothèses. Le nombre de dossiers et le coût de l’IA sont lus dans n8n.`}</p></section>`;
  };
  return { pret: calculer().pret, html: rapport() };
}
export function telechargerGain(app, m) {
  const style = 'body{font:16px/1.55 "Avenir Next","Segoe UI",sans-serif;color:#1c2447;max-width:44rem;margin:3rem auto;padding:0 1.5rem}h1{font-size:2rem;line-height:1.15;margin:0}h2{font-size:1.1rem;margin:2rem 0 .3rem}p{margin:.3rem 0}.fort{font-size:1.6rem;font-weight:600;line-height:1.25}table{border-collapse:collapse;width:100%;margin-top:1.5rem}caption{text-align:left;font-weight:600}th{text-align:left;font-weight:400;white-space:nowrap;padding-right:1rem}td{padding:.25rem 0}td:nth-child(2){width:100%}i{display:block;height:1rem;background:#2f45b0;border-radius:0 3px 3px 0}.n{text-align:right;padding-left:.75rem}';
  const u = URL.createObjectURL(new Blob([`<!doctype html><html lang="${LANGUE}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(app.nom)}</title><style>${style}</style><body>${rapportGain(app, m).html}</body></html>`], { type: 'text/html' }));
  const a = document.createElement('a'); a.href = u; a.download = `gain-${app.id}.html`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}
