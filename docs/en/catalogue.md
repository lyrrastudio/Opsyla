# Application catalogue

[Back to the overview](../../README.en.md) | [Français](../catalogue.md)

The catalogue offers 22 ready-made applications, in French and in English. Each comes with its screens, data, rules, profiles and process.

![The catalogue, sorted by industry and area of use](../images/catalogue.webp)

## Creating an application from the catalogue

1. Open "Catalogue" and choose an industry or an area of use.
2. Open an application to see its process, screens and data. Nothing is created yet.
3. Set its name, language and visual template, then click "Create the application".
4. Adapt it in the editor, by hand or by asking the AI, then publish it.

![A catalogue application before it is created](../images/catalogue-fiche.webp)

Two choices change the process:

- **Include the AI agent**: the agent needs an Anthropic or OpenAI credential, or a local AI. Without it, its fields are filled in by hand.
- **Email sender**: offered when the application can answer by email. If you leave it empty, the step is not added. If you fill it in, n8n needs an SMTP credential.

Some applications have a second table, such as an agency's properties or construction sites. Fill it in first: the main form takes its choices from it.

## Industries

| Industry | Main application |
| --- | --- |
| SaaS | Feature requests |
| E-commerce | Returns and refunds |
| Professional services | Client proposals |
| Real estate | Viewings and offers |
| Practice management | Files and deadlines |
| Digital agencies | Client briefs |
| Logistics and transport | Delivery incidents |
| Construction | Site snag list |
| Fintech | New client checks |
| Healthcare | Medical equipment maintenance, without patient data |
| Law firms | Matter intake |

## Areas of use

| Area | Main application |
| --- | --- |
| Sales | Sales pipeline |
| Video | Video production, from script to release |
| AI agents for marketing | Campaign ideas with an AI agent |
| AI agents for sales | Lead qualification with an AI agent |
| Voice notes | Dictated call notes |
| Marketing automation | Campaigns and results |
| Content creation | Editorial calendar |
| Social media | Social media posts |
| Project management | Project portfolio |
| Onboarding | New starter onboarding |
| HR automation | Leave and absences |

An application can appear in several sections.

## What these applications do not do

- They do not place phone calls: "Dictated call notes" listens to a person dictating after their call.
- They do not post to social networks or send campaigns: they prepare, get approval and track. To connect a tool, add a "Web service" step.
- They do not replace the checks specific to a regulated profession. Review the steps with the people in charge before going live.

## Adding an application to the catalogue

The applications are described in `public/catalogue-apps.js`, one entry per application, with each text written in French and in English.
