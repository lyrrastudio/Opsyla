// Éditeur de règles : quand, si, alors, sinon, sous forme de cartes reliées. L'aperçu reste utilisable au-dessus, pour essayer chaque règle.
import { esc } from './rendu.js';
import { T, LANGUE, $, dialogue } from './commun.js';
import { PAYS } from './langue.js';
import { ic } from './icones.js';
import { outils, poserPlan, echelle } from './toile.js';
import { ETATS, PERMIS, saisiesDe, etatRegles, verifie, concerne, estOui } from './regles.js';

const QUAND = { change: T`Une valeur change`, ouverture: T`L’écran s’ouvre`, clic: T`On clique sur un bouton`, envoi: T`On envoie un formulaire`, enregistre: T`Le formulaire est enregistré` };
const COMPARER = { egal: T`est égal à`, different: T`est différent de`, superieur: T`est supérieur à`, au_moins: T`est au moins`, inferieur: T`est inférieur à`, au_plus: T`est au plus`, contient: T`contient`, vide: T`est vide`, rempli: T`est rempli` };
const ACTIONS = {
  afficher: T`Afficher`, masquer: T`Masquer`, obligatoire: T`Rendre obligatoire`, facultatif: T`Rendre facultatif`, verrouiller: T`Bloquer la saisie de`,
  message: T`Ouvrir une fenêtre`, naviguer: T`Aller vers l’écran`, remplir: T`Remplir`, confirmer: T`Demander une confirmation`, arreter: T`Empêcher l’envoi`,
};
const nomAction = (k, type) => (k === 'arreter' && type === 'clic' ? T`Ne pas aller plus loin` : ACTIONS[k]);
const comparaisons = (type) => (type === 'ouinon' ? ['egal'] : ['fichier', 'lignes'].includes(type) ? ['rempli', 'vide'] : type === 'profil' ? ['egal', 'different'] : ['nombre', 'date'].includes(type) ? ['superieur', 'au_moins', 'inferieur', 'au_plus', 'egal', 'different', 'vide', 'rempli'] : ['egal', 'different', 'contient', 'vide', 'rempli']);
const sansValeur = (o) => ['vide', 'rempli'].includes(o);

let C; // ce que l'éditeur principal fournit : app, ecran, sel, essai, problemes, changer, choisir, apercu, nomBloc
let vise = null; // choix d'un élément directement dans l'aperçu : { accepte, poser }
export function installer(contexte) {
  C = contexte;
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && vise) { ev.stopPropagation(); finViser(); } }, true);
  const z = document.getElementById('studio');
  z.addEventListener('click', clic); z.addEventListener('input', saisir); z.addEventListener('change', choisirValeur);
  new ResizeObserver(cordons).observe(z);
}
const regle = () => C.ecran().regles.find((r) => r.id === C.sel().regle) || C.ecran().regles[0];
const nomRef = (ref) => { const [b, c] = String(ref).split('.'), s = saisiesDe(C.app(), C.ecran()); if (ref === 'profil') return T`Profil`; if (c) return s[ref]?.champ.nom || '…'; const x = C.ecran().blocs.find((k) => k.id === b); return x ? C.nomBloc(x) : '…'; };
const nomEcran = (id) => C.app().ecrans.find((x) => x.id === id)?.nom || '…';
const typeDe = (sujet) => (sujet === 'profil' ? 'profil' : saisiesDe(C.app(), C.ecran())[sujet]?.champ.type);
const montrerValeur = (type, v) => (v === '' ? '…' : type === 'nombre' && Number.isFinite(Number(v)) ? new Intl.NumberFormat(PAYS[LANGUE]).format(v) : type === 'ouinon' ? (estOui(v) ? T`Oui` : T`Non`) : type === 'date' ? new Date(`${v}T12:00:00`).toLocaleDateString(PAYS[LANGUE]) : v);

