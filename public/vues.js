// Calendrier, lignes multiples et signature : dessin et gestes. Partagé par les modèles simples, les modèles élaborés et l'éditeur.
import { esc, valeur, paysCourant, nombreCourt } from './rendu.js';
import { cellule, lignesDeValeur, pleines, resultat, totalLignes } from './calculs.js';
import { traduire } from './langue.js';

/* ---------- calendrier ---------- */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const estJour = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
export function calendrier(b, t, lignes, app, e, { ton, titre }) {
  const T = traduire(app.langue), v = e.vues?.[b.id] || {}, cs = b.champs.length ? b.champs.map((id) => t.champs.find((c) => c.id === id)).filter(Boolean) : t.champs, nom = cs.find((c) => c.id !== b.date) || cs[0], ici = iso(new Date());
  if (!b.date || !t.champs.some((c) => c.id === b.date && c.type === 'date')) return `${titre}<p class="a-vide">${T`Choisissez le champ qui donne la date.`}</p>`;
  const dates = lignes.filter((l) => estJour(l[b.date])), sans = lignes.length - dates.length, mois = dates.map((l) => l[b.date].slice(0, 7)), ce = ici.slice(0, 7);
  // Sans choix, le mois en cours ; s'il est vide, le mois rempli le plus proche.
  const montre = v.mois || (!mois.length || mois.includes(ce) ? ce : mois.sort((x, y) => Math.abs(new Date(x) - new Date(ce)) - Math.abs(new Date(y) - new Date(ce)))[0]);
  const [an, m] = montre.split('-').map(Number), un = new Date(an, m - 1, 1, 12), debut = new Date(an, m - 1, 1 - ((un.getDay() + 6) % 7), 12), nb = Math.ceil((((un.getDay() + 6) % 7) + new Date(an, m, 0).getDate()) / 7) * 7;
  const pas = (d) => iso(new Date(an, m - 1 + d, 1, 12)).slice(0, 7), bouton = (d, texte, signe) => `<button type="button" data-mois="${esc(b.id)}" data-vers-mois="${d}" aria-label="${texte}">${signe}</button>`;
  const jours = Array.from({ length: nb }, (_, i) => new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + i, 12)), long = (d) => d.toLocaleDateString(paysCourant(), { weekday: 'long', day: 'numeric', month: 'long' });
  const parJour = new Map(); for (const l of dates) { const k = l[b.date]; if (!parJour.has(k)) parJour.set(k, []); parJour.get(k).push(l); }
  const plein = v.jour, dossier = (l) => `<li><button type="button" class="a-rdv ton-${ton(l.statut)}" data-dossier="${l.id}" data-table="${esc(t.id)}" title="${esc(`${valeur(nom, l[nom.id])} : ${l.statut}`)}">${esc(valeur(nom, l[nom.id])) || T`Sans titre`}</button></li>`;
  return `${titre}<div class="a-calendrier"><div class="a-mois"><h3 aria-live="polite">${esc(un.toLocaleDateString(paysCourant(), { month: 'long', year: 'numeric' }))}</h3>${montre === ce ? '' : `<button type="button" data-mois="${esc(b.id)}" data-vers-mois="${ce}">${T`Aujourd’hui`}</button>`}${bouton(pas(-1), T`Mois précédent`, '‹')}${bouton(pas(1), T`Mois suivant`, '›')}</div>
    <div class="a-semaine" aria-hidden="true">${jours.slice(0, 7).map((d) => `<span>${esc(d.toLocaleDateString(paysCourant(), { weekday: 'short' }))}</span>`).join('')}</div>
    <ol class="a-jours">${jours.map((d) => { const k = iso(d), ls = parJour.get(k) || [], tout = plein === k || ls.length <= 3; return `<li class="${d.getMonth() === m - 1 ? '' : 'hors'}${k === ici ? ' ici' : ''}${ls.length ? '' : ' libre'}"><time datetime="${k}"><span class="a-long">${esc(long(d))}</span><span class="a-court" aria-hidden="true">${d.getDate()}</span></time>${ls.length ? `<ul>${(tout ? ls : ls.slice(0, 2)).map(dossier).join('')}${tout ? '' : `<li><button type="button" class="a-rdv suite" data-jour="${esc(b.id)}" data-quand="${k}">${T`${ls.length - 2} de plus`}</button></li>`}</ul>` : ''}</li>`; }).join('')}</ol>
    ${dates.some((l) => l[b.date].startsWith(montre)) ? '' : `<p class="a-vide">${T`Rien ce mois-ci.`}</p>`}${sans ? `<p class="a-detail">${sans > 1 ? T`${sans} dossiers n’ont pas de date.` : T`Un dossier n’a pas de date.`}</p>` : ''}</div>`;
}

