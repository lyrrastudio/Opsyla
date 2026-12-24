// Pages du studio hors éditeur : réglages de l'IA, gain d'une application, outils (textes plus courts, clips audio).
import { esc } from './rendu.js';
import { LOGO } from './marque.js';
import { T, LANGUE, $, api, dire, racine, menuLangue, session, nombre, euros, tokens, prix, NOMS_IA } from './commun.js';

export const entete = (ici) => `<header class="tete"><a class="enseigne" href="#">${LOGO}</a><nav aria-label="${T`Pages d’Opsyla`}">${[['', T`Applications`], ['/ia', T`Réglages de l’IA`], ['/outils', T`Outils`]].map(([h, n]) => `<a href="#${h}"${h === ici ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>
  <details class="moi"><summary>${esc(session.compte?.prenom || '')}</summary><div><p>${esc(session.compte?.email || '')}<br><a href="${esc(session.n8n)}" target="_blank" rel="noopener">${T`Ouvrir n8n`}</a></p>${menuLangue()}${session.compte?.gestion ? `<button class="b" data-moi="detacher">${T`Rattacher un autre n8n`}</button>` : ''}<button class="b" data-moi="sortir">${T`Se déconnecter`}</button></div></details></header>`;
const options = (l, v) => l.map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
export async function occuper(bouton, texte, fn) { const avant = bouton.textContent; bouton.disabled = true; bouton.textContent = texte; try { return await fn(); } catch (e) { dire(e.message, true); } finally { bouton.disabled = false; bouton.textContent = avant; } }

/* ---------- réglages de l'IA ---------- */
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
      <table><thead><tr><th>${T`Modèle`}</th><th>${T`Entrée, $ par million de tokens`}</th><th>${T`Sortie, $ par million de tokens`}</th><td></td></tr></thead><tbody>${x.modeles.map((m, i) => `<tr data-i="${i}"><td><input data-m="id" aria-label="${T`Identifiant du modèle`}" value="${esc(m.id)}"></td><td><input data-m="entree" aria-label="${T`Prix en entrée`}" type="number" min="0" step="any" value="${m.entree}"></td><td><input data-m="sortie" aria-label="${T`Prix en sortie`}" type="number" min="0" step="any" value="${m.sortie}"></td><td><button class="b" data-g="tester">${T`Tester`}</button> <button class="b danger" data-g="oter">${T`Supprimer`}</button></td></tr>`).join('')}</tbody></table>
      <button class="b" data-g="plus">${T`Ajouter un modèle`}</button><p role="status" class="resultat"></p></section>`;
  };
  const dessiner = () => {
    racine.innerHTML = `<main class="accueil reglages-ia">${entete('/ia')}<h1>${T`Réglages de l’IA`}</h1><p class="chapo">${T`Choisissez qui répond : dans le studio, et dans les agents de vos applications. Les clés restent dans n8n, le studio ne les voit jamais.`}</p>
      <div class="qui">${choix('studio', T`Pour concevoir dans le studio`, T`Création, modifications, estimations. Claude Code utilise la connexion de ce Mac.`, ['claude-code', 'anthropic', 'openai', 'local'])}
      ${choix('agents', T`Pour les agents des applications`, T`Valable partout, sauf si une application a son propre réglage.`, ['anthropic', 'openai', 'local'])}</div>
      ${['anthropic', 'openai', 'local'].map(bloc).join('')}
      <section class="fournisseur"><h2>${T`Conversion`}</h2><label>${T`Un dollar en euros`}<input data-taux type="number" min="0.1" max="10" step="any" value="${r.taux}"></label><p>${T`Taux et tarifs relevés le 23 et le 24 décembre 2026. Corrigez-les s’ils changent, puis republiez les applications qui ont un agent.`}</p></section></main>`;
  };
  const garder = async () => { try { r = (await api('ia/reglages', { reglages: r }, 'PUT')).reglages; dessiner(); dire(T`Réglages enregistrés.`); } catch (e) { dire(e.message, true); } };
  dessiner(); const zone = $('main'); // la page est redessinée dans la même racine : les écouteurs restent sur elle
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
// Les écouteurs d'une page disparaissent avec elle.
let fin;
export function ecouter(o) { fin?.abort(); fin = new AbortController(); for (const [k, fn] of Object.entries(o)) racine.addEventListener(k, fn, { signal: fin.signal }); }
export const quitter = () => fin?.abort();

