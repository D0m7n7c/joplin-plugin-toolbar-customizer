// dialog/dialog.js
//
// Runs inside the customize dialog's webview. Two lists:
//
//   * "Available": a "Separator" entry (always there, it is copied, not moved)
//     followed by the hidden buttons in Joplin's order,
//   * "Toolbar": what the toolbar shows, in order, with the pinned customize
//     button fixed at the end.
//
// Each list has its own selection (one row). The buttons between the lists
// add the selected available row after the selected toolbar row (or at the
// end) and remove the selected toolbar row. The buttons beside the toolbar
// list move its selected row; they stay in place, so they can be clicked
// repeatedly. Double-click moves a row to the other list; whole rows can be
// dragged within the toolbar list and between the lists.
//
// After every change the hidden "state" field holds the toolbar list's keys;
// the plugin reads that field when the user clicks Save.

(function () {
	var NEW_SEPARATOR = '__new-separator__';

	function init(root) {
		var data;
		try {
			data = JSON.parse(root.getAttribute('data-state'));
		} catch (error) {
			return;
		}
		if (!data || !data.current || !Array.isArray(data.current.toolbar)) return;

		var copyRows = function (rows) {
			return (rows || []).map(function (row) {
				return { key: row.key, kind: row.kind, icon: row.icon, label: row.label };
			});
		};

		var toolbar = copyRows(data.current.toolbar);
		var available = copyRows(data.current.available);
		var defaults = data.defaults || { toolbar: toolbar, available: [] };
		var pinned = copyRows(data.pinned);

		// Joplin's order of every button, used to keep "Available" sorted.
		var nativeIndex = {};
		copyRows(defaults.toolbar).concat(copyRows(defaults.available)).forEach(function (row, index) {
			nativeIndex[row.key] = index;
		});

		var lists = {
			available: root.querySelector('.tc-list[data-list="available"]'),
			toolbar: root.querySelector('.tc-list[data-list="toolbar"]'),
		};
		var buttons = {};
		['add', 'remove', 'up', 'down'].forEach(function (action) {
			buttons[action] = root.querySelector('[data-action="' + action + '"]');
		});
		var field = root.querySelector('input[name="state"]');
		var selected = { available: null, toolbar: null };
		var drag = null; // { list, key }

		Object.keys(lists).forEach(function (name) {
			lists[name].tabIndex = 0;
			lists[name].setAttribute('role', 'listbox');
		});

		// --- State helpers ---

		function rowsOf(name) {
			return name === 'toolbar' ? toolbar : available;
		}

		function indexIn(rows, key) {
			for (var i = 0; i < rows.length; i++) {
				if (rows[i].key === key) return i;
			}
			return -1;
		}

		function nextSeparatorKey() {
			var max = 0;
			toolbar.forEach(function (row) {
				var match = /^xsep:(\d+)$/.exec(row.key);
				if (match) max = Math.max(max, Number(match[1]));
			});
			return 'xsep:' + (max + 1);
		}

		function sortAvailable() {
			available.sort(function (a, b) {
				var ia = nativeIndex.hasOwnProperty(a.key) ? nativeIndex[a.key] : 1e6;
				var ib = nativeIndex.hasOwnProperty(b.key) ? nativeIndex[b.key] : 1e6;
				return ia - ib;
			});
		}

		// Where an added row goes when no drop position is given: after the
		// selected toolbar row, otherwise at the end.
		function defaultInsertIndex() {
			var index = indexIn(toolbar, selected.toolbar);
			return index >= 0 ? index + 1 : toolbar.length;
		}

		// After a row leaves a list, select its neighbour so the same button
		// can be clicked again.
		function neighbourKey(rows, index) {
			if (!rows.length) return null;
			return rows[Math.min(index, rows.length - 1)].key;
		}

		// --- Actions ---

		function addToToolbar(key, insertIndex) {
			var row;
			if (key === NEW_SEPARATOR) {
				row = { key: nextSeparatorKey(), kind: 'separator', icon: '', label: 'Separator' };
			} else {
				var from = indexIn(available, key);
				if (from < 0) return;
				row = available.splice(from, 1)[0];
				selected.available = neighbourKey(available, from) || NEW_SEPARATOR;
			}
			var at = typeof insertIndex === 'number' ? insertIndex : defaultInsertIndex();
			toolbar.splice(Math.max(0, Math.min(at, toolbar.length)), 0, row);
			selected.toolbar = row.key;
			render();
		}

		function removeFromToolbar(key) {
			var from = indexIn(toolbar, key);
			if (from < 0) return;
			var row = toolbar.splice(from, 1)[0];
			// Separators simply disappear; buttons go back to "Available", where
			// they are selected so they are easy to spot.
			if (row.kind !== 'separator') {
				available.push(row);
				sortAvailable();
				selected.available = row.key;
			}
			selected.toolbar = neighbourKey(toolbar, from);
			render();
		}

		function moveInToolbar(from, to) {
			if (from < 0 || to < 0 || to >= toolbar.length || from === to) return;
			var row = toolbar.splice(from, 1)[0];
			toolbar.splice(to, 0, row);
			selected.toolbar = row.key;
			render();
		}

		function moveSelected(dir) {
			var from = indexIn(toolbar, selected.toolbar);
			if (from >= 0) moveInToolbar(from, from + dir);
		}

		// --- Rendering ---

		function sync() {
			field.value = JSON.stringify(toolbar.map(function (row) {
				return row.key;
			}));
		}

		function updateButtons() {
			var index = indexIn(toolbar, selected.toolbar);
			buttons.add.disabled = !selected.available;
			buttons.remove.disabled = index < 0;
			buttons.up.disabled = index <= 0;
			buttons.down.disabled = index < 0 || index >= toolbar.length - 1;
		}

		function renderRow(row, options) {
			var li = document.createElement('li');
			li.className = 'tc-row' + (row.kind === 'separator' ? ' tc-sep' : '')
				+ (options.pinned ? ' tc-pinned' : '') + (options.template ? ' tc-template' : '');
			if (options.pinned) {
				li.title = 'Always shown as the last button';
			} else {
				li.setAttribute('data-key', row.key);
				li.setAttribute('role', 'option');
				li.draggable = true;
				var isSelected = selected[options.list] === row.key;
				li.setAttribute('aria-selected', isSelected ? 'true' : 'false');
				if (isSelected) li.classList.add('tc-selected');
				if (options.template) li.title = 'Add a separator (can be added several times)';
			}

			var preview = document.createElement('span');
			preview.className = 'tc-preview ' + (row.icon || '');
			preview.setAttribute('aria-hidden', 'true');
			li.appendChild(preview);

			var label = document.createElement('span');
			label.className = 'tc-label';
			label.textContent = row.label;
			li.appendChild(label);

			if (options.pinned) {
				var pin = document.createElement('i');
				pin.className = 'tc-pin fas fa-thumbtack';
				pin.setAttribute('aria-hidden', 'true');
				li.appendChild(pin);
			}

			return li;
		}

		function scrollToSelection() {
			Object.keys(lists).forEach(function (name) {
				var li = lists[name].querySelector('.tc-selected');
				if (li) li.scrollIntoView({ block: 'nearest' });
			});
		}

		// Selection changes only touch classes, so the rows (and a pending
		// double-click) stay in place.
		function updateSelection() {
			Object.keys(lists).forEach(function (name) {
				var rows = lists[name].querySelectorAll('li[data-key]');
				for (var i = 0; i < rows.length; i++) {
					var isSelected = rows[i].getAttribute('data-key') === selected[name];
					rows[i].classList.toggle('tc-selected', isSelected);
					rows[i].setAttribute('aria-selected', isSelected ? 'true' : 'false');
				}
			});
			updateButtons();
			scrollToSelection();
		}

		function render() {
			lists.available.textContent = '';
			lists.available.appendChild(renderRow({ key: NEW_SEPARATOR, kind: 'separator', icon: '', label: 'Separator' }, { list: 'available', template: true }));
			available.forEach(function (row) {
				lists.available.appendChild(renderRow(row, { list: 'available' }));
			});

			lists.toolbar.textContent = '';
			toolbar.forEach(function (row) {
				lists.toolbar.appendChild(renderRow(row, { list: 'toolbar' }));
			});
			pinned.forEach(function (row) {
				lists.toolbar.appendChild(renderRow(row, { list: 'toolbar', pinned: true }));
			});

			sync();
			updateButtons();
			scrollToSelection();
		}

		// --- Events ---

		function rowOf(element) {
			while (element && element !== root) {
				if (element.tagName === 'LI') return element.hasAttribute('data-key') ? element : null;
				element = element.parentNode;
			}
			return null;
		}

		function listOf(element) {
			while (element && element !== root) {
				if (element.classList && element.classList.contains('tc-list')) return element.getAttribute('data-list');
				element = element.parentNode;
			}
			return null;
		}

		root.addEventListener('click', function (event) {
			var li = rowOf(event.target);
			var name = listOf(event.target);
			if (li && name) {
				selected[name] = li.getAttribute('data-key');
				updateSelection();
			}
		});

		root.addEventListener('dblclick', function (event) {
			var li = rowOf(event.target);
			var name = listOf(event.target);
			if (!li || !name) return;
			var key = li.getAttribute('data-key');
			if (name === 'available') addToToolbar(key);
			else removeFromToolbar(key);
		});

		buttons.add.addEventListener('click', function () {
			if (selected.available) addToToolbar(selected.available);
		});
		buttons.remove.addEventListener('click', function () {
			if (selected.toolbar) removeFromToolbar(selected.toolbar);
		});
		buttons.up.addEventListener('click', function () {
			moveSelected(-1);
		});
		buttons.down.addEventListener('click', function () {
			moveSelected(1);
		});

		root.addEventListener('keydown', function (event) {
			var name = listOf(event.target);
			if (!name) return;
			var rows = rowsOf(name);
			var keys = (name === 'available' ? [NEW_SEPARATOR] : []).concat(rows.map(function (row) {
				return row.key;
			}));

			if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
				event.preventDefault();
				var dir = event.key === 'ArrowUp' ? -1 : 1;
				if (event.altKey && name === 'toolbar') {
					moveSelected(dir);
					return;
				}
				var index = keys.indexOf(selected[name]);
				var next = index < 0 ? (dir > 0 ? 0 : keys.length - 1) : index + dir;
				if (next >= 0 && next < keys.length) {
					selected[name] = keys[next];
					updateSelection();
				}
			} else if (event.key === 'Enter' && selected[name]) {
				event.preventDefault();
				if (name === 'available') addToToolbar(selected.available);
				else removeFromToolbar(selected.toolbar);
			} else if ((event.key === 'Delete' || event.key === 'Backspace') && name === 'toolbar' && selected.toolbar) {
				event.preventDefault();
				removeFromToolbar(selected.toolbar);
			}
		});

		// --- Drag and drop (whole rows) ---

		function rowElement(name, key) {
			var rows = lists[name].querySelectorAll('li[data-key]');
			for (var i = 0; i < rows.length; i++) {
				if (rows[i].getAttribute('data-key') === key) return rows[i];
			}
			return null;
		}

		function clearDropMarks() {
			var marked = root.querySelectorAll('.tc-drop-before, .tc-drop-after, .tc-drop-target');
			for (var i = 0; i < marked.length; i++) marked[i].classList.remove('tc-drop-before', 'tc-drop-after', 'tc-drop-target');
		}

		// Index in the toolbar list where a drop at this pointer position lands.
		function toolbarDropIndex(event) {
			var li = rowOf(event.target);
			if (!li || listOf(li) !== 'toolbar') return { index: toolbar.length, li: null, after: true };
			var box = li.getBoundingClientRect();
			var after = event.clientY > box.top + box.height / 2;
			var index = indexIn(toolbar, li.getAttribute('data-key')) + (after ? 1 : 0);
			return { index: index, li: li, after: after };
		}

		root.addEventListener('dragstart', function (event) {
			var li = rowOf(event.target);
			var name = listOf(event.target);
			if (!li || !name) {
				event.preventDefault();
				return;
			}
			drag = { list: name, key: li.getAttribute('data-key') };
			// Dragging a row selects it, so the row (and the drag image taken
			// from it) shows the same highlight as after a click.
			selected[name] = drag.key;
			updateSelection();
			li.classList.add('tc-dragging');
			event.dataTransfer.effectAllowed = name === 'available' && drag.key === NEW_SEPARATOR ? 'copy' : 'move';
			event.dataTransfer.setData('text/plain', drag.key);
		});

		root.addEventListener('dragover', function (event) {
			var name = listOf(event.target);
			if (!drag || !name) return;
			if (name === 'available' && drag.list !== 'toolbar') return; // nothing to drop there
			event.preventDefault();
			clearDropMarks();
			if (name === 'available') {
				lists.available.classList.add('tc-drop-target');
				return;
			}
			// One marker per gap: always drawn on the boundary above the row
			// that will follow the dropped one ("lower half of A" and "upper
			// half of B" are the same gap), or below the last row at the end.
			var index = toolbarDropIndex(event).index;
			if (drag.list === 'toolbar') {
				var from = indexIn(toolbar, drag.key);
				if (index === from || index === from + 1) return; // would not move
			}
			if (index < toolbar.length) {
				rowElement('toolbar', toolbar[index].key).classList.add('tc-drop-before');
			} else if (toolbar.length) {
				rowElement('toolbar', toolbar[toolbar.length - 1].key).classList.add('tc-drop-after');
			} else {
				lists.toolbar.classList.add('tc-drop-target');
			}
		});

		root.addEventListener('drop', function (event) {
			var name = listOf(event.target);
			if (!drag || !name) return;
			event.preventDefault();
			clearDropMarks();
			var source = drag;
			drag = null;

			if (name === 'available') {
				if (source.list === 'toolbar') removeFromToolbar(source.key);
				return;
			}

			var target = toolbarDropIndex(event);
			if (source.list === 'available') {
				addToToolbar(source.key, target.index);
			} else {
				var from = indexIn(toolbar, source.key);
				var to = target.index > from ? target.index - 1 : target.index;
				if (from === to) {
					selected.toolbar = source.key;
					updateSelection();
				} else {
					moveInToolbar(from, to);
				}
			}
		});

		root.addEventListener('dragend', function () {
			drag = null;
			clearDropMarks();
			var dragging = root.querySelector('.tc-dragging');
			if (dragging) dragging.classList.remove('tc-dragging');
		});

		render();
	}

	// The dialog HTML may arrive after this script has run, and is replaced
	// each time the dialog opens, so initialise whenever a fresh form appears.
	function tryInit() {
		var root = document.getElementById('tc-root');
		if (root && !root.getAttribute('data-ready')) {
			root.setAttribute('data-ready', '1');
			init(root);
		}
	}

	tryInit();
	new MutationObserver(tryInit).observe(document.documentElement, { childList: true, subtree: true });
})();
