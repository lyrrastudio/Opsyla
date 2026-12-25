# Data

[Back to the overview](../../README.en.md) | [Français](../donnees.md)

Click a table in the left column: it opens in the center, as a grid.

![The data grid](../images/donnees.webp)

## Columns

The header menu sets the name, type, choices, sorting, filter and position. The "+" adds a field. These changes are part of the application's design: they can be undone and must be published.

## Rows

Rows are read from and written to n8n directly, without publishing.

| Action | Effect |
| --- | --- |
| Arrows, Page Up and Page Down, Home, End | Move around |
| Enter, F2, second click or typing | Open the cell |
| Enter or Tab while typing | Confirm and move to the cell below or beside |
| Escape | Abandon the input |
| Delete or Backspace | Clear the cell |
| Copy, paste | One cell at a time |
| ⌘Z or Ctrl+Z | Restore the previous value |

- A row added here does not start a process. It can leave a required field empty, marked by a red line.
- The first change installs a data editing workflow in the "Studio" folder of n8n.

## Exporting

![The export menu](../images/exporter.webp)

The Excel (.xlsx) or CSV export follows the sorting, filters and search on display. If rows are ticked, only those are exported. A document is only exported by its name.

## Importing

![Matching columns before the import](../images/importer-lignes.webp)

1. Choose an Excel (.xlsx) or CSV file, of 5,000 rows and 10 MB at most.
2. Match the columns of the file to the fields. Those with the same name are already matched.
3. Choose to add everything, or to update the rows that have the same value in a given field.
4. Check what needs correcting, then import.

A row with an unsuitable value is flagged and is not imported. The status, author, date and documents cannot be imported. Imported rows do not start a process.

## Who sees and edits these rows

- Each branch has its own rows, except in a table [shared with the group](groups.md#sharing-data-between-applications), whose rows are common to the branches of the same environment. The name of the branch and its mode are shown beside the title.
- In production, the grid is read-only until you choose "Allow editing".
- You need the "Edit" level on the application.
- Outside test mode, only an n8n owner or administrator sees these rows.
