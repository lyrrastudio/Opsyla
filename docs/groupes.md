# Dossiers, groupes et mots de passe

[Retour à la présentation](../README.md) | [English](en/groups.md)

Un **dossier** range vos applications dans le studio. Un **groupe** réunit des applications qui ont les mêmes utilisateurs. Les deux sont indépendants : une application peut être dans un dossier, dans un groupe, dans les deux ou dans aucun.

## Ranger les applications dans des dossiers

![Les dossiers sur la page d'accueil](images/dossiers.webp)

- « Nouveau dossier » crée un dossier à l'endroit où vous êtes. Un dossier peut en contenir d'autres, sur 8 niveaux.
- Glissez une application sur un dossier, ou choisissez « Ranger dans un dossier » dans son menu « … ».
- Le menu « … » d'un dossier permet de le renommer, de le déplacer ou de le supprimer. Supprimer un dossier ne supprime aucune application : ce qu'il contient remonte d'un niveau.
- La recherche porte sur toutes les applications, quel que soit leur dossier.

Les dossiers sont communs aux personnes qui utilisent le studio. Ils ne changent rien aux droits : chacun n'y voit que les applications partagées avec lui.

## Réunir des applications dans un groupe

Les applications d'un groupe partagent les mêmes comptes. Une page parent les présente, et une seule connexion les ouvre toutes.

![La page parent, une fois connecté](images/groupe-parent.webp)

1. Ouvrez « Groupes », puis « Créer un groupe ».
2. [Créez des applications dans le groupe](#créer-une-application-dans-le-groupe), ou cliquez sur « Ajouter une application existante ».
3. Donnez à chaque personne ses profils, application par application.
4. Transmettez l'adresse de la page parent.

![La page d'un groupe dans le studio](images/groupe-reglages.webp)

### Créer une application dans le groupe

La page du groupe propose les mêmes départs que l'accueil : la décrire à l'IA, choisir dans le [catalogue](catalogue.md), [importer un processus](importer.md) ou partir d'une page vide. L'application naît dans le groupe.

| Départ | Ce que l'application reçoit |
| --- | --- |
| Description à l'IA | L'IA réutilise les sources partagées utiles à votre demande au lieu de les recréer, et reprend les noms de profils du groupe. |
| Catalogue, import, page vide | L'application garde ses propres tables. Les sources du groupe vous attendent dans l'éditeur, sous « Partagées par le groupe ». |

**Les utilisateurs.** Les comptes du groupe valent aussitôt pour la nouvelle application. Avec « Donner aux personnes du groupe les profils du même nom », une personne « Responsable » dans une autre application du groupe l'est aussi dans celle-ci. Décochez la case pour donner les profils vous-même.

**Ce que l'IA reçoit.** Le nom du groupe, le nom, la description et les profils de ses applications, le nom et les champs des sources partagées. Aucune personne et aucune ligne ne lui sont envoyées.

Le catalogue et l'import rappellent le groupe en haut de la page. « Créer hors du groupe » l'oublie. Il faut le droit « Gérer » sur toutes les applications du groupe.

### Ce qui est commun, ce qui ne l'est pas

| Commun au groupe | Propre à chaque application |
| --- | --- |
| Nom, adresse e-mail, identifiant et mot de passe | Profils |
| Connexion et déconnexion | Écrans, données et processus |
| Compte autorisé ou non à se connecter | Mode : test, intégration ou production |
| Tables de données que vous choisissez de partager | Les autres tables |

- Une personne qui se connecte à la page parent ou à une application du groupe est connectée à toutes. Se déconnecter vaut aussi pour toutes.
- La page parent ne montre que les applications où la personne a un profil. Elle signale les décisions qui l'attendent.
- La page parent et chaque application s'ouvrent dans leur propre onglet.
- Une application en test, archivée, dépubliée ou pas encore publiée n'apparaît pas sur la page parent. Le groupe le signale.
- Dans l'application, son nom et l'entrée « Mes applications » ramènent à la page parent.

### Partager des données entre les applications

Une table peut servir à toutes les applications du groupe. Elles lisent et modifient les mêmes lignes : rien n'est copié.

1. Dans une application du groupe, ouvrez la table, puis cliquez sur l'icône de partage à côté de son nom.
2. Dans une autre application, la table apparaît sous « Partagées par le groupe », dans la liste des données. Cliquez dessus pour l'ajouter, puis publiez.
3. Dans les réglages du groupe, « Sources de données partagées » liste chaque source et les branches qui l'utilisent, par environnement.

**Un environnement, ses données.** Une source a des lignes différentes en test, en intégration et en production. Une branche utilise uniquement celles de son mode : une branche en intégration lit et modifie les données d'intégration. Quand une branche change de mode, publiez-la : jusque-là, l'application refuse d'afficher ou de modifier ses données.

**Les lignes de départ.** Au moment du partage, la fenêtre indique d'où viennent les lignes de chaque environnement. Si plusieurs branches de l'application sont dans le même environnement, elles utilisent ensuite les mêmes lignes. Les anciennes lignes des autres branches restent dans n8n, sans être affichées.

**Les champs.** Ils se règlent dans l'application qui partage. Après sa publication, les autres applications reçoivent les nouveaux champs et doivent être publiées à leur tour.

**Le suivi.** Les tâches, l'historique et les processus restent propres à chaque application.

**Arrêter.** Tant qu'une autre application utilise la source, le studio refuse d'arrêter le partage, de retirer l'application du groupe ou de la supprimer. Retirez d'abord la source des autres applications, puis publiez-les. Aucune ligne n'est effacée.

Partager ou arrêter demande le droit « Gérer » sur l'application. Utiliser une source du groupe demande le droit « Modifier ».

### Ajouter une application qui a déjà des utilisateurs

Ses utilisateurs rejoignent le groupe avec leurs profils. Si le même identifiant existe déjà dans le groupe, les deux comptes n'en font plus qu'un, et la personne utilise le mot de passe du groupe. Vérifiez donc avant l'ajout qu'un même identifiant désigne bien la même personne. Tout le monde devra se connecter de nouveau à cette application.

### Retirer une application ou supprimer le groupe

Chaque application garde les personnes qui y ont un profil, avec leur mot de passe. Quand un groupe est supprimé, les personnes sans aucun profil perdent leur compte.

### Qui gère un groupe

Il faut le droit « Gérer » sur toutes ses applications. Voir [Travailler en équipe](equipe.md). Une application appartient à un seul groupe, et un groupe réunit 60 applications au plus.

### Apparence de la page parent

Nom, description, couleur, langue, modèle visuel, image de la page et image de la connexion se règlent dans le groupe.

## Adresse e-mail des utilisateurs

Chaque utilisateur, dans une application comme dans un groupe, a un nom, une adresse e-mail et un identifiant.

- L'adresse reçoit les notifications de l'application et le lien de mot de passe oublié.
- L'identifiant sert à se connecter. Laissez-le vide pour utiliser l'adresse e-mail. Il ne change plus ensuite, car il signe les dossiers envoyés ; l'adresse, elle, peut changer.
- L'adresse est facultative. Sans elle, la personne ne reçoit aucun e-mail, et le studio affiche « Pas d'adresse e-mail » à côté de son nom.
- Pour un compte créé avant ce réglage, l'identifiant sert d'adresse s'il en est une.
- Quand une application rejoint un groupe, une personne déjà présente garde l'adresse du groupe.

## Mot de passe oublié

Chaque page de connexion, celle des applications comme celle d'un groupe, porte le lien « Mot de passe oublié ? ».

![La demande d'un nouveau mot de passe](images/mot-de-passe-oublie.webp)

### Sans envoi d'e-mail

C'est le fonctionnement de départ. La demande s'affiche sur la page « Utilisateurs » de l'application, ou dans le groupe. Vérifiez qu'elle vient bien de cette personne, puis donnez-lui un nouveau mot de passe : il est provisoire, et elle choisit le sien en se connectant.

### Avec un lien par e-mail

1. Dans n8n, menu Credentials, ajoutez un accès SMTP et saisissez les réglages de votre messagerie.
2. Dans le studio, ouvrez « Utilisateurs », puis « Quand quelqu'un oublie son mot de passe ».
3. Indiquez l'adresse d'expédition et choisissez « Activer l'envoi ».
4. Vérifiez avec « M'envoyer un essai ».

Seul un propriétaire ou un administrateur de n8n peut activer l'envoi. Le réglage vaut pour toutes les applications du studio.

La personne indique son identifiant ou son adresse e-mail. Elle reçoit à cette adresse un lien valable une heure, qui sert une seule fois. Si plusieurs comptes ont la même adresse, il faut l'identifiant. Les demandes des personnes sans adresse continuent de s'afficher dans le studio.

La page de connexion répond toujours la même chose, que le compte existe ou non : elle ne révèle pas qui a un compte.
