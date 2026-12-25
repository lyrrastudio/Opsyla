# Travailler en équipe et suivre les dossiers

[Retour à la présentation](../README.md) | [English](en/team.md)

## Partager une application dans le studio

Ouvrez « Réglages de l'application », puis « Équipe », ou « Partager » dans le menu de l'application sur l'accueil.

![La page Équipe](images/equipe.webp)

| Droit | Ce qu'il permet |
| --- | --- |
| Consulter | Voir les écrans, les processus et les versions, essayer l'application en test, la dupliquer |
| Modifier | En plus : tout changer, voir les données et le suivi, demander à l'IA, publier une branche en test |
| Gérer | En plus : publier en intégration et en production, utilisateurs, équipe, dépôt, archivage et suppression |

- Une nouvelle application n'est visible que par la personne qui la crée, et par les propriétaires et administrateurs de n8n, qui gèrent toujours tout.
- Un droit se donne à une personne, par l'adresse e-mail de son compte n8n, ou à toute l'équipe. Le plus élevé des deux s'applique.
- Aucun message n'est envoyé : prévenez la personne.
- Les droits valent pour toutes les branches.
- Les applications créées avant l'arrivée de ces droits restent gérées par toute l'équipe, jusqu'à ce que vous les changiez.

« Équipe » et « Utilisateurs » sont deux choses différentes : l'équipe conçoit l'application dans le studio, les [utilisateurs](versions.md#les-utilisateurs) s'en servent une fois publiée.

## Fixer une échéance à une tâche

Dans les réglages d'une tâche humaine :

- **Demander aussi, en même temps** : plusieurs profils décident ensemble. La demande est acceptée quand tous ont accepté, ou dès qu'un seul accepte.
- **Échéance** : un délai, un nombre de relances, puis un profil remplaçant à qui la tâche est confiée.
- **Prévenir** : un e-mail aux comptes du profil dont l'identifiant est une adresse. Il faut un accès SMTP dans n8n.

Dans l'application, une nouvelle décision est annoncée et leur nombre s'affiche dans l'onglet du navigateur.

## Suivre les dossiers

La page « Suivi des dossiers » fait partie des réglages de l'application. Un bouton l'ouvre aussi en haut de l'éditeur, et l'accueil y mène. Elle montre où en est chaque dossier : en attente de quelqu'un, en retard, arrêté par une erreur ou terminé. Un dossier arrêté donne l'étape, le message et un lien vers l'exécution dans n8n.

![Le suivi des dossiers](images/suivi.webp)

Une application publiée avant l'arrivée de cette page est à publier de nouveau pour y paraître en entier.
