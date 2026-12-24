// Dictée et écoute avec les moyens du navigateur. Les boutons n'apparaissent que là où elles existent.
import { PAYS } from './langue.js';
const Reco = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const dictee = () => !!Reco(), ecoute = () => 'speechSynthesis' in globalThis;
let encours = null;
// Ajoute le texte dicté à la fin du champ. Un second appui arrête.
export function dicter(champ, bouton, langue, dire) {
  if (encours) { encours.stop(); return; }
  const r = new (Reco())(), avant = champ.value.trim(); r.lang = PAYS[langue]; r.interimResults = true; r.continuous = true; encours = r;
  bouton.setAttribute('aria-pressed', 'true');
  r.onresult = (ev) => { champ.value = [avant, [...ev.results].map((x) => x[0].transcript.trim()).join(' ')].filter(Boolean).join(' '); champ.dispatchEvent(new Event('input', { bubbles: true })); };
  r.onerror = (ev) => { if (!['aborted', 'no-speech'].includes(ev.error)) dire(ev.error); };
  r.onend = () => { encours = null; bouton.setAttribute('aria-pressed', 'false'); };
  r.start();
}
export function lire(texte, langue) {
  const s = globalThis.speechSynthesis; if (s.speaking) { s.cancel(); return; }
  const u = new SpeechSynthesisUtterance(texte); u.lang = PAYS[langue]; s.speak(u);
}
