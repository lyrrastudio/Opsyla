// Formulas: rows, totals, percentages, loops and invalid input. No studio and no browser needed.
import * as K from '../public/calculs.js';
import { isDeepStrictEqual as egal } from 'node:util';
let ko = 0; const v = (q, recu, voulu) => { const ok = egal(recu, voulu); if (!ok) ko++; console.log(ok ? 'ok   ' : 'FAIL ', q, ok ? '' : JSON.stringify(recu)); };
const lignes = { id: 'art', type: 'lignes', total: 't', colonnes: [{ id: 'q', type: 'nombre' }, { id: 'p', type: 'nombre' }, { id: 't', type: 'nombre', formule: '{{q}} x {{p}}' }] };
const champs = [{ id: 'r', type: 'nombre' }, lignes, { id: 'ht', type: 'nombre', formule: '{{art}} * (1 - {{r}} %)' }, { id: 'ttc', type: 'nombre', formule: '{{ht}} * 1,2' }, { id: 'b1', type: 'nombre', formule: '{{b2}}+1' }, { id: 'b2', type: 'nombre', formule: '{{b1}}' }, { id: 'z', type: 'nombre', formule: '5/{{r}}' }];
const art = [{ q: '2', p: '10,5' }, { q: 3, p: 1 }, {}], rangees = K.verifierLignes(lignes, art);
v('rows computed, empty row removed', rangees, [{ q: 2, p: 10.5, t: 21 }, { q: 3, p: 1, t: 3 }]);
v('total of the rows', K.totalLignes(lignes, art), 24);
v('fields that depend on the rows', K.dependants(champs, ['art']).map((c) => c.id), ['ht', 'ttc']);
v('discount, tax, division; a loop gives nothing', K.completer(champs, { r: 10, art: rangees }), { r: 10, art: JSON.stringify(rangees), ht: 21.6, ttc: 25.92, z: 0.5 });
v('division by zero gives nothing', K.completer(champs, { r: 0 }), { r: 0, ht: 0, ttc: 0 });
v('no value, no result', K.completer(champs, {}), {});
v('a text in a number is refused', K.verifierLignes(lignes, [{ q: 'a' }]), undefined);
v('something other than rows gives no row', K.verifierLignes(lignes, 'x'), []);
for (const f of ['1+', '(2', 'a', '{{x}} {{y}}']) v(`invalid formula: ${f}`, K.lireFormule(f), null);
v('order of operations', K.lireFormule('2*(3+4)/7'), { op: '/', a: { op: '*', a: { n: 2 }, b: { op: '+', a: { n: 3 }, b: { n: 4 } } }, b: { n: 7 } });
v('x reads as a multiplication, not inside a name', K.lireFormule('{{prix_x}} x 2'), { op: '*', a: { champ: 'prix_x' }, b: { n: 2 } });
console.log(ko ? `${ko} FAILED` : 'All good'); process.exit(ko ? 1 : 0);
