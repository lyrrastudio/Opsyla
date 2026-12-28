# Installing Opsyla on a server

[Back to the overview](../../README.en.md) | [Français](../serveur.md)

By default, Opsyla can only be reached from the computer it runs on. To open the studio and its applications to a team, install it on a server, behind an https address.

- [What you need](#what-you-need)
- [Installing with Docker](#installing-with-docker)
- [First start](#first-start)
- [Without Docker, or with your own https proxy](#without-docker-or-with-your-own-https-proxy)
- [What protects the studio](#what-protects-the-studio)
- [Maintenance](#maintenance)
- [Limits](#limits)

## What you need

| Item | Details |
| --- | --- |
| A server | With Docker and Docker Compose, and ports 80 and 443 reachable |
| A domain name | For example `studio.example.com`, pointing to this server |
| An n8n over https | Reachable by the server and by the browsers of the people who design. MCP access is enabled on it |

`localhost` is not suitable as the n8n address: in a container, this name refers to the container itself.

## Installing with Docker

```bash
git clone https://github.com/lyrrastudio/Opsyla.git
cd Opsyla
```

Next to `compose.serveur.yml`, create a `.env` file with your two addresses:

```
DOMAINE=studio.example.com
N8N_URL=https://n8n.example.com
```

Then start:

```bash
docker compose -f compose.serveur.yml up -d --build
```

Two containers start. Caddy receives the visitors, obtains the https certificate and renews it. Opsyla can only be reached through it.

## First start

1. Open `https://studio.example.com/studio` and sign in with an n8n owner or administrator account.
2. Authorize the studio on n8n's page.
3. In "AI settings", choose Anthropic, OpenAI or a local AI: Claude Code is not in the image. The key is entered in n8n.

Make this first connection before giving the address to the team. Everyone then signs in with their n8n account, and sees the applications [shared with them](team.md).

## Without Docker, or with your own https proxy

Start the studio with its public address, and forward https requests to its port:

```bash
ADRESSE_PUBLIQUE=https://studio.example.com N8N_URL=https://n8n.example.com node serveur/server.js
```

The proxy must keep the requested name (`Host`) and add the visitor's address at the end of `X-Forwarded-For`. Caddy does this without any configuration. If the proxy is on another machine, add `ECOUTE=0.0.0.0` and restrict the studio's port to the proxy with your firewall.

| Variable | Purpose |
| --- | --- |
| `ADRESSE_PUBLIQUE` | Https address of the studio, without a path. It turns on server operation |
| `N8N_URL` | Address of n8n. Mandatory on a server: visitors cannot choose another one |
| `ECOUTE` | Listening address, `127.0.0.1` by default. Any other value is refused without `ADRESSE_PUBLIQUE` |
| `DOSSIER_DONNEES` | Location of the data, `donnees/` by default |

`/sante` answers `{"ok":true}` when the studio is running, for your monitoring tool.

## What protects the studio

- It refuses to start if the public address is not https.
- It only accepts requests made to its own name and from its own pages.
- The session cookie is only sent over https. A session lasts 7 days at most, 12 hours without activity.
- Password attempts are throttled by account and by address.
- The container runs without administrator rights and only writes to its data.

Applications in test mode require a studio account. In integration and production, they require an application account. Their sign-in page is visible to anyone who knows the address: if the studio is reserved for your premises, restrict access through your network or VPN.

## Maintenance

**Updating**

```bash
git pull
docker compose -f compose.serveur.yml up -d --build
```

**Backing up**: the studio makes a copy every night and keeps it for 30 days, in `donnees/sauvegardes/`. The "Backups" page lets you go back to one; see [Backing up](installation.md#backing-up). These copies are in the same volume as everything else: also copy the `donnees` volume to another machine, in a protected place, because it contains the access to n8n. The cases people enter are in n8n and are backed up with it.

## Limits

- A single copy of the studio per data folder: do not start two.
- The studio acts in n8n through a single authorization, given on first start. Per-person access is enforced by the studio, not by n8n.
- An account removed from n8n keeps its studio session until it ends.
- Signing in through SSO is not supported.
