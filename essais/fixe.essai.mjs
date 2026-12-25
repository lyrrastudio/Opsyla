import { v, fin, js, photo, aller, cliquer, pause, taille } from './banc.mjs';
const r = (s) => js(`const b = $('${s}').getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]`), bas = (y) => js(`window.scrollTo(0, ${y}); await pause(300); return scrollY`), large = () => js(`return document.documentElement.scrollWidth <= innerWidth`);
await aller('/ia'); await aller(''); await photo('f0');
await js(`document.querySelector('.maison').style.minHeight = '2400px'`); await bas(900); let t = await r('.tete'); v('home page: header visible', t[0] === 0 && t[1] < 90, t);
await aller('/catalogue'); await photo('f1'); v('arrival at the top', await js(`return scrollY`) === 0);
for (const [l, h] of [[1440, 900], [1280, 640]]) { await taille(l, h); await bas(1800); t = await r('.tete'); const n = await r('.rayonnage > nav'); v(`${l}x${h}: header and panel visible`, t[0] === 0 && n[0] >= t[1] && n[1] <= h, [t, n]); await photo(`f2-${l}`); v('width', await large()); }
await js(`$('.rayonnage > nav').scrollTop = 9999`); await pause(150); const d = await js(`return $('.rayonnage > nav').scrollTop`);
v('the panel scrolls on a small screen', d > 0, d);
await js(`$$('.rayonnage nav li a').at(-1).click()`); await pause(900); const s = await r('.rayonnage section h2'); v('change of department: title visible, panel in place', s[0] >= 60 && s[0] < 640 && Math.abs(await js(`return $('.rayonnage > nav').scrollTop`) - d) < 3, s); await photo('f3');
await taille(1440, 900); await bas(500); await cliquer('.moi summary'); await pause(200); await photo('f4'); v('account menu usable after scrolling', (await r('.carte-moi'))[0] > 0);
await aller('/catalogue/app/visites'); await bas(700); await photo('f5'); v('record: creation block under the header', (await r('.finir'))[0] >= (await r('.tete'))[1]);
await taille(1440, 480); await aller('/outils'); await bas(300); await photo('f6'); v('tools', (await r('.tete'))[0] === 0); await taille(1440, 900);
for (const [l, h] of [[1000, 800], [390, 844]]) { await taille(l, h); await aller('/catalogue'); await photo(`f7-${l}`); await bas(1800); await photo(`f8-${l}`); const n = await r('.tete nav'), c = await r('.choix-rayon'); v(`${l}: pages and choice visible`, n[0] >= 0 && c[0] >= n[1] && c[1] < 200, [n, c]); v('width', await large()); }
await js(`const s = $('.choix-rayon select'); s.value = 'immobilier'; s.dispatchEvent(new Event('change'))`); await pause(900); v('choice on a phone', await js(`return location.hash`) === '#/catalogue/immobilier'); await photo('f9');
fin();
