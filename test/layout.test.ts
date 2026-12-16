import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { ToolbarItem, arrange, buildLists, layoutFromToolbar, parseLayout, pinnedRows, sanitizeInventory, withoutPinned } from '../src/layout';
import { buildCss, selectorFor } from '../src/css';
import { CUSTOMIZE_KEY, fallbackItems, mainIconClass } from '../src/catalogue';

const item = (key: string): ToolbarItem => ({ key, kind: /^x?sep:/.test(key) ? 'separator' : 'button' });
const keys = (items: { key: string }[]) => items.map(i => i.key);

test('without a layout the native order is kept', () => {
	const items = ['icon:a', 'sep:1', 'icon:b'].map(item);
	assert.deepEqual(keys(arrange(items, null)), ['icon:a', 'sep:1', 'icon:b']);
});

test('saved order is applied and missing buttons are dropped', () => {
	const items = ['icon:a', 'icon:b', 'icon:c'].map(item);
	const layout = { order: ['icon:c', 'icon:gone', 'icon:a', 'icon:b'], hidden: [] };
	assert.deepEqual(keys(arrange(items, layout)), ['icon:c', 'icon:a', 'icon:b']);
});

test('new buttons are slotted in after their native predecessor', () => {
	const items = ['icon:a', 'icon:b', 'icon:new', 'icon:c'].map(item);
	const layout = { order: ['icon:c', 'icon:b', 'icon:a'], hidden: [] };
	assert.deepEqual(keys(arrange(items, layout)), ['icon:c', 'icon:b', 'icon:new', 'icon:a']);
});

test('lists: shown entries in order, hidden buttons in native order', () => {
	const items = ['icon:a', 'sep:1', 'icon:b', 'icon:c'].map(item);
	const layout = { order: ['icon:c', 'xsep:1', 'icon:a', 'icon:b', 'sep:1'], hidden: ['icon:b', 'sep:1'] };
	const lists = buildLists(items, layout, i => i.key.toUpperCase());
	assert.deepEqual(keys(lists.toolbar), ['icon:c', 'xsep:1', 'icon:a']);
	assert.deepEqual(lists.toolbar.map(r => r.label), ['ICON:C', 'XSEP:1', 'ICON:A']);
	// Joplin's own separators are never offered in "Available".
	assert.deepEqual(keys(lists.available), ['icon:b']);
});

test('lists without a layout: everything shown, nothing available', () => {
	const items = ['icon:a', 'sep:1', 'icon:b'].map(item);
	const lists = buildLists(items, null, i => i.key);
	assert.deepEqual(keys(lists.toolbar), ['icon:a', 'sep:1', 'icon:b']);
	assert.deepEqual(lists.available, []);
});

test('saving: unlisted entries are hidden, added separators renumbered', () => {
	const items = ['icon:a', 'sep:1', 'icon:b', 'icon:c'].map(item);
	const layout = layoutFromToolbar(['icon:c', 'xsep:7', 'icon:a', 'xsep:3', 'icon:unknown', 'xsep:x'], items, null);
	assert.deepEqual(layout, { order: ['icon:c', 'xsep:1', 'icon:a', 'xsep:2', 'sep:1', 'icon:b'], hidden: ['sep:1', 'icon:b'] });
});

test('saving keeps settings of buttons that are currently absent', () => {
	const items = ['icon:a', 'icon:b'].map(item);
	const previous = { order: ['icon:a', 'icon:plugin', 'icon:other', 'icon:b', 'xsep:1'], hidden: ['icon:plugin'] };
	const layout = layoutFromToolbar(['icon:b'], items, previous);
	assert.deepEqual(layout, { order: ['icon:b', 'icon:a', 'icon:plugin', 'icon:other'], hidden: ['icon:a', 'icon:plugin'] });
});

test('malformed or unsafe keys are rejected', () => {
	assert.equal(parseLayout('not json'), null);
	const layout = parseLayout(JSON.stringify({ order: ['icon:ok', 'icon:x){}', 'sep:0', 'sep:2', 'xsep:1', 'icon:ok'], hidden: ['icon:ok', 'icon:other', 'xsep:1'] }));
	assert.deepEqual(layout, { order: ['icon:ok', 'sep:2', 'xsep:1'], hidden: ['icon:ok'] });
	// The toolbar itself never contains added separators.
	assert.deepEqual(keys(sanitizeInventory([{ key: 'icon:a' }, { key: 'bad' }, { key: 'icon:a' }, { key: 'xsep:1' }, null])), ['icon:a']);
});

test('icon class detection', () => {
	assert.equal(mainIconClass('fas fa-table'), 'fa-table');
	assert.equal(mainIconClass('icon-bold'), 'icon-bold');
	assert.equal(mainIconClass('tc-icon-underline'), 'tc-icon-underline');
	assert.equal(mainIconClass(''), '');
	assert.equal(mainIconClass('fas fa-sliders-h tc-customize'), 'tc-customize');
});

