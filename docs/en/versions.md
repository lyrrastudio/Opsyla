# Versions and environments

[Back to the overview](../../README.en.md) | [Français](../versions.md)

Each application has its own git repository, managed by the studio. It is stored in `donnees/depots/<application>.git`.

![The Versions page](../images/versions.webp)

## Versions

The "Versions" page is part of the application settings. A button also opens it, beside the name of the branch. You stay in the application: switching branches keeps the page open, and a merge updates the editor at once. There you save a version, browse the history and restore an earlier version. Publishing always saves a version.

Git keeps the design of the application, never the cases people enter.

## Branches

A branch is a complete environment: its own tables, workflows and address, `/app/<application>_<branch>`. It starts with empty tables.

A typical path:

1. create a branch from `main`;
2. change the application and publish the branch;
3. test it at its address;
4. merge it into `main`, then publish `main`.

**Unpublishing**: each branch is unpublished separately, from the "Versions" page or with the round button beside "Open".

- The application closes for that branch and its workflows stop in n8n. The other branches do not change.
- Nothing is erased: the data, the versions and the users stay. "Publish" puts it back online.
- A reminder already scheduled by an open request may still be sent.
- In test, the "Edit" permission is enough; in integration and production, it takes "Manage".

**Merging** works element by element (screen, field, step). If both branches changed the same thing, the studio asks which to keep.

**Deleting a branch**: its workflows are archived, its tables stay in n8n, and its versions can still be recovered under `refs/corbeille`.

## Modes

Each branch has a mode.

| | Test | Integration | Production |
| --- | --- | --- | --- |
| Getting in | Signed in to the studio | Application account | Application account |
| Switching profiles | Freely | No | No |
| Emails and web services on `main` | Sent | Sent | Sent |
| Emails and web services on another branch | Noted in the history, unless the box is ticked | Noted in the history, unless the box is ticked | Sent |
| AI agents | Called | Called | Called |
| Sources shared by the group | Test data | Integration data | Production data |

In integration and production, the application opens on its sign-in page, in its own visual template, color and language. It does not display any account.

![An application's sign-in page](../images/app-connexion.webp)

Cases submitted in test mode carry the name of the profile: they do not belong to any account.

## Users

Open "Application settings", then "Users".

![The Users page](../images/reglages-utilisateurs.webp)

- A user has one or more profiles. Their account is shared by all the branches of the application and does not give access to the studio.
- On creation, the studio displays a temporary password once only. Pass it on: the person chooses their own at first sign-in.
- "Edit" changes the name and profiles, prevents sign-in or gives a new password.
- Someone who has forgotten their password asks for a new one from the sign-in page. The request appears on this page, or a link is sent by email if you have set it up. See [Forgotten password](groups.md#forgotten-password).
- If the application belongs to a [group](groups.md), its accounts are those of the group. Profiles stay specific to the application.

The server only sends each person the screens and cases of their profiles. A list set to "Only cases from the current profile" follows the person, not the profile.

## Remote repository

Optional, set per application: GitHub, GitLab or another git server. The studio uses git's access on this computer and stores no password. Synchronising receives, then sends, the current branch. Nothing is sent without that button.
