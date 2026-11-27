# Toolbar Customizer for Joplin

Reorder and show or hide every button of the Markdown editor toolbar, and add
buttons for the inline formats Joplin supports but has no button for:
strikethrough, underline, highlight, superscript and subscript.

> **About this plugin.** Toolbar Customizer was developed end-to-end with
> Anthropic's Claude Opus 5.5. There is no active human maintainer behind it — it
> was built to solve a personal need and is shared as-is, without warranty.
> Contributions and maintainers are very welcome: if you'd like to improve or
> take over the project, please open an issue or pull request.

> Works in the **CodeMirror 6 Markdown editor** on **desktop** (Joplin 3.6 or
> later). The Rich Text (WYSIWYG) editor's toolbar is not changed.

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
list of all toolbar buttons — Joplin's own, this plugin's and those added by
other plugins — plus the separators.

- **Drag** a row by its handle (=), use the **arrows**, or press **Alt+Up / Alt+Down** to move it.
- **Untick** a row to hide that button.
- **Restore default** brings back Joplin's order with everything visible.
- Changes apply when you click **Save**.

The customize button is always shown as the last button, so the dialog always stays one click away. It is listed at the end of the dialog but can't be moved or hidden.

## How it works

Joplin has no API to reorder its toolbar, so the plugin writes a small
stylesheet and loads it with `joplin.window.loadChromeCssFile`. Buttons are
identified by their icon, because they have no id and their tooltips are
translated. A CodeMirror content script reads the live toolbar so the dialog
lists exactly the buttons you have, with their tooltips in your language.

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
