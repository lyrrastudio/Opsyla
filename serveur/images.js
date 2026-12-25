// Pictures chosen for an application or a group. They come from someone's computer or from a web address; in both cases the studio keeps its own copy,
// so that pages never call another site and the picture survives if the original disappears.
const { T } = require('./langue');
const fs = require('fs'), path = require('path'), crypto = require('crypto'), net = require('net'), dns = require('dns');
const TYPES = [['image/png', 'png', /^\x89PNG\r\n/], ['image/jpeg', 'jpg', /^\xff\xd8\xff/], ['image/webp', 'webp', /^RIFF[\s\S]{4}WEBP/]];
const AU_PLUS = 8e6, NOM = /^[0-9a-f]{36}\.(png|jpg|webp)$/;

// The studio may run inside a company network: an address typed by someone must not let them read what only the server can reach.
const FERMES = new net.BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) FERMES.addSubnet(a, n, 'ipv4');
// IPv6: only global addresses (2000::/3), minus the ranges that wrap an IPv4 address or are kept for documentation.
const LARGES = new net.BlockList(), ENVELOPPES = new net.BlockList(); LARGES.addSubnet('2000::', 3, 'ipv6');
for (const [a, n] of [['2002::', 16], ['2001::', 23], ['2001:db8::', 32]]) ENVELOPPES.addSubnet(a, n, 'ipv6');
const publique = (ip) => (net.isIPv4(ip) ? !FERMES.check(ip, 'ipv4') : net.isIPv6(ip) && LARGES.check(ip, 'ipv6') && !ENVELOPPES.check(ip, 'ipv6'));

module.exports = function images({ dossier, Erreur, permise = publique }) {
  const refus = () => new Erreur(400, T`Cette adresse n’est pas accessible depuis Internet. Enregistrez l’image sur votre ordinateur, puis choisissez-la ici.`);
  const invalide = () => new Erreur(400, T`Cette adresse n’est pas valable. Exemple : https://www.exemple.fr/photo.jpg`);
  const muette = () => new Erreur(400, T`Aucune image n’a été reçue de cette adresse. Vérifiez-la, ou enregistrez l’image sur votre ordinateur.`);
  const lourde = () => new Erreur(413, T`Cette image dépasse 8 Mo.`);
  // Checked at the moment of connecting: a name cannot point somewhere else between the check and the call.
  const trouver = (hote, options, suite) => dns.lookup(hote, { ...options, all: true }, (e, l) => {
    if (e) return suite(e);
    if (!l.length || l.some((x) => !permise(x.address))) return suite(Object.assign(new Error('closed'), { ferme: true }));
    return options.all ? suite(null, l) : suite(null, l[0].address, l[0].family);
  });
  const chercher = (u) => new Promise((ok, non) => {
    const hote = u.hostname.replace(/^\[|\]$/g, ''); if (net.isIP(hote) && !permise(hote)) { non(refus()); return; }
    const q = require(u.protocol === 'https:' ? 'https' : 'http').get(u, { lookup: trouver, agent: false, headers: { accept: 'image/webp,image/png,image/jpeg', 'user-agent': 'Mozilla/5.0 (compatible; image fetcher)' } }, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.resume(); ok({ suite: r.headers.location }); return; }
      if (r.statusCode !== 200) { r.resume(); non(muette()); return; }
      if (Number(r.headers['content-length']) > AU_PLUS) { non(lourde()); q.destroy(); return; }
      const l = []; let n = 0;
      r.on('data', (d) => { n += d.length; if (n > AU_PLUS) { non(lourde()); q.destroy(); } else l.push(d); });
      r.on('end', () => ok({ octets: Buffer.concat(l) })); r.on('error', () => non(muette()));
    });
    const fin = setTimeout(() => q.destroy(new Error('slow')), 15000); q.on('close', () => clearTimeout(fin)); q.on('error', (e) => non(e.ferme ? refus() : muette()));
  });
  async function telecharger(brut) {
    let u; try { u = new URL(String(brut).trim()); } catch { throw invalide(); }
    for (let i = 0; i < 5; i++) {
      if (!/^https?:$/.test(u.protocol) || u.username || u.password) throw invalide();
      const r = await chercher(u); if (r.octets) return r.octets; try { u = new URL(r.suite, u); } catch { break; }
    }
    throw muette();
  }
  // "ou": the application's main identifier, or groupe.<id>. Recognized by its first bytes, never by its name or by what the site announces.
  function garder(ou, o) {
    if (o.length > AU_PLUS) throw lourde();
    const t = TYPES.find(([, , re]) => re.test(o.subarray(0, 16).toString('latin1'))); if (!t) throw new Erreur(400, T`Ce n’est pas une image PNG, JPEG ou WebP.`);
    const fichier = `${crypto.randomBytes(18).toString('hex')}.${t[1]}`, c = path.join(dossier, ou);
    fs.mkdirSync(c, { recursive: true, mode: 0o700 }); fs.writeFileSync(path.join(c, fichier), o, { mode: 0o600 }); return { fichier };
  }
  return {
    recevoir: async (ou, c) => garder(ou, c.adresse ? await telecharger(c.adresse) : Buffer.from(String(c.contenu || ''), 'base64')),
    lire(ou, nom) {
      const c = path.join(dossier, ou, nom); if (!NOM.test(nom) || !fs.existsSync(c)) throw new Erreur(404, T`Cette image n’existe plus.`);
      return { type: TYPES.find((t) => nom.endsWith(`.${t[1]}`))[0], octets: fs.readFileSync(c) };
    },
    // A duplicated application keeps its pictures, in its own folder.
    copier(de, vers) { const a = path.join(dossier, de); if (de !== vers && fs.existsSync(a)) fs.cpSync(a, path.join(dossier, vers), { recursive: true }); },
  };
};
module.exports.publique = publique;
