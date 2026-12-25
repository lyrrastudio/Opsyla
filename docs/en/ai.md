# AI and agents

[Back to the overview](../../README.en.md) | [Français](../ia.md)

AI is used in two places, set up separately in "AI settings":

- **to design** in the studio: create an application, change it, estimate savings;
- **to answer** in your applications' agents, once published.

The translation into n8n workflows uses no AI.

![The studio's AI settings](../images/reglages-ia-studio.webp)

## Providers

| Provider | Design | Agents | Where access is set up |
| --- | --- | --- | --- |
| Claude Code | Yes, by default | No | Claude Code sign-in on this computer |
| Anthropic | Yes | Yes | Key entered in n8n, under Credentials |
| OpenAI | Yes | Yes | Key entered in n8n, under Credentials |
| Local AI in OpenAI format (Ollama, LM Studio…) | Yes | Yes | Address entered in the studio |

The studio never sees the keys: it only knows their name. To design with Anthropic, OpenAI or a local AI, it goes through a "Studio - Passerelle …" (gateway) workflow in n8n.

If n8n runs in Docker and the local AI on your computer, n8n reaches it through `host.docker.internal`. The `HOTE_VU_DE_N8N` variable changes this name.

"Test" sends a short request to a model and displays its answer.

## Prices

The price of each model is used to calculate the cost of agents and to keep to budgets. The prices provided were taken on December 24, 2026 and can be changed. Check them with your provider. After a change of price or model, publish the applications concerned again.

## An agent in a process

![The settings of an agent](../images/agent.webp)

- **Instruction**: what the agent must read, look for and suggest. It already receives the whole case.
- **Fields to fill in**: with nothing ticked, the agent only writes its opinion in the history.
- **What it can read**: the attached documents (PDF or image, 8 MB at most) and up to four tables.
- **Try the agent** works before publication.
- **No answer**: connect this output to a fallback step, for example a human task. Publication requires it.

An agent can be wrong. Put a human task behind it when the decision matters.

A local AI reads images if the model allows it, but not PDFs.

## Behavior and budget of an application

![The AI for agents page](../images/reglages-ia.webp)

Each application can choose its provider, its model, a behavior shared by all its agents and a monthly budget in euros. Before each call, the workflow counts the longest possible answer: if it could exceed the budget, the AI is not called and the fallback step takes over. The budget is counted separately for each environment.

## Anthropic models

If a recent model wrongly declines a request, it is put to another Anthropic model. `claude-opus-5-6` requires Anthropic to retain data for 30 days.

## Savings

![The Savings page](../images/reglages-gain.webp)

Enter the time per case without and with the application, the cost of an hour and the expected volume. The report shows the savings observed on the cases processed, the savings expected each month and how they are calculated. The cost of AI is deducted. "Suggest times with AI" gives a first estimate, to be checked. The report can be downloaded as a file and printed.

The times and the hourly cost are your assumptions; only the number of cases and the cost of AI are read from n8n.

## Tools

![The Tools page](../images/outils.webp)

- **Shorten an instruction**: a shorter instruction costs less on every call.
- **Create an audio clip** with the Mac's voices, without sending the text elsewhere.

## Background requests

A request to the AI continues if you change pages or close the tab. If you changed the application in the meantime, your changes are kept. If the studio stops, the request is lost and the notification offers to run it again.
