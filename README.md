<p><img src="marque/opsyla-logo.svg" alt="Opsyla" height="64"></p>

# Opsyla

*Describe an application, adjust it on screen, and publish its processes to your own n8n. The interface is available in French and English. To start: `node serveur/server.js`, then open http://localhost:8090 (Node 22.12 or later, no dependency to install, a running n8n is required). Released under the Apache License 2.0: commercial use is allowed, and the origin must be kept (see [NOTICE](NOTICE)). The rest of this document is in French.*

Créer une application en la décrivant, l'ajuster à l'écran, puis publier ses processus dans n8n.

## Démarrer

```bash
node serveur/server.js
```

Puis ouvrir http://localhost:8090. Il n'y a rien à installer : Node 22.12 ou plus récent suffit. Il faut un n8n avec l'accès MCP activé. Pour les demandes à l'IA, Claude Code doit être connecté sur l'ordinateur, ou un autre fournisseur choisi dans « Réglages de l'IA ».

## Se connecter

Un studio est toujours rattaché à un n8n. Au premier démarrage, il demande :

1. l'adresse de n8n ;
2. le compte n8n du propriétaire ou d'un administrateur ;
3. l'autorisation de créer des workflows et des tables, donnée dans n8n.

Ensuite, chaque personne entre dans le studio avec son compte n8n habituel, code de double authentification compris. Le mot de passe est transmis à n8n et n'est pas gardé. La session se ferme après 12 heures sans activité. Seuls un propriétaire ou un administrateur peuvent rattacher un autre n8n et changer les réglages de l'IA. La connexion par SSO n'est pas prise en charge.

Rattacher un autre n8n ne supprime rien dans l'ancien. Les applications sont à publier de nouveau dans le nouveau.

## Réglages d'une application

« Réglages de l'application », en bas de la colonne de gauche, ouvre une page au centre par sujet : général, apparence, langues, profils, IA des agents et gain.

## Utilisateurs et modes

- **Utilisateurs** : créés par application, rangés par profil (« Profils », puis « Utilisateurs »). Ils sont communs à toutes les branches et ne donnent pas accès au studio. Le studio crée un mot de passe provisoire, affiché une fois, à changer à la première connexion.
- **Mode**, choisi par branche dans « Versions » :
  - *Test* : on change de profil librement. Il faut être connecté au studio.
  - *Intégration* : page de connexion, comptes et profils réels. E-mails et appels web notés dans le suivi, sauf case cochée ou branche `main`.
  - *Production* : comme l'intégration, et les e-mails partent.
- La page de connexion reprend le modèle visuel, la couleur et la langue de l'application. Elle n'affiche aucun compte.
- En intégration et en production, le serveur n'envoie à chaque personne que les écrans et les dossiers de ses profils. Une liste réglée sur « Seulement les dossiers du profil connecté » suit la personne, pas le profil.
- Les dossiers envoyés en mode test portent le nom du profil : ils n'appartiennent à aucun compte.

## Importer depuis un autre système

Sur l'accueil, « Importer un processus existant » lit un ou plusieurs fichiers exportés et propose une application : formulaire, données, écrans, profils et processus. Rien n'est créé avant « Créer l'application ». La lecture se fait dans le studio, sans IA ; les fichiers ne sont pas conservés.

| Système | Fichiers |
| --- | --- |
| Nintex for SharePoint | `.nwf` |
| Nintex K2 | `.kspx`, `.kprx` |
| Power Automate | `.zip` (flux ou solution), `.json` |
| BPMN 2.0 | `.bpmn`, `.xml` |
| SharePoint Designer 2010 et 2013 | `.xoml` avec son `.rules`, `.xaml` |
| InfoPath | `.xsn`, ou une archive ZIP de ses fichiers source |

Le bilan dit ce qui est repris, ce qui est approché (boucles faites une fois, étapes parallèles mises à la suite, retours en arrière arrêtés) et ce qui reste à compléter (étapes propres à SharePoint ou à un connecteur, remplacées par un repère « À compléter »). Ne sont jamais repris : le code, les clés et les accès. Les formulaires Nintex Forms ne sont pas lus. Une application reprend 10 processus au plus.

## Modèles visuels

L'apparence d'une application se choisit dans la page « Apparence » de l'application. La couleur de l'application donne toutes les teintes. Les écrans, les données et les processus ne changent pas ; il faut publier pour que l'application publiée change.

