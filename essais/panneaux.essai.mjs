// The editor's panels: folding, the request drawer, the palette, the view kept on return, and the phone version.
import { v, fin, js, photo, aller, cliquer, pause, taille, f, attendre, modele, cdp, centre } from './banc.mjs';
const M = modele('achats'), P = M.processus[0], s0 = P.liens.find((l) => l.de === 'ia1')?.vers; // without the AI step, which needs a credential
P.noeuds = P.noeuds.filter((x) => x.id !== 'ia1'); P.liens = P.liens.filter((l) => l.de !== 'ia1').map((l) => (l.vers === 'ia1' ? { ...l, vers: s0 } : l));
let r = await f('POST', 'apps', { app: M }); const id = r.app.id; v('application', !!id, r);
const large = (s) => js(`return Math.round($('${s}')?.getBoundingClientRect().width || 0)`), vu = (s) => js(`const e = $('${s}'); return !!e && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden'`);
const dedans = () => js(`const p = $('.plan').getBoundingClientRect(), l = $$('.plan .noeud').map((x) => x.getBoundingClientRect()); return l.length > 2 && l.every((b) => b.left >= p.left - 1 && b.right <= p.right + 1 && b.top >= p.top - 1 && b.bottom <= p.bottom + 1)`);
const deborde = () => js(`return document.documentElement.scrollWidth - innerWidth`);

await aller(id); await photo('p-deux'); v('whole diagram on opening', await dedans());
// The chosen view comes back with its diagram.
await cliquer('[data-vue=processus]'); await pause(300); v('process view', !(await vu('.scene')) && await dedans()); await aller(''); await aller(id);
v('process view on return', await js(`return $('[data-vue=processus]').getAttribute('aria-pressed')`) === 'true' && !(await vu('.scene'))); v('diagram visible on return', await dedans()); await photo('p-retour');
await cliquer('[data-vue=ecran]'); await aller(''); await aller(id); v('screen view on return', await vu('.scene') && !(await vu('.atelier'))); await cliquer('[data-vue=deux]'); await pause(300); v('diagram framed after the screen view', await dedans());

// Panels.
let avant = await large('.centre'); await cliquer('[data-bord=gauche]'); await pause(300); v('left folded', !(await vu('.gauche')) && await vu('.rail.g') && await large('.centre') > avant + 180);
await cliquer('[data-bord=droite]'); await pause(300); v('right folded', !(await vu('.droite')) && await vu('.rail.d') && await large('.centre') > avant + 420); v('diagram framed again', await dedans()); await photo('p-replie');
await cliquer('.cadre [data-bloc]'); v('the rail announces the settings', await js(`return $('.s').classList.contains('choix-regle')`)); await cliquer('[data-rail=droite]'); await pause(200); v('settings of the block', await vu('.droite') && await js(`return $('.droite').innerText.length > 40`));
await cliquer('[data-bord=droite]'); await cdp('Page.reload'); await attendre(`$('.s .plan')`); await pause(500); v('choice kept', !(await vu('.gauche')) && !(await vu('.droite')));
await cliquer('[data-rail=app]'); await pause(300); v('application settings from the rail', await vu('.fiche-app') && !(await vu('.bord.d')) && !(await vu('.rail.d'))); await cliquer('[data-vue=deux]');
// The request to the AI.
await cliquer('[data-rail=assistant]'); await pause(200); v('request opened from the rail', await vu('.gauche') && await js(`return document.activeElement.id`) === 'modif'); await photo('p-demande');
await cliquer('.assistant-b'); v('request folded', !(await vu('#modif')) && await js(`return $('.assistant-b').getAttribute('aria-expanded')`) === 'false'); await cliquer('[data-bord=droite]');
// The palette.
await cliquer('.arbre [data-ecran]'); await pause(200); v('one drawing per block', await js(`return $$('.palette [data-geste=plus-bloc] svg').length === 8 && $$('.palette [data-geste=plus-bloc] svg').every((x) => x.children.length)`)); await photo('p-palette');
avant = await js(`return $$('[data-choix-bloc]').length`); await cliquer('.palette [data-type=graphique]'); await pause(300); v('block added', await js(`return $$('[data-choix-bloc]').length`) === avant + 1); await js(`$('[data-a=annuler]').click()`); await pause(900);
v('no text under 12 pixels', (r = await js(`return [...new Set($$('.s *:not(.cadre *, .noeud *, svg *)').filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.className + ' ' + e.textContent.trim().slice(0, 20) + ' ' + getComputedStyle(e).fontSize))]`)).length === 0, r);