/* ---------- la règle en une phrase ---------- */
const direSi = (c) => { const t = typeDe(c.sujet); return `${c.sujet ? nomRef(c.sujet) : '…'} ${COMPARER[c.operateur]}${sansValeur(c.operateur) ? '' : ` ${c.autre ? nomRef(c.autre) : montrerValeur(t, c.valeur)}`}`; };
const direAction = (a, type) => (a.type === 'naviguer' ? T`aller vers « ${nomEcran(a.ecran)} »` : 'texte' in a ? `${nomAction(a.type, type).replace(/^./, (x) => x.toLowerCase())}` : `${ACTIONS[a.type].replace(/^./, (x) => x.toLowerCase())} ${T`« ${a.cible ? nomRef(a.cible) : '…'} »`}`);
export function phrase(r) {
  const q = r.quand, el = q.element && nomRef(q.element), debut = { clic: T`Au clic sur « ${el || '…'} »`, ouverture: T`À l’ouverture`, envoi: T`Avant l’envoi`, enregistre: T`Après l’envoi`, change: '' }[q.type];
  const si = r.si.length ? T`si ${r.si.map(direSi).join(r.logique === 'une' ? T` ou ` : T` et `)}` : '', alors = r.alors.map((a) => direAction(a, q.type)).join(', ') || (r.sinon.length ? '' : T`ne rien faire`), sinon = r.sinon.length ? T`sinon ${r.sinon.map((a) => direAction(a, q.type)).join(', ')}` : '';
  const s = [debut || (!si && el ? T`Quand « ${el} » change` : ''), si, alors, sinon].filter(Boolean).join(', '); return s.replace(/^./, (x) => x.toUpperCase()).replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»');
}

/* ---------- éléments à choisir ---------- */
const opt = (v, t, choisi) => `<option value="${esc(v)}"${v === choisi ? ' selected' : ''}>${esc(t)}</option>`;
const groupe = (nom, l) => (l ? `<optgroup label="${esc(nom)}">${l}</optgroup>` : '');
// « quoi » : champs, blocs, boutons, formulaires. « garde » limite les champs proposés.
function elements(quoi, choisi, garde = () => true) {
  const e = C.ecran(), s = Object.entries(saisiesDe(C.app(), e)); let h = '';
  if (quoi.includes('champs')) for (const b of e.blocs.filter((x) => x.type === 'formulaire')) h += groupe(T`Champs de « ${C.nomBloc(b)} »`, s.filter(([k, x]) => x.bloc === b && garde(x.champ, k)).map(([k, x]) => opt(k, x.champ.nom, choisi)).join(''));
  if (quoi.includes('blocs')) h += groupe(T`Blocs de l’écran`, e.blocs.filter((b) => b.type !== 'vide').map((b) => opt(b.id, C.nomBloc(b), choisi)).join(''));
  if (quoi.includes('boutons')) h += e.blocs.filter((b) => b.type === 'bouton').map((b) => opt(b.id, C.nomBloc(b), choisi)).join('');
  if (quoi.includes('formulaires')) h += e.blocs.filter((b) => b.type === 'formulaire').map((b) => opt(b.id, C.nomBloc(b), choisi)).join('');
  return h;
}
const connu = (html, v) => !v || html.includes(`value="${esc(v)}"`);
const menu = (chemin, html, v, titre, vide) => `<select id="q-${chemin}" data-q="${chemin}" aria-label="${titre}">${vide === undefined ? '' : opt('', vide, v)}${connu(html, v) ? '' : opt(v, T`À choisir de nouveau`, v)}${html}</select>`;
const MIRE = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M10 1v5M10 14v5M1 10h5M14 10h5" stroke="currentColor" stroke-width="2"/><circle cx="10" cy="10" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
const mire = (chemin, quoi) => `<button type="button" class="mire" data-mire="${chemin}" data-quoi="${quoi}" title="${T`Montrer l’élément dans l’écran`}" aria-label="${T`Montrer l’élément dans l’écran`}">${MIRE}</button>`;
const oter = (chemin, titre) => `<button type="button" class="oter" data-oter="${chemin}" title="${titre}" aria-label="${titre}">×</button>`;
const lireChemin = (o, chemin) => chemin.split('.').reduce((x, k) => x?.[k], o);

