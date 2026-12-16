// dialogHtml.ts
//
// Markup of the customize dialog: two lists ("Available" and "Toolbar") with
// the add / remove buttons between them, the move buttons beside the toolbar
// list. (Reset is a button of Joplin's own button bar, see index.ts.) The rows
// themselves are rendered by
// dialog/dialog.js inside the webview; this only provides the frame and hands
// over the data (as escaped JSON in a data attribute).

import { DialogLists, Row } from './layout';
import { iconCss } from './css';

export function escapeHtml(value: string): string {
	return String(value)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function iconButton(action: string, title: string, icon: string): string {
	return `<button type="button" class="tc-btn" data-action="${action}" title="${title}" aria-label="${title}" disabled><i class="fas ${icon}"></i></button>`;
}

// `current` is what the lists show; `defaults` gives Joplin's order. `pinned`
// rows are shown at the end of the toolbar list but can't be moved or removed.
export function renderDialog(current: DialogLists, defaults: DialogLists, pinned: Row[]): string {
	const data = escapeHtml(JSON.stringify({ current, defaults, pinned }));
	return `<style>${iconCss('.tc-preview')}</style>
<form name="toolbarCustomizer" id="tc-root" class="tc" data-state="${data}">
	<input type="hidden" name="state" value="">
	<h2 class="tc-title">Customize Markdown toolbar</h2>
	<div class="tc-body">
		<div class="tc-col">
			<div class="tc-col-title" id="tc-available-title">Available</div>
			<div class="tc-frame"><ul class="tc-list" data-list="available" aria-labelledby="tc-available-title"></ul></div>
		</div>
		<div class="tc-buttons tc-transfer">
			${iconButton('add', 'Add to toolbar', 'fa-chevron-right')}
			${iconButton('remove', 'Remove from toolbar', 'fa-chevron-left')}
		</div>
		<div class="tc-col">
			<div class="tc-col-title" id="tc-toolbar-title">Toolbar</div>
			<div class="tc-frame"><ul class="tc-list" data-list="toolbar" aria-labelledby="tc-toolbar-title"></ul></div>
		</div>
		<div class="tc-buttons tc-reorder">
			${iconButton('up', 'Move up', 'fa-chevron-up')}
			${iconButton('down', 'Move down', 'fa-chevron-down')}
		</div>
	</div>
</form>`;
}
