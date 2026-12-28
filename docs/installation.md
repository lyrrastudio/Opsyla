# Installation

[Retour à la présentation](../README.md) | [English](en/installation.md)

## Ce qu'il faut

| Élément | Détail |
| --- | --- |
| Node.js | 22.12 ou plus récent. Aucune dépendance n'est à installer. |
| git | Utilisé pour les versions et les branches de chaque application. |
| n8n | En marche et joignable depuis cet ordinateur, avec l'accès MCP activé. La création de workflows par MCP demande n8n 2.13 ou plus récent. Opsyla est essayé avec n8n 3.6. |
| Une IA | Facultative. Sans IA, vous partez d'une page vide ou d'un import. |

Opsyla est développé et essayé sur macOS. Les clips audio de la page « Outils » utilisent les voix du Mac.

## 1. Préparer n8n

Dans n8n, un propriétaire ou un administrateur ouvre les réglages, puis « Instance-level MCP », et active l'accès MCP. La [documentation de n8n](https://docs.n8n.io/connect/connect-to-n8n-mcp-server) décrit cette page, dont la présentation change selon la version.

## 2. Démarrer Opsyla

```bash
git clone https://github.com/lyrrastudio/Opsyla.git
cd Opsyla
node serveur/server.js
```

Ouvrez http://localhost:8090, la page de présentation, puis « Ouvrir le studio ». Le studio a sa propre adresse, http://localhost:8090/studio. Pour arrêter le studio, faites Ctrl+C dans le terminal.

Pour utiliser un autre port :

```bash
PORT=8100 node serveur/server.js
```

## 3. Rattacher votre n8n

Un studio est toujours rattaché à un n8n. Au premier démarrage, il demande :

1. l'adresse de n8n, par exemple `localhost:5678` ;
2. le compte n8n du propriétaire ou d'un administrateur ;
3. l'autorisation de créer des workflows et des tables, donnée sur la page de n8n.

Ensuite, chaque personne entre dans le studio avec son compte n8n habituel, code de double authentification compris. Le mot de passe est transmis à n8n et n'est pas gardé.

![La page de connexion du studio](images/connexion.webp)

La session se ferme après 12 heures sans activité. Seuls un propriétaire ou un administrateur peuvent rattacher un autre n8n et changer les réglages de l'IA. Rattacher un autre n8n ne supprime rien dans l'ancien : les applications sont à publier de nouveau dans le nouveau.

## 4. Choisir l'IA

Par défaut, le studio conçoit les applications avec Claude Code, s'il est installé et connecté sur cet ordinateur. Vous pouvez choisir Anthropic, OpenAI ou une IA locale dans « Réglages de l'IA ». Voir [IA et agents](ia.md).

## 5. Prévoir les e-mails

Une étape « E-mail » demande un accès SMTP dans n8n, menu Credentials. Sans lui, la publication s'arrête et le dit. Le même accès permet d'envoyer un lien aux utilisateurs qui ont [oublié leur mot de passe](groupes.md#mot-de-passe-oublié).

## Réglages au démarrage

Ces variables d'environnement sont toutes facultatives.

| Nom | Rôle | Valeur par défaut |
| --- | --- | --- |
| `PORT` | Port du studio | 8090 |
| `N8N_URL` | Adresse de n8n proposée au premier démarrage | |
| `STUDIO_MODELE` | Modèle demandé à Claude Code pour concevoir | |
| `DOSSIER_DONNEES` | Emplacement des données | `donnees/` |
| `DOSSIER_SAUVEGARDES` | Emplacement des sauvegardes, de préférence sur un autre disque | `donnees/sauvegardes/` |
| `HOTE_VU_DE_N8N` | Nom de cet ordinateur vu depuis n8n, utile pour une IA locale quand n8n tourne dans Docker | `host.docker.internal` |
| `CLAUDE_BIN` | Chemin de Claude Code | |

Pour ouvrir le studio à une équipe, voir [Installer sur un serveur](serveur.md).

## Mettre à jour

```bash
git pull
```

Redémarrez ensuite le studio. Vos applications sont dans `donnees/`, que la mise à jour ne touche pas.

## Sauvegarder

Le studio copie ses données chaque nuit à 2 h, ou dès que possible si l'ordinateur était éteint ou en veille. Il garde ces copies 30 jours. Elles contiennent les applications, leurs versions, les comptes des utilisateurs et les documents envoyés.

La page « Sauvegardes », dans le menu de votre compte, montre les copies, en fait une à la demande et permet de revenir à l'une d'elles. Elle est réservée au propriétaire et aux administrateurs de n8n. Avant de revenir en arrière, le studio sauvegarde l'état actuel. Le lien avec n8n, l'IA et l'envoi des e-mails gardent leurs réglages du moment. Republiez ensuite vos applications.

Deux précautions restent à prendre :

- **Garder une copie ailleurs.** Par défaut, les sauvegardes sont sur le même disque que le studio. Choisissez un autre disque avec `DOSSIER_SAUVEGARDES`, ou copiez ce dossier ailleurs. Il contient aussi l'accès à n8n : protégez-le et ne le publiez jamais.
- **Sauvegarder n8n.** Les dossiers saisis dans les applications sont dans n8n, pas dans ces copies.
