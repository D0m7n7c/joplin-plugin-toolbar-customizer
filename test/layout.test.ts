import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { ToolbarItem, arrange, buildRows, layoutFromRows, parseLayout, pinnedRows, sanitizeInventory, withoutPinned } from '../src/layout';
import { buildCss, selectorFor } from '../src/css';
import { CUSTOMIZE_KEY, fallbackItems, mainIconClass } from '../src/catalogue';

const item = (key: string): ToolbarItem => ({ key, kind: key.startsWith('sep:') ? 'separator' : 'button' });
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

test('rows carry visibility and labels', () => {
	const items = ['icon:a', 'icon:b'].map(item);
	const rows = buildRows(items, { order: ['icon:b', 'icon:a'], hidden: ['icon:a'] }, i => i.key.toUpperCase());
	assert.deepEqual(rows.map(r => [r.key, r.visible, r.label]), [['icon:b', true, 'ICON:B'], ['icon:a', false, 'ICON:A']]);
});

test('saving keeps settings of buttons that are currently absent', () => {
	const previous = { order: ['icon:a', 'icon:plugin', 'icon:b'], hidden: ['icon:plugin'] };
	const layout = layoutFromRows([{ key: 'icon:b', visible: true }, { key: 'icon:a', visible: false }], previous);
	assert.deepEqual(layout, { order: ['icon:b', 'icon:a', 'icon:plugin'], hidden: ['icon:a', 'icon:plugin'] });
});

test('malformed or unsafe keys are rejected', () => {
	assert.equal(parseLayout('not json'), null);
	const layout = parseLayout(JSON.stringify({ order: ['icon:ok', 'icon:x){}', 'sep:0', 'sep:2', 'icon:ok'], hidden: ['icon:ok', 'icon:other'] }));
	assert.deepEqual(layout, { order: ['icon:ok', 'sep:2'], hidden: ['icon:ok'] });
	assert.deepEqual(keys(sanitizeInventory([{ key: 'icon:a' }, { key: 'bad' }, { key: 'icon:a' }, null])), ['icon:a']);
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
	assert.match(css, /\.icon-italic\) \{ order: 1 !important; display: flex !important; \}/);
	assert.match(css, /\.icon-bold\) \{ order: 2 !important; display: none !important; \}/);
	assert.match(css, /\.toolbar-icon\.tc-icon-strikethrough \{/);

	assert.match(css, /\.tox \.tox-tbtn:has\(\.plugin-icon\.tc-icon-highlight\) \{ display: none !important; \}/);
	assert.match(css, /\.tox \.tox-tbtn:has\(\.plugin-icon\.tc-customize\) \{ display: none !important; \}/);

	const iconsOnly = buildCss(null);
	assert.doesNotMatch(iconsOnly, /display: contents/);
	assert.match(iconsOnly, /tc-icon-subscript/);
});

test('pinned buttons are not in the movable rows and never stored', () => {
	const items = ['icon:a', 'icon:tc-customize', 'icon:b'].map(item);
	const pinned = ['icon:tc-customize'];
	const layout = { order: ['icon:tc-customize', 'icon:b', 'icon:a'], hidden: ['icon:tc-customize', 'icon:a'] };
	const rows = buildRows(items, layout, i => i.key, pinned);
	assert.deepEqual(rows.map(r => [r.key, r.visible]), [['icon:b', true], ['icon:a', false]]);
	assert.deepEqual(pinnedRows(items, i => i.key, pinned).map(r => [r.key, r.visible]), [['icon:tc-customize', true]]);
	const saved = layoutFromRows([{ key: 'icon:tc-customize', visible: false }, { key: 'icon:a', visible: false }], null, pinned);
	assert.deepEqual(saved, { order: ['icon:a'], hidden: ['icon:a'] });
	assert.deepEqual(withoutPinned(layout, pinned), { order: ['icon:b', 'icon:a'], hidden: ['icon:a'] });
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
