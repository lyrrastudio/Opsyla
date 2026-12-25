// Claude Code, already signed in on this computer: no tools, no access to the machine, one question and one JSON answer.
const { T } = require('./langue');
const { spawn } = require('child_process'), os = require('os');

function interroger({ systeme, texte, schema, documents = [] }) {
  return new Promise((ok) => {
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^CLAUDE(CODE$|_CODE_ENTRYPOINT)/.test(k)));
    const flux = documents.length > 0; // a document can only go through streamed input
    const p = spawn(process.env.CLAUDE_BIN || 'claude', ['-p', '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence', ...(flux ? ['--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose'] : ['--output-format', 'json']),
      '--model', process.env.STUDIO_MODELE || 'sonnet', '--system-prompt', systeme, '--json-schema', JSON.stringify(schema)], { env, cwd: os.tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '', err = '';
    const minuterie = setTimeout(() => { p.kill(); ok({ erreur: T`L’IA n’a pas répondu en cinq minutes. Essayez une demande plus courte.` }); }, 300000);
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
    p.on('error', () => { clearTimeout(minuterie); ok({ erreur: T`Claude Code est introuvable sur cet ordinateur.` }); });
    p.on('close', () => {
      clearTimeout(minuterie);
      try {
        const j = flux ? out.trim().split('\n').map((l) => JSON.parse(l)).filter((l) => l.type === 'result').pop() : JSON.parse(out);
        if (!j || j.is_error) throw new Error(String(j?.result || T`aucune réponse`).slice(0, 200));
        const u = j.usage || {};
        ok({ valeur: j.structured_output || JSON.parse(String(j.result).replace(/^[^{]*/, '').replace(/[^}]*$/, '')), entree: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), sortie: u.output_tokens || 0 });
      } catch (e) { console.error('claude', err.slice(0, 500), e.message); ok({ erreur: T`L’IA n’a pas pu répondre : ${e.message}` }); }
    });
    p.stdin.on('error', () => {});
    p.stdin.end(flux ? `${JSON.stringify({ type: 'user', message: { role: 'user', content: [...documents.map((d) => ({ type: d.type === 'application/pdf' ? 'document' : 'image', source: { type: 'base64', media_type: d.type, data: d.contenu } })), { type: 'text', text: texte }] } })}\n` : texte);
  });
}
module.exports = { interroger };
