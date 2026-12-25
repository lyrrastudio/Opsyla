// Choosing a picture: from this computer or from a web address. The same controls serve the editor, the "Appearance" page and the groups.
import { esc } from './rendu.js';
import { adresseImage } from './scenes.js';
import { T, dire } from './commun.js';
import { ic } from './icones.js';

export const PLACES = {
  accueil: [T`Image du bandeau d’accueil`, T`Elle ouvre le premier écran, quand il commence par un titre.`],
  connexion: [T`Image de la page de connexion`, T`Tout le monde la voit, avant même de se connecter.`],
  cartes: [T`Image des cartes`, T`Elle remplace le dessin de toutes les cartes de l’application.`],
};
const COTE = 2400;
// Redrawn before it leaves: lighter for the people who open the application, and without the place or the device a photo may carry.
async function preparer(fichier) {
  let b; try { b = await createImageBitmap(fichier, { imageOrientation: 'from-image' }); } catch { throw new Error(T`Votre navigateur ne sait pas lire cette image. Choisissez une image PNG, JPEG ou WebP.`); }
  const k = Math.min(1, COTE / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close();
  const en = (type) => new Promise((ok) => { c.toBlob(ok, type, 0.86); }); let o = await en('image/webp');
  if (o?.type !== 'image/webp') o = await en(fichier.type === 'image/png' ? 'image/png' : 'image/jpeg');
  return new Promise((ok, non) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = non; r.readAsDataURL(o); });
}

// "objet": the application or the group, with its pictures. "autres": the places the same picture can also be used for.
export function choixImage(objet, place, autres = []) {
  const i = objet.images?.[place], id = `img-${place}`;
  return `<div class="choix-image" data-place="${place}">${i ? `<img class="apercu-image" src="${esc(adresseImage(objet, i))}" alt="${T`Image choisie`}"${i.cadrage ? ` style="object-position:50% ${i.cadrage === 'haut' ? 0 : 100}%"` : ''}>` : `<p class="sans-image">${ic('image')}${T`Dessin du modèle visuel`}</p>`}
    <label class="b depuis">${ic('exporter')}${i ? T`Changer de fichier` : T`Choisir un fichier`}<input type="file" accept="image/*" data-image-fichier></label>
    <div class="r"><label for="${id}">${T`Ou l’adresse d’une image sur le web`}</label><div class="rang"><input id="${id}" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://" data-image-adresse><button type="button" class="b" data-image-prendre>${T`Utiliser`}</button></div><small>${T`Le studio en garde une copie. Vérifiez que vous avez le droit de l’utiliser.`}</small></div>
    ${i ? `<div class="r"><label for="${id}-c">${T`Partie visible`}</label><select id="${id}-c" data-image-cadrage>${[['haut', T`Le haut`], ['', T`Le centre`], ['bas', T`Le bas`]].map(([k, n]) => `<option value="${k}"${k === (i.cadrage || '') ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="actions">${autres.filter((p) => objet.images?.[p]?.fichier !== i.fichier).map((p) => `<button type="button" class="b" data-image-aussi="${p}">${p === 'connexion' ? T`Utiliser aussi sur la page de connexion` : T`Utiliser aussi sur l’accueil`}</button>`).join('')}<button type="button" class="b danger" data-image-oter>${T`Revenir au dessin du modèle`}</button></div>` : ''}<p class="faute" role="alert"></p></div>`;
}

// "ici(el)" returns { objet, envoyer(body), poser(place, picture or null) } when the element belongs to it, otherwise nothing.
export function brancherImages(racine, ici) {
  const de = (el) => { const z = el.closest?.('.choix-image'), x = z && ici(z); return x && { ...x, z, place: z.dataset.place }; };
  async function prendre(x, quoi) {
    const { z, place } = x, faute = z.querySelector('.faute'); if (z.inert) return; z.inert = true; z.setAttribute('aria-busy', 'true'); faute.textContent = '';
    try { const r = await x.envoyer(await quoi()), avant = x.objet.images?.[place]; await x.poser(place, { fichier: r.fichier, ...(avant?.cadrage && { cadrage: avant.cadrage }) }); dire(T`L’image est en place.`); } catch (e) { if (faute.isConnected) faute.textContent = e.message; else dire(e.message, true); } finally { z.inert = false; z.removeAttribute('aria-busy'); }
  }
  const adresse = (x) => { const a = x.z.querySelector('[data-image-adresse]'), v = a.value.trim(); if (!v) { a.focus(); return; } prendre(x, async () => ({ adresse: /^[a-z]+:/i.test(v) ? v : `https://${v}` })); };
  racine.addEventListener('change', (ev) => {
    const el = ev.target, x = de(el); if (!x) return;
    if ('imageFichier' in el.dataset && el.files[0]) { const f = el.files[0]; el.value = ''; if (f.size > 60e6) { x.z.querySelector('.faute').textContent = T`Cette image est trop lourde.`; return; } prendre(x, async () => ({ contenu: await preparer(f) })); }
    if ('imageCadrage' in el.dataset) x.poser(x.place, { fichier: x.objet.images[x.place].fichier, ...(el.value && { cadrage: el.value }) });
  });
  racine.addEventListener('keydown', (ev) => { if (ev.key !== 'Enter' || !ev.target.matches?.('[data-image-adresse]')) return; const x = de(ev.target); if (x) { ev.preventDefault(); adresse(x); } });
  racine.addEventListener('click', (ev) => {
    const b = ev.target.closest?.('.choix-image button'), x = b && de(b); if (!x) return;
    if ('imagePrendre' in b.dataset) adresse(x); else if ('imageOter' in b.dataset) x.poser(x.place, null); else if (b.dataset.imageAussi) x.poser(b.dataset.imageAussi, { ...x.objet.images[x.place] });
  });
}
