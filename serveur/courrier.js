// Emails of the studio itself, such as the link that replaces a forgotten password. They leave through n8n, with its SMTP credential: the studio never sees the mailbox password.
const { T } = require('./langue');
const fs = require('fs'), crypto = require('crypto');
const { courrier } = require('./compilateur'), { dossierStudio, installer } = require('./publier');

module.exports = function courriers({ fichier, Erreur, mcp, adresseN8n }) {
  let etat = {}; try { etat = JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const garder = () => { fs.writeFileSync(`${fichier}.tmp`, JSON.stringify(etat, null, 1), { mode: 0o600 }); fs.renameSync(`${fichier}.tmp`, fichier); };
  const acces = async () => (await mcp.appeler('list_credentials', { type: 'smtp' })).data?.find((c) => c.type === 'smtp');
  const lisible = (e) => { throw e instanceof Erreur ? e : new Erreur(e.code === 401 ? 428 : 502, e.message === 'fetch failed' ? T`n8n ne répond pas. Vérifiez qu’il est démarré.` : e.message); };
  const actif = () => !!etat.actif;
  return {
    actif, async lire() { let a = null; try { a = !!(await acces()); } catch { /* n8n unavailable: unknown */ } return { actif: actif(), expediteur: etat.expediteur || '', acces: a }; },
    // Installed only when someone who administers the studio asks for it, never because a visitor filled in a form.
    async activer(c) {
      const expediteur = String(c.expediteur || '').trim(); if (expediteur.length > 254 || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(expediteur)) throw new Erreur(400, T`Indiquez l’adresse e-mail qui envoie ces messages.`);
      try {
        const a = await acces(); if (!a) throw new Erreur(409, T`n8n n’a pas encore d’accès SMTP. Ajoutez-le dans n8n, menu Credentials, puis revenez ici.`);
        etat.cle ||= crypto.randomBytes(24).toString('base64url'); const { projet, dossier } = await dossierStudio(mcp.appeler, etat.dossier); etat.dossier = dossier;
        etat.workflow = await installer(mcp.appeler, courrier(etat.cle, { id: a.id, name: a.name }, expediteur), { id: etat.workflow, projet, dossier, description: 'Envoie les e-mails du studio, comme le lien qui remplace un mot de passe oublié.', retenir: (id) => { etat.workflow = id; garder(); } });
      } catch (e) { lisible(e); }
      Object.assign(etat, { expediteur, actif: true }); garder(); return {};
    },
    async couper() { if (etat.workflow) await mcp.appeler('unpublish_workflow', { workflowId: etat.workflow }).catch((e) => { if (!/not found|introuvable|archiv|not (published|active)/i.test(e.message)) lisible(e); }); etat.actif = false; garder(); return {}; },
    async envoyer(m) {
      let r, j; try { r = await fetch(`${adresseN8n()}/webhook/studio/courrier__`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-studio-cle': etat.cle }, body: JSON.stringify(m), signal: AbortSignal.timeout(30000) }); j = await r.json(); } catch { j = null; }
      if (!r?.ok || !j?.ok) throw new Erreur(502, T`L’e-mail n’est pas parti. Vérifiez l’accès SMTP dans n8n.`);
    },
    oublier() { etat = {}; garder(); },
  };
};