- Modèles élaborés : `cockpit`, `concierge`, `flux`, `cabinet`, `galerie`, `signal`. Chacun a sa mise en page, sur ordinateur et sur téléphone. Ils ajoutent les filtres par statut, la recherche au-delà de cinq dossiers, le tri des tableaux, l'évolution des chiffres, une fiche avec son suivi et une page de connexion illustrée. Le code est dans `public/riche.js` et `public/riche.css`.
- Modèles simples : `classique`, `pilotage`, `editorial`, `nuit`, `guichet`, `registre`. Ils changent seulement l'habillage (`public/modeles.css`). Une application sans modèle reste en `classique`.

Le bloc « Graphique » (`public/graphique.js`) existe dans tous les modèles : barres, parts d'un total ou évolution dans le temps, sur les dossiers que la personne a le droit de voir. L'évolution compte par jour sur deux semaines, par semaine sur quatre mois, par mois au-delà.

Les polices sont celles de l'appareil : l'aspect des titres varie un peu entre Mac et Windows. Les dessins sont calculés à partir du nom, rien n'est téléchargé.

## Règles d'un écran

Une règle réagit pendant la saisie. Ouvrez « Règles » sous le nom de l'écran, ou cliquez sur un champ, un formulaire ou un bouton dans l'aperçu puis sur « Ajouter une règle ».

- **Quand** : une valeur change, l'écran s'ouvre, on clique sur un bouton, on envoie un formulaire, le formulaire est enregistré.
- **Si** : une ou plusieurs conditions sur les champs de l'écran ou sur le profil, reliées par « et » ou « ou ». On compare avec une valeur ou avec un autre champ.
- **Alors**, et **Sinon** si besoin : afficher, masquer, rendre obligatoire ou facultatif, bloquer la saisie, ouvrir une fenêtre, aller vers un écran, remplir un champ, demander une confirmation, empêcher l'envoi.

La mire à côté d'une liste permet de montrer l'élément directement dans l'aperçu. L'aperçu reste utilisable : chaque condition indique si elle est vraie en ce moment.

- « Afficher », « Masquer », « Rendre obligatoire », « Rendre facultatif » et « Bloquer la saisie » suivent la condition : inutile d'écrire la règle inverse. Un champ visé par « Afficher » est masqué le reste du temps.
- Une fenêtre s'ouvre quand on quitte le champ, pas à chaque chiffre tapé.
- À l'envoi, le serveur vérifie les règles à son tour : un champ masqué n'est pas enregistré, un champ rendu obligatoire est exigé, un envoi interdit est refusé. Il ne peut pas vérifier ce qui dépend d'un clic ou d'un autre formulaire, ni qu'un champ bloqué n'a pas été modifié.
- Un écran accepte 40 règles. Les règles suivent les branches et les versions. Il faut publier pour les appliquer à l'application publiée.

## Données

Cliquez sur une table dans la colonne de gauche : elle s'ouvre au centre, en grille.

- **Colonnes** : le menu de l'en-tête règle le nom, le type, les choix, le tri, le filtre et la place. Le « + » ajoute un champ. Ces changements font partie de l'application : ils s'annulent et doivent être publiés.
- **Lignes** : elles sont lues et écrites directement dans n8n, sans publication. Un second clic, Entrée ou une frappe ouvre la cellule ; Échap abandonne ; ⌘Z rend la valeur précédente.
- **Exporter** : en Excel (.xlsx) ou en CSV, avec le tri, les filtres et la recherche affichés. Si des lignes sont cochées, elles seules sont exportées. Un document n'est exporté que par son nom.
- **Importer** : un fichier Excel (.xlsx) ou CSV de 5 000 lignes et 10 Mo au plus. Vous associez les colonnes aux champs, puis vous choisissez de tout ajouter ou de mettre à jour les lignes qui ont la même valeur dans un champ. Une ligne dont une valeur ne convient pas est signalée et n'est pas importée. Le statut, l'auteur, la date et les documents ne s'importent pas.
- Chaque branche a ses propres lignes. Le nom de la branche et son mode sont affichés à côté du titre. En production, la grille est en lecture seule tant qu'on n'a pas choisi « Autoriser les modifications ».
- Hors du mode test, seuls un propriétaire ou un administrateur de n8n voient ces lignes.
- Une ligne ajoutée ici ne lance pas de processus et peut laisser un champ obligatoire vide (trait rouge).
- La première modification installe un workflow « Modifier les données » dans le dossier « Studio » de n8n.

