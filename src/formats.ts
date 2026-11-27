// formats.ts
//
// The five inline formats this plugin adds as toolbar buttons, and the toggle
// logic that applies or removes them. Pure functions only (no Joplin, no
// CodeMirror), so the behaviour is unit-tested in test/formats.test.ts.

export interface Marker {
	open: string;
	close: string;
}

export interface FormatDefinition {
	id: string;
	label: string;
	iconClass: string;
	markdown: Marker;
	// HTML fallback, used when Joplin's Markdown setting for the short syntax
	// is switched off (Options -> Markdown), so the result always renders.
	html?: Marker;
	setting?: string;
	// Further spellings that count as this format when toggling it off.
	alsoRecognize?: Marker[];
}

// What the editor command receives: the markers to insert, and every syntax
// that counts as "already formatted" when toggling off.
export interface FormatSpec {
	wrap: Marker;
	recognize: Marker[];
}

// Name of the editor command registered by the content script.
export const TOGGLE_FORMAT_COMMAND = 'toolbarCustomizer.toggleFormat';

export const FORMATS: FormatDefinition[] = [
	{
		id: 'strikethrough', label: 'Strikethrough', iconClass: 'tc-icon-strikethrough',
		markdown: { open: '~~', close: '~~' },
	},
	{
		id: 'underline', label: 'Underline', iconClass: 'tc-icon-underline',
		markdown: { open: '++', close: '++' }, html: { open: '<u>', close: '</u>' }, setting: 'markdown.plugin.insert',
		alsoRecognize: [{ open: '<ins>', close: '</ins>' }],
	},
	{
		id: 'highlight', label: 'Highlight', iconClass: 'tc-icon-highlight',
		markdown: { open: '==', close: '==' }, html: { open: '<mark>', close: '</mark>' }, setting: 'markdown.plugin.mark',
	},
	{
		id: 'superscript', label: 'Superscript', iconClass: 'tc-icon-superscript',
		markdown: { open: '^', close: '^' }, html: { open: '<sup>', close: '</sup>' }, setting: 'markdown.plugin.sup',
	},
	{
		id: 'subscript', label: 'Subscript', iconClass: 'tc-icon-subscript',
		markdown: { open: '~', close: '~' }, html: { open: '<sub>', close: '</sub>' }, setting: 'markdown.plugin.sub',
	},
];

export function specFor(format: FormatDefinition, shortSyntaxEnabled: boolean): FormatSpec {
	const useMarkdown = !format.html || shortSyntaxEnabled;
	return {
		wrap: useMarkdown ? format.markdown : format.html,
		recognize: [format.markdown, ...(format.html ? [format.html] : []), ...(format.alsoRecognize || [])],
	};
}

export interface TextChange {
	from: number;
	to: number;
	insert: string;
}

export interface RangeEdit {
	changes: TextChange[];
	anchor: number;
	head: number;
}

type Slice = (from: number, to: number)=> string;

const isHtml = (marker: Marker) => marker.open.startsWith('<');

// Markdown markers are runs of one character, so "~" must not match inside
// "~~" (and "^" not inside "^^"). A marker only counts if the character
// outside it and the character inside it are not the same marker character.
function isolated(marker: Marker, outerBefore: string, innerFirst: string, innerLast: string, outerAfter: string): boolean {
	if (isHtml(marker)) return true;
	const openChar = marker.open[marker.open.length - 1];
	const closeChar = marker.close[0];
	return outerBefore !== marker.open[0]
		&& innerFirst !== openChar
		&& innerLast !== closeChar
		&& outerAfter !== marker.close[marker.close.length - 1];
}

// Applies or removes a format on one selection range [from, to):
//   1. the selection itself is wrapped ("==text==" selected) -> unwrap,
//   2. the markers sit right around the selection           -> unwrap,
//   3. otherwise                                             -> wrap.
// The returned selection covers the text without markers, so a second click
// undoes the first one. With an empty selection the cursor ends up between
// the inserted markers.
export function toggleFormat(slice: Slice, length: number, from: number, to: number, spec: FormatSpec): RangeEdit {
	const selected = slice(from, to);
	const charAt = (pos: number) => (pos < 0 || pos >= length) ? '' : slice(pos, pos + 1);

	for (const marker of spec.recognize) {
		const lo = marker.open.length;
		const lc = marker.close.length;
		if (selected.length < lo + lc || !selected.startsWith(marker.open) || !selected.endsWith(marker.close)) continue;
		const inner = selected.slice(lo, selected.length - lc);
		if (!isolated(marker, charAt(from - 1), inner.slice(0, 1), inner.slice(-1), charAt(to))) continue;
		return { changes: [{ from, to, insert: inner }], anchor: from, head: from + inner.length };
	}

	for (const marker of spec.recognize) {
		const lo = marker.open.length;
		const lc = marker.close.length;
		if (from - lo < 0 || to + lc > length) continue;
		if (slice(from - lo, from) !== marker.open || slice(to, to + lc) !== marker.close) continue;
		if (!isolated(marker, charAt(from - lo - 1), selected.slice(0, 1), selected.slice(-1), charAt(to + lc))) continue;
		return {
			changes: [{ from: from - lo, to: from, insert: '' }, { from: to, to: to + lc, insert: '' }],
			anchor: from - lo,
			head: to - lo,
		};
	}

	const { open, close } = spec.wrap;
	return {
		changes: [{ from, to: from, insert: open }, { from: to, to, insert: close }],
		anchor: from + open.length,
		head: to + open.length,
	};
}
