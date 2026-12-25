// Language of the current request: the studio's ("langue" cookie), or that of the published application.
const { AsyncLocalStorage } = require('async_hooks'), { traduire } = require('../public/langue.js');
const courante = new AsyncLocalStorage();
const langue = () => courante.getStore() || 'fr';
const T = (m, ...v) => traduire(langue())(m, ...v);
module.exports = { T, langue, avecLangue: (l, fn) => courante.run(l === 'en' ? 'en' : 'fr', fn) };
