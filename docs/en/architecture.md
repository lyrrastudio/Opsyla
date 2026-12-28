# How it works and code

[Back to the overview](../../README.en.md) | [Français](../architecture.md)

## From design to n8n

```mermaid
flowchart LR
  A[Description or import] --> B[Application design]
  B --> C[Preview and trial in the browser]
  B --> D[Checks]
  D --> E[Translation without AI]
  E --> F[n8n MCP]
  F --> G[Tables and workflows]
  G <--> H[Published application]
```

An application is a single design: tables, screens, rules and processes. `serveur/modele.js` normalizes and checks it, `serveur/compilateur.js` translates it, `serveur/publier.js` sends it to n8n through its MCP server.

## What is created in n8n

Everything is placed in a "Studio" folder.

| Item | Name or purpose |
| --- | --- |
| One table per application table | `studio_<application>__<table>` |
| A shared source, in an environment that has no rows yet | `partage_<source>__<environment>` |
| Task table | `studio_<application>__taches__` |
| History table | `studio_<application>__journal__` |
| Table of AI calls, if the application has an agent | `studio_<application>__ia__` |
| One workflow per process | The steps you drew, as ordinary n8n nodes |
| Service workflows | Read the data, save a form without a process, edit the data from the grid |

The workflows use standard nodes: Webhook, Data Table, If, Wait, Send Email, HTTP Request, Code and Respond to Webhook. A human task puts the workflow on hold; the decision made in the application resumes it.

To show data, the studio asks n8n for one reading and shares it among everyone using the application. It reads n8n again at once after a submission, a decision or a correction, every 5 seconds during the following 3 minutes, then once a minute. A change made directly in n8n therefore appears within a minute at most. These readings are not kept in the n8n execution history, unless they fail.

An application published with an older version of the studio shows "To be published again": it works, and publishing it again gives it the workflows of the current version.

Publishing again updates the same workflows and replaces their nodes. A change made by hand in n8n on these workflows is therefore lost at the next publication.

## Security

- By default, the server only listens on `127.0.0.1`. [On a server](server.md), it requires an https address. In both cases, it refuses requests coming from another address or another site.
- Access to n8n is authorized once on n8n's page (OAuth with PKCE), then kept in `donnees/`, which is excluded from git.
- n8n passwords are passed on to n8n and are not kept.
- The keys of AI providers stay in n8n.
- The webhooks only accept calls carrying the studio's key.
- In integration and production, permissions are enforced by the server: people only receive the screens and cases of their profiles, and only handle their own tasks.
- Permissions on each application in the studio are checked by the server on every request.
- Repeated password attempts are throttled.
- The link for a forgotten password works only once, for one hour. The studio only keeps a fingerprint of it, and n8n does not keep the execution that sends it.
- A picture taken from an address is copied once. Addresses on the internal network are refused.

To report a vulnerability, open an issue asking for a contact, without giving the details publicly.

## Limits

- A single copy of the studio per data folder.
- The studio acts in n8n through a single authorization, shared by everyone.
- Signing in to the studio through SSO is not supported.
- An account removed from n8n keeps its studio session until it ends, at most 12 hours without activity.
- Uploaded documents stay in `donnees/fichiers/`, and n8n keeps a copy in the execution history when an agent reads them.
- Dictation is done by the browser, which may send the sound to its vendor.
- n8n limits the number of requests: several publications in a row may require a few minutes of waiting.
- A long list is shown 50 rows at a time. Search and filters cover every row.
- Removing a process unpublishes it in n8n, without erasing it. Tables are never erased.
- An application has only one language at a time.

| Item | Maximum per application |
| --- | --- |
| Tables | 12, with 40 fields each |
| Screens | 20, with 30 blocks and 40 rules each |
| Processes | 20, with 150 steps each |
| Profiles | 12 |

## Files

The server is written in JavaScript for Node.js, without dependencies. The interface uses native JavaScript modules, without a build step. File names and identifiers in the code are in French; comments are in English.

