// layout.ts
//
// Pure data model for the toolbar layout: which buttons exist, in which order
// they are shown and which ones are hidden. Nothing in here touches Joplin or
// the DOM, so it can be unit-tested with plain Node.
//
// Every toolbar entry is identified by a stable key:
//   * "icon:<class>" for a button, where <class> is its icon class
//     (e.g. "icon:icon-bold", "icon:fa-strikethrough"). Toolbar buttons carry no
//     id, and their tooltip is translated, so the icon is the only stable handle.
//   * "sep:<n>" for the n-th separator (gap) in the toolbar's main group.

export type ItemKind = 'button' | 'separator';

// One entry as found in the live toolbar (or in the built-in fallback list).
export interface ToolbarItem {
	key: string;
	kind: ItemKind;
	icon?: string; // full icon class list, e.g. "fas fa-table", for the preview
	title?: string; // tooltip as shown by Joplin (already translated)
}

// What the user saved: the order of keys and the subset that is hidden.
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
	visible: boolean;
}

const KEY_PATTERN = /^(sep:[1-9][0-9]?|icon:[A-Za-z][A-Za-z0-9_-]{0,63})$/;
const ICON_PATTERN = /^[A-Za-z0-9_ -]{0,128}$/;
const MAX_ITEMS = 200;
const MAX_TITLE = 200;

export function isValidKey(key: unknown): key is string {
	return typeof key === 'string' && KEY_PATTERN.test(key);
}

export function buttonKey(iconClass: string): string {
	return `icon:${iconClass}`;
}

export function separatorKey(n: number): string {
	return `sep:${n}`;
}

export function kindOfKey(key: string): ItemKind {
	return key.startsWith('sep:') ? 'separator' : 'button';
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

// Reads a stored or submitted layout. Anything malformed is dropped rather than
// trusted, because the value ends up inside CSS selectors.
export function parseLayout(json: unknown): Layout | null {
	const raw = parseJson(json);
	if (!raw || typeof raw !== 'object') return null;
	const order = uniqueValidKeys(raw.order);
	if (!order.length) return null;
	const hidden = uniqueValidKeys(raw.hidden).filter(key => order.includes(key));
	return { order, hidden };
}

export function parseInventory(json: unknown): ToolbarItem[] {
	const raw = parseJson(json);
	return sanitizeInventory(raw);
}

export function sanitizeInventory(raw: unknown): ToolbarItem[] {
	if (!Array.isArray(raw)) return [];
	const seen = new Set<string>();
	const out: ToolbarItem[] = [];
	for (const entry of raw) {
		if (!entry || typeof entry !== 'object') continue;
		const key = (entry as any).key;
		if (!isValidKey(key) || seen.has(key)) continue;
		seen.add(key);
		const icon = typeof (entry as any).icon === 'string' && ICON_PATTERN.test((entry as any).icon) ? (entry as any).icon : '';
		const title = typeof (entry as any).title === 'string' ? (entry as any).title.slice(0, MAX_TITLE) : '';
		out.push({ key, kind: kindOfKey(key), icon, title });
		if (out.length >= MAX_ITEMS) break;
	}
	return out;
}

// The native order (as Joplin renders it), everything visible.
export function defaultLayout(items: ToolbarItem[]): Layout {
	return { order: items.map(item => item.key), hidden: [] };
}

// Orders the toolbar items by the saved layout. Items the layout doesn't know
// yet (e.g. from a newly installed plugin) are slotted in right after their
// native predecessor, so they show up where Joplin would put them. Saved keys
// whose button no longer exists are dropped from the result.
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

// Rows of the dialog, in layout order. Pinned keys are left out: they are
// neither movable nor hideable and are shown separately, at the end.
export function buildRows(
	items: ToolbarItem[],
	layout: Layout | null,
	labelFor: (item: ToolbarItem)=> string,
	pinnedKeys: string[] = [],
): Row[] {
	const hidden = new Set(layout ? layout.hidden : []);
	return arrange(items, layout)
		.filter(item => !pinnedKeys.includes(item.key))
		.map(item => ({
			key: item.key,
			kind: item.kind,
			icon: item.icon || '',
			label: labelFor(item),
			visible: !hidden.has(item.key),
		}));
}

export function pinnedRows(items: ToolbarItem[], labelFor: (item: ToolbarItem)=> string, pinnedKeys: string[]): Row[] {
	return pinnedKeys
		.map(key => items.find(item => item.key === key))
		.filter(Boolean)
		.map(item => ({ key: item.key, kind: item.kind, icon: item.icon || '', label: labelFor(item), visible: true }));
}

// Removes pinned keys from a layout: their place is fixed, not stored.
export function withoutPinned(layout: Layout | null, pinnedKeys: string[]): Layout | null {
	if (!layout) return null;
	const keep = (key: string) => !pinnedKeys.includes(key);
	return { order: layout.order.filter(keep), hidden: layout.hidden.filter(keep) };
}

// Turns the dialog's result back into a layout. Keys of the stored layout that
// were not part of the dialog (buttons that are currently absent, e.g. from a
// disabled plugin) are kept at the end so their settings survive.
export function layoutFromRows(rows: { key: string; visible: boolean }[], previous: Layout | null, pinnedKeys: string[] = []): Layout {
	const order = uniqueValidKeys(rows.map(row => row.key));
	const shown = new Set(order);
	const hidden = rows.filter(row => !row.visible && shown.has(row.key)).map(row => row.key);

	if (previous) {
		const hiddenBefore = new Set(previous.hidden);
		for (const key of previous.order) {
			if (shown.has(key)) continue;
			order.push(key);
			if (hiddenBefore.has(key)) hidden.push(key);
		}
	}

	return withoutPinned({ order, hidden: uniqueValidKeys(hidden) }, pinnedKeys);
}
