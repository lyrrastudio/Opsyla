# Installer Opsyla sur un serveur

[Retour à la présentation](../README.md) | [English](en/server.md)

Par défaut, Opsyla n'est joignable que depuis l'ordinateur où il tourne. Pour ouvrir le studio et ses applications à une équipe, installez-le sur un serveur, derrière une adresse https.

- [Ce qu'il faut](#ce-quil-faut)
- [Installer avec Docker](#installer-avec-docker)
- [Premier démarrage](#premier-démarrage)
- [Sans Docker, ou avec votre propre relais https](#sans-docker-ou-avec-votre-propre-relais-https)
- [Ce qui protège le studio](#ce-qui-protège-le-studio)
- [Entretenir](#entretenir)
- [Limites](#limites)

## Ce qu'il faut

| Élément | Détail |
| --- | --- |
| Un serveur | Avec Docker et Docker Compose, et les ports 80 et 443 joignables |
| Un nom de domaine | Par exemple `studio.exemple.fr`, qui pointe vers ce serveur |
| Un n8n en https | Joignable par le serveur et par le navigateur des personnes qui conçoivent. L'accès MCP y est activé |

`localhost` ne convient pas pour l'adresse de n8n : dans un conteneur, ce nom désigne le conteneur lui-même.

## Installer avec Docker

```bash
git clone https://github.com/lyrrastudio/Opsyla.git
cd Opsyla
```

Créez à côté de `compose.serveur.yml` un fichier `.env` avec vos deux adresses :

```
DOMAINE=studio.exemple.fr
N8N_URL=https://n8n.exemple.fr
```

Puis démarrez :

```bash
docker compose -f compose.serveur.yml up -d --build
```

Deux conteneurs démarrent. Caddy reçoit les visiteurs, obtient le certificat https et le renouvelle. Opsyla n'est joignable que par lui.

## Premier démarrage

1. Ouvrez `https://studio.exemple.fr/studio` et entrez avec un compte n8n propriétaire ou administrateur.
2. Autorisez le studio sur la page de n8n.
3. Dans « Réglages de l'IA », choisissez Anthropic, OpenAI ou une IA locale : Claude Code n'est pas dans l'image. La clé se saisit dans n8n.

Faites ce premier rattachement avant de donner l'adresse à l'équipe. Chaque personne entre ensuite avec son compte n8n, et voit les applications [partagées avec elle](equipe.md).

## Sans Docker, ou avec votre propre relais https

Démarrez le studio avec son adresse publique, et faites suivre les demandes https vers son port :

```bash
ADRESSE_PUBLIQUE=https://studio.exemple.fr N8N_URL=https://n8n.exemple.fr node serveur/server.js
```

Le relais doit garder le nom demandé (`Host`) et ajouter l'adresse du visiteur à la fin de `X-Forwarded-For`. Caddy le fait sans réglage. Si le relais est sur une autre machine, ajoutez `ECOUTE=0.0.0.0` et réservez le port du studio au relais avec votre pare-feu.

| Variable | Rôle |
| --- | --- |
| `ADRESSE_PUBLIQUE` | Adresse https du studio, sans chemin. Elle active le fonctionnement sur un serveur |
| `N8N_URL` | Adresse de n8n. Obligatoire sur un serveur : les visiteurs ne peuvent pas en choisir une autre |
| `ECOUTE` | Adresse d'écoute, `127.0.0.1` par défaut. Une autre valeur est refusée sans `ADRESSE_PUBLIQUE` |
| `DOSSIER_DONNEES` | Emplacement des données, `donnees/` par défaut |

`/sante` répond `{"ok":true}` quand le studio tourne, pour votre outil de surveillance.

## Ce qui protège le studio

- Il refuse de démarrer si l'adresse publique n'est pas en https.
- Il n'accepte que les demandes faites à son nom et depuis ses propres pages.
- Le cookie de session n'est envoyé qu'en https. Une session dure 7 jours au plus, 12 heures sans activité.
- Les essais de mot de passe sont freinés par compte et par adresse.
- Le conteneur tourne sans droits d'administration et n'écrit que dans ses données.

Les applications en mode test demandent un compte du studio. En intégration et en production, elles demandent un compte de l'application. Leur page de connexion est visible de toute personne qui connaît l'adresse : si le studio est réservé à vos locaux, limitez l'accès par votre réseau ou votre VPN.

## Entretenir

**Mettre à jour**

```bash
git pull
docker compose -f compose.serveur.yml up -d --build
```

**Sauvegarder** : le studio fait une copie chaque nuit et la garde 30 jours, dans `donnees/sauvegardes/`. La page « Sauvegardes » permet d'y revenir ; voir [Sauvegarder](installation.md#sauvegarder). Ces copies sont dans le même volume que le reste : copiez aussi le volume `donnees` sur une autre machine, dans un endroit protégé, car il contient l'accès à n8n. Les dossiers saisis sont dans n8n et se sauvegardent avec lui.

## Limites

- Un seul exemplaire du studio par dossier de données : n'en démarrez pas deux.
- Le studio agit dans n8n avec une seule autorisation, donnée au premier démarrage. Les droits par personne sont tenus par le studio, pas par n8n.
- Un compte retiré dans n8n garde sa session du studio jusqu'à sa fin.
- La connexion par SSO n'est pas prise en charge.
