# Données

[Retour à la présentation](../README.md) | [English](en/data.md)

Cliquez sur une table dans la colonne de gauche : elle s'ouvre au centre, en grille.

![La grille des données](images/donnees.webp)

## Colonnes

Le menu de l'en-tête règle le nom, le type, les choix, le tri, le filtre et la place. Le « + » ajoute un champ. Ces changements font partie du dessin de l'application : ils s'annulent et doivent être publiés.

## Lignes

Les lignes sont lues et écrites directement dans n8n, sans publication.

| Geste | Effet |
| --- | --- |
| Flèches, Page précédente et suivante, Début, Fin | Se déplacer |
| Entrée, F2, second clic ou frappe | Ouvrir la cellule |
| Entrée ou Tab pendant la saisie | Valider et passer à la cellule du dessous ou d'à côté |
| Échap | Abandonner la saisie |
| Suppr ou Retour arrière | Vider la cellule |
| Copier, coller | Une cellule à la fois |
| ⌘Z ou Ctrl+Z | Rendre la valeur précédente |

- Une ligne ajoutée ici ne lance pas de processus. Elle peut laisser un champ obligatoire vide, signalé par un trait rouge.
- La première modification installe un workflow « Modifier les données » dans le dossier « Studio » de n8n.

## Exporter

![Le menu d'export](images/exporter.webp)

L'export Excel (.xlsx) ou CSV reprend le tri, les filtres et la recherche affichés. Si des lignes sont cochées, elles seules sont exportées. Un document n'est exporté que par son nom.

## Importer

![L'association des colonnes avant l'import](images/importer-lignes.webp)

1. Choisissez un fichier Excel (.xlsx) ou CSV, de 5 000 lignes et 10 Mo au plus.
2. Associez les colonnes du fichier aux champs. Celles qui portent le même nom le sont déjà.
3. Choisissez de tout ajouter, ou de mettre à jour les lignes qui ont la même valeur dans un champ.
4. Vérifiez ce qui est à corriger, puis importez.

Une ligne dont une valeur ne convient pas est signalée et n'est pas importée. Le statut, l'auteur, la date et les documents ne s'importent pas. Les lignes importées ne lancent pas de processus.

## Qui voit et modifie ces lignes

- Chaque branche a ses propres lignes, sauf dans une table [partagée avec le groupe](groupes.md#partager-des-données-entre-les-applications), dont les lignes sont communes aux branches du même environnement. Le nom de la branche et son mode sont affichés à côté du titre.
- En production, la grille est en lecture seule tant qu'on n'a pas choisi « Autoriser les modifications ».
- Il faut le droit « Modifier » sur l'application.
- Hors du mode test, seuls un propriétaire ou un administrateur de n8n voient ces lignes.
