# Folders, groups and passwords

[Back to the overview](../../README.en.md) | [Français](../groupes.md)

A **folder** files your applications in the studio. A **group** brings together applications that have the same users. The two are independent: an application can be in a folder, in a group, in both or in neither.

## Filing applications in folders

![Folders on the home page](../images/dossiers.webp)

- "New folder" creates a folder where you are. A folder can contain others, up to 8 levels deep.
- Drag an application onto a folder, or choose "File in a folder" in its "…" menu.
- The "…" menu of a folder lets you rename, move or delete it. Deleting a folder deletes no application: what it contains moves up one level.
- Search covers all applications, whatever their folder.

Folders are shared by everyone who uses the studio. They change nothing about permissions: people only see the applications shared with them.

## Bringing applications together in a group

The applications of a group share the same accounts. A parent page presents them, and a single sign-in opens them all.

![The parent page, once signed in](../images/groupe-parent.webp)

1. Open "Groups", then "Create a group".
2. [Create applications in the group](#creating-an-application-in-the-group), or click "Add an existing app".
3. Give each person their profiles, application by application.
4. Pass on the address of the parent page.

![The page of a group in the studio](../images/groupe-reglages.webp)

### Creating an application in the group

The group's page offers the same starting points as the home page: describe it to the AI, pick one from the [catalog](catalogue.md), [import a process](import.md) or start from a blank page. The application is born in the group.

| Starting point | What the application gets |
| --- | --- |
| Description to the AI | The AI reuses the shared sources that serve your request instead of creating them again, and keeps the profile names of the group. |
| Catalog, import, blank page | The application keeps its own tables. The group's sources are waiting in the editor, under "Shared by the group". |

**Users.** The group's accounts work at once for the new application. With "Give people in the group the profiles with the same name", someone who is a "Manager" in another application of the group is one here too. Untick the box to give the profiles yourself.

**What the AI receives.** The name of the group, the name, description and profiles of its applications, and the name and fields of the shared sources. No person and no row is sent to it.

The catalog and the import show the group at the top of the page. "Create outside the group" forgets it. It takes the "Manage" permission on all the applications of the group.

### What is shared, what is not

| Shared by the group | Specific to each application |
| --- | --- |
| Name, email address, username and password | Profiles |
| Signing in and out | Screens, data and processes |
| Whether the account may sign in | Mode: test, integration or production |
| The data tables you choose to share | The other tables |

- Someone who signs in to the parent page or to one application of the group is signed in to all of them. Signing out also applies to all.
- The parent page only shows the applications where the person has a profile. It points out the decisions waiting for them.
- The parent page and each application open in their own tab.
- An application that is in test, archived, unpublished or not yet published does not appear on the parent page. The group says so.
- In the application, its name and the "My applications" entry lead back to the parent page.

### Sharing data between applications

A table can serve every application of the group. They read and edit the same rows: nothing is copied.

1. In an application of the group, open the table, then click the share icon beside its name.
2. In another application, the table appears under "Shared by the group", in the list of data. Click it to add it, then publish.
3. In the group's settings, "Shared data sources" lists each source and the branches that use it, by environment.

**One environment, its own data.** A source has different rows in test, integration and production. A branch only uses those of its mode: a branch in integration reads and edits the integration data. When a branch changes mode, publish it: until then, the application refuses to show or edit its data.

**Starting rows.** When you share, the dialog says where the rows of each environment come from. If several branches of the application are in the same environment, they then use the same rows. The former rows of the other branches stay in n8n but are no longer shown.

**Fields.** They are set in the application that shares. Once it is published, the other applications receive the new fields and must be published in turn.

**History.** Tasks, history and processes remain specific to each application.

**Stopping.** While another application uses the source, the studio refuses to stop sharing it, to remove the application from the group or to delete it. First remove the source from the other applications, then publish them. No row is deleted.

Sharing or stopping takes the "Manage" permission on the application. Using a source of the group takes the "Edit" permission.

### Adding an application that already has users

Its users join the group with their profiles. If the same username already exists in the group, the two accounts become one, and the person uses the group's password. So check before adding it that the same username really is the same person. Everyone will have to sign in to that application again.

### Removing an application or deleting the group

Each application keeps the people who have a profile in it, with their password. When a group is deleted, people without any profile lose their account.

### Who manages a group

It takes the "Manage" permission on all its applications. See [Teamwork](team.md). An application belongs to one group only, and a group holds 60 applications at most.

### Look of the parent page

Name, description, color, language, visual template, page picture and sign-in picture are set in the group.

## Users' email addresses

Every user, in an application or in a group, has a name, an email address and a username.

- The address receives the application's notifications and the forgotten password link.
- The username is for signing in. Leave it empty to use the email address. It cannot change afterwards, because it signs the requests already sent; the address can.
- The address is optional. Without it, the person receives no email, and the studio shows "No email address" beside their name.
- For an account created before this setting, the username is used as the address if it is one.
- When an application joins a group, someone already in the group keeps the group's address.

## Forgotten password

Every sign-in page, for applications and groups alike, has the link "Forgotten your password?".

![Asking for a new password](../images/mot-de-passe-oublie.webp)

### Without sending emails

This is how it works at first. The request appears on the application's "Users" page, or in the group. Check that it really comes from this person, then give them a new password: it is temporary, and they choose their own when signing in.

### With a link by email

1. In n8n, Credentials menu, add an SMTP credential and enter your mailbox settings.
2. In the studio, open "Users", then "When someone forgets their password".
3. Enter the sending address and choose "Turn on sending".
4. Check with "Send me a trial".

Only an owner or administrator of n8n can turn on sending. The setting applies to all the studio's applications.

The person enters their username or email address. They receive at that address a link valid for one hour, which works only once. If several accounts have the same address, the username is needed. Requests from people without an address keep appearing in the studio.

The sign-in page always gives the same answer, whether the account exists or not: it does not reveal who has an account.
