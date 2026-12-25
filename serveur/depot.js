// The git repository of an application: a real bare repository, without a working copy. The application fits in a single file, application.json.
// The other files of a remote repository (README, CI…) are kept as they are.
const { T } = require('./langue');
const { execFile } = require('child_process'), fs = require('fs');
const FICHIER = 'application.json', SEP = '\x1f';

function git(dossier, args, { entree, delai = 30000, codes = [0] } = {}) {
  const env = { ...process.env, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', GIT_ALLOW_PROTOCOL: 'https:http:ssh:file', GIT_SSH_COMMAND: 'ssh -o BatchMode=yes -o ConnectTimeout=15' };
  for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) delete env[k];
  return new Promise((ok, non) => {
    const p = execFile('git', ['-c', 'core.hooksPath=/dev/null', ...(dossier ? ['--git-dir', dossier] : []), ...args], { env, timeout: delai, maxBuffer: 5e7 }, (e, out, err) => {
      if (e?.code === 'ENOENT') return non(new Error(T`Git est introuvable sur cet ordinateur. Installez-le pour garder des versions.`));
      if (e && !codes.includes(e.code)) return non(Object.assign(new Error(String(err || e.message).trim()), { git: true }));
      ok({ code: e?.code || 0, texte: out });
    });
    p.stdin.on('error', () => {}); p.stdin.end(entree || '');
  });
}
// Refusals from a remote server, in plain words.
function distant(e) {
  const m = e.message; if (!e.git) return e;
  if (/could not read Username|Authentication failed|Permission denied|terminal prompts disabled|HTTP 40[13]|403/i.test(m)) return new Error(T`Le dépôt distant refuse l’accès. Ce Mac doit y être connecté avec git : clé SSH, ou identifiants enregistrés par « gh auth login ».`);
  if (/not found|does not exist|does not appear to be a git repository|no such file/i.test(m)) return new Error(T`Ce dépôt distant est introuvable, ou ce Mac n’y a pas accès. Vérifiez l’adresse.`);
  if (/Host key verification/i.test(m)) return new Error(T`Ce serveur SSH n’est pas encore connu de ce Mac. Connectez-vous-y une première fois depuis le Terminal.`);
  if (/protected branch|GH006|GH013|hook declined/i.test(m)) return new Error(T`Le dépôt distant protège cette branche. Envoyez vos changements dans une autre branche, puis fusionnez-la là-bas.`);
  if (/non-fast-forward|fetch first|\[rejected\]/i.test(m)) return new Error(T`Le dépôt distant a changé entre-temps. Synchronisez de nouveau.`);
  if (/Could not resolve host|timed out|unable to access|Connection refused/i.test(m) || !m) return new Error(T`Le dépôt distant ne répond pas.`);
  return new Error(T`Git : ${m.replace(/\/\/[^/@\s]+@/g, '//').slice(0, 300)}`);
}
const nomValable = (n) => /^[A-Za-z0-9][A-Za-z0-9._/-]{0,49}$/.test(n) && !/\.\.|\/\/|\/$|\.$|\.lock(\/|$)|\/\./.test(n) && n !== 'HEAD';
// Never a password or a token in the address: it is written and displayed in clear text.
function adresseValable(u) {
  if (/^https?:\/\//.test(u)) { try { const x = new URL(u); return !x.username && !x.password; } catch { return false; } }
  return /^(ssh:\/\/)?[A-Za-z0-9._-]+@[A-Za-z0-9.-]+[:/][^\s:][^\s]*$/.test(u) || /^\/[^\s]+$/.test(u);
}

module.exports = function depot(dossier) {
  const g = (args, o) => git(dossier, args, o), ligne = async (args, o) => (await g(args, o)).texte.trim();
  const existe = () => fs.existsSync(`${dossier}/HEAD`);
  const tete = async (ref) => (await ligne(['rev-parse', '--verify', '--quiet', '--end-of-options', `${ref}^{commit}`], { codes: [0, 1, 128] })) || null;
  async function creer(branche) { fs.mkdirSync(dossier, { recursive: true, mode: 0o700 }); await git(null, ['init', '--quiet', '--bare', '-b', branche, dossier]); }
  async function lire(commit) { const r = await g(['cat-file', 'blob', `${commit}:${FICHIER}`], { codes: [0, 128] }); if (r.code) return null; try { return JSON.parse(r.texte); } catch { throw new Error(T`Le fichier application.json de cette version est illisible.`); } }
  const auteur = async () => { const n = await ligne(['config', 'user.name'], { codes: [0, 1] }), m = await ligne(['config', 'user.email'], { codes: [0, 1] }); return n && m ? [] : ['-c', `user.name=${n || 'Studio'}`, '-c', `user.email=${m || 'studio@localhost'}`]; };
  // Writes a version. "arbre": the starting tree, of which only application.json is replaced.
  async function ecrire(branche, app, message, parents, arbre) {
    const objet = await ligne(['hash-object', '-w', '--stdin'], { entree: `${JSON.stringify(app, null, 2)}\n` });
    const garde = arbre || parents[0] ? (await ligne(['ls-tree', arbre || `${parents[0]}^{tree}`])).split('\n').filter((l) => l && l.split('\t')[1] !== FICHIER) : [];
    const t = await ligne(['mktree'], { entree: `${[...garde, `100644 blob ${objet}\t${FICHIER}`].join('\n')}\n` });
    const c = await ligne([...await auteur(), 'commit-tree', t, ...parents.flatMap((p) => ['-p', p]), '-F', '-'], { entree: message });
    await poser(branche, c, parents[0]); return c;
  }
  // The old value is checked by git: two simultaneous writes do not overwrite each other.
  const poser = (branche, commit, ancien) => g(['update-ref', `refs/heads/${branche}`, commit, ancien || '0'.repeat(40)]);
  const ancetre = async (a, b) => (await ligne(['merge-base', a, b], { codes: [0, 1] })).split('\n')[0] || null;
  const ecart = async (a, b) => { const [avance, retard] = (await ligne(['rev-list', '--left-right', '--count', `${a}...${b}`])).split(/\s+/).map(Number); return { avance, retard }; };
  async function branches(prefixe) {
    return (await ligne(['for-each-ref', `--format=%(refname)%1f%(objectname)%1f%(committerdate:iso-strict)%1f%(contents:subject)`, prefixe])).split('\n').filter(Boolean).map((l) => { const [ref, commit, date, sujet] = l.split(SEP); return { nom: ref.slice(prefixe.length), commit, date, sujet }; }).filter((b) => b.nom !== 'HEAD');
  }
  async function historique(ref, max = 60) {
    return (await ligne(['log', `--max-count=${max}`, `--format=%H%x1f%P%x1f%an%x1f%aI%x1f%s%x1f%b%x1e`, ref])).split('\x1e').map((x) => x.trim()).filter(Boolean).map((l) => { const [commit, parents, qui, date, sujet, detail] = l.split(SEP); return { commit, fusion: parents.includes(' '), qui, date, sujet, detail: detail.trim() }; });
  }
  // The other files of the repository are merged by git itself.
  async function arbreFusionne(a, b) {
    const r = await g(['merge-tree', '--write-tree', '--name-only', '--allow-unrelated-histories', a, b], { codes: [0, 1] }), ls = r.texte.split('\n');
    const autres = r.code ? ls.slice(1, ls.indexOf('', 1)).filter((n) => n && n !== FICHIER) : [];
    if (autres.length) throw new Error(T`Ces fichiers du dépôt sont en conflit et ne se règlent pas dans le studio : ${[...new Set(autres)].join(', ')}.`);
    return ls[0];
  }
  const loin = (args, delai = 90000) => g(args, { delai }).catch((e) => { throw distant(e); });
  const recevoir = (url) => loin(['fetch', '--quiet', '--prune', '--no-tags', '--no-write-fetch-head', '--', url, '+refs/heads/*:refs/remotes/origin/*']);
  const envoyer = async (url, branche) => { await loin(['push', '--quiet', '--', url, `refs/heads/${branche}:refs/heads/${branche}`]); await g(['update-ref', `refs/remotes/origin/${branche}`, `refs/heads/${branche}`]); };
  const branchePrincipale = async (url) => /^ref: refs\/heads\/(\S+)\s+HEAD/m.exec((await loin(['ls-remote', '--symref', '--', url, 'HEAD'], 30000)).texte)?.[1] || null;
  async function renommer(de, vers) { await g(['branch', '-m', de, vers]); await g(['symbolic-ref', 'HEAD', `refs/heads/${vers}`]); }
  // A deleted branch can still be recovered from the repository, under refs/corbeille.
  async function supprimer(b) { const c = await tete(`refs/heads/${b}`); if (!c) return; await g(['update-ref', `refs/corbeille/${b}-${Date.now()}`, c]); await g(['update-ref', '-d', `refs/heads/${b}`, c]); }
  const oublierDistant = async () => { for (const b of await branches('refs/remotes/origin/')) await g(['update-ref', '-d', `refs/remotes/origin/${b.nom}`]); };
  return { dossier, existe, creer, tete, lire, ecrire, poser, ancetre, ecart, branches, historique, arbreFusionne, recevoir, envoyer, branchePrincipale, renommer, supprimer, oublierDistant };
};
Object.assign(module.exports, { nomValable, adresseValable });
