// Contenu d'exemple pour montrer les modèles visuels : jamais enregistré, jamais envoyé à n8n.
import { T, LANGUE } from './commun.js';
import { traduire } from './langue.js';
import { completer, verifierLignes } from './calculs.js';
const MOTIFS = [T`Client`, T`Chantier`, T`Formation`];
export const EXEMPLE = {
  id: 'exemple', nom: T`Véhicules de service`, couleur: '#1f6b75', format: 'web', langue: LANGUE, roles: [T`Salarié`, T`Responsable du parc`],
  tables: [{ id: 'trajets', nom: T`Trajets`, champs: [{ id: 'destination', nom: T`Destination`, type: 'texte' }, { id: 'depart', nom: T`Départ`, type: 'date' }, { id: 'motif', nom: T`Motif`, type: 'choix', options: MOTIFS }, { id: 'km', nom: T`Kilomètres`, type: 'nombre' }] }],
  ecrans: [
    { id: 'accueil', nom: T`Accueil`, roles: [], regles: [], blocs: [
      { id: 'a', type: 'titre', texte: T`Où allez-vous ?` }, { id: 'b', type: 'texte', texte: T`Réservez une voiture, le responsable du parc vous répond.` }, { id: 'e', type: 'bouton', texte: T`Réserver`, vers: 'reserver' },
      { id: 'c', type: 'chiffre', texte: T`Trajets prévus`, table: 'trajets', calcul: 'nombre', champ: '', filtre: '', unite: '' }, { id: 'd', type: 'chiffre', texte: T`Distance totale`, table: 'trajets', calcul: 'somme', champ: 'km', filtre: '', unite: 'km' }, { id: 'm', type: 'chiffre', texte: T`Distance moyenne`, table: 'trajets', calcul: 'moyenne', champ: 'km', filtre: '', unite: 'km' },
      { id: 'g', type: 'graphique', texte: T`Distance par motif`, table: 'trajets', vue: 'barres', groupe: 'motif', calcul: 'somme', champ: 'km', filtre: '', unite: 'km' },
      { id: 'f', type: 'liste', texte: T`Prochains trajets`, table: 'trajets', champs: [], vue: 'cartes', filtre: '' }] },
    { id: 'reserver', nom: T`Réserver`, roles: [], regles: [], blocs: [{ id: 'k', type: 'formulaire', texte: '', table: 'trajets', champs: [], processus: '', action: '' }] }, { id: 'suivi', nom: T`Suivi`, roles: [], regles: [], blocs: [{ id: 'n', type: 'liste', texte: '', table: 'trajets', champs: [], vue: 'tableau', filtre: '' }] },
  ],
  processus: [],
};
const VILLES = ['Lyon', 'Nantes', 'Strasbourg', 'Bordeaux', 'Lille', 'Annecy', 'Rennes'], ETATS = (T) => [T`Accepté`, T`Accepté`, T`Refusé`, T`Accepté`, T`En attente`, T`En attente`, T`Nouveau`], NOMBRES = [466, 384, 490, 585, 225, 540, 350];
export function donneesExemple(app) {
  const il = (jours) => new Date(Date.now() - jours * 864e5).toISOString(), jour = (jours) => il(-jours).slice(0, 10);
  const articles = (c, i) => verifierLignes(c, [0, 1, 2].slice(0, 1 + (i % 3)).map((j) => Object.fromEntries(c.colonnes.map((k) => [k.id, { nombre: [2, 5, 1][j] * (/prix|co[uû]t|price|tarif/i.test(k.nom) ? 24 : 1), date: jour(j + 2) }[k.type] ?? T`Exemple ${j + 1}`]))));
  const ligne = (t, i) => completer(t.champs, {
    ...Object.fromEntries(t.champs.map((c, k) => [c.id, {
      nombre: /ann[ée]e|exercice/i.test(c.nom) ? new Date().getFullYear() - (i % 3) : /%|taux|remise|rate|discount/i.test(c.nom) ? [5, 10, 0, 20][i % 4] : NOMBRES[i], date: jour(4 + i * 3), ouinon: i % 2 === 1, choix: c.options?.[(i * 2) % 3 % (c.options.length || 1)] || '',
      fiche: T`Exemple ${1 + (i % 3)}`, fichier: c.signature ? 'x/signature.png' : 'x/document.pdf', long: T`Texte d’exemple`, lignes: c.type === 'lignes' ? articles(c, i) : null,
    }[c.type] ?? (app === EXEMPLE ? VILLES[i] : k ? T`Texte` : T`Exemple ${i + 1}`)])),
    id: i + 1, auteur: ['Camille Roy', 'Dominique Petit', 'Sacha Morel'][i % 3], statut: ETATS(traduire(app.langue))[i], createdAt: il([38, 27, 20, 13, 8, 3, 0.4][i]),
  });
  return { tables: Object.fromEntries(app.tables.map((t) => [t.id, VILLES.map((_, i) => ligne(t, i))])), taches: [], journal: [] };
}
