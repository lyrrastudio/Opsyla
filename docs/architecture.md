# Fonctionnement et code

[Retour à la présentation](../README.md) | [English](en/architecture.md)

## Du dessin à n8n

```mermaid
flowchart LR
  A[Description ou import] --> B[Dessin de l'application]
  B --> C[Aperçu et essai dans le navigateur]
  B --> D[Vérification]
  D --> E[Traduction sans IA]
  E --> F[MCP de n8n]
  F --> G[Tables et workflows]
  G <--> H[Application publiée]
```

Une application est un seul dessin : tables, écrans, règles et processus. `serveur/modele.js` le normalise et le vérifie, `serveur/compilateur.js` le traduit, `serveur/publier.js` l'envoie à n8n par son serveur MCP.

## Ce qui est créé dans n8n

Tout est rangé dans un dossier « Studio ».

| Élément | Nom ou rôle |
| --- | --- |
| Une table par table de l'application | `studio_<application>__<table>` |
| Une source partagée, dans un environnement qui n'a pas encore de lignes | `partage_<source>__<environnement>` |
| Table des tâches | `studio_<application>__taches__` |
| Table du suivi | `studio_<application>__journal__` |
| Table des appels à l'IA, si l'application a un agent | `studio_<application>__ia__` |
| Un workflow par processus | Les étapes dessinées, en nœuds n8n ordinaires |
| Des workflows de service | Lire les données, enregistrer un formulaire sans processus, modifier les données depuis la grille |

Les workflows utilisent des nœuds standard : Webhook, Data Table, If, Wait, Send Email, HTTP Request, Code et Respond to Webhook. Une tâche humaine met le workflow en attente ; la décision prise dans l'application le fait repartir.

Pour afficher les données, le studio demande une lecture à n8n et la partage entre toutes les personnes de l'application. Il relit n8n sans attendre après un envoi, une décision ou une correction, toutes les 5 secondes pendant les 3 minutes qui suivent, puis une fois par minute. Une modification faite directement dans n8n apparaît donc au bout d'une minute au plus. Ces lectures ne sont pas gardées dans l'historique d'exécution de n8n, sauf si elles échouent.

Une application publiée avec une version plus ancienne du studio affiche « À republier » : elle fonctionne, et la publier de nouveau lui donne les workflows de la version actuelle.

Publier de nouveau met à jour les mêmes workflows et remplace leurs nœuds. Une modification faite à la main dans n8n sur ces workflows est donc perdue à la publication suivante.

## Sécurité

- Sans réglage, le serveur n'écoute que sur `127.0.0.1`. [Sur un serveur](serveur.md), il exige une adresse https. Dans les deux cas, il refuse les demandes venues d'une autre adresse ou d'un autre site.
- L'accès à n8n est autorisé une fois sur la page de n8n (OAuth avec PKCE), puis gardé dans `donnees/`, exclu de git.
- Les mots de passe n8n sont transmis à n8n et ne sont pas gardés.
- Les clés des fournisseurs d'IA restent dans n8n.
- Les webhooks n'acceptent que les appels qui portent la clé du studio.
- En intégration et en production, les droits sont contrôlés par le serveur : une personne ne reçoit que les écrans et les dossiers de ses profils, et ne traite que ses tâches.
- Les droits de chaque application dans le studio sont contrôlés par le serveur à chaque demande.
- Les essais de mot de passe répétés sont freinés.
- Le lien d'un mot de passe oublié sert une seule fois, pendant une heure. Le studio n'en garde qu'une empreinte, et n8n ne garde pas l'exécution qui l'envoie.
- Une image prise à une adresse est copiée une fois. Les adresses du réseau interne sont refusées.

Pour signaler une faille, ouvrez un ticket qui demande un contact, sans donner les détails publiquement.

## Limites

- Un seul exemplaire du studio par dossier de données.
- Le studio agit dans n8n avec une seule autorisation, commune à toutes les personnes.
- La connexion au studio par SSO n'est pas prise en charge.
- Un compte retiré dans n8n garde sa session du studio jusqu'à sa fin, 12 heures au plus sans activité.
- Les documents envoyés restent dans `donnees/fichiers/`, et n8n en garde une copie dans l'historique d'exécution quand un agent les lit.
- La dictée est faite par le navigateur, qui peut envoyer le son à son éditeur.
- n8n limite le nombre de demandes : plusieurs publications de suite peuvent demander quelques minutes d'attente.
- Une longue liste s'affiche par 50 lignes. La recherche et les filtres portent sur toutes les lignes.
- Retirer un processus le dépublie dans n8n, sans l'effacer. Les tables ne sont jamais effacées.
- Une application n'a qu'une langue à la fois.

| Élément | Maximum par application |
| --- | --- |
| Tables | 12, de 40 champs chacune |
| Écrans | 20, de 30 blocs et 40 règles chacun |
| Processus | 20, de 150 étapes chacun |
| Profils | 12 |

## Fichiers

Le serveur est en JavaScript pour Node.js, sans dépendance. L'interface est en modules JavaScript natifs, sans étape de construction. Les noms de fichiers et les identifiants du code sont en français ; les commentaires sont en anglais.

