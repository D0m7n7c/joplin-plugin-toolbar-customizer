// index.ts
//
// Toolbar Customizer — main plugin process.
//
//   * Adds five inline-format buttons to the Markdown editor toolbar
//     (strikethrough, underline, highlight, superscript, subscript). They use
//     Joplin's short syntax when it is enabled in Options -> Markdown and an
//     HTML tag otherwise, so the result always renders.
//   * Adds "Customize toolbar…" (Tools menu and a toolbar button), a dialog to
//     reorder and show/hide every button of the Markdown toolbar.
//
// The toolbar layout is applied with a generated stylesheet loaded through
// joplin.window.loadChromeCssFile. A CodeMirror content script reports which
// buttons the toolbar contains and runs the format command in the editor.

import joplin from 'api';
import { ContentScriptType, MenuItemLocation, SettingItemType, ToolbarButtonLocation } from 'api/types';
import { FORMATS, FormatDefinition, TOGGLE_FORMAT_COMMAND, specFor } from './formats';
import { Layout, ToolbarItem, buildRows, layoutFromRows, parseInventory, parseLayout, pinnedRows, sanitizeInventory, withoutPinned } from './layout';
import { CUSTOMIZE_ICON, CUSTOMIZE_KEY, CUSTOMIZE_LABEL, SECTION_ICON, fallbackItems, fallbackLabel } from './catalogue';
import { buildCss } from './css';
import { renderDialog } from './dialogHtml';

const SECTION = 'toolbarCustomizer';
const S_LAYOUT = 'layout';
const S_INVENTORY = 'inventory';
const CONTENT_SCRIPT_ID = 'toolbarCustomizerEditor';
const CUSTOMIZE_COMMAND = 'toolbarCustomizer.customize';
const CSS_FILE_PATTERN = /^toolbar-\d+\.css$/;

// Always shown, always last: the customize button.
const PINNED_KEYS = [CUSTOMIZE_KEY];

let inventory: ToolbarItem[] = [];
let inventoryJson = '';

async function settingValue(key: string): Promise<string> {
	return String((await joplin.settings.value(key)) || '');
}

async function savedLayout(): Promise<Layout | null> {
	return withoutPinned(parseLayout(await settingValue(S_LAYOUT)), PINNED_KEYS);
}

async function shortSyntaxEnabled(format: FormatDefinition): Promise<boolean> {
	if (!format.setting) return true;
	try {
		return !!(await joplin.settings.globalValue(format.setting));
	} catch (error) {
		return false; // Unknown setting: fall back to HTML, which always renders.
	}
}

function labelFor(item: ToolbarItem): string {
	if (item.kind === 'separator') return 'Separator';
	return item.title || fallbackLabel(item.key) || item.key.replace(/^icon:/, '');
}

// Writes the stylesheet under a new name each time and loads it. A new file
// name makes sure Joplin doesn't serve a cached copy; older files are removed.
async function applyLayout(layout: Layout | null) {
	const fs = joplin.require('fs-extra');
	const dir = await joplin.plugins.dataDir();
	const separator = dir.includes('\\') ? '\\' : '/';
	const name = `toolbar-${Date.now()}.css`;
	const file = `${dir}${separator}${name}`;

	await fs.writeFile(file, buildCss(layout, PINNED_KEYS), 'utf8');
	for (const old of await fs.readdir(dir)) {
		if (old === name || !CSS_FILE_PATTERN.test(old)) continue;
		try {
			await fs.remove(`${dir}${separator}${old}`);
		} catch (error) {
			// Not critical: a stale file is overridden by the newer one.
		}
	}
	await joplin.window.loadChromeCssFile(file);
}

async function handleEditorMessage(message: any) {
	if (!message || message.type !== 'inventory') return;
	const items = sanitizeInventory(message.items);
	if (!items.length) return;
	const json = JSON.stringify(items);
	if (json === inventoryJson) return;
	inventory = items;
	inventoryJson = json;
	await joplin.settings.setValue(S_INVENTORY, json);
}