/* ---------- cartes ---------- */
function carteQuand(r) {
  const q = r.quand, el = { change: () => menu('quand.element', elements('champs', q.element), q.element, T`Champ`, T`n’importe quel champ`) + mire('quand.element', 'champs'), clic: () => menu('quand.element', elements('boutons', q.element), q.element, T`Bouton`, T`Choisir le bouton`) + mire('quand.element', 'boutons'), envoi: () => menu('quand.element', elements('formulaires', q.element), q.element, T`Formulaire`, T`n’importe quel formulaire`), enregistre: () => menu('quand.element', elements('formulaires', q.element), q.element, T`Formulaire`, T`n’importe quel formulaire`), ouverture: () => '' }[q.type]();
  return `<section class="carte depart pion" data-carte="quand"><h3>${T`Quand`}</h3><div class="corps">${menu('quand.type', Object.entries(QUAND).map(([k, t]) => opt(k, t, q.type)).join(''), q.type, T`Déclencheur`)}${el ? `<div class="ligne">${el}</div>` : ''}</div></section>`;
}
function champValeur(r, c, i) {
  const type = typeDe(c.sujet), s = saisiesDe(C.app(), C.ecran()), k = `si.${i}`, t = T`Valeur`;
  if (type === 'profil') return menu(`${k}.valeur`, C.app().roles.map((x) => opt(x, x, c.valeur)).join(''), c.valeur, t, T`Choisir le profil`);
  if (type === 'ouinon') return menu(`${k}.valeur`, opt('oui', T`Oui`, c.valeur) + opt('non', T`Non`, c.valeur), c.valeur, t, T`Choisir`);
  const memes = Object.entries(s).filter(([q, x]) => q !== c.sujet && (['nombre', 'date'].includes(type) ? x.champ.type === type : !['nombre', 'date', 'ouinon', 'fichier', 'lignes'].includes(x.champ.type)));
  const autre = memes.length ? `<select id="q-${k}.mode" data-mode="${i}" aria-label="${T`Comparer avec`}">${opt('', T`la valeur`, c.autre ? 'x' : '')}${opt('x', T`le champ`, c.autre ? 'x' : '')}</select>` : '';
  if (c.autre) return `${autre}${menu(`${k}.autre`, memes.map(([q, x]) => opt(q, x.champ.nom, c.autre)).join(''), c.autre, T`Champ`)}`;
  if (type === 'choix' && c.operateur !== 'contient') return `${autre}${menu(`${k}.valeur`, s[c.sujet].champ.options.map((x) => opt(x, x, c.valeur)).join(''), c.valeur, t, T`Choisir`)}`;
  return `${autre}<input id="q-${k}.valeur" data-q="${k}.valeur" type="${{ nombre: 'number', date: 'date' }[type] || 'text'}" step="any" value="${esc(c.valeur)}" placeholder="${type === 'nombre' ? '10000' : T`valeur`}" aria-label="${t}">`;
}
function carteSi(r) {
  const lignes = r.si.map((c, i) => `${i ? `<button type="button" class="lien-logique" data-logique title="${T`Changer entre « et » et « ou »`}">${r.logique === 'une' ? T`ou` : T`et`}</button>` : ''}<div class="condition" data-condition="${i}"><div class="ligne"><i class="voyant"></i>${menu(`si.${i}.sujet`, elements('champs', c.sujet) + groupe(T`Personne`, opt('profil', T`Profil`, c.sujet)), c.sujet, T`Élément`, T`Choisir l’élément`)}${mire(`si.${i}.sujet`, 'champs')}${oter(`si.${i}`, T`Retirer la condition`)}</div>
    ${c.sujet ? `<div class="ligne">${menu(`si.${i}.operateur`, comparaisons(typeDe(c.sujet)).map((k) => opt(k, COMPARER[k], c.operateur)).join(''), c.operateur, T`Comparaison`)}${sansValeur(c.operateur) ? '' : champValeur(r, c, i)}</div>` : ''}</div>`).join('');
  return `<section class="carte regle pion" data-carte="si"><h3>${T`Si`} <span class="etat-si"></span></h3><div class="corps">${lignes || `<p>${T`Toujours, sans condition.`}</p>`}<button type="button" class="plus" data-plus-si>${T`Ajouter une condition`}</button></div></section>`;
}
function carteActions(r, cote) {
  const type = r.quand.type, s = saisiesDe(C.app(), C.ecran()), permis = PERMIS[type];
  const choix = (v) => groupe(T`Sur l’écran`, ETATS.filter((k) => permis.includes(k)).map((k) => opt(k, ACTIONS[k], v)).join('')) + groupe(T`Faire`, ['message', 'naviguer', 'remplir', 'confirmer', 'arreter'].filter((k) => permis.includes(k)).map((k) => opt(k, nomAction(k, type), v)).join('')) + (permis.includes(v) ? '' : opt(v, T`À choisir de nouveau`, v));
  const ligne = (a, i) => {
    const k = `${cote}.${i}`; let h = '';
    if (a.type === 'naviguer') h = `<div class="ligne">${menu(`${k}.ecran`, C.app().ecrans.filter((x) => x.id !== C.ecran().id).map((x) => opt(x.id, x.nom, a.ecran)).join(''), a.ecran, T`Écran`, T`Choisir l’écran`)}</div>`;
    else if ('texte' in a) h = `<textarea id="q-${k}.texte" data-q="${k}.texte" rows="2" aria-label="${T`Message`}" placeholder="${type === 'clic' && a.type === 'arreter' ? T`Message facultatif` : T`Message à montrer`}">${esc(a.texte)}</textarea>${Object.keys(s).length ? `<details class="reprendre"><summary>${T`Reprendre une saisie`}</summary><div class="jetons">${Object.values(s).map(({ champ }) => `<button type="button" data-jeton="${k}.texte" data-champ="${esc(champ.id)}">${esc(champ.nom)}</button>`).join('')}</div></details>` : ''}`;
    else {
      const blocs = ['afficher', 'masquer'].includes(a.type), garde = (c) => (a.type === 'remplir' ? !c.formule && !['fichier', 'lignes'].includes(c.type) : ['obligatoire', 'facultatif'].includes(a.type) ? !c.formule && c.type !== 'ouinon' : true);
      h = `<div class="ligne">${menu(`${k}.cible`, elements(blocs ? 'champs blocs' : 'champs', a.cible, garde), a.cible, T`Élément`, T`Choisir l’élément`)}${mire(`${k}.cible`, blocs ? 'champs blocs' : 'champs')}</div>`;
      if (a.type === 'remplir' && a.cible) {
        const c = s[a.cible]?.champ, autres = Object.entries(s).filter(([q]) => q !== a.cible).map(([q, x]) => opt(q, x.champ.nom, a.depuis)).join('');
        const v = a.depuis ? menu(`${k}.depuis`, autres, a.depuis, T`Champ`) : c?.type === 'choix' ? menu(`${k}.valeur`, c.options.map((x) => opt(x, x, a.valeur)).join(''), a.valeur, T`Valeur`, T`vide`) : c?.type === 'ouinon' ? menu(`${k}.valeur`, opt('oui', T`Oui`, a.valeur) + opt('non', T`Non`, a.valeur), a.valeur, T`Valeur`, T`Choisir`) : `<input id="q-${k}.valeur" data-q="${k}.valeur" type="${{ nombre: 'number', date: 'date' }[c?.type] || 'text'}" step="any" value="${esc(a.valeur)}" placeholder="${T`vide`}" aria-label="${T`Valeur`}">`;
        h += `<div class="ligne">${autres ? `<select id="q-${k}.source" data-source="${k}" aria-label="${T`Remplir avec`}">${opt('', T`avec la valeur`, a.depuis ? 'x' : '')}${opt('x', T`avec le champ`, a.depuis ? 'x' : '')}</select>` : ''}${v}</div>`;
      }
    }
    return `<div class="action"><div class="ligne">${`<select id="q-${k}.type" data-q="${k}.type" aria-label="${T`Action`}">${choix(a.type)}</select>`}${i ? `<button type="button" class="oter" data-monter="${k}" title="${T`Monter`}" aria-label="${T`Monter`}">↑</button>` : ''}${oter(k, T`Retirer l’action`)}</div>${h}</div>`;
  };
  return `<section class="carte ${cote === 'alors' ? 'donnees' : 'personne'} pion" data-carte="${cote}"><h3>${cote === 'alors' ? T`Alors` : T`Sinon`}</h3><div class="corps">${r[cote].map(ligne).join('')}<button type="button" class="plus" data-plus-action="${cote}">${T`Ajouter une action`}</button></div></section>`;
}