| Emplacement | Contenu |
| --- | --- |
| `serveur/server.js` | Adresses de l'API et fichiers servis |
| `serveur/modele.js` | Forme d'une application et contrôles avant publication |
| `serveur/compilateur.js`, `serveur/publier.js`, `serveur/mcp.js` | Traduction et envoi à n8n |
| `serveur/acces.js`, `serveur/comptes.js`, `serveur/visible.js` | Connexion au studio, utilisateurs des applications, ce que chacun reçoit |
| `serveur/droits.js` | Qui consulte, modifie ou gère chaque application |
| `serveur/groupes.js`, `serveur/dossiers.js` | Groupes d'applications et comptes communs ; dossiers du studio |
| `serveur/sources.js` | Sources de données partagées dans un groupe : quelle table n8n pour quel environnement |
| `serveur/courrier.js`, `serveur/images.js` | Envoi des liens de mot de passe par n8n ; images choisies par la personne |
| `serveur/suivi.js`, `serveur/rangement.js` | Suivi des dossiers ; dupliquer, dépublier, archiver, supprimer |
| `serveur/versions.js`, `serveur/depot.js`, `serveur/fusion.js` | Branches, commandes git, comparaison et fusion |
| `serveur/ia.js`, `serveur/fournisseurs.js`, `serveur/ia-reglages.js`, `serveur/agent.js`, `serveur/claude-code.js` | Demandes à l'IA, fournisseurs, réglages, code des agents |
| `serveur/travaux.js`, `serveur/demandes.js` | Demandes à l'IA en arrière-plan ; leur historique |
| `serveur/lectures.js` | Lectures de n8n partagées et espacées |
| `serveur/sauvegardes.js`, `public/sauvegardes.js` | Sauvegarde de chaque nuit et restauration |
| `serveur/grille.js`, `serveur/classeur.js` | Lignes des tables, lecture Excel et CSV |
| `serveur/importer/` | Lecture des exports, un fichier par système |
| `public/presentation.js`, `public/presentation.css`, `public/vitrine.js`, `public/aiguillage.js` | Page de présentation, à la racine ; aperçus partagés avec le catalogue ; anciens liens renvoyés vers `/studio` |
| `public/studio.js`, `public/studio.css` | Éditeur, à l'adresse `/studio` |
| `public/rendu.js`, `public/riche.js`, `public/app.js` | Dessin des applications, dans l'aperçu et une fois publiées |
| `public/creation.js` | Formulaire de création, sur l'accueil et dans un groupe |
| `public/groupe.js`, `public/guichet.js` | Page parent d'un groupe ; connexion et mot de passe oublié |
| `public/groupes.js`, `public/utilisateurs.js`, `public/motdepasse.js`, `public/images.js`, `public/depublier.js` | Dans le studio : groupes, utilisateurs, demandes de mot de passe, choix des images |
| `public/modeles.css`, `public/scenes.js`, `public/polices/` | Caractère de chaque modèle visuel, images dessinées, polices |
| `public/calculs.js`, `public/vues.js` | Formules et lignes multiples, colonnes par statut et calendrier |
| `public/rangees.js` | Lignes et colonnes : `rang` et `largeur` (en douzièmes) d'un bloc, `dispo` pour les champs d'un formulaire. Rien n'est écrit tant que rien n'est disposé |
| `public/regles.js`, `public/regles-editeur.js` | Moteur des règles, partagé avec le serveur, et son éditeur |
| `public/catalogue.js`, `public/catalogue-apps.js` | Catalogue et applications prêtes à l'emploi |
| `public/grille.js`, `public/tableau.js` | Grille, import et export |
| `public/toile.js`, `public/disposition.js`, `public/simulateur.js` | Schéma, remise en forme, essai |
| `public/glisser.js` | Glisser-déposer des blocs, des champs et des écrans |
| `public/proposition.js` | Changements proposés par l'IA, écran avant et après |
| `public/accueil.js`, `public/pages.js`, `public/equipe.js`, `public/suivi.js`, `public/versions.js` | Accueil et pages du studio |
| `public/panneaux.js`, `public/panneaux.css` | Panneaux repliables, palette de blocs, version téléphone de l'éditeur |
| `public/relief.css`, `public/theme.js` | Thème du studio, chargé en dernier : couleurs, reliefs, mouvements ; choix clair ou sombre. Il ne touche pas aux applications |
| `public/en.js`, `public/langue.js` | Textes anglais et traduction |
| `Dockerfile`, `compose.serveur.yml` | Installation sur un serveur |
| `essais/`, `.github/workflows/essais.yml` | Essais automatiques, lancés à chaque envoi sur GitHub |
| `exemples/` | Dessins d'applications d'exemple |
| `marque/` | Logo |
| `donnees/` | Créé au démarrage, jamais dans git : applications, dépôts, comptes, documents, accès à n8n |

## Contribuer

1. Créez une branche à partir de `main`.
2. Gardez le projet sans dépendance.
3. Écrivez les commentaires et les messages de commit en anglais.
4. Écrivez les textes de l'interface en français dans le code, entre `` T`…` ``, et leur version anglaise dans `public/en.js`. Contrôlez avec `node serveur/traductions.js`.
5. Mettez à jour les deux versions de la documentation : `docs/` en français, `docs/en/` en anglais.
6. Lancez les essais avec `npm test`, ou quelques-uns seulement avec `npm test -- grille pages`. Il faut Node 22.12, git, openssl et Chrome ; si Chrome n'est pas trouvé, donnez son chemin dans la variable `CHROME`. Les essais utilisent un dossier vide, un n8n et une IA simulés : vos données et votre n8n ne sont pas touchés. Ajoutez un essai pour ce que vous changez.
7. Essayez votre changement sur une application en mode test. `node serveur/essais.js` déroule un essai de bout en bout sur l'application « Signalement d'incidents » publiée ; il demande un compte n8n et ajoute des dossiers d'essai.
8. Ouvrez une pull request qui dit ce qui change pour la personne qui utilise Opsyla.

Ne joignez jamais de clé, de mot de passe, d'export de client ni le contenu de `donnees/`.