function parseSubmittedRows(json: unknown): { key: string; visible: boolean }[] | null {
	if (typeof json !== 'string' || !json) return null;
	try {
		const raw = JSON.parse(json);
		if (!Array.isArray(raw)) return null;
		return raw
			.filter(row => row && typeof row.key === 'string')
			.map(row => ({ key: row.key, visible: row.visible !== false }));
	} catch (error) {
		return null;
	}
}

async function openCustomizeDialog(dialog: string) {
	// Until the Markdown editor has been opened once, only the built-in list
	// is known (without other plugins' buttons).
	const items = inventory.length ? inventory : fallbackItems();
	const layout = await savedLayout();

	const rows = buildRows(items, layout, labelFor, PINNED_KEYS);
	const defaults = buildRows(items, null, labelFor, PINNED_KEYS);
	const pinned = pinnedRows(items, labelFor, PINNED_KEYS);
	await joplin.views.dialogs.setHtml(dialog, renderDialog(rows, defaults, pinned));

	const result = await joplin.views.dialogs.open(dialog);
	if (result.id !== 'ok') return;

	const submitted = parseSubmittedRows(result.formData?.toolbarCustomizer?.state);
	if (!submitted || !submitted.length) return;

	const newLayout = layoutFromRows(submitted, layout, PINNED_KEYS);
	await joplin.settings.setValue(S_LAYOUT, JSON.stringify(newLayout));
	await applyLayout(newLayout);
}

joplin.plugins.register({
	onStart: async function () {
		await joplin.settings.registerSection(SECTION, {
			label: 'Toolbar Customizer',
			iconName: SECTION_ICON,
			description: 'Use Tools > Customize toolbar… to reorder and show or hide the buttons of the Markdown editor toolbar.',
		});
		await joplin.settings.registerSettings({
			[S_LAYOUT]: {
				section: SECTION, public: false, type: SettingItemType.String, value: '',
				label: 'Toolbar layout (internal)',
			},
			[S_INVENTORY]: {
				section: SECTION, public: false, type: SettingItemType.String, value: '',
				label: 'Last seen toolbar buttons (internal)',
			},
		});

		inventory = parseInventory(await settingValue(S_INVENTORY));
		inventoryJson = inventory.length ? JSON.stringify(inventory) : '';

		await joplin.contentScripts.register(ContentScriptType.CodeMirrorPlugin, CONTENT_SCRIPT_ID, './contentScript/index.js');
		await joplin.contentScripts.onMessage(CONTENT_SCRIPT_ID, handleEditorMessage);

		for (const format of FORMATS) {
			const commandName = `toolbarCustomizer.${format.id}`;
			await joplin.commands.register({
				name: commandName,
				label: format.label,
				iconName: format.iconClass,
				enabledCondition: 'markdownEditorPaneVisible',
				execute: async () => {
					const spec = specFor(format, await shortSyntaxEnabled(format));
					await joplin.commands.execute('editor.execCommand', { name: TOGGLE_FORMAT_COMMAND, args: [spec] });
				},
			});
			await joplin.views.toolbarButtons.create(`${commandName}.button`, commandName, ToolbarButtonLocation.EditorToolbar);
		}

		const dialog = await joplin.views.dialogs.create('toolbarCustomizerDialog');
		await joplin.views.dialogs.addScript(dialog, './dialog/dialog.css');
		await joplin.views.dialogs.addScript(dialog, './dialog/dialog.js');
		await joplin.views.dialogs.setButtons(dialog, [
			{ id: 'cancel', title: 'Cancel' },
			{ id: 'ok', title: 'Save' },
		]);

		await joplin.commands.register({
			name: CUSTOMIZE_COMMAND,
			label: CUSTOMIZE_LABEL,
			iconName: CUSTOMIZE_ICON,
			execute: async () => openCustomizeDialog(dialog),
		});
		await joplin.views.menuItems.create('toolbarCustomizer.customize.menu', CUSTOMIZE_COMMAND, MenuItemLocation.Tools);
		await joplin.views.toolbarButtons.create('toolbarCustomizer.customize.button', CUSTOMIZE_COMMAND, ToolbarButtonLocation.EditorToolbar);

		await applyLayout(await savedLayout());
	},
});
