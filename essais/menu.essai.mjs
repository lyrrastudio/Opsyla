import { v, fin, js, cdp, photo, aller, cliquer, pause, taille, touche } from './banc.mjs';
const ouvert = () => js(`return $('.moi').open`);
await aller('/ia'); await aller(''); await photo('m1'); await cliquer('.moi summary'); await pause(250); await photo('m2'); v('open', await ouvert());
await cliquer([600, 860]); v('click elsewhere: closed', !(await ouvert()));
await js(`$('.moi summary').focus()`); await touche('Enter'); await pause(100); v('keyboard: open', await ouvert()); await touche('Tab'); v('first item', await js(`return document.activeElement.textContent`).then((t) => /Ouvrir n8n/.test(t))); await photo('m3');
await touche('Escape'); v('Escape: closed, back to the button', !(await ouvert()) && await js(`return document.activeElement.matches('.moi summary')`));
await cliquer('.moi summary'); await cliquer('[data-moi="detacher"]'); await pause(250); v('confirmation before unlinking', await js(`return !!$('dialog[open]')`) && !(await ouvert())); await cliquer('dialog [data-fin]');
for (const h of ['/catalogue', '/outils', '/importer']) { await aller(h); await cliquer('.moi summary'); await pause(150); v(`${h}`, await ouvert()); if (h === '/catalogue') await photo('m4'); }
await taille(390, 844); await aller(''); await cliquer('.moi summary'); await pause(250); await photo('m5'); v('phone without overflow', await js(`const b = $('.carte-moi').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth`));
await taille(1440, 900); await cliquer('.langues input[value="en"]'); await pause(1500); v('switch to English', await js(`return document.documentElement.lang`) === 'en'); await cliquer('.moi summary'); await pause(250); await photo('m6');
await cliquer('[data-moi="sortir"]'); await pause(1500); v('sign-out', /Sign in/.test(await js(`return $('h1').innerText`)));
fin();
