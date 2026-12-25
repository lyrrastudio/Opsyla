# Installation

[Back to the overview](../../README.en.md) | [Français](../installation.md)

## What you need

| Item | Details |
| --- | --- |
| Node.js | 22.12 or later. There are no dependencies to install. |
| git | Used for the versions and branches of each application. |
| n8n | Running and reachable from this computer, with MCP access enabled. Creating workflows through MCP requires n8n 2.13 or later. Opsyla is tested with n8n 3.6. |
| An AI | Optional. Without AI, you start from a blank page or an import. |

Opsyla is developed and tested on macOS. The audio clips of the "Tools" page use the Mac's voices.

## 1. Prepare n8n

In n8n, an owner or administrator opens the settings, then "Instance-level MCP", and enables MCP access. The [n8n documentation](https://docs.n8n.io/connect/connect-to-n8n-mcp-server) describes this page, whose layout varies with the version.

## 2. Start Opsyla

```bash
git clone https://github.com/lyrrastudio/Opsyla.git
cd Opsyla
node serveur/server.js
```

Open http://localhost:8090. To stop the studio, press Ctrl+C in the terminal.

To use another port:

```bash
PORT=8100 node serveur/server.js
```

## 3. Connect your n8n

A studio is always connected to an n8n. On first start, it asks for:

1. the address of n8n, for example `localhost:5678`;
2. the n8n account of the owner or an administrator;
3. permission to create workflows and tables, given on n8n's page.

After that, everyone enters the studio with their usual n8n account, including two-factor codes. The password is passed on to n8n and is not kept.

![The studio's sign-in page](../images/connexion.webp)

The session closes after 12 hours without activity. Only an owner or administrator can connect another n8n and change the AI settings. Connecting another n8n deletes nothing in the old one: the applications have to be published again in the new one.

## 4. Choose the AI

By default, the studio designs applications with Claude Code, if it is installed and signed in on this computer. You can choose Anthropic, OpenAI or a local AI in "AI settings". See [AI and agents](ai.md).

## 5. Plan for emails

An "Email" step needs an SMTP credential in n8n, under Credentials. Without it, publication stops and says so. The same credential lets the studio send a link to users who have [forgotten their password](groups.md#forgotten-password).

## Startup settings

These environment variables are all optional.

| Name | Purpose | Default |
| --- | --- | --- |
| `PORT` | Port of the studio | 8090 |
| `N8N_URL` | n8n address suggested on first start | |
| `STUDIO_MODELE` | Model Claude Code should use for design | |
| `DOSSIER_DONNEES` | Location of the data | `donnees/` |
| `HOTE_VU_DE_N8N` | Name of this computer as seen from n8n, useful for a local AI when n8n runs in Docker | `host.docker.internal` |
| `CLAUDE_BIN` | Path to Claude Code | |

To open the studio to a team, see [Installing on a server](server.md).

## Updating

```bash
git pull
```

Then restart the studio. Your applications are in `donnees/`, which the update does not touch.

## Backing up

Copy the `donnees/` folder. It contains the applications, their versions, the user accounts, the uploaded documents and the access to n8n: keep this copy in a protected place and never publish it. The cases people enter are in n8n and are backed up with it.