// Medium screen: no sideways scrolling, one panel at a time.
await taille(900, 800); await pause(400); v('medium: nothing sticks out', await deborde() <= 0, await deborde()); v('medium: one panel', await vu('.droite') && !(await vu('.gauche'))); await photo('p-moyen');
await cliquer('[data-bord=gauche]'); await pause(200); v('medium: the other one', await vu('.gauche') && !(await vu('.droite')));

// Phone.
await taille(390, 844); await pause(500); v('phone: nothing sticks out', await deborde() <= 0, await deborde()); await photo('t-ecran');
v('phone: the preview fills the screen', await large('.cadre') > 360 && await js(`return $('.cadre').style.transform`) === ''); v('phone: no building tools', !(await vu('.droite')) && !(await vu('.bord')) && !(await vu('.barre-scene .formats')));
v('phone: publishing is there', await vu('[data-a=publier]') && await js(`const b = $('[data-a=publier]').getBoundingClientRect(); return b.right <= innerWidth && b.height >= 36`));
await js(`const n = $$('.cadre [data-vers]').find((x) => x.offsetWidth); n?.click()`); await pause(400); v('phone: the application can be tried', await js(`return !$('.cadre [data-choisi]')`));
await cliquer('[data-vue=processus]'); await pause(500); v('phone: process', await vu('.plan') && !(await vu('.scene')) && !(await vu('.ajout'))); await photo('t-processus');
const place = () => js(`return $('.plan .noeud:nth-of-type(2)').style.left`), ou = await place(); await cliquer(await centre('.plan .noeud:nth-of-type(2)')); await pause(300); v('phone: a step tells its content', await js(`return $('.detail-n span')?.textContent.length > 2`)); v('phone: a step does not move', await place() === ou); await photo('t-etape');
await cliquer('[data-vue=plan]'); await pause(300); v('phone: contents', await vu('.arbre') && await vu('.note-petit') && !(await vu('[data-plus]')) && !(await vu('.centre'))); await photo('t-contenu');
await cliquer('.assistant-b'); await pause(200); v('phone: request to the AI', await vu('#modif')); await photo('t-demande'); await cliquer('.assistant-b');
await cliquer('.arbre li:nth-child(2) [data-ecran]'); await pause(300); v('phone: a screen opens', await vu('.scene') && await js(`return $('[data-vue=ecran]').getAttribute('aria-pressed')`) === 'true');
await cliquer('[data-vue=plan]'); await cliquer('.arbre [data-choix-table]'); await pause(900); v('phone: data', await vu('.tableur') && await deborde() <= 0, await deborde()); await photo('t-donnees');
await cliquer('[data-vue=plan]'); await pause(200); await cliquer('.bas-arbre button'); await pause(500); v('phone: settings', await vu('.fiche-app') && await deborde() <= 0, await deborde()); await photo('t-reglages');
await cliquer('[data-vue=ecran]'); await pause(300); v('phone: back to the screen', await vu('.scene'));
await cliquer('[data-a=publier]'); v('phone: published', await attendre(`$('dialog[open] a.fort')`)); await photo('t-publiee'); await js(`$('dialog [data-fin]').click()`);
await taille(1440, 900); await pause(500); v('back to a wide screen', await vu('.scene') && await vu('.atelier') && await vu('.droite'));

// An empty list of groups shows how to begin; the look follows the computer until someone chooses.
await aller('/groupes'); await photo('p-groupes'); v('empty groups', await vu('.page-vide svg')); await cliquer('.page-vide [data-g=creer]'); v('first group', await attendre(`$('dialog[open]')`)); await js(`$('dialog').close()`);
v('light until someone chooses', await js(`return document.documentElement.dataset.theme`) === 'clair'); await js(`localStorage.setItem('apparence', 'auto'); location.reload()`); await pause(900); v('look of the computer', await js(`return document.documentElement.dataset.theme`) === 'auto'); await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }); await aller(id); await photo('p-sombre'); await taille(390, 844); await pause(400); await photo('t-sombre');
fin();
