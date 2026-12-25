# Importer un processus existant

[Retour à la présentation](../README.md) | [English](en/import.md)

Sur l'accueil, « Importer un processus existant » lit un ou plusieurs fichiers exportés et propose une application : formulaire, données, écrans, profils et processus.

![La page Importer](images/importer.webp)

La lecture se fait dans le studio, sans IA. Les fichiers restent sur l'ordinateur et ne sont pas conservés.

## Systèmes pris en charge

| Système | Fichiers | Où le trouver |
| --- | --- | --- |
| Nintex for SharePoint | `.nwf` | Dans l'éditeur du workflow, bouton Exporter |
| Nintex K2 | `.kspx`, `.kprx` | Le package créé avec Package and Deployment, ou le fichier du workflow |
| Power Automate | `.zip` (flux ou solution), `.json` | Menu Exporter du flux, ou la solution qui le contient |
| BPMN 2.0 | `.bpmn`, `.xml` | L'export BPMN de votre outil de modélisation |
| SharePoint Designer 2010 et 2013 | `.xoml` avec son `.rules`, `.xaml` | Le fichier du workflow |
| InfoPath | `.xsn`, ou une archive ZIP de ses fichiers source | Le modèle de formulaire publié |

## Le résultat

![Le résultat d'un import BPMN](images/importer-resultat.webp)

Vous voyez le processus, les écrans et un bilan. Vous pouvez changer le nom, préciser les adresses e-mail et choisir un modèle visuel. Rien n'est créé avant « Créer l'application ».

Le bilan distingue :

- **ce qui est repris** ;
- **ce qui est approché** : boucles faites une fois, étapes parallèles mises à la suite, retours en arrière arrêtés ;
- **ce qui reste à compléter** : étapes propres à SharePoint ou à un connecteur, remplacées par un repère « À compléter ».

## Ce qui n'est jamais repris

- le code, les clés et les accès ;
- les formulaires Nintex Forms ;
- les processus au-delà du dixième dans une même application.

Un import est un point de départ : relisez le processus et essayez-le avant de le mettre en service.