/* ---------- outils ---------- */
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

/* ---------- gain ---------- */
const heures = (min) => (Math.abs(min) < 60 ? T`${nombre(min)} min` : T`${nombre(min / 60, min < 600 ? 1 : 0)} h`);
export async function pageGain(id) {
  let [fiche, m] = await Promise.all([api(`apps/${id}`), api(`apps/${id}/mesures`).catch(() => null)]), hypotheses = '';
  const app = fiche.app, g = app.gain; document.title = T`Gain de ${app.nom}`;
  const champ = (k, nom, unite) => `<label>${nom}<span class="rang"><input type="number" min="0" step="any" data-gain="${k}" value="${g[k] || ''}"><span>${unite}</span></span></label>`;
  racine.innerHTML = `<main class="accueil gain">${entete('')}<p class="retour"><a href="#${esc(id)}">${T`Revenir à l’application`}</a></p><h1>${T`Ce que « ${esc(app.nom)} » fait gagner`}</h1>
    <div class="gain-corps"><form><h2>${T`Vos hypothèses`}</h2>${champ('avant', T`Temps par dossier sans l’application`, 'min')}${champ('apres', T`Temps par dossier avec l’application`, 'min')}${champ('cout', T`Coût d’une heure de travail`, '€')}${champ('volume', T`Dossiers attendus par mois`, '')}
      <button type="button" class="b" id="estimer">${T`Proposer des temps avec l’IA`}</button><p role="status" id="hypotheses"></p></form><article id="rapport"></article></div></main>`;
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
  const montrer = () => { const pret = calculer().pret; $('#rapport').innerHTML = `${rapport()}${pret ? `<p class="gestes"><button class="b fort" id="telecharger">${T`Télécharger le rapport`}</button> <button class="b" id="imprimer">${T`Imprimer`}</button></p>` : ''}`; };
  montrer();
  let delai; const garder = () => { clearTimeout(delai); delai = setTimeout(async () => { try { fiche.version = (await api(`apps/${id}`, { app, version: fiche.version }, 'PUT')).version; } catch (e) { dire(e.message, true); } }, 500); };
  ecouter({
    input: (ev) => { const k = ev.target.dataset.gain; if (!k) return; g[k] = Math.max(Number(ev.target.value) || 0, 0); montrer(); garder(); },
    click: (ev) => {
      if (ev.target.id === 'imprimer') print();
      if (ev.target.id === 'telecharger') {
        const style = 'body{font:16px/1.55 "Avenir Next","Segoe UI",sans-serif;color:#1c2447;max-width:44rem;margin:3rem auto;padding:0 1.5rem}h1{font-size:2rem;line-height:1.15;margin:0}h2{font-size:1.1rem;margin:2rem 0 .3rem}p{margin:.3rem 0}.fort{font-size:1.6rem;font-weight:600;line-height:1.25}table{border-collapse:collapse;width:100%;margin-top:1.5rem}caption{text-align:left;font-weight:600}th{text-align:left;font-weight:400;white-space:nowrap;padding-right:1rem}td{padding:.25rem 0}td:nth-child(2){width:100%}i{display:block;height:1rem;background:#2f45b0;border-radius:0 3px 3px 0}.n{text-align:right;padding-left:.75rem}';
        const u = URL.createObjectURL(new Blob([`<!doctype html><html lang="${LANGUE}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(app.nom)}</title><style>${style}</style><body>${rapport()}</body></html>`], { type: 'text/html' }));
        const a = document.createElement('a'); a.href = u; a.download = `gain-${id}.html`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000);
      }
      if (ev.target.id === 'estimer') occuper(ev.target, T`L’IA estime…`, async () => {
        const x = await api(`apps/${id}/estimer`, {}); g.avant = Math.max(Math.round(x.avant), 0); g.apres = Math.max(Math.round(x.apres), 0); hypotheses = x.hypotheses;
        $('[data-gain=avant]').value = g.avant; $('[data-gain=apres]').value = g.apres; $('#hypotheses').textContent = T`Estimation à vérifier : ${hypotheses}`; montrer(); garder();
      });
    },
  });
}
