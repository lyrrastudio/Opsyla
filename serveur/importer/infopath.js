// Formulaire InfoPath : le schéma donne les champs, la vue donne les libellés et les choix. Il n'a pas de processus.
const { T } = require('../langue');
const { lireXml, enfants, tous, brut, espacer, decoder, Illisible } = require('./outils');
const { Flux, court } = require('./flux');
const TYPES = { string: 'texte', date: 'date', dateTime: 'date', double: 'nombre', integer: 'nombre', decimal: 'nombre', int: 'nombre', boolean: 'ouinon', base64Binary: 'fichier', anyURI: 'texte' };
const local = (s) => String(s || '').split(':').pop();

function lireInfoPath(fichiers, source) {
  const texte = (motif) => fichiers.filter((x) => motif.test(x.nom.split('/').pop())).map((x) => decoder(x.octets)), schema = texte(/^myschema\.xsd$/i)[0] || texte(/\.xsd$/i)[0];
  if (!schema) throw new Illisible(T`Ce modèle InfoPath ne contient pas son schéma.`);
  const f = new Flux({ nom: source.split('/').pop().replace(/\.[^.]+$/, '').replace(/_+/g, ' ').replace(/^(manifest|myschema)$/i, 'InfoPath'), systeme: 'InfoPath' }); f.formulaire = true;
  const defs = new Map(enfants(lireXml(schema).e[0], 'element').filter((e) => e.a.name).map((e) => [e.a.name, e])), vues = new Map();

  for (const v of texte(/^view\d*\.xsl$/i)) {
    let dernier = '', entete = '';
    (function voir(e) {
      const lien = local((e.a.binding || '').split('/').pop());
      if (lien && defs.has(lien) && !/^(ExpressionBox|Button)$/.test(e.a.xctname || '')) {
        const c = vues.get(lien) || { nom: '', options: [], long: false }; vues.set(lien, c);
        if (!c.nom) c.nom = entete || dernier; dernier = ''; if (e.a.xctname !== 'OptionButton') entete = '';
        if (e.a.xctname === 'OptionButton' && e.a.onValue) c.options.push(e.a.onValue);
        if (/multiline|RichText/i.test(e.a.xctname || '')) c.long = true;
        for (const o of tous(e, 'option')) { const x = brut(o.t || o.a.value); if (x && !/[{}]|^(s[ée]lectionne|select|choisi|choose|--)/i.test(x)) c.options.push(x); }
        return;
      }
      if (!/^(attribute|if|value-of|script|style|option)$/.test(e.n) && brut(e.t)) dernier = brut(e.t + (/^\s*\*?\s*$/.test(e.e[0]?.t || 'x') ? '*' : '')); if (/^(h\d|label)$/.test(e.n) && brut(e.t)) entete = dernier;
      e.e.forEach(voir);
    })(lireXml(v));
  }
  const cites = new Set([...defs.values()].flatMap((e) => tous(e, 'element').map((x) => local(x.a.ref)))), racine = defs.get('myFields') || [...defs.values()].find((e) => !cites.has(e.a.name) && tous(e, 'element').length), vus = new Set();
  if (!racine) throw new Illisible(T`Ce modèle InfoPath ne contient aucun champ.`);
  (function descendre(e) {
    if (vus.has(e)) return; vus.add(e);
    for (const x of tous(e, 'element')) {
      const nom = local(x.a.ref) || x.a.name, d = defs.get(nom) || x; if (!nom) continue;
      if (tous(d, 'element').some((y) => local(y.a.ref) === 'Person')) { f.champ(nom, { nom: espacer(nom), type: 'texte', saisie: true }); vus.add(defs.get('Person')); continue; }
      if (nom === 'Person') continue;
      if (x.a.maxOccurs === 'unbounded') { f.dire('complete', T`Tableau « ${espacer(nom)} »`, T`Un formulaire du studio n’a pas de lignes répétées. Créez une seconde table pour ces lignes : ${tous(d, 'element').map((y) => espacer(local(y.a.ref) || y.a.name)).join(', ') || espacer(nom)}.`); continue; }
      if (tous(d, 'element').length) { descendre(d); continue; }
      const v = vues.get(nom) || { nom: '', options: [] }, brutType = local(d.a.type || tous(d, 'extension')[0]?.a.base || tous(d, 'restriction')[0]?.a.base || 'string'), base = brutType.replace(/^required/, '').replace(/^./, (c) => c.toLowerCase());
      let type = TYPES[base] || TYPES[brutType] || 'texte'; const options = [...new Set(v.options)], propre = v.nom.replace(/[\s*:]+$/, '');
      if (tous(d, 'any').length) type = v.long ? 'long' : 'texte'; if (type === 'texte' && v.long) type = 'long'; if (type === 'texte' && options.length > 1) type = 'choix';
      f.champ(nom, { nom: court(propre.length > 1 && propre.length <= 60 ? propre : espacer(nom), 60), type, options: type === 'choix' ? options : [], saisie: true, requis: /^required/.test(brutType) || /\*\s*:?\s*$/.test(v.nom) });
    }
  })(racine);
  if (fichiers.some((x) => /\.(dll|cs|js|vbs|xsf)$/i.test(x.nom)) && fichiers.some((x) => /\.xsf$/i.test(x.nom) && /<([\w-]+:)?(rule|calculatedField|errorCondition)[\s>]/.test(decoder(x.octets)))) f.dire('complete', T`Règles du formulaire`, T`Les calculs, les règles et les contrôles de saisie d’InfoPath ne sont pas repris. Refaites ceux dont vous avez besoin dans « Règles ».`);
  f.dire('complete', T`Processus`, T`InfoPath ne décrit que le formulaire. L’envoi enregistre la demande : ajoutez un processus, ou importez aussi celui qui allait avec.`);
  return [f];
}
module.exports = { lire: lireInfoPath };
