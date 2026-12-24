// Français et anglais. Le texte français sert de clé : T`Bonjour ${nom}` cherche « Bonjour {0} » dans en.js, et reste en français s'il manque.
import { EN } from './en.js';
export const LANGUES = { fr: 'Français', en: 'English' };
export const PAYS = { fr: 'fr-FR', en: 'en-GB' };
export const cle = (m) => (typeof m === 'string' ? m : m.map((s, i) => (i ? `{${i - 1}}${s}` : s)).join(''));
export const traduire = (langue) => (m, ...v) => { const k = cle(m); return ((langue === 'en' && EN[k]) || k).replace(/\{(\d)\}/g, (_, i) => v[i] ?? ''); };
