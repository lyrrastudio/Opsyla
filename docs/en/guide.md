# Building an application

[Back to the overview](../../README.en.md) | [Français](../guide.md)

This guide follows the "Demandes de formation" (training requests) example: an employee asks for a training course, an AI agent gives an opinion, their manager approves, and human resources give their agreement above €5,000. Its design is in [exemples/formations.json](../../exemples/formations.json). The screenshots show the French interface; the labels in this guide are those of the English one.

- [Getting started](#getting-started)
- [The editor](#the-editor)
- [Screens and their blocks](#screens-and-their-blocks)
- [Processes](#processes)
- [Screen rules](#screen-rules)
- [Application settings](#application-settings)
- [Publishing](#publishing)
- [Using the application](#using-the-application)

## Getting started

At the root of the studio, a page introduces Opsyla with real screens: a sample sentence becomes an application and its process, and the thirteen visual templates can be tried with a click. Write your own sentence, then "Create this app": it waits for you in the studio, after signing in. Old studio links, which went through the root, still work.

![The introduction page, at the root](../images/presentation.webp)

The studio's pages open from the bar of round buttons on the left; in a narrow window, it moves to the top. The home page shows how many applications are published, and how many are drafts, in test, in integration or in production. Four paths lead to an application.

![The studio's home page](../images/accueil.webp)

- **Describe it.** Say who uses it, what they enter and who decides. "Visual template" sets the look, or leaves it to the AI. "Dictate" appears if your browser supports it. The round button at the bottom right of the field sends the request.
- **[Pick a ready-made application](catalogue.md)**, by industry or by area of use.
- **Start from a blank page.**
- **[Import an existing process](import.md).**

![A request written on the home page](../images/creer.webp)

The AI carries on if you change pages or close the tab. A notification at the bottom right tells you when it is done.

![The notification when the application is ready](../images/ia-terminee.webp)

Your applications are listed under the request, each shown as it really is, with its mode, its group and its "Open", "Activity" and "Users" buttons. The "…" menu lets you duplicate, [share](team.md) or archive. An archived application is found under "Archived". Deletion is final in the studio; a copy stays in `donnees/corbeille`, and the tables stay in n8n.

To file them in folders, or bring together those that have the same users, see [Folders, groups and passwords](groups.md). An application can also be [born in a group](groups.md#creating-an-application-in-the-group).

The studio opens in light mode. Your account menu lets you choose "Dark", or "Automatic" to follow your computer's setting.

![Applications on the home page](../images/applications.webp)

## The editor

![The editor in the "Both" view](../images/editeur.webp)

- **On the left**: the screens and their blocks, the tables, the application settings, and the request to the AI.
- **In the center**: the preview and the process. "Screen", "Both" and "Process" choose what is displayed.
- **On the right**: the settings of the selected element.
- **At the top**: the current branch, the versions, request tracking once the application is published, undo and redo (⌘Z and ⇧⌘Z, or Ctrl), "Open" and "Publish".

The left and right panels fold with the small button on their edge. A strip of icons stays to open them again. This choice is kept in your browser. In a narrow window, only one panel opens at a time.

![The editor with both panels folded](../images/editeur-replie.webp)

When you open an application, the editor returns to the view you last chose and shows the whole diagram.

In the "Screen" view, every screen of the application, and its sign-in page, is shown in miniature under the preview. Click a miniature to show that screen. On a phone, the list is under "Contents".

![The screens in miniature under the preview](../images/miniatures.webp)

Under the preview, two buttons say what it is for:

- **Edit**: a click selects an element and opens its settings on the right. Nothing else happens: a document field does not ask for a file, a list does not open, a button does not change screen.
- **Try**: the preview behaves like the application.

A field selected in a form shows its name, whether it is required, its choices, its position and its rules. For a document field, you can attach a trial document there.

In "Try" mode, fill in a form and the diagram lights up step by step. Nothing is written to n8n during this trial. "Restart the trial" starts over. Under the preview, choose computer, tablet or phone, and "Sample data" to see the screen filled in.

To add a block, take it from the panel on the right and drop it where you want it on the screen. It follows the mouse, and an orange band shows where it will land. A click adds it at the end of the screen. Rows of 2, 3 or 4 columns are dragged the same way.

![A "Figure" block dragged to the screen, with the band showing its place](../images/glisser.webp)

Drag screens and blocks to change their order, in the list on the left or in the preview. On the keyboard: Alt and the up and down arrows.

### Rows and columns

![A form in columns](../images/lignes-colonnes.webp)

- **Side by side**: in the preview, drag a block and drop it at the left or right edge of another. Above or below, it takes a whole row. On the keyboard, in the list on the left: Alt and the right arrow puts the block beside the previous one, Alt and the left arrow puts it back on its own.
- **Add a row**: select the screen, then 2, 3 or 4 columns. Free slots appear. Drag a block into one, or select a slot to put a new block there. A slot left free keeps its empty space in the application.
- **Width**: in the settings of a block or a field, from one sixth to the full row. If you choose nothing, the space is shared. A row holds six elements at most.
- **In a form**: choose 1, 2 or 3 columns at once, or drag the fields one by one. "Like the template" restores the original layout. The form takes the whole width of the screen, or of the column it is placed in.

On a phone, everything stacks. An application that is already published keeps its previous layout until the next publication.

The draft saves itself.

### Asking the AI for a change

Open "Ask for a change", at the bottom of the left panel, and write for example: "if the amount exceeds 10,000 euros, show a justification". If you edit the application while the AI is working, your changes are kept.

The AI suggests, you decide: the suggestion shows each screen before and after, with the list of changes. Nothing is modified until you choose "Accept the changes".

The clock icon next to the title opens the application's request history: the date, the person, the text, the AI's answer and what became of it. "Use this text again" puts it back in the input box. The history keeps the last 300 requests, across all branches. Everyone who can edit the application sees all of it.

![The request history](../images/historique-demandes.webp)

### On a phone

The editor becomes a viewer. Three buttons sit at the bottom: "Contents" (the screens, the data, the settings and the request to the AI), "Screen" (the application, to try as if you were using it) and "Process" (tap a step to read what it does). "Publish" stays at the top. Screens and processes are built on a computer.

| Contents | Screen | Process |
| --- | --- | --- |
| <img src="../images/telephone-contenu.webp" alt="The contents of an application on a phone" width="240"> | <img src="../images/telephone-ecran.webp" alt="A screen to try on a phone" width="240"> | <img src="../images/telephone-processus.webp" alt="A process step on a phone" width="240"> |

## Screens and their blocks

![A selected screen, with the available blocks on the right](../images/ecran.webp)

| Block | Purpose |
| --- | --- |
| Title, Text | Introduce the screen |
| Form | Enter a case, then start a process or save only |
| List of cases | Show cases as cards, a table, columns by status or a calendar, either all of them or only those of the current profile |
| Figure | Count, sum or average |
| Chart | Bars, shares of a total or trend over time |
| Decisions to make | The tasks waiting for the signed-in person |
| Button | Open a screen or trigger a rule |

"Visible to" limits a screen to certain profiles. With nothing ticked, everyone sees it.

The fields of a table have a type: text, long text, number, date, choice, yes or no, document, row taken from another table, calculation, multiple lines or signature.

- **Calculation**: a formula such as `{{quantite}} * {{prix}} * 1.2`, with `+ - * / %` and parentheses. It updates while the form is being filled in, and the server computes it again on submission. An empty field counts as zero.
- **Multiple lines**: a small table inside the case, for example the items of a quote. 10 columns and 200 lines at most, with a total that can be reused in a calculation.
- **Signature**: drawn with a finger or a mouse, or typed on the keyboard. It is an image attached to the case, not a qualified electronic signature.

![A form with lines and a total](../images/formulaire-lignes.webp)

| Columns by status | Calendar |
| --- | --- |
| ![Quotes sorted by status](../images/colonnes.webp) | ![Installations planned in the month](../images/calendrier.webp) |

The trend of a chart counts by day over two weeks, by week over four months, and by month beyond that. Each person only sees the cases they are entitled to.

## Processes

A process describes what happens after a form is submitted, or on a schedule: every day, on certain days of the week or once a month. On a schedule, it works on the cases already saved, with a given status if you wish, or creates a new case.

![The training approval process](../images/processus.webp)

| Step | Purpose | Outputs |
| --- | --- | --- |
| Human task | Waits for a profile's decision | Accepted, Declined |
| Condition | Compares a field with a value | Yes, No |
| AI agent | Reads the case and fills in fields | Proposal made, No answer |
| Wait | Pauses for a few minutes, hours or days | |
| Status | Changes the status of the case | |
| Change a field | Writes a value to the case | |
| Activity note | Adds a line to the history of the case | |
| Email | Sends a message | |
| Web service | Calls an address and can keep the response | |

- "Add a step" places it on the diagram. Pull a link from a socket to connect it.
- Write `{{field}}` in a text to insert a value from the case, for example `Approve: {{intitule}} (€{{cout}})`.
- At the top right of the diagram: zoom in, zoom out, recentre, tidy up. ⌘ or Ctrl with the wheel also zooms.
- Due dates, reminders and decisions by several people: see [Teamwork](team.md#setting-a-due-date-on-a-task).
- A step with incorrect settings is flagged, and publication waits until it is fixed.

A process cannot loop. A form without a process simply saves its answer.

## Screen rules

A rule reacts while someone is filling in the screen. Open "Rules" under the name of the screen, or click a field, a form or a button in the preview, then "Add a rule".

![A rule: when, if, then](../images/regles.webp)

- **When**: a value changes, the screen opens, a button is clicked, a form is submitted, the form has been saved.
- **If**: one or more conditions on the fields or the profile, joined by "and" or "or". You compare with a value or with another field.
- **Then**, and **Otherwise** if needed:

| Action | Effect |
| --- | --- |
| Show, hide | Shows or hides a field or a block |
| Make required, make optional, lock | Changes a field |
| Open a window, ask for confirmation | Displays a message |
| Go to a screen, fill in a field | Guides data entry |
| Block sending | Refuses the form and explains why |

The target icon beside a list lets you point at the element directly in the preview. Each condition says whether it is true right now.

Good to know:

- "Show", "Hide", "Make required", "Make optional" and "Lock" follow the condition. There is no need to write the opposite rule: a field targeted by "Show" is hidden the rest of the time.
- A window opens when the person leaves the field, not at each digit typed.
- On submission, the server checks the rules in turn: a hidden field is not saved, a field made required is demanded, a forbidden submission is refused.
- The server cannot check what depends on a click or on another form, nor that a locked field has not been changed.
- A screen accepts 40 rules.

In the application, the "above €5,000" rule gives this:

![The window opened by a rule in the application](../images/app-regle.webp)

## Application settings

"Application settings", at the bottom of the left column, opens one page per topic in the center. [Versions](versions.md) and [request tracking](team.md#tracking-cases) are there too: you never leave the application, and reloading the page keeps the open setting.

### General

The name, the description, the format (computer or phone) and the voice.

![The General page](../images/reglages-general.webp)

### Appearance

A new application takes the official “Opsyla” template and its orange. Before creating it, “Visual template” lets you choose another one, or leave it to the AI. Applications from the catalog keep the template chosen for them. The color drives every shade. Changing template affects neither the screens, nor the data, nor the processes.

![The Appearance page](../images/reglages-apparence.webp)

![The thirteen templates on the same application](../images/modeles.webp)

| Template | For |
| --- | --- |
| Opsyla | Every use. This is the official template, in the style of the studio: light gray relief, one vivid color, round buttons on the left, gauges and tubes |
| Cockpit | Following an activity day to day: deep menu, large light sheet, compact figures and lists |
| Concierge | Employee requests: opening landscape, access through large cards |
| Flow | Moving work forward as a team: cases in columns by status |
| Cabinet | Studying cases one by one: list on the left, case on the right |
| Gallery | A catalogue, bookings, ideas: large picture and illustrated cards |
| Signal | A shared screen: dark control room, very large figures |
| Classic | Any use: company website, architectural banner, menu at the top |
| Dashboard | Presenting an activity and its results: fixed color panel, tiles on the right |
| Editorial | Informing and collecting requests: very large headings, panoramic picture |
| Night | Long use or a dimly lit room: dark background, floating menu |
| Front desk | A tablet, a workshop, a reception: very large colored keys |
| Ledger | Entering and consulting a lot: tabs, ruled tables, small type |

Every template has a computer and a phone version, filters by status, a search beyond five cases, sortable tables, the trend of figures, a case page with its history and an illustrated sign-in page.

The first screen serves as the home page. Its title, text and buttons form the banner. Opsyla, Concierge, Classic, Editorial and Front desk add access to the other screens the person can open. A screen already opened by a banner button is not repeated there, and the first text of each screen serves as its description.

The pictures are drawn by Opsyla from the application's name and color. The fonts come with the studio: the look is the same everywhere, without calling any external site.

#### Changing a picture

![Changing the banner picture in the editor](../images/changer-image.webp)

In the preview, click the banner picture or "Change the picture". Choose a file from your computer, or give the address of a picture on the web. The picture of the sign-in page changes the same way, from "Sign-in page" in the list of screens. Both are also on the Appearance page.

- Accepted formats: PNG, JPEG and WebP, 8 MB at most. The studio lightens large pictures chosen on your computer.
- With an address, the studio keeps a copy of the picture. Check that you have the right to use it.
- "Visible part" chooses what stays in view when the picture is cropped.
- You can go back to the template's drawing at any time.

### Languages

The application has its language, the studio has yours. French and English are available. The application's language sets its buttons, messages, dates and history; ask the AI to translate your own texts.

![The Languages page](../images/reglages-langue.webp)

### Profiles

A profile decides which screens are visible and which requests to approve. Each row recalls what the profile sees.

![The Profiles page](../images/reglages-profils.webp)

### Users

See [Versions and environments](versions.md#users), and [Groups](groups.md) for accounts shared by several applications.

### Team

Who views, edits or manages the application in the studio. See [Teamwork](team.md).

### AI for agents and Savings

See [AI and agents](ai.md).

## Publishing

"Publish" checks the application, creates or updates its tables and workflows in the "Studio" folder of n8n, then saves a version. The application then opens at `http://localhost:8090/app/<name>`.

Any change to the design requires a new publication. The editor shows "Changed since publication" until it is done. Rows entered in the [data grid](data.md) are the exception: they are written straight away.

To close the application without erasing anything, see [Unpublishing](versions.md#branches): each branch is unpublished separately.

## Using the application

![Home page of the published application](../images/app-accueil.webp)

The form follows the rules: here, the justification appeared because the cost exceeds €2,000.

![The request form](../images/app-formulaire.webp)

The person who approves finds their decisions on a single screen. Accepting or declining resumes the process in n8n.

![A decision to make](../images/app-valider.webp)

Everyone follows their own cases, on a computer or a phone.

| Computer | Phone |
| --- | --- |
| ![Tracking on a computer](../images/app-suivi.webp) | <img src="../images/app-mobile.webp" alt="Tracking on a phone" width="260"> |