## Fonctionnement

1. Vous décrivez l'application. Claude propose les écrans, les données et les processus.
2. Vous ajustez : l'aperçu est utilisable, et le schéma s'allume pendant l'essai. Rien n'est écrit dans n8n à ce stade.
   Six modèles visuels sont proposés à la création, puis dans « Apparence ».
3. Vous publiez. Le studio crée ou met à jour les tables et les workflows dans le dossier « Studio » de n8n. Cette traduction est fixe, sans IA.
4. L'application publiée s'ouvre sur `http://localhost:8090/app/<nom>`.

L'accès à n8n est gardé dans `donnees/`, exclu de Git.

Un formulaire sans processus enregistre simplement sa réponse.

Une tâche humaine met le workflow n8n en attente. La décision prise dans l'application le fait repartir.

## L'IA

Une demande à l'IA continue si vous changez de page ou fermez l'onglet : une notification en bas à droite annonce la fin. Si vous avez modifié l'application pendant ce temps, vos changements sont gardés. Si le studio s'arrête, la demande est perdue et la notification propose de la relancer.

Deux réglages séparés, dans « Réglages de l'IA » : qui conçoit dans le studio (Claude Code par défaut), et qui répond aux agents des applications (Anthropic, OpenAI ou IA locale au format OpenAI : Ollama, LM Studio…).

- **Clés** : elles se saisissent dans n8n, menu Credentials. Le studio n'en connaît que le nom. Pour concevoir avec Anthropic, OpenAI ou une IA locale, il passe par un workflow « Studio - Passerelle … ».
- **Par application** : fournisseur, modèle, comportement et budget mensuel en euros. Avant chaque appel, le workflow compte la réponse la plus longue possible : si elle peut dépasser le budget, l'IA n'est pas appelée.
- **Agent IA** : il lit le dossier, les documents joints (PDF ou image, 8 Mo) et des tables, puis remplit des champs. Une tâche humaine est ajoutée derrière lui, et reçoit aussi les cas sans réponse. « Essayer l'agent » fonctionne avant publication.
- **Tarifs** : relevés le 24 décembre 2026, modifiables. Après un changement de tarif ou de modèle, republier les applications concernées.
- **Modèles Anthropic récents** : si le modèle décline à tort, la demande est reposée à un autre modèle d'Anthropic (`fallbacks`). `claude-opus-5-6` demande une conservation des données de 30 jours chez Anthropic.
- **Gain** : temps et argent gagnés, d'après les dossiers réels et trois hypothèses. Le rapport se télécharge en un fichier.
- **Outils** : raccourcir une consigne, créer un clip audio avec les voix du Mac.

## Versions, branches et environnements

Chaque application a son propre dépôt git, dans `donnees/depots/<application>.git`. L'application y tient dans `application.json`.

- **Versions** : page « Versions » de l'éditeur. Enregistrer une version, voir l'historique, reprendre une ancienne version. Publier enregistre toujours une version.
- **Branches** : une branche ouverte est un environnement. Elle a ses tables, ses workflows et son adresse (`/app/<application>_<branche>`).
- **Fusions** : élément par élément (écran, champ, étape). Si les deux branches ont changé la même chose, le studio demande quoi garder. Après une fusion, publier la branche pour l'appliquer dans n8n.
- **E-mails et appels web** : sur une branche autre que `main` et hors du mode production, ils sont seulement notés dans le suivi, sauf si on coche l'envoi réel sur la branche. Les agents IA, eux, appellent vraiment l'IA, avec un budget compté par environnement.
- **Dépôt distant** : facultatif, réglé par application (GitHub, GitLab, autre serveur git). Le studio utilise l'accès de git sur cet ordinateur et n'enregistre aucun mot de passe. Synchroniser reçoit puis envoie la branche en cours. Rien n'est envoyé sans ce bouton.
- **Données** : git garde le dessin de l'application, jamais les dossiers saisis. Une nouvelle branche démarre avec des tables vides.
- **Supprimer une branche** : ses workflows sont archivés, ses tables restent dans n8n, ses versions restent récupérables sous `refs/corbeille`.

## Langues

