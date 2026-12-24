# Créer une application

[Retour à la présentation](../README.md)

Ce guide suit l'exemple « Demandes de formation » : un salarié demande une formation, un agent IA donne un avis, son responsable valide, et les ressources humaines donnent leur accord au-delà de 5 000 €. Son dessin est dans [exemples/formations.json](../exemples/formations.json).

- [Commencer](#commencer)
- [L'éditeur](#léditeur)
- [Les écrans et leurs blocs](#les-écrans-et-leurs-blocs)
- [Les processus](#les-processus)
- [Les règles d'un écran](#les-règles-dun-écran)
- [Les réglages de l'application](#les-réglages-de-lapplication)
- [Publier](#publier)
- [Utiliser l'application](#utiliser-lapplication)

## Commencer

Sur l'accueil, quatre chemins mènent à une application.

- **La décrire.** Dites qui s'en sert, ce qu'on y saisit et qui décide. « Modèle visuel » fixe l'apparence, ou la laisse au choix de l'IA. « Dicter » apparaît si votre navigateur le permet.
- **[Choisir une application prête à l'emploi](catalogue.md)**, par secteur ou par domaine.
- **Partir d'une page vide.**
- **[Importer un processus existant](importer.md).**

![Une demande écrite sur l'accueil](images/creer.webp)

L'IA continue si vous changez de page ou fermez l'onglet. Une notification en bas à droite annonce la fin.

![La notification quand l'application est prête](images/ia-terminee.webp)

Vos applications sont rangées sous la demande, chacune montrée telle qu'elle est, avec son mode et ses liens.

![Les applications sur l'accueil](images/applications.webp)

## L'éditeur

![L'éditeur en vue « Les deux »](images/editeur.webp)

- **À gauche** : les écrans et leurs blocs, les tables, les réglages de l'application, et la demande à l'IA.
- **Au centre** : l'aperçu et le processus. « Écran », « Les deux » et « Processus » choisissent ce qui est affiché.
- **À droite** : les réglages de l'élément choisi.
- **En haut** : la branche en cours, les versions, annuler et rétablir (⌘Z et ⇧⌘Z, ou Ctrl), « Ouvrir » et « Publier ».

L'aperçu s'utilise comme l'application : remplissez un formulaire, le schéma s'allume étape par étape. Rien n'est écrit dans n8n pendant cet essai. « Vider l'essai » repart de zéro.

Le brouillon s'enregistre tout seul.

### Demander une modification à l'IA

Écrivez dans « Demander une modification », par exemple : « si le montant dépasse 10 000 euros, affiche une justification ». Si vous modifiez l'application pendant que l'IA travaille, vos changements sont gardés.

## Les écrans et leurs blocs

![Un écran choisi, avec les blocs disponibles à droite](images/ecran.webp)

| Bloc | Rôle |
| --- | --- |
| Titre, Texte | Présenter l'écran |
| Formulaire | Saisir un dossier, puis lancer un processus ou enregistrer seulement |
| Liste de dossiers | Montrer les dossiers en cartes ou en tableau, tous ou seulement ceux du profil connecté |
| Chiffre | Nombre, somme ou moyenne |
| Graphique | Barres, parts d'un total ou évolution dans le temps |
| Décisions à prendre | Les tâches qui attendent la personne connectée |
| Bouton | Ouvrir un écran ou déclencher une règle |

« Visible par » limite un écran à certains profils. Rien de coché : tout le monde le voit.

Les champs d'une table ont un type : texte, texte long, nombre, date, choix, oui ou non, document, ou une ligne prise dans une autre table.

L'évolution d'un graphique compte par jour sur deux semaines, par semaine sur quatre mois, par mois au-delà. Chaque personne n'y voit que les dossiers auxquels elle a droit.

## Les processus

Un processus décrit ce qui se passe après l'envoi d'un formulaire.

![Le processus « Valider une formation »](images/processus.webp)

| Étape | Rôle | Sorties |
| --- | --- | --- |
| Tâche humaine | Attend la décision d'un profil | Accepté, Refusé |
| Condition | Compare un champ à une valeur | Oui, Non |
| Agent IA | Lit le dossier et remplit des champs | Proposition faite, Pas de réponse |
| Attente | Patiente quelques minutes, heures ou jours | |
| Statut | Change le statut du dossier | |
| Modifier un champ | Écrit une valeur dans le dossier | |
| Note de suivi | Ajoute une ligne à l'historique du dossier | |
| E-mail | Envoie un message | |
| Service web | Appelle une adresse et peut garder la réponse | |

- « Ajouter une étape » la pose sur le schéma. Tirez un lien depuis une prise pour la relier.
- Écrivez `{{champ}}` dans un texte pour y mettre une valeur du dossier, par exemple `Valider : {{intitule}} ({{cout}} €)`.
- En haut à droite du schéma : zoomer, dézoomer, recentrer, remettre en forme. ⌘ ou Ctrl avec la molette zoome aussi.
- Une étape mal réglée est signalée, et la publication attend qu'elle soit corrigée.

Un processus ne peut pas tourner en boucle. Un formulaire sans processus enregistre simplement sa réponse.

## Les règles d'un écran

Une règle réagit pendant la saisie. Ouvrez « Règles » sous le nom de l'écran, ou cliquez sur un champ, un formulaire ou un bouton de l'aperçu, puis sur « Ajouter une règle ».

![Une règle : quand, si, alors](images/regles.webp)

- **Quand** : une valeur change, l'écran s'ouvre, on clique sur un bouton, on envoie un formulaire, le formulaire est enregistré.
- **Si** : une ou plusieurs conditions sur les champs ou sur le profil, reliées par « et » ou « ou ». On compare avec une valeur ou avec un autre champ.
- **Alors**, et **Sinon** si besoin :

| Action | Effet |
| --- | --- |
| Afficher, masquer | Montre ou cache un champ ou un bloc |
| Rendre obligatoire, rendre facultatif, bloquer la saisie | Change un champ |
| Ouvrir une fenêtre, demander une confirmation | Affiche un message |
| Aller vers un écran, remplir un champ | Guide la saisie |
| Empêcher l'envoi | Refuse le formulaire et explique pourquoi |

La mire à côté d'une liste sert à montrer l'élément directement dans l'aperçu. Chaque condition indique si elle est vraie en ce moment.

À savoir :

- « Afficher », « Masquer », « Rendre obligatoire », « Rendre facultatif » et « Bloquer la saisie » suivent la condition. Inutile d'écrire la règle inverse : un champ visé par « Afficher » est masqué le reste du temps.
- Une fenêtre s'ouvre quand on quitte le champ, pas à chaque chiffre tapé.
- À l'envoi, le serveur vérifie les règles à son tour : un champ masqué n'est pas enregistré, un champ rendu obligatoire est exigé, un envoi interdit est refusé.
- Le serveur ne peut pas vérifier ce qui dépend d'un clic ou d'un autre formulaire, ni qu'un champ bloqué n'a pas été modifié.
- Un écran accepte 40 règles.

Dans l'application, la règle « au-delà de 5 000 € » donne ceci :

![La fenêtre ouverte par une règle dans l'application](images/app-regle.webp)

## Les réglages de l'application

« Réglages de l'application », en bas de la colonne de gauche, ouvre une page au centre par sujet.

### Général

Le nom, la description, le format (ordinateur ou téléphone) et la voix.

![La page Général](images/reglages-general.webp)

### Apparence

La couleur donne toutes les teintes. Changer de modèle ne touche ni aux écrans, ni aux données, ni aux processus.

![La page Apparence](images/reglages-apparence.webp)

| Modèle élaboré | Pour |
| --- | --- |
| Cockpit | Piloter une activité : menu sombre, chiffres et graphiques en tuiles |
| Concierge | Les demandes des salariés : grand bandeau illustré, gros boutons |
| Flux | Suivre le travail d'une équipe : dossiers en colonnes par statut |
| Cabinet | Étudier des dossiers un par un : liste à gauche, fiche à droite |
| Galerie | Un catalogue, des réservations, des idées : grandes cartes illustrées |
| Signal | Un écran partagé : salle de suivi sombre, grands chiffres |

Ces six modèles ajoutent les filtres par statut, la recherche au-delà de cinq dossiers, le tri des tableaux, l'évolution des chiffres, une fiche avec son suivi et une page de connexion illustrée.

Six modèles simples changent seulement l'habillage : Classique, Pilotage, Éditorial, Nuit, Guichet et Registre.

Les polices sont celles de l'appareil : l'aspect des titres varie un peu d'un système à l'autre.

### Langues

L'application a sa langue, le studio a la vôtre. Français et anglais sont disponibles. La langue de l'application règle ses boutons, ses messages, ses dates et son suivi ; demandez à l'IA de traduire vos propres textes.

![La page Langues](images/reglages-langue.webp)

### Profils

Un profil décide des écrans visibles et des demandes à valider. Chaque ligne rappelle ce que le profil voit.

![La page Profils](images/reglages-profils.webp)

### Utilisateurs

Voir [Versions et environnements](versions.md#les-utilisateurs).

### IA des agents et Gain

Voir [IA et agents](ia.md).

## Publier

« Publier » vérifie l'application, crée ou met à jour ses tables et ses workflows dans le dossier « Studio » de n8n, puis enregistre une version. L'application s'ouvre ensuite sur `http://localhost:8090/app/<nom>`.

Tout changement de dessin demande une nouvelle publication. L'éditeur affiche « Modifiée depuis la publication » tant qu'elle n'est pas faite. Les lignes saisies dans la [grille des données](donnees.md) font exception : elles sont écrites tout de suite.

## Utiliser l'application

![Accueil de l'application publiée](images/app-accueil.webp)

Le formulaire suit les règles : ici, la justification est apparue parce que le coût dépasse 2 000 €.

![Le formulaire de demande](images/app-formulaire.webp)

La personne qui valide trouve ses décisions sur un seul écran. Accepter ou refuser fait repartir le processus dans n8n.

![Une décision à prendre](images/app-valider.webp)

Chacun suit ses dossiers, sur ordinateur ou sur téléphone.

| Ordinateur | Téléphone |
| --- | --- |
| ![Le suivi sur ordinateur](images/app-suivi.webp) | <img src="images/app-mobile.webp" alt="Le suivi sur téléphone" width="260"> |
