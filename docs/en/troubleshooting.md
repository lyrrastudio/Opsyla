# Troubleshooting

[Back to the overview](../../README.en.md) | [Français](../depannage.md)

## Starting and signing in

| What you see | What to do |
| --- | --- |
| `EADDRINUSE` on startup | The port is already in use, often by another open studio. Stop it, or start with `PORT=8100`. |
| "n8n is not responding. Check that it is running." | Open the n8n address in the browser. Check that its container or service is running. |
| n8n did not accept the studio | Enable MCP access in the n8n settings, then try again. |
| "The first connection must be made by the owner or an administrator of this n8n." | Ask that person to make the first connection. Others then sign in with their own account. |
| "Address refused." | Open the studio through `http://localhost:8090`, not through the computer's name or network address. On a server, open exactly the address given in `ADRESSE_PUBLIQUE`. |
| An application has disappeared from your list, or "Application not found." | It is not shared with you. Ask the person who manages it for access. |
| "This action is reserved for the people who manage this app." | See [access levels](team.md). |
| "Your session has ended." | Reload the page and sign in again. |

## Publishing

| What you see | What to do |
| --- | --- |
| A step or a block is flagged | Open the element: the message says what is missing. |
| "n8n does not have this credential yet" | Add the SMTP credential in n8n, under Credentials, then publish again. |
| "A publication is already under way." | Wait a few moments. |
| Publication stops after several attempts close together | n8n limits the number of requests. Wait a few minutes and try again: publication resumes without creating duplicates. |
| "To be published again" | The studio was updated since the publication. The application works; publish it so that it benefits from the new version. |
| "This application was changed elsewhere." | It is open in another tab. Reload the page. |

## Using an application

| What you see | What to do |
| --- | --- |
| A change does not appear in the application | Publish it. The editor shows "Changed since publication". |
| A change made in n8n does not appear | The application shows it within a minute at most. |
| A list of choices is empty | It takes its choices from another table. Add rows to that table. |
| "This application is in test mode." | Sign in to the studio, or switch the branch to integration. |
| "Add a user first" | Integration and production modes require at least one account. Create it in "Application settings", then "Users". |
| An email was not sent | On a branch other than `main`, outside production, emails are only noted in the history. Otherwise, look at the Executions tab in n8n. |
| "The n8n process did not complete." | The Executions tab in n8n shows the step at fault. |
| A document is refused | PDF or image (PNG, JPEG, WebP), 8 MB at most. |
| Someone did not receive the password link | Their account must have an email address and sending must be turned on. Otherwise, their request appears on the "Users" page. |
| "This link is no longer valid." | It works only once, for one hour. Ask for another one. |
| An application is missing from the parent page of a group | The person has no profile in it, or the application is in test, archived or not published. |

## AI

| What you see | What to do |
| --- | --- |
| n8n still has no Anthropic or OpenAI credential | Create the credential in n8n, under Credentials, then click "I have added it". |
| The local AI does not respond from n8n | If n8n runs in Docker, check `HOTE_VU_DE_N8N` and that the AI accepts connections coming from Docker. |
| The agent is no longer called | The monthly budget may have been reached. See "AI for agents". |

To report a problem, open an [issue](https://github.com/lyrrastudio/Opsyla/issues) with the Node and n8n versions, what you did and the message you got. Do not include any key, password or real data.