/* ---------- lignes multiples ---------- */
const montrer = (k, v) => (k.type === 'nombre' ? (v === null || v === undefined || v === '' ? '' : nombreCourt(Number(String(v).replace(',', '.')))) : valeur(k, v));
export function saisieLignes(ref, c, v, T) {
  const ls = lignesDeValeur(v), rangs = ls.length ? ls : [{}], total = c.colonnes.find((k) => k.id === c.total);
  return `<div class="a-rangs">${rangs.map((l, i) => `<div class="a-rang" role="group" aria-label="${T`Ligne ${i + 1}`}" style="--n:${c.colonnes.length}">${c.colonnes.map((k) => `<label class="${k.type === 'nombre' ? 'n' : ''}"><small>${esc(k.nom)}</small>${k.formule ? `<output data-cellule="${esc(ref)}" data-rang="${i}" data-colonne="${esc(k.id)}">${esc(montrer(k, cellule(c, k, l)))}</output>` : `<input data-saisie="${esc(ref)}" data-rang="${i}" data-colonne="${esc(k.id)}" type="${k.type === 'nombre' ? 'number' : k.type === 'date' ? 'date' : 'text'}"${k.type === 'nombre' ? ' step="any"' : ''} value="${esc(l[k.id])}">`}</label>`).join('')}<button type="button" class="a-oter" data-ligne-moins="${esc(ref)}" data-rang="${i}" aria-label="${T`Retirer la ligne ${i + 1}`}"${rangs.length > 1 ? '' : ' hidden'}>×</button></div>`).join('')}</div>
    <div class="a-pied"><button type="button" class="a-lien" data-ligne-plus="${esc(ref)}">${T`Ajouter une ligne`}</button>${total ? `<p>${esc(/^total/i.test(total.nom) ? total.nom : T`Total ${total.nom}`)} <output data-total="${esc(ref)}">${esc(montrer(total, totalLignes(c, v) ?? 0))}</output></p>` : ''}</div>`;
}
export function tableLignes(c, v, T) {
  const ls = pleines(c, v), total = c.colonnes.find((k) => k.id === c.total), n = (k) => (k.type === 'nombre' ? ' class="n"' : ''); if (!ls.length) return '';
  return `<div class="a-defile a-recap"><table><thead><tr>${c.colonnes.map((k) => `<th${n(k)}>${esc(k.nom)}</th>`).join('')}</tr></thead><tbody>${ls.map((l) => `<tr>${c.colonnes.map((k) => `<td${n(k)}>${esc(montrer(k, cellule(c, k, l)))}</td>`).join('')}</tr>`).join('')}</tbody>${total && ls.length > 1 ? `<tfoot><tr>${c.colonnes.map((k, i) => `<td${n(k)}>${k === total ? esc(montrer(k, totalLignes(c, v))) : i ? '' : T`Total`}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
}
// Remet à jour les résultats affichés, sans redessiner. « trouver » rend { champs, c, saisies } pour une référence bloc.champ.
export function recompter(racine, trouver) {
  for (const o of racine.querySelectorAll('output[data-calcul], output[data-cellule], output[data-total]')) {
    const d = o.dataset, x = trouver(d.calcul || d.cellule || d.total); if (!x) continue; const { champs, c, saisies } = x;
    const v = d.calcul ? resultat(champs, c, saisies) : d.total ? totalLignes(c, saisies[c.id]) ?? 0 : cellule(c, c.colonnes.find((k) => k.id === d.colonne), lignesDeValeur(saisies[c.id])[d.rang] || {});
    const texte = v === null ? '' : montrer({ type: 'nombre', nom: '' }, v); if (o.textContent !== texte) o.textContent = texte;
  }
}
// Gestes d'une saisie de lignes : ajouter, retirer, écrire. Rend la nouvelle liste, ou rien.
export function gesteLignes(el, type, v) {
  const d = el.dataset, ls = lignesDeValeur(v); if (!ls.length) ls.push({});
  if (type === 'input' && d.saisie) { (ls[d.rang] ||= {})[d.colonne] = el.value; return ls; }
  if (type === 'click' && 'lignePlus' in d) return [...ls, {}];
  if (type === 'click' && 'ligneMoins' in d) return ls.filter((_, i) => i !== Number(d.rang));
  return null;
}

/* ---------- signature ---------- */
export const signer = (ref, T) => `<canvas width="640" height="200" data-signature="${esc(ref)}" aria-label="${T`Zone de signature, à dessiner au doigt ou à la souris`}"></canvas><div class="a-signe"><input type="text" data-signe="${esc(ref)}" maxlength="60" placeholder="${T`Ou écrivez votre nom`}" aria-label="${T`Ou écrivez votre nom`}"><button type="button" class="a-lien" data-effacer="${esc(ref)}">${T`Effacer`}</button></div>`;
const ENCRE = '#14213d', fond = (c) => { const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); return x; };
const image = (c) => ({ nom: 'signature.png', type: 'image/png', contenu: c.toDataURL('image/png').split(',')[1] });
export function remettreSignatures(racine, lire) {
  for (const c of racine.querySelectorAll('canvas[data-signature]')) { if (c.dataset.pret) continue; c.dataset.pret = '1'; const x = fond(c), v = lire(c.dataset.signature); if (!v?.contenu) continue; const i = new Image(); i.onload = () => x.drawImage(i, 0, 0); i.src = `data:image/png;base64,${v.contenu}`; }
}
export function installerSignature(racine, ecrire) {
  let trait = null; const canevas = (ref) => racine.querySelector(`canvas[data-signature="${CSS.escape(ref)}"]`);
  const point = (c, ev) => { const r = c.getBoundingClientRect(); return [((ev.clientX - r.left) / r.width) * c.width, ((ev.clientY - r.top) / r.height) * c.height]; };
  racine.addEventListener('pointerdown', (ev) => {
    const c = ev.target.closest?.('canvas[data-signature]'); if (!c || ev.button || c.closest('fieldset')?.disabled) return; ev.preventDefault(); ev.stopPropagation(); const x = c.getContext('2d'), p = point(c, ev);
    Object.assign(x, { strokeStyle: ENCRE, fillStyle: ENCRE, lineWidth: 3.2, lineCap: 'round', lineJoin: 'round' }); x.beginPath(); x.arc(...p, 1.6, 0, 7); x.fill(); trait = { c, x, p }; try { c.setPointerCapture(ev.pointerId); } catch { /* geste simulé */ }
  });
  racine.addEventListener('pointermove', (ev) => { if (!trait) return; for (const y of ev.getCoalescedEvents?.() || [ev]) { const p = point(trait.c, y); trait.x.beginPath(); trait.x.moveTo(...trait.p); trait.x.lineTo(...p); trait.x.stroke(); trait.p = p; } });
  const finir = () => { if (!trait) return; const { c } = trait; trait = null; ecrire(c.dataset.signature, image(c)); }; racine.addEventListener('pointerup', finir); racine.addEventListener('pointercancel', finir);
  racine.addEventListener('input', (ev) => {
    const ref = ev.target.dataset?.signe; if (!ref) return; const c = canevas(ref), x = fond(c), nom = ev.target.value.trim(); if (!nom) { ecrire(ref, null); return; }
    let t = 92; x.fillStyle = ENCRE; x.textAlign = 'center'; x.textBaseline = 'middle'; do { x.font = `italic ${t}px "Snell Roundhand", "Segoe Script", "Brush Script MT", cursive`; t -= 4; } while (t > 20 && x.measureText(nom).width > c.width - 60); x.fillText(nom, c.width / 2, c.height / 2); ecrire(ref, image(c));
  });
  racine.addEventListener('click', (ev) => { const b = ev.target.closest?.('[data-effacer]'); if (!b) return; const ref = b.dataset.effacer; fond(canevas(ref)); b.parentElement.querySelector('input').value = ''; ecrire(ref, null); });
}