Le studio est en français et en anglais (choix en haut de page). Chaque application a sa propre langue pour ses boutons, messages, dates et suivi ; ses textes à elle se traduisent en le demandant à l'IA. Une application n'a qu'une langue à la fois.

Textes anglais : `public/en.js`. Contrôle : `node serveur/traductions.js`.

## Limites

- Usage local seulement : le serveur n'écoute que sur l'ordinateur où il tourne.
- Un utilisateur qui a perdu son mot de passe en demande un nouveau à la personne qui gère l'application : rien n'est envoyé par e-mail.
- Les comptes n8n ayant accès au studio voient toutes les applications.
- Un compte retiré dans n8n garde sa session du studio jusqu'à sa fin, 12 heures au plus sans activité.
- L'étape « E-mail » demande un compte SMTP dans n8n.
- L'IA locale lit les images si le modèle le permet, pas les PDF.
- Les documents envoyés restent dans `donnees/fichiers/`, et n8n en garde une copie dans l'historique d'exécution quand un agent les lit.
- La dictée est faite par le navigateur, qui peut envoyer le son à son éditeur.
- n8n limite le nombre de demandes : plusieurs publications de suite peuvent demander quelques minutes d'attente.
- Retirer un processus le dépublie dans n8n, sans l'effacer. Les tables ne sont jamais effacées.

## Réglages (variables d'environnement)

| Nom | Rôle |
| --- | --- |
| `PORT` | Port du studio, 8090 par défaut |
| `N8N_URL` | Adresse de n8n proposée au premier démarrage |
| `STUDIO_MODELE` | Modèle demandé à Claude Code pour concevoir |
| `HOTE_VU_DE_N8N` | Nom de cet ordinateur vu depuis n8n, `host.docker.internal` par défaut |
| `CLAUDE_BIN` | Chemin de Claude Code |

## Fichiers

- `serveur/modele.js` : forme d'une application et contrôles avant publication
- `serveur/compilateur.js` : traduction en tables et workflows n8n
- `serveur/publier.js`, `serveur/mcp.js` : envoi à n8n par son serveur MCP
- `serveur/acces.js` : connexion et sessions, `serveur/comptes.js` : utilisateurs des applications, `serveur/visible.js` : ce que chaque compte reçoit
- `public/entree.js` : rattachement et connexion, `public/accueil.js` : accueil, `public/utilisateurs.js` : page « Utilisateurs »
- `serveur/versions.js` : branches et environnements, `serveur/depot.js` : commandes git, `serveur/fusion.js` : comparaison et fusion, `public/versions.js` : page « Versions »
- `serveur/travaux.js`, `public/travaux.js` : demandes à l'IA en arrière-plan et notifications
- `serveur/grille.js`, `public/grille.js` : grille des données
- `serveur/classeur.js`, `public/tableau.js` : lecture d'un fichier Excel ou CSV, import et export des lignes
- `serveur/importer/` : lecture des exports, un fichier par système ; `flux.js` : traduction commune et bilan ; `public/importer.js` : page « Importer »
- `public/toile.js` : zoom et déplacement des schémas, `public/disposition.js` : remise en forme, `public/icones.js` : icônes
- `serveur/ia.js` : demandes à l'IA, `serveur/fournisseurs.js` : formats des trois fournisseurs, `serveur/ia-reglages.js` : réglages et passerelles
- `serveur/agent.js` : code de l'agent, recopié dans les workflows
- `public/modeles.css` : modèles visuels, leur liste est dans `public/rendu.js`
- `public/` : éditeur, aperçu et application publiée
- `serveur/essais.js` : essai de bout en bout sur « Signalement d'incidents » en mode test (demande un compte n8n, ajoute des dossiers d'essai)

## Origine

L'idée des calques, de l'aperçu vivant et des cordons vient d'Origami Studio (Meta, licence Apache 2.0). Aucun code n'en est repris : Origami est une application Mac native.

Le logo est dans `marque/`. Le nom dessiné affiché dans le studio est dans `public/marque.js`, le signe dans `public/icone.svg`.

## Licence

Opsyla est distribué sous [licence Apache 2.0](LICENSE). Vous pouvez l'utiliser, le modifier et le vendre, y compris dans un produit commercial. Si vous le redistribuez, modifié ou non, conservez la licence et la mention d'origine du fichier [NOTICE](NOTICE) :

> Opsyla, développé par Lyrra Studio, https://github.com/lyrrastudio/Opsyla
