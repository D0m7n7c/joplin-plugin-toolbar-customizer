// layout.ts
//
// Pure data model for the toolbar layout: which entries the toolbar shows, in
// which order, and which buttons are hidden. Nothing in here touches Joplin or
// the DOM, so it can be unit-tested with plain Node.
//
// Every toolbar entry is identified by a stable key:
//   * "icon:<class>" for a button, where <class> is its icon class
//     (e.g. "icon:icon-bold", "icon:fa-strikethrough"). Toolbar buttons carry no
//     id, and their tooltip is translated, so the icon is the only stable handle.
//   * "sep:<n>" for the n-th separator Joplin itself puts in the toolbar's main
//     group.
//   * "xsep:<n>" for a separator the user added. It has no element of its own;
//     the stylesheet draws it as a gap of the same width (see css.ts).

export type ItemKind = 'button' | 'separator';

// One entry as found in the live toolbar (or in the built-in fallback list).
export interface ToolbarItem {
	key: string;
	kind: ItemKind;
	icon?: string; // full icon class list, e.g. "fas fa-table", for the preview
	title?: string; // tooltip as shown by Joplin (already translated)
}

// What the user saved: the toolbar's order and the keys that are hidden.
// Hidden keys are kept in `order` too (after the shown ones), so settings of
// buttons that are temporarily absent survive.
export interface Layout {
	order: string[];
	hidden: string[];
}

// One row of the customize dialog.
export interface Row {
	key: string;
	kind: ItemKind;
	icon: string;
	label: string;
}

// The two lists of the dialog.
export interface DialogLists {
	toolbar: Row[]; // shown, in toolbar order
	available: Row[]; // hidden buttons, in Joplin's order
}

const KEY_PATTERN = /^(sep:[1-9][0-9]?|xsep:[1-9][0-9]{0,2}|icon:[A-Za-z][A-Za-z0-9_-]{0,63})$/;
const INVENTORY_KEY_PATTERN = /^(sep:[1-9][0-9]?|icon:[A-Za-z][A-Za-z0-9_-]{0,63})$/;
const ICON_PATTERN = /^[A-Za-z0-9_ -]{0,128}$/;
const MAX_ITEMS = 200;
const MAX_EXTRA_SEPARATORS = 50;
const MAX_TITLE = 200;

export function isValidKey(key: unknown): key is string {
	return typeof key === 'string' && KEY_PATTERN.test(key);
}

export function isExtraSeparator(key: string): boolean {
	return key.startsWith('xsep:');
}

export function buttonKey(iconClass: string): string {
	return `icon:${iconClass}`;
}

export function separatorKey(n: number): string {
	return `sep:${n}`;
}

export function kindOfKey(key: string): ItemKind {
	return key.startsWith('sep:') || key.startsWith('xsep:') ? 'separator' : 'button';
}

function uniqueValidKeys(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	const seen = new Set<string>();
	const out: string[] = [];
	for (const key of value) {
		if (!isValidKey(key) || seen.has(key)) continue;
		seen.add(key);
		out.push(key);
		if (out.length >= MAX_ITEMS) break;
	}
	return out;
}

function parseJson(json: unknown): any {
	if (typeof json !== 'string' || !json) return null;
	try {
		return JSON.parse(json);
	} catch (error) {
		return null;
	}
}

// Reads a stored layout. Anything malformed is dropped rather than trusted,
// because the keys end up inside CSS selectors.
export function parseLayout(json: unknown): Layout | null {
	const raw = parseJson(json);
	if (!raw || typeof raw !== 'object') return null;
	const order = uniqueValidKeys(raw.order);
	if (!order.length) return null;
	const hidden = uniqueValidKeys(raw.hidden).filter(key => order.includes(key) && !isExtraSeparator(key));
	return { order, hidden };
}

export function parseInventory(json: unknown): ToolbarItem[] {
	return sanitizeInventory(parseJson(json));
}

// Toolbar entries reported by the content script (or loaded from settings).
export function sanitizeInventory(raw: unknown): ToolbarItem[] {
	if (!Array.isArray(raw)) return [];
	const seen = new Set<string>();
	const out: ToolbarItem[] = [];
	for (const entry of raw) {
		if (!entry || typeof entry !== 'object') continue;
		const key = (entry as any).key;
		if (typeof key !== 'string' || !INVENTORY_KEY_PATTERN.test(key) || seen.has(key)) continue;
		seen.add(key);
		const icon = typeof (entry as any).icon === 'string' && ICON_PATTERN.test((entry as any).icon) ? (entry as any).icon : '';
		const title = typeof (entry as any).title === 'string' ? (entry as any).title.slice(0, MAX_TITLE) : '';
		out.push({ key, kind: kindOfKey(key), icon, title });
		if (out.length >= MAX_ITEMS) break;
	}
	return out;
}

