// catalogue.ts
//
// The Markdown editor toolbar as Joplin 3.6 – 3.8 builds it (see
// packages/app-desktop/gui/NoteEditor/NoteBody/CodeMirror/Toolbar.tsx),
// followed by this plugin's own buttons. It is only a fallback: normally the
// plugin reads the live toolbar, which also covers other plugins' buttons and
// gives the tooltips in the user's language.

import { ToolbarItem, buttonKey, separatorKey } from './layout';
import { FORMATS } from './formats';

// The extra "tc-customize" class gives the button a key no other plugin can
// share, and lets the stylesheet hide it in the Rich Text editor. With three
// classes Joplin renders a <span> instead of an <i>; Font Awesome styles both.
export const CUSTOMIZE_ICON = 'fas fa-sliders-h tc-customize';
export const SECTION_ICON = 'fas fa-sliders-h';
export const CUSTOMIZE_LABEL = 'Customize toolbar…';

interface Entry {
	icon: string;
	label: string;
}

const button = (icon: string, label: string): Entry => ({ icon, label });

// Native order. `null` marks a separator.
const NATIVE: (Entry | null)[] = [
	button('icon-back', 'Back'),
	button('icon-forward', 'Forward'),
	button('icon-share', 'Toggle external editing'),
	null,
	button('icon-bold', 'Bold'),
	button('icon-italic', 'Italic'),
	null,
	button('icon-link', 'Hyperlink'),
	button('fas fa-file-export', 'Link to note'),
	button('icon-code', 'Code'),
	button('icon-attachment', 'Attach file'),
	null,
	button('icon-bulleted-list', 'Bulleted list'),
	button('icon-numbered-list', 'Numbered list'),
	button('icon-to-do-list', 'Checkbox'),
	button('icon-heading', 'Heading'),
	button('fas fa-ellipsis-h', 'Horizontal rule'),
	button('icon-quote', 'Blockquote'),
	button('fas fa-table', 'Table'),
	button('icon-add-date', 'Insert date/time'),
	...FORMATS.map(format => button(format.iconClass, format.label)),
	button(CUSTOMIZE_ICON, CUSTOMIZE_LABEL),
];

const FA_PREFIXES = new Set(['fa', 'fas', 'far', 'fab']);
const NON_ICON_CLASSES = new Set(['toolbar-icon', '-has-title']);

// The class that identifies a button's icon: "fas fa-table" -> "fa-table",
// "icon-bold" -> "icon-bold", "tc-icon-underline" -> "tc-icon-underline".
export function mainIconClass(icon: string): string {
	const classes = String(icon || '').split(/\s+/)
		.filter(c => c && !FA_PREFIXES.has(c) && !NON_ICON_CLASSES.has(c));
	return classes.length ? classes[classes.length - 1] : '';
}

// The customize button is pinned: always shown, always the last button before
// the editor switch, so the dialog stays reachable from the toolbar.
export const CUSTOMIZE_KEY = buttonKey(mainIconClass(CUSTOMIZE_ICON));

export function fallbackItems(): ToolbarItem[] {
	const items: ToolbarItem[] = [];
	let separators = 0;
	for (const entry of NATIVE) {
		if (!entry) {
			items.push({ key: separatorKey(++separators), kind: 'separator' });
		} else {
			items.push({ key: buttonKey(mainIconClass(entry.icon)), kind: 'button', icon: entry.icon, title: entry.label });
		}
	}
	return items;
}

const LABELS = new Map<string, string>(
	NATIVE.filter(Boolean).map(entry => [buttonKey(mainIconClass(entry.icon)), entry.label]),
);

export function fallbackLabel(key: string): string {
	return LABELS.get(key) || '';
}