/* ---------- dessin de l'atelier ---------- */
const soucis = (r) => C.problemes().filter((p) => p.ecran === C.ecran().id && p.regle === r.id);
const listeHtml = () => { const s = regle(); return C.ecran().regles.map((r) => `<li><button type="button" data-regle="${esc(r.id)}" class="${r === s ? 'choisi' : ''}${r.active ? '' : ' arret'}"${r === s ? ' aria-current="true"' : ''}><strong>${esc(r.nom || phrase(r))}</strong>${r.nom ? `<span>${esc(phrase(r))}</span>` : ''}${r.active ? '' : `<em>${T`Désactivée`}</em>`}${soucis(r).length ? `<b class="pb">${T`À compléter`}</b>` : ''}</button></li>`).join(''); };
export function dessinerRegles(z) {
  const e = C.ecran(), r = regle(), actif = document.activeElement;
  // Pendant la frappe, seules la liste et les remarques changent.
  if (r && z.dataset.regle === `${e.id}/${r.id}` && actif && z.contains(actif) && /^(INPUT|TEXTAREA)$/.test(actif.tagName) && $('.ouvrage', z)) { $('.regles-liste ul', z).innerHTML = listeHtml(); $('.remarques', z).innerHTML = remarques(r); cordons(); voyants(); return; }
  const autre = z.dataset.regle !== (r ? `${e.id}/${r.id}` : ''), id = z.contains(actif) ? actif.id : '', gauche = $('.regles-liste', z)?.scrollTop || 0; z.dataset.regle = r ? `${e.id}/${r.id}` : '';
  z.innerHTML = `<div class="tete-plan regles-tete"><h2>${T`Règles de l’écran « ${esc(e.nom)} »`}</h2><button type="button" class="b petit nu" data-regles-fin>${T`Revenir aux processus`}</button><button type="button" class="b petit" data-regle-plus>${ic('plus')}${T`Ajouter une règle`}</button>${r ? outils() : ''}</div>
    ${r ? `<div class="regles-corps"><nav class="regles-liste" aria-label="${T`Règles`}"><ul>${listeHtml()}</ul></nav><div class="ouvrage"><div class="barre"><input id="q-nom" data-q="nom" value="${esc(r.nom)}" placeholder="${T`Nom de la règle, facultatif`}" aria-label="${T`Nom de la règle, facultatif`}"><label class="coche"><input type="checkbox" id="q-active" data-active${r.active ? ' checked' : ''}>${T`Active`}</label><button type="button" class="b nu" data-regle-bouge="-1"${e.regles[0] === r ? ' disabled' : ''}>${T`Monter`}</button><button type="button" class="b nu" data-regle-bouge="1"${e.regles.at(-1) === r ? ' disabled' : ''}>${T`Descendre`}</button><button type="button" class="b nu" data-regle-copie>${T`Dupliquer`}</button><button type="button" class="b nu" data-regle-oter>${T`Supprimer`}</button></div><div class="remarques">${remarques(r)}</div>
      <div class="plan" data-toile="regles/${esc(C.app().id)}/${esc(e.id)}/${esc(r.id)}"><div class="feuillet"><div class="circuit"><svg aria-hidden="true"></svg>${carteQuand(r)}${carteSi(r)}<div class="suites">${carteActions(r, 'alors')}${r.sinon.length ? carteActions(r, 'sinon') : `<button type="button" class="plus-sinon pion" data-carte="sinon" data-plus-action="sinon">${T`Ajouter un « sinon »`}</button>`}</div></div></div></div></div></div>`
    : `<div class="vide-plan"><p>${T`Une règle réagit pendant la saisie : elle affiche un champ, ouvre une fenêtre ou change d’écran.`}</p><button type="button" class="b fort" data-regle-plus>${T`Ajouter une règle`}</button></div>`}`;
  if (r) { placer(); poserPlan(); $('.regles-liste', z).scrollTop = gauche; if (autre) $('.regles-liste .choisi', z)?.scrollIntoView({ block: 'nearest' }); } if (id) document.getElementById(id)?.focus({ preventScroll: true });
  cordons(); voyants();
}
const remarques = (r) => soucis(r).map((p) => `<p>${esc(p.quoi)}</p>`).join('');
// On peut écarter les cartes par leur titre. Leur place est gardée dans ce navigateur seulement : elle ne change rien à la règle.
const cleCartes = () => `cartes/${C.app().id}/${C.ecran().id}/${regle()?.id}`;
const ecarts = () => { try { return JSON.parse(localStorage.getItem(cleCartes())) || {}; } catch { return {}; } };
let tenues = null;
function placer(e = ecarts()) { document.querySelectorAll('.circuit [data-carte]').forEach((c) => { const [x, y] = e[c.dataset.carte] || [0, 0]; c.style.translate = x || y ? `${x}px ${y}px` : ''; }); }
export function bougerCarte(el, dx, dy, fin) {
  tenues ||= ecarts(); const k = el.dataset.carte, [x, y] = tenues[k] || [0, 0]; tenues[k] = [x + dx, y + dy]; placer(tenues); cordons();
  if (fin) { try { localStorage.setItem(cleCartes(), JSON.stringify(tenues)); } catch { /* mémoire refusée : la place dure le temps de la page */ } tenues = null; }
}
export function rangerCartes() { try { localStorage.removeItem(cleCartes()); } catch { /* rien à oublier */ } placer({}); cordons(); }
// Les cordons suivent la place réelle des cartes.
function cordons() {
  const c = $('.circuit'); if (!c || !C?.regles()) return; const e = echelle(), o = c.getBoundingClientRect(), k = (n) => { const b = c.querySelector(`[data-carte="${n}"]`)?.getBoundingClientRect(); return b && { left: (b.left - o.left) / e, right: (b.right - o.left) / e, top: (b.top - o.top) / e }; };
  const trait = (a, b, cl, h = 22) => { const x1 = a.right, y1 = a.top + h, x2 = b.left, y2 = b.top + 22, d = Math.max(30, Math.abs(x2 - x1) / 2); return `<path class="cordon ${cl}" d="M${x1} ${y1}C${x1 + d} ${y1} ${x2 - d} ${y2} ${x2} ${y2}"/>`; };
  const q = k('quand'), s = k('si'), a = k('alors'), n = k('sinon'); if (!q || !s || !a || !n) { $('svg', c).innerHTML = ''; return; }
  $('svg', c).innerHTML = trait(q, s, 'suite') + trait(s, a, 'oui') + trait(s, n, 'non', 34);
}
// Pendant l'essai, chaque condition dit si elle est vraie en ce moment, et l'écran montre les éléments de la règle ouverte.
export function voyants() {
  if (!C?.regles()) return; const e = C.ecran(), r = regle(), cadre = $('.cadre'); if (!r || !cadre) return;
  const { vraies, x } = etatRegles(C.app(), { ...e, regles: e.regles.map((q) => ({ ...q, active: true })) }, C.essai()), ok = vraies.has(r.id);
  document.querySelectorAll('.atelier [data-condition]').forEach((d) => { const c = r.si[d.dataset.condition], v = !!c?.sujet && verifie(c, x); d.classList.toggle('vraie', v); $('.voyant', d).title = v ? T`Vrai en ce moment` : T`Faux en ce moment`; });
  const t = $('.etat-si'); if (t) t.textContent = r.si.length ? (ok ? T`vrai en ce moment` : T`faux en ce moment`) : ''; $('.circuit')?.classList.toggle('vraie', ok);
  const marque = (refs, m) => refs.filter(Boolean).forEach((ref) => cadre.querySelector(`[data-el="${ref}"]`)?.setAttribute('data-role-regle', m));
  cadre.querySelectorAll('[data-role-regle]').forEach((d) => d.removeAttribute('data-role-regle'));
  marque([...r.sinon, ...r.alors].map((a) => a.cible), 'alors'); marque(r.si.flatMap((c) => [c.sujet, c.autre]), 'si'); marque([r.quand.element], 'quand');
}
export function eclair(id, ok) {
  if (!C?.regles() || regle()?.id !== id) return; const c = $('.circuit'); if (!c) return;
  c.classList.remove('joue-oui', 'joue-non'); void c.offsetWidth; c.classList.add(ok ? 'joue-oui' : 'joue-non');
}

