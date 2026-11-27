// dialogHtml.ts
//
// Markup of the customize dialog. The rows themselves are rendered by
// dialog/dialog.js inside the webview; this only provides the frame and hands
// over the data (as escaped JSON in a data attribute).

import { Row } from './layout';
import { iconCss } from './css';

export function escapeHtml(value: string): string {
	return String(value)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

// `pinned` rows are shown at the end of the list, but can't be moved or hidden.
export function renderDialog(rows: Row[], defaults: Row[], pinned: Row[]): string {
	const data = escapeHtml(JSON.stringify({ rows, defaults, pinned }));
	return `<style>${iconCss('.tc-preview')}</style>
<form name="toolbarCustomizer" id="tc-root" class="tc" data-state="${data}">
	<input type="hidden" name="state" value="">
	<div class="tc-head">
		<h2 class="tc-title">Customize Markdown toolbar</h2>
		<button type="button" class="tc-link" data-action="reset">Restore default</button>
	</div>
	<ul class="tc-list"></ul>
</form>`;
}
