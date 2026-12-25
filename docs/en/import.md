# Importing an existing process

[Back to the overview](../../README.en.md) | [Français](../importer.md)

On the home page, "Import an existing process" reads one or more exported files and suggests an application: form, data, screens, profiles and process.

![The Import page](../images/importer.webp)

Files are read in the studio, without AI. They stay on the computer and are not kept.

## Supported systems

| System | Files | Where to find it |
| --- | --- | --- |
| Nintex for SharePoint | `.nwf` | In the workflow editor, Export button |
| Nintex K2 | `.kspx`, `.kprx` | The package created with Package and Deployment, or the workflow file |
| Power Automate | `.zip` (flow or solution), `.json` | Export menu of the flow, or the solution that contains it |
| BPMN 2.0 | `.bpmn`, `.xml` | The BPMN export of your modeling tool |
| SharePoint Designer 2010 and 2013 | `.xoml` with its `.rules`, `.xaml` | The workflow file |
| InfoPath | `.xsn`, or a ZIP archive of its source files | The published form template |

## The result

![The result of a BPMN import](../images/importer-resultat.webp)

You see the process, the screens and a report. You can change the name, provide the email addresses and choose a visual template. Nothing is created before "Create the application".

The report distinguishes:

- **what is carried over**;
- **what is approximated**: loops done once, parallel steps placed one after another, backward jumps stopped;
- **what is left to complete**: steps specific to SharePoint or to a connector, replaced by a "To complete" marker.

## What is never carried over

- code, keys and credentials;
- Nintex Forms;
- processes beyond the tenth in a single application.

An import is a starting point: review the process and try it before going live.
