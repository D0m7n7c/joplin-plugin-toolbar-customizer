import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { escapeHtml, renderDialog } from '../src/dialogHtml';

test('tooltips from other plugins are escaped', () => {
	assert.equal(escapeHtml('<b a="1">\'&'), '&lt;b a=&quot;1&quot;&gt;&#39;&amp;');
	const html = renderDialog({ toolbar: [{ key: 'icon:x', kind: 'button', icon: 'x', label: '"><script>' }], available: [] }, { toolbar: [], available: [] }, []);
	assert.doesNotMatch(html, /<script>/);
	assert.match(html, /name="toolbarCustomizer"/);
	assert.match(html, /name="state"/);
});
