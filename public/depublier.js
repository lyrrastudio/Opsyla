// Takes one branch of an application offline. The other branches do not move, and nothing is erased.
import { esc } from './rendu.js';
import { T, $, api, dire, dialogue } from './commun.js';
import { occuper } from './pages.js';

// "suite" receives the application as the server now describes it.
export function depublier({ id, nom, branche, mode }, suite) {
  const d = dialogue(`<h2>${T`Dépublier la branche ${esc(branche)} ?`}</h2><p>${mode === 'test' ? T`« ${esc(nom)} » ne s’ouvrira plus depuis cette branche, et ses processus s’arrêtent dans n8n.` : T`« ${esc(nom)} » se ferme pour les utilisateurs de cette branche, et ses processus s’arrêtent dans n8n.`} ${T`Les autres branches ne changent pas.`}</p>
    <p>${T`Rien n’est effacé : les données, les versions et les utilisateurs restent. Vous pourrez la publier de nouveau quand vous voudrez.`}</p><p class="aide">${T`Un rappel déjà programmé par un dossier en cours peut encore partir.`}</p>
    <div class="fin"><button type="button" class="b" data-fin>${T`Annuler`}</button><button type="button" class="b fort" data-ok>${T`Dépublier`}</button></div>`);
  $('[data-ok]', d).onclick = (ev) => occuper(ev.target, T`En cours…`, async () => {
    const r = await api(`apps/${id}/depublier`, {}); d.close(); await suite(r);
    dire(r.autreN8n ? T`Branche ${branche} dépubliée. Ses processus sont dans un autre n8n : arrêtez-les là-bas.` : T`Branche ${branche} dépubliée.`);
  });
}