// Orders the toolbar items by the saved layout. Items the layout doesn't know
// yet (e.g. from a newly installed plugin) are slotted in right after their
// native predecessor, so they show up where Joplin would put them. Saved keys
// whose entry no longer exists are dropped from the result.
export function arrange(items: ToolbarItem[], layout: Layout | null): ToolbarItem[] {
	if (!layout) return items.slice();

	const byKey = new Map(items.map(item => [item.key, item]));
	const result: ToolbarItem[] = layout.order.filter(key => byKey.has(key)).map(key => byKey.get(key));
	const placed = new Set(result.map(item => item.key));

	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		if (placed.has(item.key)) continue;

		let insertAt = 0;
		for (let j = i - 1; j >= 0; j--) {
			const index = result.findIndex(r => r.key === items[j].key);
			if (index >= 0) {
				insertAt = index + 1;
				break;
			}
		}
		result.splice(insertAt, 0, item);
		placed.add(item.key);
	}

	return result;
}

// Builds the dialog's two lists. Pinned keys are left out of both: they are
// neither movable nor hideable and are shown separately, at the end.
// Joplin's own separators that the user removed are not listed anywhere; a
// separator is added back through the "Separator" entry, like any other.
export function buildLists(
	items: ToolbarItem[],
	layout: Layout | null,
	labelFor: (item: ToolbarItem)=> string,
	pinnedKeys: string[] = [],
): DialogLists {
	const toRow = (item: ToolbarItem): Row => ({ key: item.key, kind: item.kind, icon: item.icon || '', label: labelFor(item) });
	const usable = items.filter(item => !pinnedKeys.includes(item.key));
	if (!layout) return { toolbar: usable.map(toRow), available: [] };

	const extras: ToolbarItem[] = layout.order.filter(isExtraSeparator).map(key => ({ key, kind: 'separator' }));
	const hidden = new Set(layout.hidden);

	return {
		toolbar: arrange([...usable, ...extras], layout).filter(item => !hidden.has(item.key)).map(toRow),
		available: usable.filter(item => item.kind === 'button' && hidden.has(item.key)).map(toRow),
	};
}

export function pinnedRows(items: ToolbarItem[], labelFor: (item: ToolbarItem)=> string, pinnedKeys: string[]): Row[] {
	return pinnedKeys
		.map(key => items.find(item => item.key === key))
		.filter(Boolean)
		.map(item => ({ key: item.key, kind: item.kind, icon: item.icon || '', label: labelFor(item) }));
}

// Removes pinned keys from a layout: their place is fixed, not stored.
export function withoutPinned(layout: Layout | null, pinnedKeys: string[]): Layout | null {
	if (!layout) return null;
	const keep = (key: string) => !pinnedKeys.includes(key);
	return { order: layout.order.filter(keep), hidden: layout.hidden.filter(keep) };
}

// Turns the dialog's toolbar list back into a layout:
//   * the submitted keys, in order, are what the toolbar shows;
//   * every other known entry (button or Joplin separator) is hidden;
//   * added separators are renumbered 1, 2, 3, … so their ids stay small;
//   * keys of the previous layout whose entry is currently absent (e.g. a
//     disabled plugin's button) keep their state.
export function layoutFromToolbar(
	toolbarKeys: unknown,
	items: ToolbarItem[],
	previous: Layout | null,
	pinnedKeys: string[] = [],
): Layout {
	const known = new Set(items.map(item => item.key));
	let extraCount = 0;
	const shown: string[] = [];
	for (const key of uniqueValidKeys(toolbarKeys)) {
		if (pinnedKeys.includes(key)) continue;
		if (isExtraSeparator(key)) {
			if (extraCount >= MAX_EXTRA_SEPARATORS) continue;
			shown.push(`xsep:${++extraCount}`);
		} else if (known.has(key)) {
			shown.push(key);
		}
	}

	const shownSet = new Set(shown);
	const hidden = items
		.map(item => item.key)
		.filter(key => !shownSet.has(key) && !pinnedKeys.includes(key));

	const order = [...shown, ...hidden];
	if (previous) {
		const hiddenBefore = new Set(previous.hidden);
		for (const key of previous.order) {
			if (known.has(key) || isExtraSeparator(key) || pinnedKeys.includes(key)) continue;
			order.push(key);
			if (hiddenBefore.has(key)) hidden.push(key);
		}
	}

	return { order, hidden };
}
