// Import depuis un autre système : reconnaît chaque fichier à son contenu, lit ses processus, et propose une application. Rien n'est enregistré ici.
const { T, langue } = require('../langue');
const { Illisible, decoder, lireZip, lireCab, lireXml, contenu, tous: tousXml } = require('./outils');
const { assembler } = require('./flux');
const nintex = require('./nintex'), bpmn = require('./bpmn'), pa = require('./power-automate'), k2 = require('./k2'), sp = require('./sharepoint'), infopath = require('./infopath');
const MAX_FLUX = 10, PAR_DEFAUT = 6, MAX_LUS = 60;

// Déplie les archives, sur deux niveaux : une solution Power Automate peut en contenir d'autres.
function deplier(fichiers, niveau = 0) {
  return fichiers.flatMap((f) => {
    const o = f.octets, zip = o[0] === 0x50 && o[1] === 0x4b, cab = o.toString('latin1', 0, 4) === 'MSCF'; if ((!zip && !cab) || niveau > 2) return [f];
    const dedans = zip ? lireZip(o) : lireCab(o);
    if (dedans.some((x) => /(^|\/)manifest\.xsf$/i.test(x.nom))) return [{ nom: f.nom, infopath: dedans }];
    if (dedans.some((x) => /^(word|xl|ppt|visio)\//.test(x.nom))) return [{ nom: f.nom, bureau: true }];
    return deplier(dedans.map((x) => ({ nom: x.nom, octets: x.octets, de: f.de || f.nom })), niveau + 1);
  });
}

function lireTout(fichiers) {
  const flux = [], ignores = [], textes = []; let formulaireNintex = false;
  const essayer = (nom, lire) => { if (flux.length >= MAX_LUS) return; try { flux.push(...lire()); } catch (e) { if (!(e instanceof Illisible) && !(e instanceof RangeError) && !(e instanceof TypeError)) throw e; if (!(e instanceof Illisible)) console.error('import :', e.stack); ignores.push({ nom, pourquoi: e instanceof Illisible ? e.message : T`Ce fichier a une forme que le studio ne sait pas lire.` }); } };
  const tous = deplier(fichiers), eparpille = tous.some((x) => x.octets && /(^|\/)manifest\.xsf$/i.test(x.nom)) || tous.some((x) => x.octets && /(^|\/)myschema\.xsd$/i.test(x.nom));
  if (eparpille) essayer('InfoPath', () => infopath.lire(tous.filter((x) => x.octets), fichiers.length === 1 ? fichiers[0].nom : 'Formulaire InfoPath'));
  for (const f of tous) {
    if (f.infopath) { essayer(f.nom, () => infopath.lire(f.infopath, f.nom)); continue; } if (f.bureau) { ignores.push({ nom: f.nom, pourquoi: T`C’est un document Office, pas un export de processus.` }); continue; }
    if (f.octets.length > 30e6 || (f.de && /\.(png|jpe?g|gif|dll|exe|ico|bmp|pdf)$/i.test(f.nom)) || (eparpille && /\.(xsf|xsd|xsl|xml)$/i.test(f.nom))) continue; textes.push({ nom: f.nom, de: f.de, s: decoder(f.octets) });
  }
  const regles = textes.filter((x) => sp.estRegles(x.s)), smos = textes.filter((x) => k2.estSmartObject(x.s)).flatMap((x) => { try { return [k2.smartObject(x.s)]; } catch { return []; } });
  // Une solution Power Automate garde le nom de ses flux à part, dans customizations.xml.
  const noms = new Map(textes.filter((x) => /<ImportExportXml[\s>]/.test(x.s.slice(0, 500))).flatMap((x) => { try { return tousXml(lireXml(x.s), 'Workflow'); } catch { return []; } }).map((w) => [contenu(w, 'JsonFileName').split('/').pop().toLowerCase(), w.a.Name]));
  for (const { nom, de, s } of textes) {
    const t = s.trimStart();
    if (t[0] === '{' || t[0] === '[') { let j = null; try { j = JSON.parse(t); } catch { /* pas du JSON */ } if (j && pa.reconnait(j)) essayer(nom, () => pa.lire(j, nom, noms.get(nom.split('/').pop().toLowerCase()))); else if (!de) ignores.push({ nom, pourquoi: T`Ce fichier JSON ne contient pas de flux Power Automate.` }); continue; }
    if (t[0] === '<') {
      if (sp.estRegles(t) || k2.estSmartObject(t)) { if (!de && textes.length === 1) ignores.push({ nom, pourquoi: T`Il accompagne un processus : déposez-le avec lui.` }); continue; }
      const base = nom.replace(/\.xoml.*$/i, ''), siennes = regles.filter((r) => r.nom.toLowerCase().startsWith(base.toLowerCase()));
      const lire = nintex.reconnait(t) ? () => nintex.lire(t, nom) : k2.reconnait(t) ? () => k2.lire(t, nom, smos) : sp.est2010(t) ? () => sp.lire2010(t, nom, (siennes.length ? siennes : regles).map((r) => r.s)) : sp.est2013(t) ? () => sp.lire2013(t, nom) : bpmn.reconnait(t) ? () => bpmn.lire(t, nom.split('/').pop()) : null;
      if (lire) { essayer(nom, lire); continue; } if (/Nintex\.Forms|<Form(Control|Layout)s?[\s>]/.test(t.slice(0, 5000))) formulaireNintex = true;
    }
    if (!de) ignores.push({ nom, pourquoi: formulaireNintex ? T`Les formulaires Nintex Forms ne sont pas encore lus. Importez le workflow : il apporte les colonnes de la liste.` : T`Le studio ne reconnaît pas ce format.` });
  }
  return { flux, ignores };
}

function importer(corps) {
  const fichiers = (Array.isArray(corps?.fichiers) ? corps.fichiers : []).slice(0, 20).map((f) => ({ nom: String(f?.nom || 'fichier').slice(0, 200), octets: Buffer.from(String(f?.contenu || ''), 'base64') })).filter((f) => f.octets.length);
  if (!fichiers.length) throw new Illisible(T`Choisissez un fichier à importer.`);
  const { flux, ignores } = lireTout(fichiers);
  if (!flux.length) throw new Illisible(ignores.length === 1 ? `${ignores[0].nom} : ${ignores[0].pourquoi}` : T`Le studio n’a trouvé aucun processus dans ces fichiers. Formats lus : Nintex for SharePoint (.nwf), Nintex K2 (.kspx, .kprx), Power Automate (.zip, .json), BPMN (.bpmn), SharePoint Designer (.xoml, .xaml) et InfoPath (.xsn).`);
  const voulus = Array.isArray(corps.choix) ? [...new Set(corps.choix.map(Number))].filter((i) => flux[i]).slice(0, MAX_FLUX) : flux.map((_, i) => i).slice(0, PAR_DEFAUT);
  if (!voulus.length) throw new Illisible(T`Gardez au moins un processus.`);
  const nom = voulus.length > 1 && fichiers.length === 1 ? fichiers[0].nom.split('/').pop().replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ') : '';
  const liste = flux.map((f, i) => ({ nom: f.nom, systeme: f.systeme, garde: voulus.includes(i) }));
  return { flux: liste, ignores, max: MAX_FLUX, ...assembler(voulus.map((i) => flux[i]), { nom: nom.slice(0, 60), langue: langue() }) };
}
module.exports = { importer, Illisible };