/* ---------- montrer un élément dans l'aperçu ---------- */
function viser(chemin, quoi) {
  finViser(); const cadre = $('.cadre');
  const accepte = (el) => { const ref = el?.dataset.el; if (!ref) return false; const b = C.ecran().blocs.find((x) => x.id === ref); return ref.includes('.') ? quoi.includes('champs') : (quoi.includes('blocs') && b?.type !== 'vide') || (quoi.includes('boutons') && b?.type === 'bouton'); };
  vise = { accepte, poser: (ref) => { finViser(); poser(chemin, ref); } }; $('.scene').classList.add('viser'); $(`[data-mire="${chemin}"]`)?.classList.add('active');
  cadre.querySelectorAll('[data-el]').forEach((el) => { if (accepte(el)) el.setAttribute('data-visable', ''); });
}
function finViser() { if (!vise) return; vise = null; $('.scene')?.classList.remove('viser'); document.querySelectorAll('.mire.active').forEach((x) => x.classList.remove('active')); document.querySelectorAll('[data-visable]').forEach((x) => x.removeAttribute('data-visable')); }
// Appelé par l'aperçu avant tout autre geste. Rend vrai si le clic a servi à désigner un élément.
export function designer(ev) {
  if (!vise) return false; ev.preventDefault(); ev.stopPropagation(); if (ev.type !== 'click') return true;
  let el = ev.target.closest('[data-el]'); while (el && !vise.accepte(el)) el = el.parentElement?.closest('[data-el]'); if (el) vise.poser(el.dataset.el); return true;
}

