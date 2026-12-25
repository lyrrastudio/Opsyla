# Versions et environnements

[Retour à la présentation](../README.md) | [English](en/versions.md)

Chaque application a son propre dépôt git, géré par le studio. Il est rangé dans `donnees/depots/<application>.git`.

![La page Versions](images/versions.webp)

## Versions

La page « Versions » fait partie des réglages de l'application. Un bouton l'ouvre aussi, à côté du nom de la branche. Vous restez dans l'application : changer de branche garde la page ouverte, et une fusion met aussitôt l'éditeur à jour. Vous y enregistrez une version, consultez l'historique et reprenez une ancienne version. Publier enregistre toujours une version.

Git garde le dessin de l'application, jamais les dossiers saisis.

## Branches

Une branche est un environnement complet : ses tables, ses workflows et son adresse, `/app/<application>_<branche>`. Elle démarre avec des tables vides.

Un parcours habituel :

1. créez une branche à partir de `main` ;
2. modifiez l'application et publiez la branche ;
3. testez-la à son adresse ;
4. fusionnez-la dans `main`, puis publiez `main`.

**Dépublier** : chaque branche se dépublie séparément, depuis la page « Versions » ou avec le bouton rond à côté de « Ouvrir ».

- L'application se ferme pour cette branche et ses workflows s'arrêtent dans n8n. Les autres branches ne changent pas.
- Rien n'est effacé : les données, les versions et les utilisateurs restent. « Publier » la remet en ligne.
- Un rappel déjà programmé par un dossier en cours peut encore partir.
- En test, il faut le droit « Modifier » ; en intégration et en production, le droit « Gérer ».

**Fusions** : elles se font élément par élément (écran, champ, étape). Si les deux branches ont changé la même chose, le studio demande quoi garder.

**Supprimer une branche** : ses workflows sont archivés, ses tables restent dans n8n, ses versions restent récupérables sous `refs/corbeille`.

## Modes

Chaque branche a un mode.

| | Test | Intégration | Production |
| --- | --- | --- | --- |
| Entrer | Être connecté au studio | Compte de l'application | Compte de l'application |
| Changer de profil | Librement | Non | Non |
| E-mails et services web sur `main` | Envoyés | Envoyés | Envoyés |
| E-mails et services web sur une autre branche | Notés dans le suivi, sauf case cochée | Notés dans le suivi, sauf case cochée | Envoyés |
| Agents IA | Appelés | Appelés | Appelés |
| Sources partagées du groupe | Données de test | Données d'intégration | Données de production |

En intégration et en production, l'application s'ouvre sur sa page de connexion, dans son modèle visuel, sa couleur et sa langue. Elle n'affiche aucun compte.

![La page de connexion d'une application](images/app-connexion.webp)

Les dossiers envoyés en mode test portent le nom du profil : ils n'appartiennent à aucun compte.

## Les utilisateurs

Ouvrez « Réglages de l'application », puis « Utilisateurs ».

![La page Utilisateurs](images/reglages-utilisateurs.webp)

- Un utilisateur a un ou plusieurs profils. Ses comptes sont communs à toutes les branches de l'application et ne donnent pas accès au studio.
- À la création, le studio affiche une seule fois un mot de passe provisoire. Transmettez-le : la personne choisit le sien à la première connexion.
- « Modifier » change le nom et les profils, empêche la connexion ou donne un nouveau mot de passe.
- Une personne qui a oublié son mot de passe en demande un nouveau depuis la page de connexion. La demande s'affiche sur cette page, ou un lien part par e-mail si vous l'avez réglé. Voir [Mot de passe oublié](groupes.md#mot-de-passe-oublié).
- Si l'application fait partie d'un [groupe](groupes.md), ses comptes sont ceux du groupe. Les profils restent propres à l'application.

Le serveur n'envoie à chaque personne que les écrans et les dossiers de ses profils. Une liste réglée sur « Seulement les dossiers du profil connecté » suit la personne, pas le profil.

## Dépôt distant

Facultatif, réglé par application : GitHub, GitLab ou un autre serveur git. Le studio utilise l'accès de git sur cet ordinateur et n'enregistre aucun mot de passe. « Synchroniser » reçoit puis envoie la branche en cours. Rien n'est envoyé sans ce bouton.
