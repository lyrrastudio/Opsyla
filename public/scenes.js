// Large pictures of the visual templates, drawn by code from the application's name: nothing to download, no rights to clear.
// The shades come from the application's color (classes z1 to z9, in riche.css).
export const graine = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
const L = 1200, H = 600, f1 = (x) => x.toFixed(1), chemin = (p) => `M${p.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L')}`;

// Ridges in the mist: the farthest is the lightest.
function horizon(n) {
  const sx = n(.58, .82) * L, sy = n(.3, .42) * H; let s = `<circle class="z-halo" cx="${f1(sx)}" cy="${f1(sy)}" r="190"/><circle class="z-halo" cx="${f1(sx)}" cy="${f1(sy)}" r="118"/><circle class="z-astre" cx="${f1(sx)}" cy="${f1(sy)}" r="58"/>`;
  for (let i = 0; i < 6; i++) {
    const base = H * (.5 + i * .085), a = 26 + i * 9, w = [1, 2, 3, 4, 5].map((k) => [k * n(.7, 1.3) * (1 + i * .12), n(0, 6.3), a * n(.5, 1.2) / k ** .8]);
    const p = Array.from({ length: 121 }, (_, j) => [(j / 120) * L, base + w.reduce((t, [fr, ph, am]) => t + Math.sin((j / 120) * 6.283 * fr + ph) * am, 0)]);
    s += `<path class="z${i + 1}" d="${chemin(p)}L${L} ${H}L0 ${H}Z"/>`;
  }
  return s;
}
// Two facades in perspective, window by window.
function facade(n) {
  const cx = n(.4, .5) * L; let s = '';
  const face = (x0, x1, h0, h1, cols, rangs, fond, clair) => {
    const p = (u, v) => { const x = x0 + (x1 - x0) * u, haut = h0[0] + (h1[0] - h0[0]) * u, bas = h0[1] + (h1[1] - h0[1]) * u; return [x, haut + (bas - haut) * v]; }, k = 1.9, fuite = (u) => (u * k) / (1 + u * (k - 1));
    s += `<path class="${fond}" d="${chemin([p(0, 0), p(1, 0), p(1, 1), p(0, 1)])}Z"/>`;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rangs; j++) {
      const a = fuite((i + .14) / cols), b = fuite((i + .86) / cols), c = (j + .2) / rangs, d = (j + .8) / rangs, t = n(0, 1);
      s += `<path class="${t > .93 ? 'z-lampe' : `z${clair + Math.floor(t * 3)}`}" d="${chemin([p(a, c), p(b, c), p(b, d), p(a, d)])}Z"/>`;
    }
  };
  face(cx, L + 80, [-140, 760], [150, 640], 13, 15, 'z4', 1); face(cx, -60, [-140, 760], [210, 620], 8, 15, 'z6', 4);
  return s;
}
// A veil of lines stretched between two curves.
function ruban(n) {
  const c = () => [n(.9, 1.7), n(0, 6.3), n(50, 120), n(.9, 2.4), n(0, 6.3), n(18, 60)], a = c(), b = c(), ya = H * n(.2, .42), yb = H * n(.58, .8), y = (q, y0, u) => y0 + Math.sin(u * 6.283 * q[0] * .6 + q[1]) * q[2] + Math.sin(u * 6.283 * q[3] * .6 + q[4]) * q[5];
  return Array.from({ length: 44 }, (_, i) => { const t = i / 43, p = Array.from({ length: 73 }, (_, j) => { const u = j / 72; return [u * L, y(a, ya, u) * (1 - t) + y(b, yb, u) * t]; }); return `<path class="z-fil" style="opacity:${(.16 + .7 * Math.abs(Math.sin(t * 3.3 + a[1]))).toFixed(2)}" d="${chemin(p)}"/>`; }).join('');
}
// Contour lines around two summits.
function relief(n) {
  let s = ''; for (const [cx, cy, m] of [[n(.62, .85) * L, n(.2, .5) * H, 17], [n(.05, .3) * L, n(.75, 1) * H, 11]]) {
    const w = [2, 3, 4, 5, 7].map((k) => [k, n(0, 6.3), n(.05, .16) / k ** .35]);
    for (let i = 1; i <= m; i++) { const p = Array.from({ length: 145 }, (_, j) => { const o = (j / 144) * 6.283, r = i * 34 * (1 + w.reduce((t, [k, ph, am]) => t + Math.sin(o * k + ph + i * .09) * am, 0)); return [cx + Math.cos(o) * r * 1.35, cy + Math.sin(o) * r]; }); s += `<path class="z-fil" style="opacity:${i % 4 ? '.34' : '.8'}" d="${chemin(p)}Z"/>`; }
  }
  return s;
}
// Large discs and arches, set on a grid.
function arches(n) {
  let s = ''; const c = 150; for (let x = 0; x < 8; x++) for (let y = 0; y < 4; y++) {
    const X = x * c, Y = y * c, q = Math.floor(n(0, 5)), k = 1 + Math.floor(n(0, 6)), m = 1 + Math.floor(n(0, 6)); s += `<path class="z${m}" d="M${X} ${Y}h${c + .5}v${c + .5}h-${c + .5}z"/>`;
    s += [`<path class="z${k}" d="M${X} ${Y + c}V${Y + 75}a75 75 0 0 1 150 0V${Y + c}z"/><path class="z${m}" d="M${X + 37} ${Y + c}V${Y + 75}a38 38 0 0 1 76 0V${Y + c}z"/>`, `<circle class="z${k}" cx="${X + 75}" cy="${Y + 75}" r="75"/>`, `<path class="z${k}" d="M${X} ${Y}h150a150 150 0 0 1-150 150z"/>`, `<path class="z${k}" d="M${X + 150} ${Y + 150}h-150a150 150 0 0 1 150-150z"/>`, `<circle class="z-lampe" cx="${X + 75}" cy="${Y + 75}" r="34"/>`][q];
  }
  return s;
}
// A ticked gauge between tubes, as in the studio.
function jauge(n) {
  const part = Math.round(n(26, 44)), tube = (x) => { const h = n(70, 230); return `<rect class="j-creux" x="${x}" y="160" width="62" height="280" rx="31"/><rect class="j-lit" x="${x}" y="${f1(440 - h)}" width="62" height="${f1(h)}" rx="31"/>`; };
  const traits = Array.from({ length: 60 }, (_, i) => `<rect class="${i < part ? 'j-lit' : 'j-gris'}" x="593" y="92" width="14" height="48" rx="7" transform="rotate(${i * 6} 600 300)"/>`).join('');
  return `${[70, 170, 270].map(tube).join('')}<circle class="j-haut" cx="600" cy="300" r="236"/>${traits}<circle class="j-haut" cx="600" cy="300" r="128"/><path class="j-coche" d="M548 302l36 36 70-76"/>${[870, 970, 1070].map(tube).join('')}`;
}
const SCENES = { horizon, facade, ruban, relief, arches, jauge };
const propre = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const adresseImage = (app, i) => `${app.base || `/app/${app.id}`}/image/${i.fichier}`;
const cadrage = (i) => (i.cadrage ? ` style="object-position:50% ${i.cadrage === 'haut' ? 0 : 100}%"` : '');
export const photo = (app, i) => `<img src="${propre(adresseImage(app, i))}" alt=""${cadrage(i)}>`;
// The template's picture, or the one chosen for this place.
export const tableau = (app, place, genre) => { const i = app.images?.[place]; return `<div class="a-image${i ? ' photo' : ''}">${i ? photo(app, i) : scene(genre, app.nom)}</div>`; };
export function scene(genre, nom) {
  const r = graine(`${genre}${nom}`), n = (a, b) => a + r() * (b - a); for (let i = 0; i < 4; i++) r();
  return `<svg class="a-scene s-${genre}" viewBox="0 0 ${L} ${H}" preserveAspectRatio="xMidYMid ${genre === 'jauge' ? 'meet' : 'slice'}" aria-hidden="true">${SCENES[genre](n)}</svg>`;
}