test('fallback list has three separators and the plugin buttons', () => {
	const all = keys(fallbackItems());
	assert.deepEqual(all.filter(k => k.startsWith('sep:')), ['sep:1', 'sep:2', 'sep:3']);
	assert.ok(all.includes('icon:tc-icon-strikethrough'));
	assert.ok(all.includes('icon:tc-customize'));
});

test('css: selectors and rules', () => {
	assert.equal(selectorFor('sep:2'), '#CodeMirrorToolbar > .group:nth-child(2) > span:nth-of-type(2)');
	assert.equal(selectorFor('icon:icon-bold'), '#CodeMirrorToolbar > .group:not(:last-child) > .toolbar-button:has(> .toolbar-icon.icon-bold)');
	assert.equal(selectorFor('icon:bad}'), null);

	const css = buildCss({ order: ['icon:icon-italic', 'icon:icon-bold'], hidden: ['icon:icon-bold'] });
	assert.match(css, /display: contents !important/);
	assert.match(css, /\.icon-italic\) \{ order: 1 !important; display: flex !important; margin-left: 0 !important; margin-right: 0 !important; \}/);
	assert.match(css, /\.icon-bold\) \{ order: 2 !important; display: none !important;/);
	assert.match(css, /\.toolbar-icon\.tc-icon-strikethrough \{/);

	assert.match(css, /\.tox \.tox-tbtn:has\(\.plugin-icon\.tc-icon-highlight\) \{ display: none !important; \}/);
	assert.match(css, /\.tox \.tox-tbtn:has\(\.plugin-icon\.tc-customize\) \{ display: none !important; \}/);

	assert.ok(css.includes('.user-webview-dialog:has(iframe[id$="-toolbarCustomizerDialog"]) .user-dialog-button-bar > :first-child { margin-right: auto !important; }'));

	const iconsOnly = buildCss(null);
	assert.doesNotMatch(iconsOnly, /display: contents/);
	assert.match(iconsOnly, /tc-icon-subscript/);
});

test('pinned buttons are in neither list and never stored', () => {
	const items = ['icon:a', 'icon:tc-customize', 'icon:b'].map(item);
	const pinned = ['icon:tc-customize'];
	const layout = { order: ['icon:tc-customize', 'icon:b', 'icon:a'], hidden: ['icon:tc-customize', 'icon:a'] };
	const lists = buildLists(items, layout, i => i.key, pinned);
	assert.deepEqual(keys(lists.toolbar), ['icon:b']);
	assert.deepEqual(keys(lists.available), ['icon:a']);
	assert.deepEqual(keys(pinnedRows(items, i => i.key, pinned)), ['icon:tc-customize']);
	const saved = layoutFromToolbar(['icon:tc-customize', 'icon:b'], items, null, pinned);
	assert.deepEqual(saved, { order: ['icon:b', 'icon:a'], hidden: ['icon:a'] });
	assert.deepEqual(withoutPinned(layout, pinned), { order: ['icon:b', 'icon:a'], hidden: ['icon:a'] });
});

test('css: added separators become gaps on the next shown entry', () => {
	const gap = 'calc(var(--joplin-toolbar-height, 26px) / 2)';
	const layout = { order: ['icon:a', 'xsep:1', 'icon:hidden', 'icon:b', 'xsep:2', 'xsep:3', 'icon:c', 'xsep:4'], hidden: ['icon:hidden'] };
	const css = buildCss(layout);
	const rule = (cls: string) => css.split('\n').find(line => line.includes(`.toolbar-icon.${cls})`) && line.includes('order:'));
	assert.match(rule('a'), /margin-left: 0 !important; margin-right: 0 !important;/);
	assert.ok(rule('b').includes(`margin-left: ${gap} !important;`), rule('b'));
	assert.ok(rule('c').includes('margin-left: calc(2 * var(--joplin-toolbar-height, 26px) / 2) !important;'), rule('c'));
	assert.ok(rule('c').includes(`margin-right: ${gap} !important;`), 'trailing separator goes on the last entry');
	assert.doesNotMatch(css, /xsep/);

	// An entry that is not in the toolbar right now doesn't take the gap.
	const withPresent = buildCss({ order: ['icon:a', 'xsep:1', 'icon:absent', 'icon:b'], hidden: [] }, [], ['icon:a', 'icon:b']);
	const ruleB = withPresent.split('\n').find(line => line.includes('.toolbar-icon.b)'));
	assert.ok(ruleB.includes(`margin-left: ${gap} !important;`), ruleB);
});

test('css: pinned button is always shown after all others', () => {
	const css = buildCss({ order: ['icon:tc-customize', 'icon:a'], hidden: ['icon:tc-customize'] }, ['icon:tc-customize']);
	assert.match(css, /\.tc-customize\) \{ order: 1001 !important; display: flex !important; \}/);
	assert.doesNotMatch(css, /\.tc-customize\) \{ order: 1 !important/);
	assert.match(css, /\.spacer \{ order: 1002 !important; \}/);
});

test('the customize button is the pinned one', () => {
	assert.equal(CUSTOMIZE_KEY, 'icon:tc-customize');
});
