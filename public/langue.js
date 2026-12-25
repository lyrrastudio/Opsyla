// French and English. The French text is the key: T`Bonjour ${nom}` looks up "Bonjour {0}" in en.js, and stays in French if it is missing.
import { EN } from './en.js';
export const LANGUES = { fr: 'Français', en: 'English' };
export const PAYS = { fr: 'fr-FR', en: 'en-GB' };
export const cle = (m) => (typeof m === 'string' ? m : m.map((s, i) => (i ? `{${i - 1}}${s}` : s)).join(''));
export const traduire = (langue) => (m, ...v) => { const k = cle(m); return ((langue === 'en' && EN[k]) || k).replace(/\{(\d)\}/g, (_, i) => v[i] ?? ''); };
