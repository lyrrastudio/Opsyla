// The page at the root: what it says, what it opens, and the old studio links that still go through it.
import { v, fin, f, js, cdp, pause, taille, photo, cliquer, attendre, B } from './banc.mjs';
const ouvrir = async (u) => { await cdp('Page.navigate', { url: 'about:blank' }); await cdp('Page.navigate', { url: `${B}${u}` }); await pause(1200); };
let r = await fetch(`${B}/`); let t = await r.text(); v('the root answers without an account', r.status === 200 && t.includes('/presentation.js')); v('it carries nothing of the studio', !t.includes('/studio.js'));
r = await fetch(`${B}/?suite=/app/essai`, { redirect: 'manual' }); v('back from an application: the studio', r.status === 302 && r.headers.get('location') === '/studio?suite=/app/essai', r.headers.get('location'));
r = await fetch(`${B}/studio`); v('the studio has its own address', r.status === 200 && (await r.text()).includes('/studio.js'));
for (const langue of ['fr', 'en']) {
  await js(`document.cookie = 'langue=${langue}; path=/'`);
  for (const [l, h] of [[1440, 900], [1024, 768], [390, 844]]) {
    await taille(l, h); await ouvrir('/');
    const x = await js(`const hors = $$('.presente *').filter((e) => !e.closest('.mini') && e.getBoundingClientRect().width && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map((e) => e.className || e.tagName); const coupes = $$('.presente :is(a, button, h1, h2, h3, p, b, em, label, figcaption)').filter((e) => !e.closest('.mini') && e.clientWidth && getComputedStyle(e).display !== 'inline' && (e.scrollWidth > e.clientWidth + 1 || (getComputedStyle(e).overflow === 'hidden' && e.scrollHeight > e.clientHeight + 1))).map((e) => e.textContent.slice(0, 40)); return { large: document.documentElement.scrollWidth, hors, coupes, h1: $('h1').textContent, ecrans: $$('.vue .a').length, pas: $$('.chemin li').length, lang: document.documentElement.lang }`);
    v(`${langue} ${l}: nothing cut, nothing off screen`, x.large <= l && !x.hors.length && !x.coupes.length, x); v(`${langue} ${l}: two previews and a process`, x.ecrans === 2 && x.pas >= 4 && x.lang === langue, x);
    await photo(`racine-${langue}-${l}`); for (const s of ['voir-etapes', 'voir-apparence', 'voir-forces', 'voir-donnees']) { await js(`document.documentElement.style.scrollBehavior = 'auto'; document.getElementById('${s}').scrollIntoView()`); await pause(150); await photo(`racine-${langue}-${l}-${s}`); }
  }
}
await js(`document.cookie = 'langue=fr; path=/'`); await taille(1440, 900); await ouvrir('/');
const avant = await js(`return $('.resultat .chemin').textContent`); await cliquer('[data-exemple="1"]'); v('an example fills the field and changes the process', await js(`return $('#p-demande').value.startsWith('Un agent IA') && $('.resultat .chemin').textContent !== ${JSON.stringify(avant)} && $('[data-exemple="1"]').getAttribute('aria-pressed') === 'true'`) === true);
await js(`$('[data-modele=nuit]').scrollIntoView({ block: 'center' })`); await pause(700); await cliquer('[data-modele=nuit]'); v('a template changes the look', await js(`return !!$('.allure .m-nuit')`) === true);
await js(`scrollTo(0, 0)`); await pause(700); await cliquer('.tete-p nav a[href="#voir-donnees"]'); await pause(900); v('its own anchors stay on the page', await js(`return location.pathname === '/' && scrollY > 500`) === true);
await js(`$('#p-demande').value = 'Suivre les clés de nos locaux'; $('.ouverture form').requestSubmit()`); v('the sentence follows to the studio', await attendre(`location.pathname === '/studio' && $('textarea')?.value === 'Suivre les clés de nos locaux'`), await js(`return [location.href, $('textarea')?.value]`));
r = await f('POST', 'apps', { app: { nom: 'Essai lien', roles: ['Salarié'], tables: [{ id: 't', nom: 'Demandes', champs: [{ id: 'objet', nom: 'Objet', type: 'texte' }] }], ecrans: [{ id: 'a', nom: 'Accueil', blocs: [] }], processus: [] } });
await ouvrir(`/#${r.app.id}`); v('an old link still opens its application', await attendre(`location.pathname === '/studio' && location.hash === '#${r.app.id}' && $('.atelier')`), await js('return location.href')); await ouvrir('/#/catalogue'); v('and an old page too', await attendre(`location.pathname === '/studio' && $('.catalogue')`));
await js(`await fetch('/api/deconnexion', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })`); await ouvrir('/'); v('signed out: the page still shows', await js(`return !!$('.presente h1')`) === true); await ouvrir('/studio'); v('signed out: the studio asks to sign in, its logo leads back here', await attendre(`$('.porte a.enseigne[href="/"]')`));
fin();
