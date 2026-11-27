// contentScript/index.ts
//
// CodeMirror 6 content script. It does two things:
//
//   * registers the editor command that applies or removes an inline format
//     (called by the toolbar buttons through "editor.execCommand"), and
//   * reads which buttons the Markdown toolbar currently contains (Joplin's
//     own and every plugin's) and reports them to the main plugin process, so
//     the customize dialog lists exactly what the user sees, with Joplin's
//     translated tooltips. The toolbar is re-read whenever it changes, and
//     only reported when the result differs from the last report.

import { ViewPlugin, EditorView } from '@codemirror/view';
import { EditorSelection } from '@codemirror/state';
import { FormatSpec, TOGGLE_FORMAT_COMMAND, toggleFormat } from '../formats';
import { mainIconClass } from '../catalogue';

interface PluginContext {
	postMessage(message: any): Promise<any>;
}

interface ScannedItem {
	key: string;
	icon?: string;
	title?: string;
}

const TOOLBAR_ID = 'CodeMirrorToolbar';
const RESCAN_DELAY_MS = 300;
const FIND_RETRY_MS = 500;
const FIND_RETRIES = 20;

function iconClasses(button: Element): string {
	const icon = button.querySelector(':scope > .toolbar-icon');
	if (!icon) return '';
	return Array.from(icon.classList).filter(c => c !== 'toolbar-icon' && c !== '-has-title').join(' ');
}

function scanToolbar(toolbar: Element): ScannedItem[] {
	const groups = toolbar.querySelectorAll(':scope > .group');
	const items: ScannedItem[] = [];

	// Only the groups before the last one are movable; the last one holds the
	// Markdown / Rich Text switch, which stays where it is.
	for (let g = 0; g < Math.min(2, groups.length - 1); g++) {
		let separators = 0;
		for (const child of Array.from(groups[g].children)) {
			if (child.tagName === 'SPAN') {
				separators++;
				if (g === 1) items.push({ key: `sep:${separators}` });
				continue;
			}
			if (!child.classList.contains('toolbar-button')) continue;

			const icon = iconClasses(child);
			const main = mainIconClass(icon);
			if (!main) continue;

			const key = `icon:${main}`;
			const title = child.getAttribute('title') || child.getAttribute('aria-label') || '';
			const existing = items.find(item => item.key === key);
			if (existing) {
				// Two buttons with the same icon can't be told apart by CSS;
				// they move together, so list both names on one row.
				if (title && existing.title !== title) existing.title = `${existing.title} / ${title}`;
				continue;
			}
			items.push({ key, icon, title });
		}
	}

	return items;
}

function applyFormat(view: EditorView, spec: FormatSpec) {
	const state = view.state;
	const slice = (from: number, to: number) => state.doc.sliceString(from, to);
	const transaction = state.changeByRange(range => {
		const edit = toggleFormat(slice, state.doc.length, range.from, range.to, spec);
		return { changes: edit.changes, range: EditorSelection.range(edit.anchor, edit.head) };
	});
	view.dispatch(transaction, { scrollIntoView: true, userEvent: 'input' });
	view.focus();
}

module.exports = {
	default: function (context: PluginContext) {
		return {
			plugin: (CodeMirror: any) => {
				if (!CodeMirror.cm6) return; // Legacy CodeMirror 5 editor: not supported.

				CodeMirror.registerCommand(TOGGLE_FORMAT_COMMAND, (spec: FormatSpec) => {
					if (!spec || !spec.wrap || !Array.isArray(spec.recognize)) return;
					applyFormat(CodeMirror.cm6 as EditorView, spec);
				});

				CodeMirror.addExtension(ViewPlugin.fromClass(class {
					private lastReport = '';
					private observer: MutationObserver | null = null;
					private timer: any = null;
					private retries = 0;
					private destroyed = false;
					private doc: Document;

					public constructor(view: EditorView) {
						this.doc = view.dom.ownerDocument;
						this.attach();
					}

					private attach() {
						if (this.destroyed) return;
						const toolbar = this.doc.getElementById(TOOLBAR_ID);
						if (!toolbar) {
							if (this.retries++ < FIND_RETRIES) this.timer = setTimeout(() => this.attach(), FIND_RETRY_MS);
							return;
						}
						this.observer = new MutationObserver(() => this.schedule());
						this.observer.observe(toolbar, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'title'] });
						this.report(toolbar);
					}

					private schedule() {
						clearTimeout(this.timer);
						this.timer = setTimeout(() => {
							const toolbar = this.doc.getElementById(TOOLBAR_ID);
							if (toolbar) this.report(toolbar);
						}, RESCAN_DELAY_MS);
					}

					private report(toolbar: Element) {
						const items = scanToolbar(toolbar);
						if (!items.length) return;
						const json = JSON.stringify(items);
						if (json === this.lastReport) return;
						this.lastReport = json;
						void context.postMessage({ type: 'inventory', items });
					}

					public destroy() {
						this.destroyed = true;
						clearTimeout(this.timer);
						if (this.observer) this.observer.disconnect();
					}
				}));
			},
		};
	},
};
