// Reading an application's data costs one n8n execution. The same reading serves everybody who has the application open,
// and it is only done again when something may have changed: often just after a change made through Opsyla, rarely when all is quiet.
const crypto = require('crypto');
const SUITE = 6e3, ACTIVITE = 180e3; // the process answers at once, then may go on for a while in n8n
const DELAIS = { suite: 400, activite: 5e3, calme: 60e3 }, OUBLI = 600e3;

module.exports = function lectures({ maintenant = Date.now, delais = DELAIS } = {}) {
  const vives = new Map(), marques = new Map();
  const marque = (racine) => { if (!marques.has(racine)) marques.set(racine, { tour: 0, le: -Infinity }); return marques.get(racine); };
  const limite = (m) => { const d = maintenant() - m.le; return d < SUITE ? delais.suite : d < ACTIVITE ? delais.activite : delais.calme; };

  // "racine": the application, whatever its branch. "cle": what makes an older reading worthless, such as a new publication.
  // "age": the oldest acceptable reading, in milliseconds. 0 always asks n8n.
  async function lire({ ref, racine, cle, charger, age = Infinity }) {
    const t = maintenant(), m = marque(racine); for (const [k, x] of vives) if (t - x.vu > OUBLI && !x.cours) vives.delete(k);
    let x = vives.get(ref); if (x?.cle !== cle) vives.set(ref, x = { cle }); x.vu = t;
    const bonne = (l) => l && l.tour === m.tour && t - l.debut <= Math.min(age, limite(m)) && (age > 0 || l.debut > t);
    if (bonne(x.lue)) return x.lue; if (x.cours && bonne(x.cours)) return x.cours.promesse;
    const partir = () => {
      const l = { debut: maintenant(), tour: m.tour };
      l.promesse = charger().then((donnees) => (x.lue = { debut: l.debut, tour: l.tour, donnees, etiquette: crypto.createHash('sha256').update(JSON.stringify(donnees)).digest('base64url').slice(0, 22) })).finally(() => { if (x.cours === l) x.cours = null; });
      x.cours = l; return l.promesse;
    };
    // A reading that started too early to be right: a single one follows it, for all those who are waiting.
    if (x.cours) return (x.suite ||= x.cours.promesse.catch(() => {}).then(() => { x.suite = null; return partir(); }));
    return partir();
  }
  return { lire, remuer(racines) { for (const r of racines) { const m = marque(r); m.tour++; m.le = maintenant(); } }, vider: () => vives.clear() };
};