/* ---------- gestes ---------- */
const VIERGE = { message: () => ({ texte: '' }), confirmer: () => ({ texte: '' }), arreter: () => ({ texte: '' }), naviguer: () => ({ ecran: '' }), remplir: (a) => ({ cible: a?.cible || '', valeur: '', depuis: '' }) };
const nouvelleAction = (type, a) => ({ type, ...(VIERGE[type]?.(a) || { cible: a?.cible || '' }) });
function poser(chemin, v) {
  C.changer(() => {
    const r = regle(), ks = chemin.split('.'), cle = ks.pop(), o = lireChemin(r, ks.join('.')) || r, avant = o[cle]; o[cle] = v;
    if (chemin === 'quand.type') r.quand.element = '';
    // La règle écoutait le champ de sa condition : elle suit le nouveau.
    if (cle === 'sujet' && r.quand.type === 'change' && r.quand.element && r.quand.element === avant) r.quand.element = v === 'profil' ? '' : v;
    if (cle === 'sujet') { o.operateur = comparaisons(typeDe(v))[0]; o.valeur = ''; o.autre = ''; }
    if (cle === 'type' && ks[0] !== 'quand') r[ks[0]][ks[1]] = nouvelleAction(v, o);
    if (cle === 'cible' && o.type === 'remplir') { o.valeur = ''; o.depuis = ''; }
  });
}
function saisir(ev) {
  const el = ev.target; if (!el.closest('.atelier') || !el.dataset.q || el.tagName === 'SELECT') return;
  C.changer(() => { const ks = el.dataset.q.split('.'), cle = ks.pop(), r = regle(); (ks.length ? lireChemin(r, ks.join('.')) : r)[cle] = el.value; }, { cle: `regle${regle().id}${el.dataset.q}`, reglages: false });
}
function choisirValeur(ev) {
  const el = ev.target, d = el.dataset; if (!el.closest('.atelier') || !C.regles()) return;
  if (el.tagName === 'SELECT' && d.q) poser(d.q, el.value);
  else if ('active' in d) C.changer(() => { regle().active = el.checked; });
  else if (d.mode !== undefined) C.changer(() => { const c = regle().si[d.mode], t = typeDe(c.sujet); c.valeur = ''; c.autre = el.value ? Object.entries(saisiesDe(C.app(), C.ecran())).find(([k, x]) => k !== c.sujet && (['nombre', 'date'].includes(t) ? x.champ.type === t : !['nombre', 'date', 'ouinon', 'fichier'].includes(x.champ.type)))[0] : ''; });
  else if (d.source) C.changer(() => { const a = lireChemin(regle(), d.source); a.valeur = ''; a.depuis = el.value ? Object.keys(saisiesDe(C.app(), C.ecran())).find((k) => k !== a.cible) : ''; });
}
function clic(ev) {
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.regleNouvelle !== undefined) { ajouter(d.regleNouvelle); return; } if (d.regleOuvrir) { C.ouvrir(d.regleOuvrir); return; }
  if (!b.closest('.atelier') || !C.regles()) return; const r = regle(), l = C.ecran().regles, i = l.indexOf(r);
  if (vise && !d.mire) finViser();
  if (d.regle) C.ouvrir(d.regle); else if ('reglePlus' in d) proposer(); else if ('reglesFin' in d) C.fermer();
  else if (d.mire) { if (b.classList.contains('active')) finViser(); else viser(d.mire, d.quoi); }
  else if ('logique' in d) C.changer(() => { r.logique = r.logique === 'une' ? 'toutes' : 'une'; });
  else if ('plusSi' in d) C.changer(() => { r.si.push({ sujet: '', operateur: 'egal', valeur: '', autre: '' }); });
  else if (d.plusAction) C.changer(() => { r[d.plusAction].push(nouvelleAction(PERMIS[r.quand.type][0])); });
  else if (d.oter) C.changer(() => { const [x, k] = d.oter.split('.'); r[x].splice(k, 1); });
  else if (d.monter) C.changer(() => { const [x, k] = d.monter.split('.'); r[x].splice(k - 1, 0, ...r[x].splice(k, 1)); });
  else if (d.jeton) C.changer(() => { const ks = d.jeton.split('.'), a = r[ks[0]][ks[1]]; a.texte = `${a.texte}${a.texte && !/\s$/.test(a.texte) ? ' ' : ''}{{${d.champ}}}`; });
  else if (d.regleBouge) C.changer(() => { l.splice(i + Number(d.regleBouge), 0, ...l.splice(i, 1)); });
  else if ('regleCopie' in d) { const id = C.libre('regle', l.map((x) => x.id)); C.changer(() => { l.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(r)), id, nom: r.nom ? T`${r.nom} (copie)` : '' }); C.sel().regle = id; }); }
  else if ('regleOter' in d) C.changer(() => { l.splice(i, 1); C.sel().regle = l[Math.max(i - 1, 0)]?.id || null; });
}
// Une règle déclenchée par « ref » : un bouton, un formulaire ou un champ.
function ajouter(ref, modele) {
  const e = C.ecran(), id = C.libre('regle', e.regles.map((x) => x.id)), bloc = e.blocs.find((b) => b.id === ref);
  const r = { id, nom: '', active: true, quand: { type: bloc?.type === 'bouton' ? 'clic' : 'change', element: bloc?.type === 'formulaire' || (bloc && bloc.type !== 'bouton') ? '' : ref || '' }, logique: 'toutes', si: [], alors: [], sinon: [], ...modele };
  if (!modele && ref?.includes('.')) r.si.push({ sujet: ref, operateur: comparaisons(typeDe(ref))[0], valeur: '', autre: '' });
  if (!modele) r.alors.push(bloc?.type === 'bouton' ? { type: 'message', texte: '' } : { type: 'afficher', cible: bloc && bloc.type !== 'formulaire' ? ref : '' });
  C.changer(() => { e.regles.push(r); }); C.ouvrir(id);
}
// Points de départ : la règle arrive presque remplie, avec les éléments de cet écran.
function proposer() {
  const e = C.ecran(), s = Object.entries(saisiesDe(C.app(), e)), nb = s.find(([, x]) => x.champ.type === 'nombre'), premier = nb || s.find(([, x]) => ['choix', 'ouinon'].includes(x.champ.type)) || s[0], bouton = e.blocs.find((b) => b.type === 'bouton'), form = e.blocs.find((b) => b.type === 'formulaire'), k = premier?.[0], cible = s.find(([q, x]) => q !== k && x.champ.type === 'long')?.[0] || s.filter(([q]) => q !== k).at(-1)?.[0] || '';
  const si = k ? [{ sujet: k, operateur: comparaisons(premier[1].champ.type)[0], valeur: '', autre: '' }] : [], n = premier?.[1].champ.nom;
  const M = [
    k && [T`Afficher un champ`, T`Par exemple une justification quand « ${n} » dépasse un seuil.`, { quand: { type: 'change', element: k }, si, alors: [{ type: 'afficher', cible }, { type: 'obligatoire', cible }] }],
    k && [T`Ouvrir une fenêtre`, T`Prévenir la personne dès que « ${n} » prend une certaine valeur.`, { quand: { type: 'change', element: k }, si, alors: [{ type: 'message', texte: '' }] }],
    bouton && [T`Changer d’écran au clic`, T`Le bouton « ${C.nomBloc(bouton)} » mène à un écran ou à un autre, selon une valeur.`, { quand: { type: 'clic', element: bouton.id }, si, alors: [{ type: 'naviguer', ecran: '' }] }],
    form && [T`Changer d’écran après l’envoi`, T`Ouvrir un autre écran une fois le formulaire enregistré.`, { quand: { type: 'enregistre', element: form.id }, si: [], alors: [{ type: 'naviguer', ecran: '' }] }],
    form && [T`Empêcher un envoi`, T`Refuser le formulaire et dire pourquoi.`, { quand: { type: 'envoi', element: form.id }, si, alors: [{ type: 'arreter', texte: '' }] }],
    form && [T`Demander une confirmation`, T`Poser une question avant d’envoyer.`, { quand: { type: 'envoi', element: form.id }, si, alors: [{ type: 'confirmer', texte: '' }] }],
    [T`Selon le profil`, T`Masquer un élément à certaines personnes.`, { quand: { type: 'ouverture', element: '' }, si: [{ sujet: 'profil', operateur: 'egal', valeur: C.app().roles[0], autre: '' }], alors: [{ type: 'masquer', cible: '' }] }],
  ].filter(Boolean);
  const d = dialogue(`<h2>${T`Ajouter une règle`}</h2><p>${T`Choisissez un point de départ. Tout se modifie ensuite.`}</p><ul class="departs">${M.map(([t, x], i) => `<li><button type="button" data-i="${i}"><strong>${t}</strong><span>${esc(x)}</span></button></li>`).join('')}</ul>${form ? '' : `<p>${T`Cet écran n’a pas de formulaire : ses règles ne peuvent pas porter sur des champs.`}</p>`}<div class="fin"><button class="b" data-fin>${T`Annuler`}</button><button class="b" data-i="x">${T`Partir de zéro`}</button></div>`);
  d.addEventListener('click', (ev) => { const b = ev.target.closest('[data-i]'); if (!b) return; d.close(); ajouter('', M[b.dataset.i]?.[2] || { si: [], alors: [] }); });
}
// Dans les réglages d'un bloc ou d'un champ : les règles qui en parlent, et le bouton pour en ajouter une.
export function reglesDe(ref, titre) {
  const l = C.ecran().regles.filter((r) => concerne(r, ref));
  return `<h3>${titre}</h3>${l.length ? `<ul class="renvois">${l.map((r) => `<li><button type="button" data-regle-ouvrir="${esc(r.id)}">${esc(r.nom || phrase(r))}</button></li>`).join('')}</ul>` : ''}<button type="button" class="b" data-regle-nouvelle="${esc(ref)}">${T`Ajouter une règle`}</button>`;
}
