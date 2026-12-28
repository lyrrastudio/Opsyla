<p><img src="marque/opsyla-logo.svg" alt="Opsyla" height="64"></p>

[Français](README.md) | **English**

Opsyla is a studio for building internal applications. You describe the application, adjust it on screen, then publish it: its tables and processes are created in your own n8n.

![The editor: the application on top, its process below](docs/images/editeur.webp)

The interface is available in French and English. The screenshots show the French interface with made-up applications and people. This page covers every feature; the [detailed guides](#detailed-documentation) go further.

## Contents

- [Getting started](#getting-started)
- [Building an application](#building-an-application)
- [Data](#data)
- [AI and agents](#ai-and-agents)
- [Users, versions and environments](#users-versions-and-environments)
- [Folders and groups](#folders-and-groups)
- [Teamwork and record tracking](#teamwork-and-record-tracking)
- [Running on a server](#running-on-a-server)
- [Importing an existing process](#importing-an-existing-process)
- [How it works](#how-it-works)
- [Detailed documentation](#detailed-documentation)
- [Limits](#limits)
- [License](#license)

## Getting started

You need [Node.js](https://nodejs.org) 22.12 or later, git, and a running n8n with MCP access enabled (n8n 2.13 or later; Opsyla is tested with n8n 3.6). There are no dependencies to install.

```bash
git clone https://github.com/lyrrastudio/Opsyla.git
cd Opsyla
node serveur/server.js
```

1. In n8n, an owner or admin opens the settings, then "Instance-level MCP", and enables MCP access. See the [n8n documentation](https://docs.n8n.io/connect/connect-to-n8n-mcp-server).
2. Open http://localhost:8090. A page introduces Opsyla; "Open the studio" leads to the studio (http://localhost:8090/studio), where you enter the address of your n8n.
3. Sign in with an n8n owner or admin account, then allow Opsyla to create workflows and tables.

After that, everyone signs in with their usual n8n account, including two-factor codes. The password is passed to n8n and is not kept.

| Variable | Purpose | Default |
| --- | --- | --- |
| `PORT` | Port used by the studio | 8090 |
| `N8N_URL` | n8n address suggested on first start | |
| `STUDIO_MODELE` | Model Claude Code should use for design | |
| `HOTE_VU_DE_N8N` | Name of this computer as seen from n8n | `host.docker.internal` |
| `CLAUDE_BIN` | Path to Claude Code | |

## Building an application

Say who uses it, what they enter and who decides. The AI works in the background, and a notification tells you when it is done. You can also start from a blank page.

![The studio's home page, with the request field and the state of the applications](docs/images/accueil.webp)

![The home page while an application is being created](docs/images/ia-en-cours.webp)

### Ready-made applications

The catalogue holds 22 applications in English and French, sorted by industry (SaaS, real estate, construction, healthcare…) and by area (sales, marketing, video, HR…). Each comes with its screens, data, rules, roles and process. AI agents and emails are optional. These applications prepare, approve and track work: they do not place phone calls or post to social networks themselves.

![The application catalogue](docs/images/catalogue.webp)

### Screens

Eight blocks: title, text, form, record list, figure, chart, pending decisions and button. In Edit mode, a click in the preview opens the settings of an element; in Try mode, the preview behaves like the application, and nothing is written to n8n. Take a block from the panel on the right and drop it in place: it follows the mouse, and a band shows where it will land. Drag a block or a field to the edge of another to put them side by side, or add a row of 2, 3 or 4 columns; on a phone, everything stacks. The editor's panels fold, and a phone version lets you read, try and publish. Lists can also be shown as columns by status or as a calendar. Forms accept calculated fields such as `{{quantity}} * {{price}}`, repeating rows with a total, and a drawn or typed signature.

When you ask the AI for a change, it shows each screen before and after. Nothing changes until you accept.

![A block dragged from the panel on the right to the screen](docs/images/glisser.webp)

![A selected form and its settings](docs/images/formulaire.webp)

### Processes

Human task, condition, wait, status, field update, history note, email, web service and AI agent. Write `{{field}}` in a text to insert a value from the record.

![A process with an AI agent, two approvals and an email](docs/images/processus.webp)

A process starts when a form is submitted, or at a fixed time: daily, on chosen weekdays or once a month. A human task can ask several roles at once, and have a deadline, reminders, a stand-in role and an email notice.

### Rules

A rule reacts while someone fills in a screen: when something happens, if conditions are met, then show, hide, require or lock a field, open a dialog, change screen, fill in a value or stop the submission. The server checks the rules again on submission.

![The rule editor below the screen preview](docs/images/regles.webp)

### Look

Thirteen visual templates, including the official “Opsyla” template, offered first. Each has its own typography, navigation and layout, on desktop and mobile. One color drives every shade. Pictures can be replaced with your own, from a file or an address.

![The thirteen visual templates on the same application](docs/images/modeles.webp)

### Publishing

Publishing checks the application, creates or updates its tables and workflows in a "Studio" folder in n8n, and records a version. This translation is fixed and uses no AI. The application then opens at `http://localhost:8090/app/<name>`.

| Home | Pending decision |
| --- | --- |
| ![Home of the published application](docs/images/app-accueil.webp) | ![A request to accept or refuse](docs/images/app-valider.webp) |

| Record list | Sign-in page |
| --- | --- |
| ![Record list with its filters](docs/images/app-suivi.webp) | ![Sign-in page in the application's colors](docs/images/app-connexion.webp) |

## Data

Each table opens as a grid with sorting, filters, search and direct editing. Rows are read from and written to n8n straight away. You can export to Excel or CSV, and import a file of up to 5,000 rows and 10 MB after matching its columns to your fields.

![The data grid](docs/images/donnees.webp)

## AI and agents

Two separate settings: who designs in the studio (Claude Code by default, Anthropic, OpenAI or a local AI), and who answers in your applications' agents (Anthropic, OpenAI or a local AI with an OpenAI-compatible API, such as Ollama or LM Studio). API keys are entered in n8n and never reach the studio.

An agent reads the record, its attached documents (PDF or image, 8 MB) and up to four tables, then fills in fields. Each application can have a monthly budget: if the longest possible answer could exceed it, the AI is not called and the fallback step takes over. An agent can be wrong, so put a human task behind it when the decision matters.

![The settings of an AI agent in a process](docs/images/agent.webp)

The savings page compares the time spent with and without the application, from the records actually processed and your own assumptions.

![The savings page and its report](docs/images/reglages-gain.webp)

## Users, versions and environments

Roles decide which screens people see and what they approve. Users are created per role in the application settings, with a temporary password shown once.

![The users page, grouped by role](docs/images/reglages-utilisateurs.webp)

Each application has its own git repository. A branch is a full environment with its own tables, workflows and address, and merging works element by element. A remote repository (GitHub, GitLab or another git server) is optional, and nothing is sent until you synchronize.

![The versions page with branches and their mode](docs/images/versions.webp)

| Mode | Signing in | Emails and web calls |
| --- | --- | --- |
| Test | Studio account, any role | Sent on `main`; on other branches only noted in the history unless you tick the option |
| Integration | Application account | Same as test |
| Production | Application account | Sent |

## Folders and groups

File your applications in folders and subfolders. Bring together in a group those that have the same users: a parent page presents them, a single sign-in opens them all, and each application keeps its own profiles. Create an application from the group and the AI reuses its shared data. Share a table between these applications, with separate data in test, integration and production. [Learn more](docs/en/groups.md)

![The parent page of a group](docs/images/groupe-parent.webp)

## Teamwork and record tracking

A new application is visible only to its creator and to n8n owners and admins, who always manage everything. Share it from the "Team" page of its settings, with one person or with the whole team. Applications created before these levels existed stay managed by the whole team until you change that.

| Level | What it allows |
| --- | --- |
| View | See screens, processes and versions, try the application in test mode, duplicate it |
| Edit | Also change everything, see data and tracking, ask the AI, publish a branch in test mode |
| Manage | Also publish in integration and production, manage users, team and repository, archive and delete |

![The team page](docs/images/equipe.webp)

The tracking page shows which records are waiting, late or stopped by an error, with a link to the n8n execution.

![The record tracking page](docs/images/suivi.webp)

## Running on a server

By default the studio is reachable only from the computer it runs on. To open it to a team, you need a server with Docker, a domain name pointing to it, and an n8n reachable over https. Create a `.env` file next to `compose.serveur.yml`:

```
DOMAINE=studio.example.com
N8N_URL=https://n8n.example.com
```

```bash
docker compose -f compose.serveur.yml up -d --build
```

Caddy obtains and renews the https certificate. Sign in first with an n8n owner or admin account, before sharing the address, then choose Anthropic, OpenAI or a local AI in the AI settings: Claude Code is not in the image. Without Docker, set `ADRESSE_PUBLIQUE` (the public https address) and `N8N_URL`, and put your own https proxy in front. Back up the `donnees` volume.

## Importing an existing process

| System | Files |
| --- | --- |
| Nintex for SharePoint | `.nwf` |
| Nintex K2 | `.kspx`, `.kprx` |
| Power Automate | `.zip` (flow or solution), `.json` |
| BPMN 2.0 | `.bpmn`, `.xml` |
| SharePoint Designer 2010 and 2013 | `.xoml` with its `.rules`, `.xaml` |
| InfoPath | `.xsn`, or a ZIP of its source files |

Files are read on your computer, without AI, and are not kept. You see the resulting application, what was approximated and what is left to complete before anything is created. Code, keys, credentials and Nintex Forms are never imported.

![The result of a BPMN import](docs/images/importer-resultat.webp)

## How it works

An application is a single design: tables, screens, rules and processes. The server normalizes and checks it, translates it into standard n8n nodes and sends it through n8n's MCP server. A human task puts the workflow on hold, and the decision made in the application resumes it. Publishing again replaces the nodes of the same workflows, so manual changes made to them in n8n are lost.

Your data lives in n8n. The `donnees/` folder holds the designs, versions, user accounts, uploaded documents and the n8n connection. It is excluded from git: back it up, and never publish it.

## Detailed documentation

| Guide | Content |
| --- | --- |
| [Installation](docs/en/installation.md) | Prepare n8n, start, sign in, choose the AI, update, back up |
| [Building an application](docs/en/guide.md) | Screens, blocks, processes, rules, appearance, profiles and publishing |
| [Teamwork](docs/en/team.md) | Access per application, due dates, reminders and request tracking |
| [Folders, groups and passwords](docs/en/groups.md) | Subfolders, shared accounts, parent page, forgotten password |
| [Installing on a server](docs/en/server.md) | Docker, https address, protection, backup |
| [Catalogue](docs/en/catalogue.md) | The 22 ready-made applications, by industry and area of use |
| [Data](docs/en/data.md) | Grid, keyboard shortcuts, import and export |
| [AI and agents](docs/en/ai.md) | Providers, keys, budget, agents, savings and tools |
| [Versions and environments](docs/en/versions.md) | Branches, merging, modes, users and remote repository |
| [Importing a process](docs/en/import.md) | Supported systems, report, what is not carried over |
| [How it works and code](docs/en/architecture.md) | What is created in n8n, security, files, contributing |
| [Troubleshooting](docs/en/troubleshooting.md) | Common messages and solutions |

## Limits

- Run a single copy of the studio per data folder.
- The studio acts in n8n through one shared authorization. Per-person access is enforced by the studio, not by n8n.
- Signing in to n8n through SSO is not supported.
- Developed and tested on macOS. The audio clip tool uses the Mac's voices.
- The studio backs up its data every night and keeps the copies for 30 days. The records people enter are in n8n, to be [backed up too](docs/en/installation.md#backing-up).
- Nothing is deleted in n8n: a removed process is unpublished, and tables stay.

## License

Opsyla is released under the [Apache License 2.0](LICENSE). You may use, modify and sell it, including in a commercial product. If you redistribute it, modified or not, keep the license and the attribution in the [NOTICE](NOTICE) file:

> Opsyla, développé par Lyrra Studio, https://github.com/lyrrastudio/Opsyla

The idea of layers, live preview and patch cords comes from Origami Studio (Meta, Apache License 2.0). No code was taken from it. Nintex, Power Automate, SharePoint, InfoPath, n8n, Anthropic and OpenAI are names of their respective owners; Opsyla is not affiliated with any of them.
