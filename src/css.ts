// css.ts
//
// Builds the stylesheet the plugin loads into Joplin's window: the icons of
// its own buttons, a rule that keeps them out of the Rich Text toolbar, plus
// the user's order and visibility of all Markdown toolbar buttons. Pure string building, so it can be unit-tested.
//
// How the toolbar is built (Joplin 3.6 – 3.8, gui/ToolbarBase.tsx):
//
//   <div id="CodeMirrorToolbar" class="editor-toolbar">   (flex row)
//     <div class="group"> back, forward, external editing </div>
//     <div class="group"> separator, B, I, separator, ... plugin buttons </div>
//     <div class="spacer"></div>
//     <div class="group"> Markdown / Rich Text switch </div>
//   </div>
//
// The first two groups get `display: contents`, which lifts their children
// into the toolbar's own flex row. From there every button and separator can
// be placed anywhere with `order`, across both groups. The spacer and the
// editor switch stay at the far right.
//
// Layout rules are explicit and `!important`. A newer stylesheet is always
// linked after an older one, so it wins even if Joplin still has the old file
// loaded.

import { Layout, isExtraSeparator, isValidKey } from './layout';
import { FORMATS } from './formats';
import { CUSTOMIZE_ICON, mainIconClass } from './catalogue';
import { STRIKETHROUGH_SVG, UNDERLINE_SVG, HIGHLIGHT_SVG, SUPERSCRIPT_SVG, SUBSCRIPT_SVG } from './icons';

export const TOOLBAR = '#CodeMirrorToolbar';
const MOVABLE_GROUPS = `${TOOLBAR} > .group:not(:last-child)`;
const MAIN_GROUP = `${TOOLBAR} > .group:nth-child(2)`;

// Buttons the user has not placed yet (e.g. from a plugin installed since)
// keep their native relative order, after everything the layout places.
const UNPLACED_ORDER = 1000;

const ICON_SVG: Record<string, string> = {
	strikethrough: STRIKETHROUGH_SVG,
	underline: UNDERLINE_SVG,
	highlight: HIGHLIGHT_SVG,
	superscript: SUPERSCRIPT_SVG,
	subscript: SUBSCRIPT_SVG,
};

// Added separators ("xsep:") have no element and therefore no selector.
export function selectorFor(key: string): string | null {
	if (!isValidKey(key) || isExtraSeparator(key)) return null;
	if (key.startsWith('sep:')) {
		return `${MAIN_GROUP} > span:nth-of-type(${Number(key.slice(4))})`;
	}
	return `${MOVABLE_GROUPS} > .toolbar-button:has(> .toolbar-icon.${key.slice(5)})`;
}

// `scope` is the selector prefix for the icon element: ".toolbar-icon" in the
// toolbar, ".tc-preview" in the customize dialog.
export function iconCss(scope: string): string {
	return FORMATS.map(format => {
		const url = `url("data:image/svg+xml,${encodeURIComponent(ICON_SVG[format.id])}")`;
		const mask = `${url} center / contain no-repeat`;
		return `${scope}.${format.iconClass} { display: inline-block; width: 20px; height: 20px; flex-shrink: 0; `
			+ `background-color: currentColor; -webkit-mask: ${mask}; mask: ${mask}; }`;
	}).join('\n');
}

// Joplin also puts plugin toolbar buttons into the Rich Text editor's
// (TinyMCE) toolbar, as <i class="plugin-icon ..."> inside a .tox-tbtn. None
// of ours belong there: TinyMCE has its own buttons for all five formats (ours
// would show as empty buttons), and the customize dialog only applies to the
// Markdown toolbar.
export function richTextCss(): string {
	const classes = [...FORMATS.map(format => format.iconClass), mainIconClass(CUSTOMIZE_ICON)];
	return classes.map(cls => `.tox .tox-tbtn:has(.plugin-icon.${cls}) { display: none !important; }`).join('\n');
}

// A separator Joplin draws is a 13px wide span (half the toolbar height). An
// added separator is drawn as the same width of margin on the next shown
// entry, or, at the very end, on the previous one.
const GAP = 'calc(var(--joplin-toolbar-height, 26px) / 2)';

function gapValue(count: number): string {
	return count ? (count === 1 ? GAP : `calc(${count} * var(--joplin-toolbar-height, 26px) / 2)`) : '0';
}

// For each shown entry: how many added separators come right before it, and
// (for the last shown entry) how many come after it.
function gapsFor(layout: Layout, pinnedKeys: string[], isPresent: (key: string)=> boolean) {
	const hidden = new Set(layout.hidden);
	const before = new Map<string, number>();
	const after = new Map<string, number>();
	let pending = 0;
	let last: string | null = null;
	for (const key of layout.order) {
		if (isExtraSeparator(key)) {
			pending++;
			continue;
		}
		if (hidden.has(key) || pinnedKeys.includes(key) || !isPresent(key)) continue;
		if (pending) before.set(key, pending);
		pending = 0;
		last = key;
	}
	if (pending && last) after.set(last, pending);
	return { before, after };
}

function layoutCss(layout: Layout, pinnedKeys: string[], isPresent: (key: string)=> boolean): string {
	const hidden = new Set(layout.hidden);
	const gaps = gapsFor(layout, pinnedKeys, isPresent);
	const pinnedOrder = UNPLACED_ORDER + 1;
	const lines = [
		`${MOVABLE_GROUPS} { display: contents !important; }`,
		`${MOVABLE_GROUPS} > * { order: ${UNPLACED_ORDER} !important; flex-shrink: 0 !important; }`,
		`${TOOLBAR} > .spacer { order: ${pinnedOrder + 1} !important; }`,
		`${TOOLBAR} > .group:last-child { order: ${pinnedOrder + 2} !important; }`,
	];

	layout.order.forEach((key, index) => {
		if (pinnedKeys.includes(key)) return;
		const selector = selectorFor(key);
		if (!selector) return;
		const display = hidden.has(key) ? 'none' : 'flex';
		const margin = `margin-left: ${gapValue(gaps.before.get(key) || 0)} !important; margin-right: ${gapValue(gaps.after.get(key) || 0)} !important;`;
		lines.push(`${selector} { order: ${index + 1} !important; display: ${display} !important; ${margin} }`);
	});

	// Pinned buttons: always visible, after every other button.
	for (const key of pinnedKeys) {
		const selector = selectorFor(key);
		if (selector) lines.push(`${selector} { order: ${pinnedOrder} !important; display: flex !important; }`);
	}

	return lines.join('\n');
}

// `presentKeys`: the entries the toolbar currently contains, if known. An added
// separator's gap is only attached to an entry that is really there.
// The customize dialog's buttons are Joplin's own (Reset, Cancel, Save), so
// they look like every other dialog button. This puts Reset on the left; it
// only matches the dialog whose webview id ends with this plugin's dialog id.
export const DIALOG_ID = 'toolbarCustomizerDialog';

export function dialogCss(): string {
	return `.user-webview-dialog:has(iframe[id$="-${DIALOG_ID}"]) .user-dialog-button-bar > :first-child { margin-right: auto !important; }`;
}

export function buildCss(layout: Layout | null, pinnedKeys: string[] = [], presentKeys: string[] | null = null): string {
	const parts = ['/* Generated by the Toolbar Customizer plugin. Do not edit. */', iconCss('.toolbar-icon'), richTextCss(), dialogCss()];
	const present = presentKeys && presentKeys.length ? new Set(presentKeys) : null;
	if (layout) parts.push(layoutCss(layout, pinnedKeys, key => !present || present.has(key)));
	return `${parts.join('\n\n')}\n`;
}
