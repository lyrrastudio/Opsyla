# Créer une application

[Retour à la présentation](../README.md) | [English](en/guide.md)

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

À la racine du studio, une page présente Opsyla avec de vrais écrans : une phrase d'exemple devient une application et son processus, et les treize modèles visuels s'essaient d'un clic. Écrivez votre propre phrase, puis « Créer cette application » : elle vous attend dans le studio, après la connexion. Les anciens liens du studio, qui passaient par la racine, fonctionnent toujours.

![La page de présentation, à la racine](images/presentation.webp)

Les pages du studio s'ouvrent depuis la barre de boutons ronds, à gauche ; sur une fenêtre étroite, elle passe en haut. L'accueil montre combien d'applications sont publiées, et combien sont en brouillon, en test, en intégration ou en production. Quatre chemins y mènent à une application.

![L'accueil du studio](images/accueil.webp)

- **La décrire.** Dites qui s'en sert, ce qu'on y saisit et qui décide. « Modèle visuel » fixe l'apparence, ou la laisse au choix de l'IA. « Dicter » apparaît si votre navigateur le permet. Le bouton rond, en bas à droite de la zone de saisie, envoie la demande.
- **[Choisir une application prête à l'emploi](catalogue.md)**, par secteur ou par domaine.
- **Partir d'une page vide.**
- **[Importer un processus existant](importer.md).**

![Une demande écrite sur l'accueil](images/creer.webp)

L'IA continue si vous changez de page ou fermez l'onglet. Une notification en bas à droite annonce la fin.

![La notification quand l'application est prête](images/ia-terminee.webp)

Vos applications sont rangées sous la demande, chacune montrée telle qu'elle est, avec son mode, son groupe et ses boutons « Ouvrir », « Suivi » et « Utilisateurs ». Le menu « … » permet de dupliquer, [partager](equipe.md) ou archiver. Une application archivée se retrouve dans « Archivées ». La suppression est définitive dans le studio ; une copie reste dans `donnees/corbeille`, et les tables restent dans n8n.

Pour les ranger dans des dossiers, ou réunir celles qui ont les mêmes utilisateurs, voir [Dossiers, groupes et mots de passe](groupes.md). Une application peut aussi [naître dans un groupe](groupes.md#créer-une-application-dans-le-groupe).

Le studio s'ouvre en clair. Le menu de votre compte permet de choisir « Sombre », ou « Automatique » pour suivre le réglage de votre ordinateur.

![Les applications sur l'accueil](images/applications.webp)

## L'éditeur

![L'éditeur en vue « Les deux »](images/editeur.webp)

- **À gauche** : les écrans et leurs blocs, les tables, les réglages de l'application, et la demande à l'IA.
- **Au centre** : l'aperçu et le processus. « Écran », « Les deux » et « Processus » choisissent ce qui est affiché.
- **À droite** : les réglages de l'élément choisi.
- **En haut** : la branche en cours, les versions, le suivi des dossiers une fois l'application publiée, annuler et rétablir (⌘Z et ⇧⌘Z, ou Ctrl), « Ouvrir » et « Publier ».

Les panneaux de gauche et de droite se replient avec le petit bouton placé sur leur bord. Il reste une bande d'icônes pour les rouvrir. Ce choix est gardé dans votre navigateur. Dans une fenêtre étroite, un seul panneau s'ouvre à la fois.

![L'éditeur avec ses deux panneaux repliés](images/editeur-replie.webp)

Quand vous ouvrez une application, l'éditeur reprend la vue choisie en dernier et montre le schéma en entier.

Dans la vue « Écran », tous les écrans de l'application, et sa page de connexion, sont en miniature sous l'aperçu. Un clic sur une miniature affiche cet écran. Sur un téléphone, la liste est dans « Contenu ».

![Les écrans en miniature sous l'aperçu](images/miniatures.webp)

Sous l'aperçu, deux boutons disent à quoi il sert :

- **Modifier** : un clic choisit un élément et ouvre ses réglages à droite. Rien d'autre ne se passe : un champ document ne demande pas de fichier, une liste ne s'ouvre pas, un bouton ne change pas d'écran.
- **Essayer** : l'aperçu se comporte comme l'application.

Un champ choisi dans un formulaire montre son nom, s'il est obligatoire, ses choix, sa place et ses règles. Pour un champ document, vous pouvez y joindre un document d'essai.

En mode « Essayer », remplissez un formulaire, le schéma s'allume étape par étape. Rien n'est écrit dans n8n pendant cet essai. « Recommencer l'essai » repart de zéro. Sous l'aperçu, choisissez ordinateur, tablette ou téléphone, et « Données d'exemple » pour voir l'écran rempli.

Pour ajouter un bloc, prenez-le dans le panneau de droite et déposez-le à l'endroit voulu de l'écran. Il suit la souris et une bande orange montre où il va se poser. Un clic l'ajoute à la fin de l'écran. Les lignes de 2, 3 ou 4 colonnes se glissent de la même façon.

![Un bloc « Chiffre » glissé vers l'écran, avec la bande qui montre sa place](images/glisser.webp)

Glissez les écrans et les blocs pour changer leur ordre, dans la liste de gauche ou dans l'aperçu. Au clavier : Alt et les flèches haut et bas.

### Lignes et colonnes

![Un formulaire en colonnes](images/lignes-colonnes.webp)

- **Côte à côte** : dans l'aperçu, glissez un bloc et déposez-le au bord gauche ou droit d'un autre. Au-dessus ou au-dessous, il prend une ligne entière. Au clavier, dans la liste de gauche : Alt et la flèche droite met le bloc à côté du précédent, Alt et la flèche gauche le remet seul.
- **Ajouter une ligne** : choisissez l'écran, puis 2, 3 ou 4 colonnes. Des emplacements libres apparaissent. Glissez-y un bloc, ou choisissez un emplacement pour y mettre un nouveau bloc. Un emplacement laissé libre garde sa place vide dans l'application.
- **Largeur** : dans les réglages d'un bloc ou d'un champ, d'un sixième à toute la ligne. Sans choix, la place se partage. Une ligne contient six éléments au plus.
- **Dans un formulaire** : choisissez 1, 2 ou 3 colonnes d'un coup, ou glissez les champs un par un. « Comme le modèle » rend la mise en page d'origine. Le formulaire occupe toute la largeur de l'écran, ou de la colonne où il est placé.

Sur un téléphone, tout s'empile. Une application déjà publiée garde son ancienne disposition jusqu'à la prochaine publication.

Le brouillon s'enregistre tout seul.

### Demander une modification à l'IA

Ouvrez « Demander une modification », en bas du panneau de gauche, et écrivez par exemple : « si le montant dépasse 10 000 euros, affiche une justification ». Si vous modifiez l'application pendant que l'IA travaille, vos changements sont gardés.

L'IA propose, vous décidez : la proposition montre chaque écran avant et après, avec la liste des changements. Rien n'est modifié tant que vous n'avez pas choisi « Accepter les changements ».

L'icône en forme d'horloge, à côté du titre, ouvre l'historique des demandes de l'application : la date, la personne, le texte, la réponse de l'IA et la suite donnée. « Reprendre ce texte » le remet dans la zone de saisie. L'historique garde les 300 dernières demandes, toutes branches comprises. Les personnes qui peuvent modifier l'application le voient en entier.

![L'historique des demandes](images/historique-demandes.webp)

### Sur un téléphone

L'éditeur devient un outil de consultation. En bas, trois boutons : « Contenu » (les écrans, les données, les réglages et la demande à l'IA), « Écran » (l'application, à essayer comme si vous l'utilisiez) et « Processus » (touchez une étape pour lire son contenu). « Publier » reste en haut. La construction des écrans et des processus se fait sur un ordinateur.

| Contenu | Écran | Processus |
| --- | --- | --- |
| <img src="images/telephone-contenu.webp" alt="Le contenu d'une application sur téléphone" width="240"> | <img src="images/telephone-ecran.webp" alt="Un écran à essayer sur téléphone" width="240"> | <img src="images/telephone-processus.webp" alt="Une étape du processus sur téléphone" width="240"> |

## Les écrans et leurs blocs

![Un écran choisi, avec les blocs disponibles à droite](images/ecran.webp)

| Bloc | Rôle |
| --- | --- |
| Titre, Texte | Présenter l'écran |
| Formulaire | Saisir un dossier, puis lancer un processus ou enregistrer seulement |
| Liste de dossiers | Montrer les dossiers en cartes, en tableau, en colonnes par statut ou en calendrier, tous ou seulement ceux du profil connecté |
| Chiffre | Nombre, somme ou moyenne |
| Graphique | Barres, parts d'un total ou évolution dans le temps |
| Décisions à prendre | Les tâches qui attendent la personne connectée |
| Bouton | Ouvrir un écran ou déclencher une règle |

« Visible par » limite un écran à certains profils. Rien de coché : tout le monde le voit.

Les champs d'une table ont un type : texte, texte long, nombre, date, choix, oui ou non, document, ligne prise dans une autre table, calcul, lignes multiples ou signature.

- **Calcul** : une formule comme `{{quantite}} * {{prix}} * 1,2`, avec `+ - * / %` et des parenthèses. Elle se met à jour pendant la saisie et le serveur la refait à l'envoi. Un champ vide compte pour zéro.
- **Lignes multiples** : un petit tableau dans le dossier, par exemple les articles d'un devis. 10 colonnes et 200 lignes au plus, avec un total réutilisable dans un calcul.
- **Signature** : tracée au doigt ou à la souris, ou écrite au clavier. C'est une image jointe au dossier, pas une signature électronique qualifiée.

![Un formulaire avec des lignes et un total](images/formulaire-lignes.webp)

| Colonnes par statut | Calendrier |
| --- | --- |
| ![Des devis rangés par statut](images/colonnes.webp) | ![Les poses prévues dans le mois](images/calendrier.webp) |

L'évolution d'un graphique compte par jour sur deux semaines, par semaine sur quatre mois, par mois au-delà. Chaque personne n'y voit que les dossiers auxquels elle a droit.

## Les processus

Un processus décrit ce qui se passe après l'envoi d'un formulaire, ou à heure fixe : chaque jour, certains jours de la semaine ou une fois par mois. À heure fixe, il travaille sur les dossiers déjà enregistrés, avec un statut donné si vous le voulez, ou crée un nouveau dossier.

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
- Échéances, relances et décisions à plusieurs : voir [Travailler en équipe](equipe.md#fixer-une-échéance-à-une-tâche).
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

« Réglages de l'application », en bas de la colonne de gauche, ouvre une page au centre par sujet. Les [versions](versions.md) et le [suivi des dossiers](equipe.md#suivre-les-dossiers) s'y trouvent aussi : vous ne quittez jamais l'application, et recharger la page garde le réglage ouvert.

### Général

Le nom, la description, le format (ordinateur ou téléphone) et la voix.

![La page Général](images/reglages-general.webp)

### Apparence

Une nouvelle application prend le modèle officiel « Opsyla » et son orange. Avant de la créer, « Modèle visuel » permet d'en choisir un autre, ou de laisser l'IA décider. Les applications du catalogue gardent le modèle choisi pour elles. La couleur donne toutes les teintes. Changer de modèle ne touche ni aux écrans, ni aux données, ni aux processus.

![La page Apparence](images/reglages-apparence.webp)

![Les treize modèles sur la même application](images/modeles.webp)

| Modèle | Pour |
| --- | --- |
| Opsyla | Tous les usages. C'est le modèle officiel, dans le style du studio : reliefs gris clair, une couleur vive, boutons ronds à gauche, jauges et tubes |
| Cockpit | Suivre une activité au quotidien : menu profond, grande feuille claire, chiffres et listes serrés |
| Concierge | Les demandes des salariés : paysage en ouverture, accès en grandes cartes |
| Flux | Faire avancer un travail à plusieurs : dossiers en colonnes par statut |
| Cabinet | Étudier des dossiers un par un : liste à gauche, fiche à droite |
| Galerie | Un catalogue, des réservations, des idées : grande image et cartes illustrées |
| Signal | Un écran partagé : salle de suivi sombre, très grands chiffres |
| Classique | Tous les usages : site d'entreprise, bandeau d'architecture, menu en haut |
| Pilotage | Présenter une activité et ses résultats : panneau de couleur fixe, tuiles à droite |
| Éditorial | Informer et recueillir des demandes : très grands titres, image panoramique |
| Nuit | Un usage prolongé ou une salle peu éclairée : fond sombre, menu flottant |
| Guichet | Une tablette, un atelier, un accueil : très grandes touches de couleur |
| Registre | Saisir et consulter beaucoup : onglets, tableaux quadrillés, petits caractères |

Tous les modèles ont une version pour ordinateur et une pour téléphone, les filtres par statut, la recherche au-delà de cinq dossiers, le tri des tableaux, l'évolution des chiffres, une fiche avec son suivi et une page de connexion illustrée.

Le premier écran sert d'accueil. Son titre, son texte et ses boutons forment le bandeau. Opsyla, Concierge, Classique, Éditorial et Guichet y ajoutent un accès aux autres écrans que la personne peut ouvrir. Un écran déjà ouvert par un bouton du bandeau n'y est pas répété, et le premier texte de chaque écran sert de description.

Les images sont dessinées par Opsyla à partir du nom et de la couleur de l'application. Les polices sont fournies avec le studio : l'aspect est le même partout, sans appel à un site extérieur.

#### Changer une image

![Changer l'image du bandeau dans l'éditeur](images/changer-image.webp)

Dans l'aperçu, cliquez sur l'image du bandeau ou sur « Changer l'image ». Choisissez un fichier de votre ordinateur, ou donnez l'adresse d'une image sur le web. L'image de la page de connexion se change de la même façon, depuis « Page de connexion » dans la liste des écrans. Les deux se trouvent aussi sur la page Apparence.

- Formats acceptés : PNG, JPEG et WebP, 8 Mo au plus. Le studio allège les grandes images choisies sur votre ordinateur.
- Avec une adresse, le studio garde une copie de l'image. Vérifiez que vous avez le droit de l'utiliser.
- « Partie visible » choisit la partie visible quand l'image est coupée.
- Vous pouvez à tout moment revenir au dessin du modèle.

### Langues

L'application a sa langue, le studio a la vôtre. Français et anglais sont disponibles. La langue de l'application règle ses boutons, ses messages, ses dates et son suivi ; demandez à l'IA de traduire vos propres textes.

![La page Langues](images/reglages-langue.webp)

### Profils

Un profil décide des écrans visibles et des demandes à valider. Chaque ligne rappelle ce que le profil voit.

![La page Profils](images/reglages-profils.webp)

### Utilisateurs

Voir [Versions et environnements](versions.md#les-utilisateurs), et [Groupes](groupes.md) pour des comptes communs à plusieurs applications.

### Équipe

Qui voit, modifie ou gère l'application dans le studio. Voir [Travailler en équipe](equipe.md).

### IA des agents et Gain

Voir [IA et agents](ia.md).

## Publier

« Publier » vérifie l'application, crée ou met à jour ses tables et ses workflows dans le dossier « Studio » de n8n, puis enregistre une version. L'application s'ouvre ensuite sur `http://localhost:8090/app/<nom>`.

Tout changement de dessin demande une nouvelle publication. L'éditeur affiche « Modifiée depuis la publication » tant qu'elle n'est pas faite. Les lignes saisies dans la [grille des données](donnees.md) font exception : elles sont écrites tout de suite.

Pour fermer l'application sans rien effacer, voir [Dépublier](versions.md#branches) : chaque branche se dépublie séparément.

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
