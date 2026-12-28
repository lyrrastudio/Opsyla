<p><img src="marque/opsyla-logo.svg" alt="Opsyla" height="64"></p>

**Français** | [English](README.en.md)

Opsyla est un studio de création d'applications internes. Vous décrivez l'application, vous l'ajustez à l'écran, puis vous la publiez : ses tables et ses processus sont créés dans votre propre n8n.

![L'éditeur : l'application en haut, son processus en bas](docs/images/editeur.webp)

- **Décrire** : une IA propose les écrans, les données et les processus à partir de quelques phrases.
- **Ajuster** : en mode « Modifier », un clic dans l'aperçu ouvre les réglages de l'élément. En mode « Essayer », l'application se manipule, et le schéma du processus s'allume.
- **Publier** : la traduction en workflows n8n est fixe et sans IA. Le même dessin donne toujours les mêmes workflows.
- **Garder la main** : le studio tourne sur votre ordinateur ou votre serveur, les données restent dans votre n8n, le code est ouvert.

## Sommaire

- [Démarrer en cinq minutes](#démarrer-en-cinq-minutes)
- [Tour des fonctionnalités](#tour-des-fonctionnalités)
- [Documentation détaillée](#documentation-détaillée)
- [Ce qu'il faut savoir avant de l'utiliser](#ce-quil-faut-savoir-avant-de-lutiliser)
- [Licence](#licence)

## Démarrer en cinq minutes

Il faut [Node.js](https://nodejs.org) 22.12 ou plus récent, git, et un n8n en marche dont l'accès MCP est activé. Il n'y a aucune dépendance à installer.

```bash
git clone https://github.com/lyrrastudio/Opsyla.git
cd Opsyla
node serveur/server.js
```

Ouvrez ensuite http://localhost:8090. Une page présente Opsyla ; « Ouvrir le studio » mène au studio (http://localhost:8090/studio), qui demande l'adresse de votre n8n, puis votre compte n8n. L'[installation pas à pas](docs/installation.md) détaille chaque étape, y compris le choix de l'IA.

## Tour des fonctionnalités

Les captures montrent des applications et des personnes inventées.

### Décrire une application

Dites qui s'en sert, ce qu'on y saisit et qui décide. L'IA travaille en arrière-plan : vous pouvez changer de page, une notification vous prévient quand c'est prêt. Vous pouvez aussi partir d'une page vide.

![L'accueil du studio, avec la zone de saisie et l'état des applications](docs/images/accueil.webp)

![L'accueil pendant qu'une application est créée](docs/images/ia-en-cours.webp)

### Partir d'une application prête à l'emploi

Le catalogue contient 22 applications, rangées par secteur (SaaS, immobilier, construction, santé…) et par domaine (ventes, marketing, vidéo, RH…). Choisissez, adaptez, publiez.

![Le catalogue d'applications](docs/images/catalogue.webp)

### Dessiner les écrans

Huit blocs : titre, texte, formulaire, liste de dossiers, chiffre, graphique, décisions à prendre et bouton. Cliquez sur un élément de l'aperçu, ses réglages s'ouvrent à droite. Prenez un bloc dans le panneau de droite et déposez-le à sa place : il suit la souris, et une bande montre où il va se poser. Glissez un bloc ou un champ au bord d'un autre pour les mettre côte à côte, ou ajoutez une ligne de 2, 3 ou 4 colonnes ; sur un téléphone, tout s'empile. Les panneaux de l'éditeur se replient, et une version téléphone permet de consulter, d'essayer et de publier. Les listes s'affichent aussi en colonnes par statut ou en calendrier ; les formulaires acceptent des calculs, des lignes multiples et une signature.

![Un bloc glissé du panneau de droite vers l'écran](docs/images/glisser.webp)

![Un formulaire sélectionné et ses réglages](docs/images/formulaire.webp)

### Dessiner les processus

Tâche humaine, condition, attente, statut, modification d'un champ, note de suivi, e-mail, service web et agent IA. Tirez un lien d'une étape à l'autre ; le schéma se zoome, se recentre et se remet en forme.

![Un processus avec un agent IA, deux validations et un e-mail](docs/images/processus.webp)

### Écrire des règles sans code

« Quand le coût change, si le coût dépasse 2 000 €, alors afficher la justification et la rendre obligatoire. » Une règle peut aussi ouvrir une fenêtre, changer d'écran, remplir un champ ou empêcher l'envoi.

![L'éditeur de règles, sous l'aperçu de l'écran](docs/images/regles.webp)

### Gérer les données en grille

Chaque table s'ouvre comme un tableur : tri, filtres, recherche, saisie directe, import et export Excel ou CSV.

![La grille des données](docs/images/donnees.webp)

### Choisir une apparence

Treize modèles visuels, dont le modèle officiel « Opsyla », proposé en premier. Chacun a sa typographie, sa navigation et sa mise en page, sur ordinateur et sur téléphone. Une seule couleur donne toutes les teintes. Les images se remplacent par les vôtres, depuis un fichier ou une adresse.

![Les treize modèles visuels sur la même application](docs/images/modeles.webp)

### Donner un rôle à chaque personne

Les profils décident des écrans visibles et des validations. Les utilisateurs se créent par profil, dans les réglages de l'application.

![La page Utilisateurs, rangée par profil](docs/images/reglages-utilisateurs.webp)

### Réunir des applications

Rangez vos applications dans des dossiers et des sous-dossiers. Réunissez dans un groupe celles qui ont les mêmes utilisateurs : une page parent les présente, une seule connexion les ouvre toutes, et chaque application garde ses profils. Créez une application depuis le groupe : l'IA y réutilise les données partagées. Partagez une table entre ces applications, avec des données séparées en test, en intégration et en production. [En savoir plus](docs/groupes.md)

![La page parent d'un groupe](docs/images/groupe-parent.webp)

### Confier une étape à un agent IA

L'agent lit le dossier, les documents joints et des tables, puis remplit des champs. Une personne valide derrière lui. Vous choisissez Anthropic, OpenAI ou une IA locale, avec un budget mensuel par application.

![Les réglages d'un agent IA dans un processus](docs/images/agent.webp)

### Suivre chaque dossier

Échéances, relances, remplaçant et décisions à plusieurs se règlent sur la tâche. La page de suivi montre ce qui attend, ce qui est en retard et ce qui s'est arrêté.

![Le suivi des dossiers](docs/images/suivi.webp)

### Travailler à plusieurs

Consulter, modifier ou gérer : le droit se donne par application, à une personne ou à toute l'équipe.

![La page Équipe](docs/images/equipe.webp)

### Tester sans risque

Chaque application a son dépôt git. Une branche est un environnement complet : ses tables, ses workflows et son adresse. Trois modes : test, intégration et production.

![La page Versions, avec les branches et leur mode](docs/images/versions.webp)

### Reprendre un processus existant

Nintex for SharePoint, Nintex K2, Power Automate, BPMN 2.0, SharePoint Designer et InfoPath. Le studio montre l'application obtenue et ce qui reste à compléter avant de créer quoi que ce soit.

![Le résultat d'un import BPMN](docs/images/importer-resultat.webp)

### Mesurer le gain

Le rapport compare le temps passé avec et sans l'application, d'après les dossiers réellement traités et vos hypothèses.

![La page Gain et son rapport](docs/images/reglages-gain.webp)

### L'application publiée

| Accueil | Décision à prendre |
| --- | --- |
| ![Accueil de l'application publiée](docs/images/app-accueil.webp) | ![Une demande à accepter ou à refuser](docs/images/app-valider.webp) |

| Liste des dossiers | Page de connexion |
| --- | --- |
| ![Liste filtrable des dossiers](docs/images/app-suivi.webp) | ![Page de connexion aux couleurs de l'application](docs/images/app-connexion.webp) |

## Documentation détaillée

| Page | Contenu |
| --- | --- |
| [Installation](docs/installation.md) | Préparer n8n, démarrer, se connecter, choisir l'IA, mettre à jour, sauvegarder |
| [Créer une application](docs/guide.md) | Écrans, blocs, processus, règles, apparence, profils et publication |
| [Travailler en équipe](docs/equipe.md) | Droits par application, échéances, relances et suivi des dossiers |
| [Dossiers, groupes et mots de passe](docs/groupes.md) | Sous-dossiers, comptes communs, page parent, mot de passe oublié |
| [Installer sur un serveur](docs/serveur.md) | Docker, adresse https, protection, sauvegarde |
| [Catalogue](docs/catalogue.md) | Les 22 applications prêtes à l'emploi, par secteur et par domaine |
| [Données](docs/donnees.md) | Grille, raccourcis clavier, import et export |
| [IA et agents](docs/ia.md) | Fournisseurs, clés, budget, agents, gain et outils |
| [Versions et environnements](docs/versions.md) | Branches, fusions, modes, utilisateurs et dépôt distant |
| [Importer un processus](docs/importer.md) | Systèmes pris en charge, bilan, ce qui n'est pas repris |
| [Fonctionnement et code](docs/architecture.md) | Ce qui est créé dans n8n, sécurité, fichiers, contribution |
| [Dépannage](docs/depannage.md) | Messages fréquents et solutions |

## Ce qu'il faut savoir avant de l'utiliser

- Sans réglage, le studio n'est joignable que depuis l'ordinateur où il tourne. Pour une équipe, suivez l'[installation sur un serveur](docs/serveur.md).
- La connexion à n8n par SSO n'est pas prise en charge.
- Le studio sauvegarde ses données chaque nuit et garde les copies 30 jours. Les dossiers saisis sont dans n8n, à [sauvegarder aussi](docs/installation.md#sauvegarder).
- Rien n'est effacé dans n8n : un processus retiré est dépublié, une table reste.

La liste complète est dans [Fonctionnement et code](docs/architecture.md#limites).

## Origine

L'idée des calques, de l'aperçu vivant et des cordons vient d'Origami Studio (Meta, licence Apache 2.0). Aucun code n'en est repris. Les noms Nintex, Power Automate, SharePoint, InfoPath, n8n, Anthropic et OpenAI appartiennent à leurs propriétaires ; Opsyla n'est affilié à aucun d'eux.

## Licence

Opsyla est distribué sous [licence Apache 2.0](LICENSE). Vous pouvez l'utiliser, le modifier et le vendre, y compris dans un produit commercial. Si vous le redistribuez, modifié ou non, conservez la licence et la mention d'origine du fichier [NOTICE](NOTICE) :

> Opsyla, développé par Lyrra Studio, https://github.com/lyrrastudio/Opsyla
