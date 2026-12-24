// Langue de la demande en cours : celle du studio (cookie « langue »), ou celle de l'application publiée.
const { AsyncLocalStorage } = require('async_hooks'), { traduire } = require('../public/langue.js');
const courante = new AsyncLocalStorage();
const langue = () => courante.getStore() || 'fr';
const T = (m, ...v) => traduire(langue())(m, ...v);
module.exports = { T, langue, avecLangue: (l, fn) => courante.run(l === 'en' ? 'en' : 'fr', fn) };