| Location | Content |
| --- | --- |
| `serveur/server.js` | API addresses and served files |
| `serveur/modele.js` | Shape of an application and checks before publication |
| `serveur/compilateur.js`, `serveur/publier.js`, `serveur/mcp.js` | Translation and delivery to n8n |
| `serveur/acces.js`, `serveur/comptes.js`, `serveur/visible.js` | Signing in to the studio, application users, what each one receives |
| `serveur/droits.js` | Who views, edits or manages each application |
| `serveur/groupes.js`, `serveur/dossiers.js` | Groups of applications and shared accounts; studio folders |
| `serveur/sources.js` | Data sources shared inside a group: which n8n table for which environment |
| `serveur/courrier.js`, `serveur/images.js` | Sending password links through n8n; pictures chosen by the person |
| `serveur/suivi.js`, `serveur/rangement.js` | Request tracking; duplicate, unpublish, archive, delete |
| `serveur/versions.js`, `serveur/depot.js`, `serveur/fusion.js` | Branches, git commands, comparison and merging |
| `serveur/ia.js`, `serveur/fournisseurs.js`, `serveur/ia-reglages.js`, `serveur/agent.js`, `serveur/claude-code.js` | Requests to the AI, providers, settings, agent code |
| `serveur/travaux.js`, `serveur/demandes.js` | Background requests to the AI; their history |
| `serveur/lectures.js` | Shared, spaced-out readings of n8n |
| `serveur/sauvegardes.js`, `public/sauvegardes.js` | Nightly backup and restoration |
| `serveur/grille.js`, `serveur/classeur.js` | Table rows, reading Excel and CSV |
| `serveur/importer/` | Reading exports, one file per system |
| `public/presentation.js`, `public/presentation.css`, `public/vitrine.js`, `public/aiguillage.js` | Introduction page, at the root; previews shared with the catalogue; old links sent on to `/studio` |
| `public/studio.js`, `public/studio.css` | Editor, at `/studio` |
| `public/rendu.js`, `public/riche.js`, `public/app.js` | Drawing applications, in the preview and once published |
| `public/creation.js` | Creation form, on the home page and in a group |
| `public/groupe.js`, `public/guichet.js` | Parent page of a group; signing in and forgotten password |
| `public/groupes.js`, `public/utilisateurs.js`, `public/motdepasse.js`, `public/images.js`, `public/depublier.js` | In the studio: groups, users, password requests, choice of pictures |
| `public/modeles.css`, `public/scenes.js`, `public/polices/` | Character of each visual template, drawn pictures, fonts |
| `public/calculs.js`, `public/vues.js` | Formulas and multiple lines, columns by status and calendar |
| `public/rangees.js` | Rows and columns: `rang` and `largeur` (in twelfths) of a block, `dispo` for the fields of a form. Nothing is written until something is laid out |
| `public/regles.js`, `public/regles-editeur.js` | Rules engine, shared with the server, and its editor |
| `public/catalogue.js`, `public/catalogue-apps.js` | Catalogue and ready-made applications |
| `public/grille.js`, `public/tableau.js` | Grid, import and export |
| `public/toile.js`, `public/disposition.js`, `public/simulateur.js` | Diagram, tidying up, trial |
| `public/glisser.js` | Dragging and dropping blocks, fields and screens |
| `public/proposition.js` | Changes suggested by the AI, screen before and after |
| `public/accueil.js`, `public/pages.js`, `public/equipe.js`, `public/suivi.js`, `public/versions.js` | Home and studio pages |
| `public/panneaux.js`, `public/panneaux.css` | Folding panels, block palette, phone version of the editor |
| `public/relief.css`, `public/theme.js` | The studio's theme, loaded last: colors, relief, motion; light or dark choice. It leaves the applications alone |
| `public/en.js`, `public/langue.js` | English texts and translation |
| `Dockerfile`, `compose.serveur.yml` | Installation on a server |
| `essais/`, `.github/workflows/essais.yml` | Automatic trials, run on every push to GitHub |
| `exemples/` | Designs of sample applications |
| `marque/` | Logo |
| `donnees/` | Created on startup, never in git: applications, repositories, accounts, documents, access to n8n |

## Contributing

1. Create a branch from `main`.
2. Keep the project free of dependencies.
3. Write comments and commit messages in English.
4. Write the interface texts in French in the code, between `` T`…` ``, and their English version in `public/en.js`. Check with `node serveur/traductions.js`.
5. Update both versions of the documentation: `docs/` in French, `docs/en/` in English.
6. Run the trials with `npm test`, or only some of them with `npm test -- grille pages`. They need Node 22.12, git, openssl and Chrome; if Chrome is not found, give its path in the `CHROME` variable. The trials use an empty folder, a simulated n8n and a simulated AI: your data and your n8n are not touched. Add a trial for what you change.
7. Try your change on an application in test mode. `node serveur/essais.js` runs an end-to-end trial on the published "Signalement d'incidents" (incident reports) application; it asks for an n8n account and adds trial cases.
8. Open a pull request that says what changes for the person using Opsyla.

Never attach a key, a password, a client export or the content of `donnees/`.
