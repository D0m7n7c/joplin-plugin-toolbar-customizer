# Toolbar Customizer for Joplin

Reorder and show or hide every button of the Markdown editor toolbar, and add
buttons for the inline formats Joplin supports but has no button for:
strikethrough, underline, highlight, superscript and subscript.

> **About this plugin.** Toolbar Customizer was developed end-to-end with
> Anthropic's Claude Opus 5.5. There is no active human maintainer behind it — it
> was built to solve a personal need and is shared as-is, without warranty.
> Contributions and maintainers are very welcome: if you'd like to improve or
> take over the project, please open an issue or pull request.

## Features

### Formatting buttons

| Button | Inserts | When the short syntax is off |
| --- | --- | --- |
| Strikethrough | `~~text~~` | — (always available) |
| Underline | `++text++` | `<u>text</u>` |
| Highlight | `==text==` | `<mark>text</mark>` |
| Superscript | `^text^` | `<sup>text</sup>` |
| Subscript | `~text~` | `<sub>text</sub>` |

Joplin can switch each short syntax on or off under *Options -> Markdown*
(`==mark==` is on by default; `++insert++`, `^sup^` and `~sub~` are off). The
plugin checks that setting on every click and falls back to the HTML tag, so the
result always renders.

Clicking a button again on formatted text removes the format, whichever
spelling was used (for underline also `<ins>`). With nothing selected, the
markers are inserted and the cursor is placed between them.

The icons are the ones Joplin's Rich Text editor uses, so the new buttons match
the built-in ones.

### Customize the toolbar

*Tools -> Customize toolbar…* (or the sliders button in the toolbar) opens a
dialog with two lists:

- **Available**: a *Separator* entry and every hidden button.
- **Toolbar**: what the Markdown toolbar shows, in order: Joplin's own
  buttons, this plugin's and those added by other plugins, plus separators.

How to use it:

- Select a row, then use the buttons between the lists to **add** it to the
  toolbar (after the selected toolbar row) or **remove** it.
- Move the selected toolbar row with the **up / down** buttons beside the
  list. They stay in place, so you can keep clicking until the row is where
  you want it.
- **Double-click** a row to move it to the other list, or **drag** rows
  within the toolbar list and between the lists.
- *Separator* can be added as often as you like; a removed separator simply
  disappears.
- **Reset** brings back Joplin's order with everything visible.
- Changes apply when you click **Save**.

The customize button is always shown as the last button, so the dialog always
stays one click away.

## How it works

Joplin has no API to reorder its toolbar, so the plugin writes a small
stylesheet and loads it with `joplin.window.loadChromeCssFile`. Buttons are
identified by their icon, because they have no id and their tooltips are
translated. A CodeMirror content script reads the live toolbar so the dialog
lists exactly the buttons you have, with their tooltips in your language.
Added separators are drawn as a gap of the same width as Joplin's own.

## Building

```bash
npm install
npm run dist
```

This produces an installable archive at `publish/com.toolbarcustomizer.plugin.jpl`.
Install it via *Options -> Plugins -> Install from file*.

Run the tests with `npm test`.

## Notes & limitations

- Two buttons that use the same icon can't be told apart; they move and hide
  together.
- The Markdown / Rich Text switch is not part of the toolbar customization and
  stays where Joplin puts it.

## Credits

- Inspired by
  **[Menu items, Shortcuts, Toolbar icons](https://github.com/tessus/joplin-plugin-menu-shortcut-toolbar)**
  by Helmut K. C. Tessarek (`tessus`).

## License

MIT — see [LICENSE.md](LICENSE.md).
