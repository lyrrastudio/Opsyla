# Teamwork and request tracking

[Back to the overview](../../README.en.md) | [Français](../equipe.md)

## Sharing an application in the studio

Open "Application settings", then "Team", or "Share" in the application's menu on the home page.

![The Team page](../images/equipe.webp)

| Access | What it allows |
| --- | --- |
| View | See the screens, processes and versions, try the application in test mode, duplicate it |
| Edit | Also: change everything, see the data and the tracking, ask the AI, publish a branch in test mode |
| Manage | Also: publish in integration and production, users, team, repository, archiving and deletion |

- A new application is only visible to the person who creates it, and to n8n owners and administrators, who always manage everything.
- Access is given to one person, by the email address of their n8n account, or to the whole team. The higher of the two applies.
- No message is sent: let the person know.
- Access applies to all branches.
- Applications created before these levels existed stay managed by the whole team, until you change that.

"Team" and "Users" are two different things: the team designs the application in the studio, the [users](versions.md#users) use it once published.

## Setting a due date on a task

In the settings of a human task:

- **Also ask, at the same time**: several profiles decide together. The request is accepted when all have accepted, or as soon as one accepts.
- **Due date**: a time limit, a number of reminders, then a substitute profile the task is handed to.
- **Notify**: an email to the profile's accounts whose identifier is an address. n8n needs an SMTP credential.

In the application, a new decision is announced and the number waiting is shown on the browser tab.

## Tracking cases

The "Request tracking" page is part of the application settings. A button also opens it at the top of the editor, and the home page leads to it. It shows where each case stands: waiting for someone, late, stopped by an error or finished. A stopped case gives the step, the message and a link to the execution in n8n.

![Request tracking](../images/suivi.webp)

An application published before this page existed must be published again to appear there in full.
