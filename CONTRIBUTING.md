# Contributing

Thanks for your interest in Toolbar Customizer. Please read the scope below
before opening a feature request or pull request.

## Scope

Toolbar Customizer does two things for the **Markdown editor toolbar**:

- lets you **reorder and show/hide** its buttons, and
- adds buttons for the **inline formats Joplin supports without a button**
  (strikethrough, underline, highlight, superscript, subscript).

## Non-goals

- **Keyboard shortcuts or menu entries** for the formats. Joplin's keymap editor
  can bind the commands if you want that.
- **Buttons that insert block content** (tables, diagrams, templates, …).
- **The Rich Text editor's toolbar**, which is built by TinyMCE.
- **Mobile.** The mobile app has its own toolbar settings.

## Bugs and PRs

For bugs, include what you clicked, what you expected, what happened, plus your
Joplin version and OS. For code, keep it focused, match the existing style, run
`npm test` and `npm run dist`, and check it in a real Joplin install before
opening the PR.
